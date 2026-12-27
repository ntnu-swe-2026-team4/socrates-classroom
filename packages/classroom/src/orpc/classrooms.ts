import {
  coerceLangOrNull,
  type ActivityMode,
  type ClassroomSummary,
  type ReportAxes,
  type User,
} from "@socrates/contract";
import {
  all,
  fail,
  namedBatch,
  newId,
  nowIso,
  one,
  run,
  uniqueViolationColumns,
  type NamedSqlEntry,
  type SqlEntry,
} from "@socrates/lib";
import type { Db } from "@socrates/lib/d1";
import { publishClassroom } from "../classroom-events";
import { freshJoinCode } from "../services/join-code";
import {
  ACTIVITY_TOPIC_COLUMNS,
  ACTIVITY_TOPIC_JOINS,
  activityTopicFields,
  classroomAccess,
  createOrGetTopic,
  deleteClassroomTopic,
  listTopics,
  localizedTopicOf,
  parsePrompts,
  topicForActivity,
  type ActivityTopicRow,
  type TopicRow,
} from "../services/members";
import { reportAxesFor } from "../services/settings";
import { topicTranslationsFor, type TopicTranslationRequest } from "../services/topic-translation-jobs";
import { topicPoolSql } from "../services/topic-visibility";
import { requireUserOf, translationContextOf, type ClassroomImplementer } from "./ports";

type ActivityCreationStep = "insert_activity" | "link_calendar_event";

function scheduledStartCondition(classroomId: string, eventId: string, topicId: string): SqlEntry {
  return {
    sql: `EXISTS (
      SELECT 1 FROM classroom_calendar_events e
      WHERE e.id = $calendarEventId AND e.classroom_id = $calendarClassroomId
        AND e.topic_id = $calendarTopicId AND e.activity_id IS NULL
    )`,
    params: { calendarEventId: eventId, calendarClassroomId: classroomId, calendarTopicId: topicId },
  };
}

function activitySourceCondition(topic: TopicRow, classroomId: string, userId: string): SqlEntry {
  const pool = topicPoolSql(["system", "personal", "classroom"], { classroomId, userId });
  return {
    sql: `EXISTS (SELECT 1 FROM topics WHERE id = $sourceId AND ${pool.sql}
                  AND title IS $sourceTitle AND statement IS $sourceStatement AND summary IS $sourceSummary
                  AND prompts IS $sourcePrompts AND axes IS $sourceAxes
                  AND source_lang IS $sourceLang AND axes_source_lang IS $sourceAxesLang)`,
    params: {
      ...pool.params,
      sourceId: topic.id,
      sourceTitle: topic.title,
      sourceStatement: topic.statement,
      sourceSummary: topic.summary,
      sourcePrompts: topic.prompts,
      sourceAxes: topic.axes,
      sourceLang: coerceLangOrNull(topic.source_lang),
      sourceAxesLang: coerceLangOrNull(topic.axes_source_lang),
    },
  };
}

interface CreatedActivity {
  id: string;
  joinCode: string | null;
}

async function createActivity(
  db: Db,
  classroomId: string,
  topicId: string,
  mode: ActivityMode,
  reportAxes: ReportAxes,
  topicAxes: string,
  idleTimeoutMinutes: number,
  condition: SqlEntry,
  eventId?: string,
): Promise<CreatedActivity | null> {
  const id = newId("a_");
  const at = nowIso();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const joinCode = mode === "live" ? await freshJoinCode(db) : null;
    const entries: Array<NamedSqlEntry & { name: ActivityCreationStep }> = [
      {
        name: "insert_activity",
        sql: `INSERT INTO activities (id, classroom_id, topic_id, mode, report_axes, topic_axes, join_code, idle_timeout_minutes, created_at)
          SELECT $id, $cid, $tid, $mode, $axes, $topicAxes, $joinCode, $idleTimeoutMinutes, $at WHERE ${condition.sql}`,
        params: {
          ...condition.params,
          id,
          cid: classroomId,
          tid: topicId,
          mode,
          axes: reportAxes,
          topicAxes,
          joinCode,
          idleTimeoutMinutes,
          at,
        },
      },
    ];
    if (eventId) {
      entries.push({
        name: "link_calendar_event",
        sql: `UPDATE classroom_calendar_events SET activity_id = $aid, updated_at = $at
          WHERE classroom_id = $cid AND id = $eventId AND EXISTS (SELECT 1 FROM activities WHERE id = $aid)`,
        params: { aid: id, cid: classroomId, eventId, at },
      });
    }
    let results: Awaited<ReturnType<typeof namedBatch>>;
    try {
      results = await namedBatch(db, entries);
    } catch (error) {
      const clash = uniqueViolationColumns(error).some(
        ([table, column]) => table === "activities" && column === "join_code",
      );
      if (clash) continue;
      throw error;
    }
    return results.changed("insert_activity") ? { id, joinCode } : null;
  }
  fail(500, "internal_error");
}

