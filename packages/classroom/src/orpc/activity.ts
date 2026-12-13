import { fail } from "@socrates/lib";
import {
  ACTIVITY_SLOT_MAX,
  ActivitySlotCreateInputSchema,
  ClassroomPageQuerySchema,
  EngagementVisibilitySchema,
  StoredStudentReportsCodec,
  StoredTeacherReportCodec,
} from "@socrates/contract";
import type { ActivityInfo, ActivitySlot, EngagementVisibility, ParticipantKindValue } from "@socrates/contract";
import { all, batch, fetchPage, newId, nowIso, one, run, uniqueViolationColumns } from "@socrates/lib";
import { enforceIpLimitByHeader } from "@socrates/lib/http";
import type { RestContext } from "@socrates/contract/orpc";
import type { ActivityRow } from "../services/members";
import {
  activityAccess,
  activityOf,
  classroomAccess,
  ensureParticipant,
  participantOf,
  topicOf,
} from "../services/members";
import { publishClassroom } from "../classroom-events";
import { startReport } from "../report-launch";
import { activityLiveSnapshot, backfillTargets } from "../services/activity-live";
import { concludedAtOf, storedTranscriptsOf, unprojectedOf } from "../services/chat-transcripts";
import { toApiStudentReport, toApiTeacherReport } from "../report-mapper";
import type { ClassroomPorts } from "./ports";
import { activityAccessOfContext, requireUserOf, userOf } from "./ports";
import { z } from "zod";

const LIVE_BACKFILL_PER_POLL = 8;
const LIVE_BACKFILL_BUCKET_MS = 5_000;
const REPORT_RETRY_AFTER_SECONDS = "4";

const SLOT_NAME: Record<"zh" | "en" | "es", string> = { zh: "測試", en: "Test", es: "Prueba" };
const ActivityQuerySchema = z.object({ participantId: z.string().optional() });

interface SlotRow {
  id: string;
  display_name: string;
}

