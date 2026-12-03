import { Hono } from "hono";
import { z } from "zod";
import {
  CalendarEventCreateInputSchema,
  CalendarEventPageQuerySchema,
  CalendarEventUpdateInputSchema,
  type CalendarEvent,
} from "@socrates/contract";
import { all, one, run } from "@socrates/lib";
import { publishClassroom } from "../classroom-events";
import { fail, guardUser, newId, nowIso, requireUser, validateJson, validateQuery } from "@socrates/lib";
import type { AppEnv } from "../env";
import { classroomAccess, topicForActivity } from "../services/members";

interface CalendarEventRow {
  id: string;
  classroom_id: string;
  topic_id: string | null;
  activity_id: string | null;
  title: string;
  starts_at: string;
  ends_at: string | null;
  note: string;
  created_at: string;
  updated_at: string;
}

// finished_at lives on the joined activities row; write paths guarantee activity_id IS NULL.
type CalendarEventWithActivityRow = CalendarEventRow & { finished_at: string | null };

const CalendarCursorSchema = z.tuple([
  z.iso.datetime(),
  z.iso.datetime(),
  z.iso.datetime(),
  z.string().min(1).max(128),
]);
const columns = "id, classroom_id, topic_id, activity_id, title, starts_at, ends_at, note, created_at, updated_at";

