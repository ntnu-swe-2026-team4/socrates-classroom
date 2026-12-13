import { Hono } from "hono";
import {
  ActivityStartInputSchema,
  ClassroomCreateInputSchema,
  TopicCreateInputSchema,
  type ActivityMode,
  type ClassroomSummary,
  type ReportAxes,
  type User,
} from "@socrates/contract";
import { publishClassroom } from "../classroom-events";
import { all, type NamedSqlEntry, namedBatch, one, run, type SqlEntry } from "@socrates/lib";
import { fail, guardUser, newId, nowIso, requireUser, validateJson } from "@socrates/lib";
import { topicTranslationsFor, type TopicTranslationRequest } from "../services/topic-translation-jobs";
import type { AppEnv } from "../env";
import {
  ACTIVITY_TOPIC_COLUMNS,
  ACTIVITY_TOPIC_JOINS,
  type ActivityTopicRow,
  activityTopicFields,
  classroomAccess,
  createOrGetTopic,
  deleteClassroomTopic,
  findClassroomTopicByContent,
  listTopics,
  parsePrompts,
  serializeAxes,
  topicCopyInsert,
  topicForActivity,
  type TopicRow,
} from "../services/members";
import { reportAxesFor } from "../services/settings";
import { topicPoolSql } from "../services/topic-visibility";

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