async function scheduledEvent(db: Db, classroomId: string, id: string, topicId: string) {
  const event = await one<{ topic_id: string | null; activity_id: string | null }>(
    db,
    "SELECT topic_id, activity_id FROM classroom_calendar_events WHERE classroom_id = $cid AND id = $id",
    { cid: classroomId, id },
  );
  if (!event) fail(404, "not_found");
  if (event.topic_id !== topicId) fail(422, "validation");
  return event;
}

interface SummaryRow {
  id: string;
  name: string;
  teacher_id: string;
  teacher_name: string;
  join_code: string;
  join_code_enabled: number;
  created_at: string;
  member_count: number;
  unread_announcement_id: string | null;
}

interface ActiveActivityRow extends ActivityTopicRow {
  activity_id: string;
  classroom_id: string;
  mode: ActivityMode;
  idle_timeout_minutes: number;
  created_at: string;
  topic_id: string;
  topic_statement: string | null;
}

const SUMMARY_SQL = `SELECT c.id, c.name, c.teacher_id, u.name AS teacher_name, c.join_code, c.join_code_enabled,
  c.created_at,
  (SELECT COUNT(*) FROM members mm WHERE mm.classroom_id = c.id AND mm.user_id <> c.teacher_id) AS member_count,
  (SELECT notice.id FROM classroom_announcements notice
    WHERE notice.classroom_id = c.id AND c.teacher_id IS NOT $uid
      AND (notice.created_at, notice.id) > (m.announcement_seen_at, m.announcement_seen_id)
    ORDER BY notice.created_at DESC, notice.id DESC LIMIT 1) AS unread_announcement_id
  FROM classrooms c
  JOIN users u ON u.id = c.teacher_id
  LEFT JOIN members m ON m.classroom_id = c.id AND m.user_id = $uid`;

const ACTIVE_ACTIVITY_SQL = `SELECT a.id AS activity_id, a.classroom_id, a.mode, a.idle_timeout_minutes, a.created_at, t.id AS topic_id,
  ${ACTIVITY_TOPIC_COLUMNS}, COALESCE(v.statement, t.statement) AS topic_statement
  FROM activities a
  JOIN topics t ON t.id = a.topic_id
  ${ACTIVITY_TOPIC_JOINS}
  WHERE a.finished_at IS NULL AND EXISTS (
    SELECT 1 FROM classrooms c WHERE c.id = a.classroom_id
      AND (c.teacher_id = $uid OR EXISTS (
        SELECT 1 FROM members m WHERE m.classroom_id = c.id AND m.user_id = $uid
      ))
  )
  ORDER BY a.created_at, a.id`;

function toSummary(
  row: SummaryRow,
  activities: readonly ActiveActivityRow[],
  user: User,
  base: string,
  translations: TopicTranslationRequest,
): ClassroomSummary {
  const owner = row.teacher_id === user.id;
  const currentActivities = activities
    .filter((activity) => owner || activity.mode === "live")
    .map((activity) => ({
      activityId: activity.activity_id,
      topicId: activity.topic_id,
      ...activityTopicFields(activity, activity.topic_id, translations),
      topicStatement: activity.topic_statement ?? "",
      mode: activity.mode,
      idleTimeoutMinutes: activity.idle_timeout_minutes,
      createdAt: activity.created_at,
    }));
  const codeVisible = owner && row.join_code_enabled === 1;
  return {
    id: row.id,
    name: row.name,
    role: owner ? "teacher" : "student",
    teacherName: row.teacher_name,
    memberCount: row.member_count,
    ...(row.unread_announcement_id && { unreadAnnouncementId: row.unread_announcement_id }),
    code: codeVisible ? row.join_code : null,
    url: codeVisible ? `${base}/join/${row.join_code}` : null,
    currentActivities,
    createdAt: row.created_at,
  };
}

