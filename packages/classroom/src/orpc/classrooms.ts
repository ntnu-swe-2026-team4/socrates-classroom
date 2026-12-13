import { fail } from "@socrates/lib";
import { ActivityStartInputSchema, ClassroomCreateInputSchema, TopicCreateInputSchema } from "@socrates/contract";
import type { ActivityMode, ClassroomSummary, ReportAxes, User } from "@socrates/contract";
import { all, newId, nowIso, one, run, type NamedSqlEntry, type SqlEntry, namedBatch } from "@socrates/lib";
import type { RestContext } from "@socrates/contract/orpc";
import {
  classroomAccess,
  createOrGetTopic,
  deleteClassroomTopic,
  findClassroomTopicByContent,
  listTopics,
  parsePrompts,
  serializeAxes,
  topicCopyInsert,
  topicForActivity,
  topicOf,
  type TopicRow,
} from "../services/members";
import { reportAxesFor } from "../services/settings";
import { topicPoolSql } from "../services/topic-visibility";
import type { ClassroomPorts } from "./ports";
import { requireUserOf } from "./ports";
import { z } from "zod";

const CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const CODE_MAX = 256 - (256 % CODE_ALPHABET.length);

function newCode(): string {
  let code = "";
  while (code.length < 6) {
    const [byte] = crypto.getRandomValues(new Uint8Array(1));
    if (byte === undefined || byte >= CODE_MAX) continue;
    code += CODE_ALPHABET[byte % CODE_ALPHABET.length];
  }
  return code;
}

type ActivityCreationStep = `copy_topic_${number}` | "insert_activity" | "link_calendar_event" | "take_classroom_slot";

const classroomIdleSql = (current: string): string => `(${current}.id IS NULL OR ${current}.finished_at IS NOT NULL)`;