function baseUrl(env: { PUBLIC_BASE_URL?: string }): string {
  return env.PUBLIC_BASE_URL?.replace(/\/$/, "") ?? "";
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
  db: D1Database,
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

async function scheduledEvent(db: D1Database, classroomId: string, id: string, topicId: string) {
  const event = await one<{ topic_id: string | null; activity_id: string | null }>(
    db,
    "SELECT topic_id, activity_id FROM classroom_calendar_events WHERE classroom_id = $cid AND id = $id",
    { cid: classroomId, id },
  );
  if (!event) fail(404, "not_found");
  if (event.topic_id !== topicId) fail(422, "validation");
  return event;
}

interface SummaryRow extends ActivityTopicRow {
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
  topic_statement: string | null;
}

const SUMMARY_SQL = `SELECT c.id, c.name, c.teacher_id, u.name AS teacher_name, c.join_code, c.created_at,
  (SELECT COUNT(*) FROM members mm WHERE mm.classroom_id = c.id) AS member_count,
  a.id AS activity_id, a.finished_at, t.id AS topic_id,
  ${ACTIVITY_TOPIC_COLUMNS}, COALESCE(v.statement, t.statement) AS topic_statement
  FROM classrooms c
  JOIN users u ON u.id = c.teacher_id
  LEFT JOIN activities a ON a.id = c.current_activity_id
  LEFT JOIN topics t ON t.id = a.topic_id
  ${ACTIVITY_TOPIC_JOINS}`;

function toSummary(row: SummaryRow, user: User, base: string, translations: TopicTranslationRequest): ClassroomSummary {
  const owner = row.teacher_id === user.id;
  const currentBase =
    row.activity_id && row.topic_id
      ? {
          activityId: row.activity_id,
          topicId: row.topic_id,
          ...activityTopicFields(row, row.topic_id, translations),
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

export function classroomsRoutes() {
  return new Hono<AppEnv>()
    .get("/classrooms", async (c) => {
      const user = requireUser(c);
      const base = baseUrl(c.env);
      const translations = topicTranslationsFor(c);
      const rows = await all<SummaryRow>(
        c.env.DB,
        `${SUMMARY_SQL} WHERE c.teacher_id = $uid
           OR EXISTS (SELECT 1 FROM members m WHERE m.classroom_id = c.id AND m.user_id = $uid)
         ORDER BY c.created_at DESC`,
        { uid: user.id, lang: translations.lang },
      );
      const summaries = rows.map((row) => toSummary(row, user, base, translations));
      await translations.start();
      return c.json(summaries);
    })
    .post("/classrooms", guardUser(), validateJson(ClassroomCreateInputSchema), async (c) => {
      const user = requireUser(c);
      const input = c.req.valid("json");
      const id = newId("c_");
      const at = nowIso();
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const code = newCode();
        const clash = await one<{ id: string }>(c.env.DB, "SELECT id FROM classrooms WHERE join_code = $code", {
          code,
        });
        if (clash) continue;
        try {
          await run(
            c.env.DB,
            "INSERT INTO classrooms (id, name, teacher_id, join_code, current_activity_id, created_at) VALUES ($id, $name, $tid, $code, NULL, $at)",
            { id, name: input.name, tid: user.id, code, at },
          );
        } catch {
          continue;
        }
        return c.json({ classroomId: id, code, url: `${baseUrl(c.env)}/join/${code}` }, 201);
      }
      fail(500, "internal_error");
    })
    .get("/classrooms/:id/topics", async (c) => {
      const user = requireUser(c);
      const { classroom } = await classroomAccess(c.env.DB, c.req.param("id"), user);
      const pool = topicPoolSql(["classroom"], { userId: user.id, classroomId: classroom.id });
      return c.json(await listTopics(c, pool));
    })
    .post("/classrooms/:id/topics", guardUser(), validateJson(TopicCreateInputSchema), async (c) => {
      const user = requireUser(c);
      const input = c.req.valid("json");
      const { classroom, isTeacher } = await classroomAccess(c.env.DB, c.req.param("id"), user);
      if (!isTeacher) fail(403, "forbidden");
      const { row, created } = await createOrGetTopic(c.env.DB, {
        id: newId("t_"),
        ownerId: user.id,
        classroomId: classroom.id,
        title: input.title,
        statement: input.statement,
        summary: input.summary,
        prompts: input.prompts,
        axes: input.axes,
        sourceLang: input.sourceLang,
        axesLang: input.axesLang,
      });
      return c.json(parsePrompts(row), created ? 201 : 200);
    })
    .delete("/classrooms/:id/topics/:topicId", guardUser(), async (c) => {
      const user = requireUser(c);
      const { classroom, isTeacher } = await classroomAccess(c.env.DB, c.req.param("id"), user);
      if (!isTeacher) fail(403, "forbidden");
      await deleteClassroomTopic(c.env.DB, classroom.id, c.req.param("topicId"));
      return c.body(null, 204);
    })
    .post("/classrooms/:id/activities", guardUser(), validateJson(ActivityStartInputSchema), async (c) => {
      const user = requireUser(c);
      const input = c.req.valid("json");
      const { classroom, isTeacher } = await classroomAccess(c.env.DB, c.req.param("id"), user);
      if (!isTeacher) fail(403, "forbidden");
      const started = (activityId: string) => ({
        classroomId: classroom.id,
        code: classroom.join_code,
        url: `${baseUrl(c.env)}/join/${classroom.join_code}`,
        activityId,
        mode: input.mode,
      });
      const eventId = input.calendarEventId;
      if (eventId && input.mode !== "live") fail(422, "validation");
      const event = eventId ? await scheduledEvent(c.env.DB, classroom.id, eventId, input.topicId) : null;
      if (event?.activity_id) return c.json(started(event.activity_id), 200);
      const topic = await topicForActivity(c.env.DB, input.topicId, classroom.id, user.id);
      const source = activitySourceCondition(topic, classroom.id, user.id);
      const calendar = eventId ? scheduledStartCondition(classroom.id, eventId, input.topicId) : undefined;
      const condition = calendar
        ? { sql: `${source.sql} AND ${calendar.sql}`, params: { ...source.params, ...calendar.params } }
        : source;
      const reportAxes = await reportAxesFor(c.env.DB, input.reportAxes);
      if (input.topicAxes && reportAxes !== "teacher") fail(422, "report_axes_not_allowed");

      const originalAxes = reportAxes === "teacher" ? parsePrompts(topic).axes : [];
      if (reportAxes === "teacher" && (input.topicAxes ?? originalAxes).length === 0) fail(422, "topic_axes_required");

      const snapshotAxes =
        input.topicAxes && serializeAxes(input.topicAxes) !== serializeAxes(originalAxes) ? input.topicAxes : undefined;
      const snapshotKey = snapshotAxes
        ? { title: topic.title, statement: topic.statement, axes: snapshotAxes }
        : undefined;
      let topicId = topic.id;
      let copy: SqlEntry[] | undefined;
      if (snapshotKey) {
        const snapshot = await findClassroomTopicByContent(c.env.DB, classroom.id, snapshotKey);
        topicId = snapshot?.id ?? newId("t_");
        if (!snapshot) {
          copy = topicCopyInsert(
            topic,
            { id: topicId, userId: user.id, classroomId: classroom.id, axes: snapshotAxes, axesLang: input.axesLang },
            condition,
          );
        }
      }
      let activityId: string | null;
      try {
        activityId = await createActivity(
          c.env.DB,
          classroom.id,
          topicId,
          input.mode,
          reportAxes,
          condition,
          copy,
          eventId,
        );
      } catch (error) {
        if (!copy || !snapshotKey) throw error;
        const winner = await findClassroomTopicByContent(c.env.DB, classroom.id, snapshotKey);
        if (!winner || winner.id === topicId) throw error;
        topicId = winner.id;
        activityId = await createActivity(
          c.env.DB,
          classroom.id,
          topicId,
          input.mode,
          reportAxes,
          condition,
          undefined,
          eventId,
        );
      }
      if (!activityId) {
        if (eventId) {
          const current = await scheduledEvent(c.env.DB, classroom.id, eventId, input.topicId);
          if (current.activity_id) return c.json(started(current.activity_id), 200);
        }
        await topicForActivity(c.env.DB, input.topicId, classroom.id, user.id);
        fail(409, "conflict");
      }
      if (input.mode === "live") await publishClassroom(c.env, classroom.id, "activities");
      return c.json(started(activityId), 201);
    });
}