function calendarEventOf(row: CalendarEventRow, finishedAt: string | null): CalendarEvent {
  const activity: CalendarEvent["activity"] =
    row.activity_id === null
      ? null
      : finishedAt === null
        ? { id: row.activity_id, status: "active", finishedAt: null }
        : { id: row.activity_id, status: "finished", finishedAt };
  return {
    id: row.id,
    classroomId: row.classroom_id,
    topicId: row.topic_id,
    activity,
    title: row.title,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    note: row.note,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function decodeCursor(cursor: string): unknown {
  try {
    return JSON.parse(atob(cursor));
  } catch {
    fail(422, "validation");
  }
}

function cursorBounds(cursor: string | undefined, from: string, to: string) {
  if (!cursor) return { lastStart: null, lastId: null };
  const parsed = CalendarCursorSchema.safeParse(decodeCursor(cursor));
  if (!parsed.success) fail(422, "validation");
  const [cursorFrom, cursorTo, lastStart, lastId] = parsed.data;
  if (cursorFrom !== from || cursorTo !== to) fail(422, "validation");
  return { lastStart, lastId };
}

async function requireTeacher(db: D1Database, classroomId: string, user: { id: string }) {
  const access = await classroomAccess(db, classroomId, user);
  if (!access.isTeacher) fail(403, "forbidden");
  return access.classroom;
}

export function classroomCalendarRoutes() {
  return new Hono<AppEnv>()
    .get("/classrooms/:id/calendar-events", guardUser(), validateQuery(CalendarEventPageQuerySchema), async (c) => {
      const classroomId = c.req.param("id");
      await classroomAccess(c.env.DB, classroomId, requireUser(c));
      const query = c.req.valid("query");
      const from = new Date(query.from).toISOString();
      const to = new Date(query.to).toISOString();
      const { lastStart, lastId } = cursorBounds(query.cursor, from, to);
      const limit = query.limit ?? 100;
      const rows = await all<CalendarEventWithActivityRow>(
        c.env.DB,
        `SELECT e.*, a.finished_at FROM classroom_calendar_events e
         LEFT JOIN activities a ON a.id = e.activity_id AND a.classroom_id = e.classroom_id
         WHERE e.classroom_id = $cid AND e.starts_at < $to
           AND ((e.ends_at IS NULL AND e.starts_at >= $from) OR e.ends_at > $from)
           AND ($lastStart IS NULL OR (e.starts_at, e.id) > ($lastStart, $lastId))
         ORDER BY e.starts_at, e.id LIMIT $limit`,
        { cid: classroomId, from, to, lastStart, lastId, limit: limit + 1 },
      );
      const last = rows.length > limit ? rows[limit - 1] : undefined;
      return c.json({
        items: rows.slice(0, limit).map((row) => calendarEventOf(row, row.finished_at)),
        nextCursor: last ? btoa(JSON.stringify([from, to, last.starts_at, last.id])) : null,
      });
    })
    .post("/classrooms/:id/calendar-events", guardUser(), validateJson(CalendarEventCreateInputSchema), async (c) => {
      const classroomId = c.req.param("id");
      await requireTeacher(c.env.DB, classroomId, requireUser(c));
      const input = c.req.valid("json");
      if (input.topicId) await topicForActivity(c.env.DB, input.topicId, classroomId, requireUser(c).id);
      const at = nowIso();
      const row: CalendarEventRow = {
        id: newId("cal_"),
        classroom_id: classroomId,
        topic_id: input.topicId ?? null,
        activity_id: null,
        title: input.title,
        starts_at: new Date(input.startsAt).toISOString(),
        ends_at: input.endsAt ? new Date(input.endsAt).toISOString() : null,
        note: input.note ?? "",
        created_at: at,
        updated_at: at,
      };
      await run(
        c.env.DB,
        `INSERT INTO classroom_calendar_events (${columns})
         VALUES ($id, $cid, $topicId, NULL, $title, $startsAt, $endsAt, $note, $createdAt, $updatedAt)`,
        {
          id: row.id,
          cid: row.classroom_id,
          topicId: row.topic_id,
          title: row.title,
          startsAt: row.starts_at,
          endsAt: row.ends_at,
          note: row.note,
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        },
      );
      await publishClassroom(c.env, classroomId, "calendar");
      return c.json(calendarEventOf(row, null), 201);
    })
    .patch(
      "/classrooms/:id/calendar-events/:eventId",
      guardUser(),
      validateJson(CalendarEventUpdateInputSchema),
      async (c) => {
        const classroomId = c.req.param("id");
        await requireTeacher(c.env.DB, classroomId, requireUser(c));
        const eventId = c.req.param("eventId");
        const input = c.req.valid("json");
        const row = await one<CalendarEventRow>(
          c.env.DB,
          `UPDATE classroom_calendar_events
         SET title = COALESCE($title, title),
             starts_at = COALESCE($startsAt, starts_at),
             ends_at = CASE WHEN $replaceEnd = 1 THEN $endsAt ELSE ends_at END,
             note = COALESCE($note, note),
             updated_at = $updatedAt
         WHERE classroom_id = $cid AND id = $id AND activity_id IS NULL
           AND (CASE WHEN $replaceEnd = 1 THEN $endsAt ELSE ends_at END IS NULL
             OR CASE WHEN $replaceEnd = 1 THEN $endsAt ELSE ends_at END > COALESCE($startsAt, starts_at))
         RETURNING ${columns}`,
          {
            id: eventId,
            cid: classroomId,
            title: input.title ?? null,
            startsAt: input.startsAt ? new Date(input.startsAt).toISOString() : null,
            endsAt: input.endsAt ? new Date(input.endsAt).toISOString() : null,
            replaceEnd: Number(input.endsAt !== undefined),
            note: input.note ?? null,
            updatedAt: nowIso(),
          },
        );
        if (!row) {
          const existing = await one<{ id: string }>(
            c.env.DB,
            "SELECT id FROM classroom_calendar_events WHERE classroom_id = $cid AND id = $id",
            { cid: classroomId, id: eventId },
          );
          if (!existing) fail(404, "not_found");
          fail(422, "validation");
        }
        await publishClassroom(c.env, classroomId, "calendar");
        return c.json(calendarEventOf(row, null));
      },
    )
    .delete("/classrooms/:id/calendar-events/:eventId", guardUser(), async (c) => {
      const classroomId = c.req.param("id");
      await requireTeacher(c.env.DB, classroomId, requireUser(c));
      const params = { cid: classroomId, id: c.req.param("eventId") };
      const deleted = await run(
        c.env.DB,
        "DELETE FROM classroom_calendar_events WHERE classroom_id = $cid AND id = $id AND activity_id IS NULL",
        params,
      );
      if (!deleted.meta.changes) {
        const existing = await one(
          c.env.DB,
          "SELECT id FROM classroom_calendar_events WHERE classroom_id = $cid AND id = $id",
          params,
        );
        if (existing) fail(409, "conflict");
        fail(404, "not_found");
      }
      await publishClassroom(c.env, classroomId, "calendar");
      return c.body(null, 204);
    });
}