export function registerClassrooms(implementer: ClassroomImplementer) {
  const list = implementer.classrooms.list.handler(async ({ context }) => {
    const ports = context.classroomPorts;
    const baseUrl = ports.publicBaseUrl?.replace(/\/$/, "") ?? "";
    const user = requireUserOf(context);
    const translations = topicTranslationsFor(translationContextOf(context));
    const rows = await all<SummaryRow>(
      ports.db,
      `${SUMMARY_SQL} WHERE c.teacher_id = $uid OR m.user_id IS NOT NULL
       ORDER BY c.created_at DESC`,
      { uid: user.id },
    );
    const activeRows = await all<ActiveActivityRow>(ports.db, ACTIVE_ACTIVITY_SQL, {
      uid: user.id,
      lang: translations.lang,
    });
    const byClassroom = new Map<string, ActiveActivityRow[]>();
    for (const activity of activeRows) {
      const list = byClassroom.get(activity.classroom_id) ?? [];
      list.push(activity);
      byClassroom.set(activity.classroom_id, list);
    }
    const summaries = rows.map((row) => toSummary(row, byClassroom.get(row.id) ?? [], user, baseUrl, translations));
    await translations.start();
    return summaries;
  });

  const create = implementer.classrooms.create.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const baseUrl = ports.publicBaseUrl?.replace(/\/$/, "") ?? "";
    const user = requireUserOf(context);
    const id = newId("c_");
    const at = nowIso();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const code = await freshJoinCode(ports.db);
      try {
        await run(
          ports.db,
          "INSERT INTO classrooms (id, name, teacher_id, join_code, created_at) VALUES ($id, $name, $tid, $code, $at)",
          { id, name: input.name, tid: user.id, code, at },
        );
      } catch {
        continue;
      }
      return { classroomId: id, code, url: `${baseUrl}/join/${code}` };
    }
    fail(500, "internal_error");
  });

  const resetJoinCode = implementer.classrooms.resetJoinCode.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const baseUrl = ports.publicBaseUrl?.replace(/\/$/, "") ?? "";
    const user = requireUserOf(context);
    const { classroom, isTeacher } = await classroomAccess(ports.db, input.id, user);
    if (!isTeacher) fail(403, "forbidden");
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const code = await freshJoinCode(ports.db, { classroomId: classroom.id, code: classroom.join_code });
      try {
        await run(ports.db, "UPDATE classrooms SET join_code = $code, join_code_enabled = 1 WHERE id = $id", {
          id: classroom.id,
          code,
        });
      } catch {
        continue;
      }
      return { enabled: true as const, code, url: `${baseUrl}/join/${code}` };
    }
    fail(500, "internal_error");
  });

  const setJoinCodeEnabled = implementer.classrooms.setJoinCodeEnabled.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const baseUrl = ports.publicBaseUrl?.replace(/\/$/, "") ?? "";
    const user = requireUserOf(context);
    const { classroom, isTeacher } = await classroomAccess(ports.db, input.id, user);
    if (!isTeacher) fail(403, "forbidden");
    await run(ports.db, "UPDATE classrooms SET join_code_enabled = $enabled WHERE id = $id", {
      id: classroom.id,
      enabled: input.enabled ? 1 : 0,
    });
    return input.enabled
      ? { enabled: true as const, code: classroom.join_code, url: `${baseUrl}/join/${classroom.join_code}` }
      : { enabled: false as const, code: null, url: null };
  });

  const topics = implementer.classrooms.topics.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const user = requireUserOf(context);
    const { classroom } = await classroomAccess(ports.db, input.id, user);
    const pool = topicPoolSql(["classroom"], { userId: user.id, classroomId: classroom.id });
    return listTopics(translationContextOf(context), pool);
  });

  const createTopic = implementer.classrooms.createTopic.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const user = requireUserOf(context);
    const { id, ...rest } = input;
    const { classroom, isTeacher } = await classroomAccess(ports.db, id, user);
    if (!isTeacher) fail(403, "forbidden");
    const { row, created } = await createOrGetTopic(ports.db, {
      id: newId("t_"),
      ownerId: user.id,
      classroomId: classroom.id,
      title: rest.title,
      statement: rest.statement,
      summary: rest.summary,
      prompts: rest.prompts,
      axes: rest.axes,
      sourceLang: rest.sourceLang,
      axesLang: rest.axesLang,
    });
    const topic = await localizedTopicOf(translationContextOf(context), row.id);
    return created ? { status: 201 as const, body: topic } : { status: 200 as const, body: topic };
  });

  const deleteTopic = implementer.classrooms.deleteTopic.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const user = requireUserOf(context);
    const { classroom, isTeacher } = await classroomAccess(ports.db, input.id, user);
    if (!isTeacher) fail(403, "forbidden");
    await deleteClassroomTopic(ports.db, classroom.id, input.topicId);
    return undefined;
  });

  const startActivity = implementer.classrooms.startActivity.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const baseUrl = ports.publicBaseUrl?.replace(/\/$/, "") ?? "";
    const user = requireUserOf(context);
    const { id, ...rest } = input;
    const { classroom, isTeacher } = await classroomAccess(ports.db, id, user);
    if (!isTeacher) fail(403, "forbidden");
    const started = (
      status: 200 | 201,
      activityId: string,
      activityJoinCode: string | null,
      idleTimeoutMinutes: number,
    ) => {
      const body = {
        classroomId: classroom.id,
        code: classroom.join_code,
        url: `${baseUrl}/join/${classroom.join_code}`,
        activityId,
        mode: rest.mode,
        joinCode: activityJoinCode,
        joinUrl: activityJoinCode === null ? null : `${baseUrl}/join/${activityJoinCode}`,
        idleTimeoutMinutes,
      };
      return status === 200 ? { status: 200 as const, body } : { status: 201 as const, body };
    };
    const resumeStarted = async (activityId: string) => {
      const row = await one<{ join_code: string | null; idle_timeout_minutes: number }>(
        ports.db,
        "SELECT join_code, idle_timeout_minutes FROM activities WHERE id = $id",
        { id: activityId },
      );
      return started(200, activityId, row?.join_code ?? null, row?.idle_timeout_minutes ?? rest.idleTimeoutMinutes);
    };
    const eventId = rest.calendarEventId;
    if (eventId && rest.mode !== "live") fail(422, "validation");
    const event = eventId ? await scheduledEvent(ports.db, classroom.id, eventId, rest.topicId) : null;
    if (event?.activity_id) return resumeStarted(event.activity_id);
    const topic = await topicForActivity(ports.db, rest.topicId, classroom.id, user.id);
    const source = activitySourceCondition(topic, classroom.id, user.id);
    const calendar = eventId ? scheduledStartCondition(classroom.id, eventId, rest.topicId) : undefined;
    const condition = calendar
      ? { sql: `${source.sql} AND ${calendar.sql}`, params: { ...source.params, ...calendar.params } }
      : source;
    const reportAxes = await reportAxesFor(ports.db, rest.reportAxes);
    const originalAxes = parsePrompts(topic).axes;
    if (reportAxes === "teacher" && originalAxes.length === 0) fail(422, "topic_axes_required");
    const created = await createActivity(
      ports.db,
      classroom.id,
      topic.id,
      rest.mode,
      reportAxes,
      topic.axes,
      rest.idleTimeoutMinutes,
      condition,
      eventId,
    );
    if (!created) {
      if (eventId) {
        const current = await scheduledEvent(ports.db, classroom.id, eventId, rest.topicId);
        if (current.activity_id) return resumeStarted(current.activity_id);
      }
      await topicForActivity(ports.db, rest.topicId, classroom.id, user.id);
      fail(409, "conflict");
    }
    await publishClassroom({ ClassroomEvents: ports.classroomEvents }, classroom.id, "activities");
    return started(201, created.id, created.joinCode, rest.idleTimeoutMinutes);
  });

  return { list, create, resetJoinCode, setJoinCodeEnabled, topics, createTopic, deleteTopic, startActivity };
}