function scheduledStartCondition(classroomId: string, eventId: string, topicId: string): SqlEntry {
  return {
    sql: `EXISTS (
      SELECT 1 FROM classroom_calendar_events e
      JOIN classrooms c ON c.id = e.classroom_id
      LEFT JOIN activities current ON current.id = c.current_activity_id
      WHERE e.id = $calendarEventId AND e.classroom_id = $calendarClassroomId
        AND e.topic_id = $calendarTopicId AND e.activity_id IS NULL
        AND ${classroomIdleSql("current")}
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
      sourceLang: topic.source_lang,
      sourceAxesLang: topic.axes_source_lang,
    },
  };
}

async function createActivity(
  db: import("@socrates/lib/d1").Db,
  classroomId: string,
  topicId: string,
  mode: ActivityMode,
  reportAxes: ReportAxes,
  condition: SqlEntry,
  copy: SqlEntry[] = [],
  eventId?: string,
): Promise<string | null> {
  const id = newId("a_");
  const at = nowIso();
  const entries: Array<NamedSqlEntry & { name: ActivityCreationStep }> = copy.map((entry, index) => ({
    ...entry,
    name: `copy_topic_${index}`,
  }));
  entries.push({
    name: "insert_activity",
    sql: `INSERT INTO activities (id, classroom_id, topic_id, mode, report_axes, created_at)
      SELECT $id, $cid, $tid, $mode, $axes, $at WHERE ${condition.sql}`,
    params: { ...condition.params, id, cid: classroomId, tid: topicId, mode, axes: reportAxes, at },
  });
  if (eventId) {
    entries.push({
      name: "link_calendar_event",
      sql: `UPDATE classroom_calendar_events SET activity_id = $aid, updated_at = $at
        WHERE classroom_id = $cid AND id = $eventId AND EXISTS (SELECT 1 FROM activities WHERE id = $aid)`,
      params: { aid: id, cid: classroomId, eventId, at },
    });
  }
  if (mode === "live") {
    entries.push({
      name: "take_classroom_slot",
      sql: `UPDATE classrooms SET current_activity_id = $aid
        WHERE id = $cid AND EXISTS (SELECT 1 FROM activities WHERE id = $aid)`,
      params: { aid: id, cid: classroomId },
    });
  }
  const results = await namedBatch(db, entries);
  return results.changed("insert_activity") ? id : null;
}

async function scheduledEvent(db: import("@socrates/lib/d1").Db, classroomId: string, id: string, topicId: string) {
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
  created_at: string;
  member_count: number;
  activity_id: string | null;
  finished_at: string | null;
  topic_id: string | null;
  topic_title: string | null;
  topic_statement: string | null;
}

const SUMMARY_SQL = `SELECT c.id, c.name, c.teacher_id, u.name AS teacher_name, c.join_code, c.created_at,
  (SELECT COUNT(*) FROM members mm WHERE mm.classroom_id = c.id) AS member_count,
  a.id AS activity_id, a.finished_at, t.id AS topic_id,
  COALESCE(v.title, t.title) AS topic_title, COALESCE(v.statement, t.statement) AS topic_statement
  FROM classrooms c
  JOIN users u ON u.id = c.teacher_id
  LEFT JOIN activities a ON a.id = c.current_activity_id
  LEFT JOIN topics t ON t.id = a.topic_id
  LEFT JOIN topic_translations v ON v.topic_id = t.id AND v.lang = $lang`;

function toSummary(row: SummaryRow, user: User, base: string): ClassroomSummary {
  const owner = row.teacher_id === user.id;
  const currentBase =
    row.activity_id && row.topic_id
      ? {
          activityId: row.activity_id,
          topicId: row.topic_id,
          topicTitle: row.topic_title ?? "",
          topicStatement: row.topic_statement ?? "",
        }
      : null;
  const current: ClassroomSummary["current"] =
    currentBase === null
      ? null
      : row.finished_at === null
        ? { ...currentBase, status: "active", finishedAt: null }
        : { ...currentBase, status: "finished", finishedAt: row.finished_at };
  return {
    id: row.id,
    name: row.name,
    role: owner ? "teacher" : "student",
    teacherName: row.teacher_name,
    memberCount: row.member_count,
    code: owner ? row.join_code : null,
    url: owner ? `${base}/join/${row.join_code}` : null,
    current,
    createdAt: row.created_at,
  };
}

/** Structural surface of the classroom implementer this module needs. */
interface ClassroomsImplementer {
  classrooms: {
    list: { handler(h: (options: { input: unknown }) => unknown): unknown };
    create: { handler(h: (options: { input: unknown }) => unknown): unknown };
    topics: { handler(h: (options: { input: unknown }) => unknown): unknown };
    createTopic: { handler(h: (options: { input: unknown }) => unknown): unknown };
    deleteTopic: { handler(h: (options: { input: unknown }) => unknown): unknown };
    startActivity: { handler(h: (options: { input: unknown }) => unknown): unknown };
  };
}

export function registerClassrooms<I extends ClassroomsImplementer>(
  implementer: I,
  ports: ClassroomPorts,
  context: RestContext,
) {
  const baseUrl = ports.publicBaseUrl?.replace(/\/$/, "") ?? "";

  const list = implementer.classrooms.list.handler(async (): Promise<ClassroomSummary[]> => {
    const user = requireUserOf(context);
    const rows = await all<SummaryRow>(
      ports.db,
      `${SUMMARY_SQL} WHERE c.teacher_id = $uid
         OR EXISTS (SELECT 1 FROM members m WHERE m.classroom_id = c.id AND m.user_id = $uid)
       ORDER BY c.created_at DESC`,
      { uid: user.id, lang: context.lang },
    );
    return rows.map((row) => toSummary(row, user, baseUrl));
  });

  const create = implementer.classrooms.create.handler(async ({ input }) => {
    const user = requireUserOf(context);
    const parsed = ClassroomCreateInputSchema.parse(input);
    const id = newId("c_");
    const at = nowIso();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const code = newCode();
      const clash = await one<{ id: string }>(ports.db, "SELECT id FROM classrooms WHERE join_code = $code", {
        code,
      });
      if (clash) continue;
      try {
        await run(
          ports.db,
          "INSERT INTO classrooms (id, name, teacher_id, join_code, current_activity_id, created_at) VALUES ($id, $name, $tid, $code, NULL, $at)",
          { id, name: parsed.name, tid: user.id, code, at },
        );
      } catch {
        continue;
      }
      return { classroomId: id, code, url: `${baseUrl}/join/${code}` };
    }
    fail(500, "internal_error");
  });

  const topics = implementer.classrooms.topics.handler(async ({ input }) => {
    const user = requireUserOf(context);
    const { id } = z.object({ id: z.string() }).parse(input);
    const { classroom } = await classroomAccess(ports.db, id, user);
    const pool = topicPoolSql(["classroom"], { userId: user.id, classroomId: classroom.id });
    return listTopics(ports.db, pool, context.lang);
  });

  const createTopic = implementer.classrooms.createTopic.handler(async ({ input }) => {
    const user = requireUserOf(context);
    const { id, ...rest } = TopicCreateInputSchema.extend({ id: z.string() }).parse(input);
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
    const topic = await topicOf(ports.db, row.id, context.lang);
    return { status: created ? 201 : 200, body: topic };
  });

  const deleteTopic = implementer.classrooms.deleteTopic.handler(async ({ input }) => {
    const user = requireUserOf(context);
    const { id, topicId } = z.object({ id: z.string(), topicId: z.string() }).parse(input);
    const { classroom, isTeacher } = await classroomAccess(ports.db, id, user);
    if (!isTeacher) fail(403, "forbidden");
    await deleteClassroomTopic(ports.db, classroom.id, topicId);
    return undefined;
  });

  const startActivity = implementer.classrooms.startActivity.handler(async ({ input }) => {
    const user = requireUserOf(context);
    const { id, ...rest } = ActivityStartInputSchema.extend({ id: z.string() }).parse(input);
    const { classroom, isTeacher } = await classroomAccess(ports.db, id, user);
    if (!isTeacher) fail(403, "forbidden");
    const started = (status: 200 | 201, activityId: string) => ({
      status,
      body: {
        classroomId: classroom.id,
        code: classroom.join_code,
        url: `${baseUrl}/join/${classroom.join_code}`,
        activityId,
        mode: rest.mode,
      },
    });
    const eventId = rest.calendarEventId;
    if (eventId && rest.mode !== "live") fail(422, "validation");
    const event = eventId ? await scheduledEvent(ports.db, classroom.id, eventId, rest.topicId) : null;
    if (event?.activity_id) return started(200, event.activity_id);
    const topic = await topicForActivity(ports.db, rest.topicId, classroom.id, user.id);
    const source = activitySourceCondition(topic, classroom.id, user.id);
    const calendar = eventId ? scheduledStartCondition(classroom.id, eventId, rest.topicId) : undefined;
    const condition = calendar
      ? { sql: `${source.sql} AND ${calendar.sql}`, params: { ...source.params, ...calendar.params } }
      : source;
    const reportAxes = await reportAxesFor(ports.db, rest.reportAxes);
    if (rest.topicAxes && reportAxes !== "teacher") fail(422, "report_axes_not_allowed");

    const originalAxes = reportAxes === "teacher" ? parsePrompts(topic).axes : [];
    if (reportAxes === "teacher" && (rest.topicAxes ?? originalAxes).length === 0) fail(422, "topic_axes_required");

    const snapshotAxes =
      rest.topicAxes && serializeAxes(rest.topicAxes) !== serializeAxes(originalAxes) ? rest.topicAxes : undefined;
    const snapshotKey = snapshotAxes
      ? { title: topic.title, statement: topic.statement, axes: snapshotAxes }
      : undefined;
    let topicId = topic.id;
    let copy: SqlEntry[] | undefined;
    if (snapshotKey) {
      const snapshot = await findClassroomTopicByContent(ports.db, classroom.id, snapshotKey);
      topicId = snapshot?.id ?? newId("t_");
      if (!snapshot) {
        copy = topicCopyInsert(
          topic,
          { id: topicId, userId: user.id, classroomId: classroom.id, axes: snapshotAxes, axesLang: rest.axesLang },
          condition,
        );
      }
    }
    let activityId: string | null;
    try {
      activityId = await createActivity(
        ports.db,
        classroom.id,
        topicId,
        rest.mode,
        reportAxes,
        condition,
        copy,
        eventId,
      );
    } catch (error) {
      if (!copy || !snapshotKey) throw error;
      const winner = await findClassroomTopicByContent(ports.db, classroom.id, snapshotKey);
      if (!winner || winner.id === topicId) throw error;
      topicId = winner.id;
      activityId = await createActivity(
        ports.db,
        classroom.id,
        topicId,
        rest.mode,
        reportAxes,
        condition,
        undefined,
        eventId,
      );
    }
    if (!activityId) {
      if (eventId) {
        const current = await scheduledEvent(ports.db, classroom.id, eventId, rest.topicId);
        if (current.activity_id) return started(200, current.activity_id);
      }
      await topicForActivity(ports.db, rest.topicId, classroom.id, user.id);
      fail(409, "conflict");
    }
    return started(201, activityId);
  });

  return {
    list: list as ReturnType<I["classrooms"]["list"]["handler"]>,
    create: create as ReturnType<I["classrooms"]["create"]["handler"]>,
    topics: topics as ReturnType<I["classrooms"]["topics"]["handler"]>,
    createTopic: createTopic as ReturnType<I["classrooms"]["createTopic"]["handler"]>,
    deleteTopic: deleteTopic as ReturnType<I["classrooms"]["deleteTopic"]["handler"]>,
    startActivity: startActivity as ReturnType<I["classrooms"]["startActivity"]["handler"]>,
  };
}