function storedReport<T>(raw: string | null, codec: z.ZodCodec<z.ZodType, z.ZodType<T>>): T | undefined {
  if (raw === null) return undefined;
  try {
    const parsed = codec.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

function engagementVisibilityOf(activity: ActivityRow): EngagementVisibility {
  return { classReport: activity.engagement_to_class === 1, student: activity.engagement_to_student === 1 };
}

async function slotStats(ports: ClassroomPorts, activityId: string, slot: SlotRow): Promise<ActivitySlot> {
  try {
    const [transcripts, concludedAt] = await Promise.all([
      storedTranscriptsOf(ports.db, activityId, [slot.id]),
      concludedAtOf(ports.db, activityId, slot.id),
    ]);
    const said = (transcripts.get(slot.id)?.messages ?? [])
      .filter((message) => message.role === "user")
      .map((message) => message.text);
    return {
      id: slot.id,
      name: slot.display_name,
      rounds: said.length,
      lastUtterance: said.at(-1) ?? "",
      concludedAt: concludedAt === null ? null : new Date(concludedAt).toISOString(),
    };
  } catch {
    return { id: slot.id, name: slot.display_name, rounds: 0, lastUtterance: "", concludedAt: null };
  }
}

async function slotsPayload(ports: ClassroomPorts, context: RestContext, activityId: string) {
  const rows = await all<SlotRow>(
    ports.db,
    `SELECT id, display_name FROM activity_participants
     WHERE activity_id = $aid AND kind = 'teacher'
     ORDER BY joined_at, id`,
    { aid: activityId },
  );
  const ids = rows.map((row) => row.id);
  const missing = await unprojectedOf(ports.db, activityId, ids);
  if (missing.length && context.waitUntil) {
    context.waitUntil(
      Promise.allSettled(missing.map((id) => ports.chat.getByName(`${activityId}:${id}`).projectAll())),
    );
  }
  const slots = await Promise.all(rows.map((row) => slotStats(ports, activityId, row)));
  return { activityId, mode: "test" as const, maxSlots: ACTIVITY_SLOT_MAX, slots };
}

/** Structural surface of the classroom implementer the activity module needs. */
interface ActivityImplementer {
  activity: {
    info: { handler(h: (options: { input: unknown }) => unknown): unknown };
    live: { handler(h: (options: { input: unknown }) => unknown): unknown };
    slots: { handler(h: (options: { input: unknown }) => unknown): unknown };
    createSlots: { handler(h: (options: { input: unknown }) => unknown): unknown };
    finish: { handler(h: (options: { input: unknown }) => unknown): unknown };
    setEngagementVisibility: { handler(h: (options: { input: unknown }) => unknown): unknown };
    report: { handler(h: (options: { input: unknown }) => unknown): unknown };
  };
  reports: {
    mine: { handler(h: (options: { input: unknown }) => unknown): unknown };
  };
}

export function registerActivity<I extends ActivityImplementer>(
  implementer: I,
  ports: ClassroomPorts,
  context: RestContext,
) {
  const info = implementer.activity.info.handler(async ({ input }): Promise<ActivityInfo> => {
    const { id, participantId: requested } = ActivityQuerySchema.extend({ id: z.string() }).parse(input);
    const access = await activityAccessOfContext(context, ports, id);
    const { activity, classroom, participant, member, isTeacher, user } = access;
    let self =
      isTeacher || activity.finished_at || !user
        ? participant
        : (participant ??
          (await ensureParticipant(ports.db, activity.id, { id: user.id, name: member?.name ?? user.id }, nowIso())));
    if (isTeacher && requested) {
      const slot = activity.mode === "test" ? await participantOf(ports.db, activity.id, requested) : null;
      if (slot?.kind !== "teacher" || slot.user_id !== user?.id) fail(403, "forbidden");
      self = slot;
    }
    const topic = await topicOf(ports.db, activity.topic_id, context.lang);
    const base = {
      id: activity.id,
      classroomId: classroom.id,
      classroomName: classroom.name,
      participantId: self?.id ?? null,
      participantKind: self?.kind ?? null,
      mode: activity.mode,
      topic,
    };
    return activity.finished_at === null
      ? { ...base, status: "active", finishedAt: null }
      : { ...base, status: "finished", finishedAt: activity.finished_at };
  });

  const live = implementer.activity.live.handler(async ({ input }) => {
    const user = requireUserOf(context);
    const { activity, classroom } = await activityOf(ports.db, (input as { id: string }).id);
    if (classroom.teacher_id !== user.id) fail(403, "forbidden");
    if (activity.mode !== "live") fail(409, "conflict");
    const snapshot = await activityLiveSnapshot(ports.db, activity.id);
    if (!snapshot) fail(404, "not_found");
    if (snapshot.status === "active" && context.waitUntil) {
      const selected = backfillTargets(
        snapshot.students,
        Math.floor(Date.now() / LIVE_BACKFILL_BUCKET_MS),
        LIVE_BACKFILL_PER_POLL,
      );
      if (selected.length) {
        context.waitUntil(
          Promise.allSettled(selected.map(({ id }) => ports.chat.getByName(`${activity.id}:${id}`).projectAll())),
        );
      }
    }
    return snapshot;
  });

  const slots = implementer.activity.slots.handler(async ({ input }) => {
    const user = requireUserOf(context);
    const { activity, classroom } = await activityAccess(ports.db, (input as { id: string }).id, {
      user,
      participant: null,
    });
    if (classroom.teacher_id !== user.id) fail(403, "forbidden");
    if (activity.mode !== "test") fail(409, "conflict");
    return slotsPayload(ports, context, activity.id);
  });

  const createSlots = implementer.activity.createSlots.handler(async ({ input }) => {
    const user = requireUserOf(context);
    const { id, ...rest } = ActivitySlotCreateInputSchema.extend({ id: z.string() }).parse(input);
    const { activity, classroom } = await activityAccess(ports.db, id, { user, participant: null });
    if (classroom.teacher_id !== user.id) fail(403, "forbidden");
    if (activity.mode !== "test") fail(409, "conflict");
    if (activity.finished_at) fail(409, "activity_finished");
    const existing = await one<{ n: number }>(
      ports.db,
      "SELECT COUNT(*) AS n FROM activity_participants WHERE activity_id = $aid AND kind = 'teacher'",
      { aid: activity.id },
    );
    const taken = existing?.n ?? 0;
    if (taken + rest.count > ACTIVITY_SLOT_MAX) fail(409, "conflict");
    const label = SLOT_NAME[context.lang];
    const at = nowIso();
    const used = new Set(
      (
        await all<{ display_name: string }>(
          ports.db,
          "SELECT display_name FROM activity_participants WHERE activity_id = $aid",
          { aid: activity.id },
        )
      ).map((row) => row.display_name),
    );
    let next = taken + 1;
    try {
      await batch(
        ports.db,
        Array.from({ length: rest.count }, (_unused, index) => {
          while (used.has(`${label} ${next}`)) next++;
          const name = `${label} ${next}`;
          used.add(name);
          next++;
          return {
            sql: `INSERT INTO activity_participants (activity_id, id, user_id, kind, display_name, tos_accepted_at, joined_at)
                  SELECT $aid, $pid, $uid, 'teacher', $name, $at, $at
                  WHERE (SELECT COUNT(*) FROM activity_participants
                         WHERE activity_id = $aid AND kind = 'teacher') < $room`,
            params: {
              aid: activity.id,
              pid: newId("p_"),
              uid: user.id,
              name,
              at,
              room: ACTIVITY_SLOT_MAX - taken - index,
            },
          };
        }),
      );
    } catch (error) {
      const stolen = uniqueViolationColumns(error).some(
        ([table, column]) => table === "activity_participants" && column === "display_name",
      );
      if (stolen) fail(409, "name_taken");
      throw error;
    }
    const created = await one<{ n: number }>(
      ports.db,
      "SELECT COUNT(*) AS n FROM activity_participants WHERE activity_id = $aid AND kind = 'teacher'",
      { aid: activity.id },
    );
    if ((created?.n ?? 0) !== taken + rest.count) fail(409, "conflict");
    return slotsPayload(ports, context, activity.id);
  });

  const finish = implementer.activity.finish.handler(async ({ input }) => {
    await enforceIpLimitByHeader(ports.rateLimiter, context.connectingIp, "activity-finish", 6);
    const user = requireUserOf(context);
    const { activity, classroom } = await activityAccess(ports.db, (input as { id: string }).id, {
      user,
      participant: null,
    });
    if (classroom.teacher_id !== user.id) fail(403, "forbidden");
    const teacherAxes = activity.report_axes === "teacher" ? (await topicOf(ports.db, activity.topic_id)).axes : null;
    const finished = await run(
      ports.db,
      "UPDATE activities SET finished_at = $at WHERE id = $id AND finished_at IS NULL",
      { id: activity.id, at: nowIso() },
    );
    if (finished.meta.changes && activity.mode === "live") {
      await publishClassroom({ ClassroomEvents: ports.classroomEvents }, classroom.id, "activities");
    }
    const result = await startReport(ports.llm, {
      activityId: activity.id,
      ...(teacherAxes ? { axes: { count: teacherAxes.length, teacher: teacherAxes } } : {}),
    });
    if (result === "started") {
      context.resHeaders?.set("Location", `/api/activities/${activity.id}/report`);
      context.resHeaders?.set("Retry-After", REPORT_RETRY_AFTER_SECONDS);
    }
    return { status: 202, body: { status: result } };
  });

  const setEngagementVisibility = implementer.activity.setEngagementVisibility.handler(
    async ({ input }): Promise<EngagementVisibility> => {
      const user = requireUserOf(context);
      const { id, ...visibility } = EngagementVisibilitySchema.extend({ id: z.string() }).parse(input);
      const { activity, classroom } = await activityAccess(ports.db, id, { user, participant: null });
      if (classroom.teacher_id !== user.id) fail(403, "forbidden");
      await run(
        ports.db,
        "UPDATE activities SET engagement_to_class = $cls, engagement_to_student = $stu WHERE id = $id",
        { id: activity.id, cls: visibility.classReport ? 1 : 0, stu: visibility.student ? 1 : 0 },
      );
      return visibility;
    },
  );

  const mine = implementer.reports.mine.handler(async ({ input }) => {
    const user = requireUserOf(context);
    const query = ClassroomPageQuerySchema.parse(input);
    return fetchPage(
      (limit, at, after) =>
        all<{
          id: string;
          classroom_id: string;
          classroom_name: string;
          topic_title: string;
          finished_at: string | null;
          report_created_at: string;
        }>(
          ports.db,
          `SELECT a.id, a.classroom_id, c.name AS classroom_name, t.title AS topic_title, a.finished_at, r.created_at AS report_created_at
           FROM activity_participants p
           JOIN activities a ON a.id = p.activity_id
           JOIN classrooms c ON c.id = a.classroom_id
           JOIN topics t ON t.id = a.topic_id
           JOIN reports r ON r.activity_id = a.id
           WHERE p.user_id = $uid AND a.mode = 'live' AND r.status IN ('partial', 'ready')
             AND ($at IS NULL OR (r.created_at, a.id) < ($at, $after))
             AND EXISTS (SELECT 1 FROM json_each(CASE
                        WHEN json_valid(r.student_reports)
                          AND json_type(r.student_reports, '$.v') = 'integer'
                          AND json_extract(r.student_reports, '$.v') = 1
                        THEN json_extract(r.student_reports, '$.data')
                        WHEN json_valid(r.student_reports) THEN r.student_reports
                      END)
                         WHERE key = p.id)
           GROUP BY a.id ORDER BY r.created_at DESC, a.id DESC LIMIT $limit`,
          { uid: user.id, at, after, limit },
        ),
      query,
      (row) => [row.report_created_at, row.id],
      (row) => ({
        activityId: row.id,
        classroomId: row.classroom_id,
        classroomName: row.classroom_name,
        topicTitle: row.topic_title,
        finishedAt: row.finished_at,
      }),
    );
  });

  const report = implementer.activity.report.handler(async ({ input }) => {
    context.resHeaders?.set("Cache-Control", "no-store");
    const activityId = (input as { id: string }).id;
    const user = userOf(context);
    if (!user) {
      await activityAccessOfContext(context, ports, activityId);
      fail(403, "forbidden");
    }
    const { activity, classroom } = await activityOf(ports.db, activityId);
    const isTeacher = classroom.teacher_id === user.id;
    if (!isTeacher && activity.mode === "test") fail(403, "forbidden");
    const owned = isTeacher
      ? []
      : await all<{ id: string }>(
          ports.db,
          "SELECT id FROM activity_participants WHERE activity_id = $aid AND user_id = $uid ORDER BY joined_at, id",
          { aid: activity.id, uid: user.id },
        );
    if (!isTeacher && !owned.length) await classroomAccess(ports.db, classroom.id, user);
    const row = await one<{
      status: string;
      started_at: string | null;
      teacher_report: string | null;
      student_reports: string | null;
    }>(ports.db, "SELECT status, started_at, teacher_report, student_reports FROM reports WHERE activity_id = $id", {
      id: activity.id,
    });
    if (!row || row.status === "pending") return { status: "pending" };
    if (row.status === "generating") {
      return row.started_at ? { status: "generating", startedAt: row.started_at } : { status: "pending" };
    }
    if (row.status === "failed") return { status: "failed", error: { code: "generation_failed" } };
    const topic = await topicOf(ports.db, activity.topic_id);
    const reportContext = { topicTitle: topic.title, engagementVisibility: engagementVisibilityOf(activity) };
    const teacher = storedReport(row.teacher_report, StoredTeacherReportCodec);
    const students = storedReport(row.student_reports, StoredStudentReportsCodec);
    if (isTeacher) {
      if (teacher === undefined || students === undefined) {
        return { status: "failed", error: { code: "corrupted_report" } };
      }
      const participantRows = await all<{ id: string; kind: ParticipantKindValue }>(
        ports.db,
        "SELECT id, kind FROM activity_participants WHERE activity_id = $aid",
        { aid: activity.id },
      );
      const participantKinds = new Map<string, ParticipantKindValue>(
        participantRows.map((entry) => [entry.id, entry.kind]),
      );
      const teacherReport = toApiTeacherReport(teacher, students, { ...reportContext, participantKinds });
      if (row.status !== "partial" && teacherReport.classReport !== null) {
        return { status: "ready", report: teacherReport };
      }
      return { status: "partial", report: teacherReport, missing: ["class_report"] };
    }
    if (!students) return { status: "failed", error: { code: "corrupted_report" } };
    const own = owned.find(({ id }) => students[id] !== undefined);
    if (!own) fail(404, "not_found");
    return { status: "ready", report: toApiStudentReport(own.id, students, reportContext) };
  });

  return {
    info: info as ReturnType<I["activity"]["info"]["handler"]>,
    live: live as ReturnType<I["activity"]["live"]["handler"]>,
    slots: slots as ReturnType<I["activity"]["slots"]["handler"]>,
    createSlots: createSlots as ReturnType<I["activity"]["createSlots"]["handler"]>,
    finish: finish as ReturnType<I["activity"]["finish"]["handler"]>,
    setEngagementVisibility: setEngagementVisibility as ReturnType<I["activity"]["setEngagementVisibility"]["handler"]>,
    report: report as ReturnType<I["activity"]["report"]["handler"]>,
    mine: mine as ReturnType<I["reports"]["mine"]["handler"]>,
  };
}
