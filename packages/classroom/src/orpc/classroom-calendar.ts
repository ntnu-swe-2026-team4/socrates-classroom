import { fail } from "@socrates/lib";
import {
  CalendarEventCreateInputSchema,
  CalendarEventPageQuerySchema,
  CalendarEventUpdateInputSchema,
  type CalendarEvent,
} from "@socrates/contract";
import { all, newId, nowIso, one, run } from "@socrates/lib";
import type { RestContext } from "@socrates/contract/orpc";
import { publishClassroom } from "../classroom-events";
import { classroomAccess, topicForActivity } from "../services/members";
import type { ClassroomPorts } from "./ports";
import { requireUserOf } from "./ports";
import { z } from "zod";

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

async function requireTeacher(db: import("@socrates/lib/d1").Db, classroomId: string, user: { id: string }) {
  const access = await classroomAccess(db, classroomId, user);
  if (!access.isTeacher) fail(403, "forbidden");
  return access.classroom;
}

/** Structural surface of the classroom implementer this module needs. */
interface CalendarImplementer {
  calendar: {
    list: { handler(h: (options: { input: unknown }) => unknown): unknown };
    create: { handler(h: (options: { input: unknown }) => unknown): unknown };
    update: { handler(h: (options: { input: unknown }) => unknown): unknown };
    remove: { handler(h: (options: { input: unknown }) => unknown): unknown };
  };
}

export function registerClassroomCalendar<I extends CalendarImplementer>(
  implementer: I,
  ports: ClassroomPorts,
  context: RestContext,
) {
  const list = implementer.calendar.list.handler(async ({ input }) => {
    const { id, ...query } = CalendarEventPageQuerySchema.extend({ id: z.string() }).parse(input);
    await classroomAccess(ports.db, id, requireUserOf(context));
    const from = new Date(query.from).toISOString();
    const to = new Date(query.to).toISOString();
    const { lastStart, lastId } = cursorBounds(query.cursor, from, to);
    const limit = query.limit ?? 100;
    const rows = await all<CalendarEventWithActivityRow>(
      ports.db,
      `SELECT e.*, a.finished_at FROM classroom_calendar_events e
       LEFT JOIN activities a ON a.id = e.activity_id AND a.classroom_id = e.classroom_id
       WHERE e.classroom_id = $cid AND e.starts_at < $to
         AND ((e.ends_at IS NULL AND e.starts_at >= $from) OR e.ends_at > $from)
         AND ($lastStart IS NULL OR (e.starts_at, e.id) > ($lastStart, $lastId))
       ORDER BY e.starts_at, e.id LIMIT $limit`,
      { cid: id, from, to, lastStart, lastId, limit: limit + 1 },
    );
    const last = rows.length > limit ? rows[limit - 1] : undefined;
    return {
      items: rows.slice(0, limit).map((row) => calendarEventOf(row, row.finished_at)),
      nextCursor: last ? btoa(JSON.stringify([from, to, last.starts_at, last.id])) : null,
    };
  });

  const create = implementer.calendar.create.handler(async ({ input }) => {
    const { id } = z.object({ id: z.string() }).parse(input);
    const rest = CalendarEventCreateInputSchema.parse(input);
    await requireTeacher(ports.db, id, requireUserOf(context));
    if (rest.topicId) await topicForActivity(ports.db, rest.topicId, id, requireUserOf(context).id);
    const at = nowIso();
    const row: CalendarEventRow = {
      id: newId("cal_"),
      classroom_id: id,
      topic_id: rest.topicId ?? null,
      activity_id: null,
      title: rest.title,
      starts_at: new Date(rest.startsAt).toISOString(),
      ends_at: rest.endsAt ? new Date(rest.endsAt).toISOString() : null,
      note: rest.note ?? "",
      created_at: at,
      updated_at: at,
    };
    await run(
      ports.db,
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
    await publishClassroom({ ClassroomEvents: ports.classroomEvents }, id, "calendar");
    return calendarEventOf(row, null);
  });

  const update = implementer.calendar.update.handler(async ({ input }) => {
    const { id, eventId } = z.object({ id: z.string(), eventId: z.string() }).parse(input);
    const rest = CalendarEventUpdateInputSchema.parse(input);
    await requireTeacher(ports.db, id, requireUserOf(context));
    const row = await one<CalendarEventRow>(
      ports.db,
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
        cid: id,
        title: rest.title ?? null,
        startsAt: rest.startsAt ? new Date(rest.startsAt).toISOString() : null,
        endsAt: rest.endsAt ? new Date(rest.endsAt).toISOString() : null,
        replaceEnd: Number(rest.endsAt !== undefined),
        note: rest.note ?? null,
        updatedAt: nowIso(),
      },
    );
    if (!row) {
      const existing = await one<{ id: string }>(
        ports.db,
        "SELECT id FROM classroom_calendar_events WHERE classroom_id = $cid AND id = $id",
        { cid: id, id: eventId },
      );
      if (!existing) fail(404, "not_found");
      fail(422, "validation");
    }
    await publishClassroom({ ClassroomEvents: ports.classroomEvents }, id, "calendar");
    return calendarEventOf(row, null);
  });

  const remove = implementer.calendar.remove.handler(async ({ input }) => {
    const { id, eventId } = z.object({ id: z.string(), eventId: z.string() }).parse(input);
    await requireTeacher(ports.db, id, requireUserOf(context));
    const params = { cid: id, id: eventId };
    const deleted = await run(
      ports.db,
      "DELETE FROM classroom_calendar_events WHERE classroom_id = $cid AND id = $id AND activity_id IS NULL",
      params,
    );
    if (!deleted.meta.changes) {
      const existing = await one(
        ports.db,
        "SELECT id FROM classroom_calendar_events WHERE classroom_id = $cid AND id = $id",
        params,
      );
      if (existing) fail(409, "conflict");
      fail(404, "not_found");
    }
    await publishClassroom({ ClassroomEvents: ports.classroomEvents }, id, "calendar");
    return undefined;
  });

  return {
    list: list as ReturnType<I["calendar"]["list"]["handler"]>,
    create: create as ReturnType<I["calendar"]["create"]["handler"]>,
    update: update as ReturnType<I["calendar"]["update"]["handler"]>,
    remove: remove as ReturnType<I["calendar"]["remove"]["handler"]>,
  };
}
