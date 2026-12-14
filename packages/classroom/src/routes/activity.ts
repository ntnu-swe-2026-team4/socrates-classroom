import { Hono } from "hono";
import { z } from "zod";
import type { ActivityInfo, ActivitySlot, EngagementVisibility, ParticipantKindValue } from "@socrates/contract";
import {
  ACTIVITY_SLOT_MAX,
  ActivitySlotCreateInputSchema,
  ClassroomPageQuerySchema,
  EngagementVisibilitySchema,
  StoredStudentReportsCodec,
  StoredTeacherReportCodec,
} from "@socrates/contract";
import { all, one, run } from "@socrates/lib";
import {
  enforceIpLimit,
  fail,
  guardUser,
  langOf,
  newId,
  nowIso,
  requireUser,
  sessionUserOf,
  uniqueViolationColumns,
  validateJson,
  validateQuery,
} from "@socrates/lib";
import type { AppEnv } from "../env";
import type { ClassroomEnv } from "../env";
import {
  ACTIVITY_TOPIC_COLUMNS,
  ACTIVITY_TOPIC_JOINS,
  type ActivityRow,
  type ActivityTopicRow,
  activityTopicFields,
  activityTopicTitle,
  activityAccess,
  activityAccessOf,
  activityOf,
  classroomAccess,
  ensureParticipant,
  participantOf,
  localizedTopicOf,
  topicOf,
} from "../services/members";
import { topicTranslationsFor } from "../services/topic-translation-jobs";
import { publishClassroom } from "../classroom-events";
import { startReport, retryReport } from "../report-launch";
import { fetchPage } from "@socrates/lib";
import { activityLiveSnapshot, backfillTargets } from "../services/activity-live";
import { insertSlots, slotNames } from "../services/activity-slots";
import { concludedAtOf, storedTranscriptsOf, unprojectedOf } from "../services/chat-transcripts";
import { toApiStudentReport, toApiTeacherReport } from "../report-mapper";

const LIVE_BACKFILL_PER_POLL = 8;
const LIVE_BACKFILL_BUCKET_MS = 5_000;

const SLOT_NAME: Record<"zh" | "en" | "es", string> = { zh: "測試", en: "Test", es: "Prueba" };
const ActivityQuerySchema = z.object({ participantId: z.string().optional() });

const REPORT_RETRY_AFTER_SECONDS = "4";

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

interface SlotRow {
  id: string;
  display_name: string;
}

async function slotStats(env: ClassroomEnv, activityId: string, slot: SlotRow): Promise<ActivitySlot> {
  try {
    const [transcripts, concludedAt] = await Promise.all([
      storedTranscriptsOf(env.DB, activityId, [slot.id]),
      concludedAtOf(env.DB, activityId, slot.id),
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

async function slotsPayload(
  env: ClassroomEnv,
  executionCtx: { waitUntil(promise: Promise<unknown>): void },
  activityId: string,
) {
  const rows = await all<SlotRow>(
    env.DB,
    `SELECT id, display_name FROM activity_participants
     WHERE activity_id = $aid AND kind = 'teacher'
     ORDER BY joined_at, id`,
    { aid: activityId },
  );
  const ids = rows.map((row) => row.id);
  const missing = await unprojectedOf(env.DB, activityId, ids);
  if (missing.length) {
    executionCtx.waitUntil(
      Promise.allSettled(missing.map((id) => env.Chat.getByName(`${activityId}:${id}`).projectAll())),
    );
  }
  const slots = await Promise.all(rows.map((row) => slotStats(env, activityId, row)));
  return { activityId, mode: "test" as const, maxSlots: ACTIVITY_SLOT_MAX, slots };
}

export function activityRoutes() {
  return new Hono<AppEnv>()
    .get("/activities/:id", validateQuery(ActivityQuerySchema), async (c) => {
      const requested = c.req.valid("query").participantId;
      const { activity, classroom, participant, member, isTeacher, user } = await activityAccessOf(
        c,
        c.req.param("id"),
      );
      let self =
        isTeacher || activity.finished_at || !user
          ? participant
          : (participant ??
            (await ensureParticipant(c.env.DB, activity.id, { id: user.id, name: member?.name ?? user.id }, nowIso())));
      if (isTeacher && requested) {
        const slot = activity.mode === "test" ? await participantOf(c.env.DB, activity.id, requested) : null;
        if (slot?.kind !== "teacher" || slot.user_id !== user?.id) fail(403, "forbidden");
        self = slot;
      }
      const topic = await localizedTopicOf(c, activity.topic_id);
      const info = {
        id: activity.id,
        classroomId: classroom.id,
        classroomName: classroom.name,
        participantId: self?.id ?? null,
        participantKind: self?.kind ?? null,
        mode: activity.mode,
        topic,
      };
      const payload: ActivityInfo =
        activity.finished_at === null
          ? { ...info, status: "active", finishedAt: null }
          : { ...info, status: "finished", finishedAt: activity.finished_at };
      return c.json(payload);
    })
    .get("/activities/:id/live", async (c) => {
      const user = requireUser(c);
      const { activity, classroom } = await activityOf(c.env.DB, c.req.param("id"));
      if (classroom.teacher_id !== user.id) fail(403, "forbidden");
      if (activity.mode !== "live") fail(409, "conflict");
      const snapshot = await activityLiveSnapshot(c.env.DB, activity.id);
      if (!snapshot) fail(404, "not_found");
      const selected = backfillTargets(
        snapshot.reproject,
        Math.floor(Date.now() / LIVE_BACKFILL_BUCKET_MS),
        LIVE_BACKFILL_PER_POLL,
      );
      if (selected.length) {
        c.executionCtx.waitUntil(
          Promise.allSettled(selected.map((id) => c.env.Chat.getByName(`${activity.id}:${id}`).projectAll())),
        );
      }
      return c.json(snapshot.live);
    })
    .get("/activities/:id/slots", async (c) => {
      const user = requireUser(c);
      const { activity, classroom } = await activityAccess(c.env.DB, c.req.param("id"), {
        user,
        participant: null,
      });
      if (classroom.teacher_id !== user.id) fail(403, "forbidden");
      if (activity.mode !== "test") fail(409, "conflict");
      return c.json(await slotsPayload(c.env, c.executionCtx, activity.id));
    })
    .post("/activities/:id/slots", guardUser(), validateJson(ActivitySlotCreateInputSchema), async (c) => {
      const user = requireUser(c);
      const input = c.req.valid("json");
      const { activity, classroom } = await activityAccess(c.env.DB, c.req.param("id"), {
        user,
        participant: null,
      });
      if (classroom.teacher_id !== user.id) fail(403, "forbidden");
      if (activity.mode !== "test") fail(409, "conflict");
      if (activity.finished_at) fail(409, "activity_finished");
      const existing = await one<{ n: number }>(
        c.env.DB,
        "SELECT COUNT(*) AS n FROM activity_participants WHERE activity_id = $aid AND kind = 'teacher'",
        { aid: activity.id },
      );
      const taken = existing?.n ?? 0;
      if (taken + input.count > ACTIVITY_SLOT_MAX) fail(409, "conflict");
      const used = new Set(
        (
          await all<{ display_name: string }>(
            c.env.DB,
            "SELECT display_name FROM activity_participants WHERE activity_id = $aid",
            { aid: activity.id },
          )
        ).map((row) => row.display_name),
      );
      const names = slotNames(SLOT_NAME[langOf(c)], taken, used, input.count);
      let inserted: boolean;
      try {
        inserted = await insertSlots(c.env.DB, {
          activityId: activity.id,
          userId: user.id,
          ids: names.map(() => newId("p_")),
          names,
          taken,
          at: nowIso(),
        });
      } catch (error) {
        const stolen = uniqueViolationColumns(error).some(
          ([table, column]) => table === "activity_participants" && column === "display_name",
        );
        if (stolen) fail(409, "name_taken");
        throw error;
      }
      if (!inserted) fail(409, "conflict");
      return c.json(await slotsPayload(c.env, c.executionCtx, activity.id), 201);
    })
    .post("/activities/:id/finish", async (c) => {
      await enforceIpLimit(c, "activity-finish", 6);
      const user = requireUser(c);
      const { activity, classroom } = await activityAccess(c.env.DB, c.req.param("id"), {
        user,
        participant: null,
      });
      if (classroom.teacher_id !== user.id) fail(403, "forbidden");
      const teacherAxes = activity.report_axes === "teacher" ? (await topicOf(c.env.DB, activity.topic_id)).axes : null;
      const finished = await run(
        c.env.DB,
        "UPDATE activities SET finished_at = $at WHERE id = $id AND finished_at IS NULL",
        {
          id: activity.id,
          at: nowIso(),
        },
      );
      if (finished.meta.changes && activity.mode === "live") await publishClassroom(c.env, classroom.id, "activities");
      const result = await startReport(c.env, {
        activityId: activity.id,
        ...(teacherAxes ? { axes: { count: teacherAxes.length, teacher: teacherAxes } } : {}),
      });
      return c.json(
        { status: result },
        202,
        result === "started"
          ? { Location: `/api/activities/${activity.id}/report`, "Retry-After": REPORT_RETRY_AFTER_SECONDS }
          : {},
      );
    })
    .post("/activities/:id/report/retry", async (c) => {
      await enforceIpLimit(c, "report-retry", 6);
      const user = requireUser(c);
      const { activity, classroom } = await activityAccess(c.env.DB, c.req.param("id"), {
        user,
        participant: null,
      });
      if (classroom.teacher_id !== user.id) fail(403, "forbidden");
      if (!activity.finished_at) fail(409, "conflict");
      const teacherAxes = activity.report_axes === "teacher" ? (await topicOf(c.env.DB, activity.topic_id)).axes : null;
      const result = await retryReport(c.env, {
        activityId: activity.id,
        ...(teacherAxes ? { axes: { count: teacherAxes.length, teacher: teacherAxes } } : {}),
      });
      return c.json(
        { status: result },
        result === "started" ? 202 : 200,
        result === "started"
          ? { Location: `/api/activities/${activity.id}/report`, "Retry-After": REPORT_RETRY_AFTER_SECONDS }
          : {},
      );
    })
    .put("/activities/:id/engagement-visibility", guardUser(), validateJson(EngagementVisibilitySchema), async (c) => {
      const user = requireUser(c);
      const visibility = c.req.valid("json");
      const { activity, classroom } = await activityAccess(c.env.DB, c.req.param("id"), {
        user,
        participant: null,
      });
      if (classroom.teacher_id !== user.id) fail(403, "forbidden");
      await run(
        c.env.DB,
        "UPDATE activities SET engagement_to_class = $cls, engagement_to_student = $stu WHERE id = $id",
        { id: activity.id, cls: visibility.classReport ? 1 : 0, stu: visibility.student ? 1 : 0 },
      );
      const payload: EngagementVisibility = visibility;
      return c.json(payload);
    })
    .get("/me/reports", guardUser(), validateQuery(ClassroomPageQuerySchema), async (c) => {
      const user = requireUser(c);
      const translations = topicTranslationsFor(c);
      const page = await fetchPage(
        (limit, at, after) =>
          all<
            ActivityTopicRow & {
              id: string;
              classroom_id: string;
              classroom_name: string;
              topic_id: string;
              finished_at: string | null;
              report_created_at: string;
            }
          >(
            c.env.DB,
            `SELECT a.id, a.classroom_id, c.name AS classroom_name, a.topic_id, ${ACTIVITY_TOPIC_COLUMNS}, a.finished_at, r.created_at AS report_created_at
             FROM activity_participants p
             JOIN activities a ON a.id = p.activity_id
             JOIN classrooms c ON c.id = a.classroom_id
             JOIN topics t ON t.id = a.topic_id
             ${ACTIVITY_TOPIC_JOINS}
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
            { uid: user.id, lang: translations.lang, at, after, limit },
          ),
        c.req.valid("query"),
        (row) => [row.report_created_at, row.id],
        (row) => ({
          activityId: row.id,
          classroomId: row.classroom_id,
          classroomName: row.classroom_name,
          ...activityTopicFields(row, row.topic_id, translations),
          finishedAt: row.finished_at,
        }),
      );
      await translations.start();
      return c.json(page);
    })
    .get("/activities/:id/report", async (c) => {
      c.header("Cache-Control", "no-store");
      const activityId = c.req.param("id");
      const user = sessionUserOf(c);
      if (!user) {
        await activityAccessOf(c, activityId);
        fail(403, "forbidden");
      }
      const { activity, classroom } = await activityOf(c.env.DB, activityId);
      const isTeacher = classroom.teacher_id === user.id;
      if (!isTeacher && activity.mode === "test") fail(403, "forbidden");
      const owned = isTeacher
        ? []
        : await all<{ id: string }>(
            c.env.DB,
            "SELECT id FROM activity_participants WHERE activity_id = $aid AND user_id = $uid ORDER BY joined_at, id",
            { aid: activity.id, uid: user.id },
          );
      if (!isTeacher && !owned.length) await classroomAccess(c.env.DB, classroom.id, user);
      const row = await one<{
        status: string;
        started_at: string | null;
        failure_code: string | null;
        teacher_report: string | null;
        student_reports: string | null;
      }>(
        c.env.DB,
        "SELECT status, started_at, failure_code, teacher_report, student_reports FROM reports WHERE activity_id = $id",
        { id: activity.id },
      );
      if (!row || row.status === "pending") return c.json({ status: "pending" });
      if (row.status === "generating") {
        return row.started_at
          ? c.json({ status: "generating", startedAt: row.started_at })
          : c.json({ status: "pending" });
      }
      if (row.status === "failed") {
        return c.json({
          status: "failed",
          error: { code: row.failure_code === "generation_timeout" ? "generation_timeout" : "generation_failed" },
        });
      }
      const context = async () => ({
        ...(await activityTopicTitle(c, activity.topic_id)),
        engagementVisibility: engagementVisibilityOf(activity),
      });
      const teacher = storedReport(row.teacher_report, StoredTeacherReportCodec);
      const students = storedReport(row.student_reports, StoredStudentReportsCodec);
      if (isTeacher) {
        if (teacher === undefined || students === undefined) {
          return c.json({ status: "failed", error: { code: "corrupted_report" } });
        }
        const participantRows = await all<{ id: string; kind: ParticipantKindValue }>(
          c.env.DB,
          "SELECT id, kind FROM activity_participants WHERE activity_id = $aid",
          { aid: activity.id },
        );
        const participantKinds = new Map<string, ParticipantKindValue>(
          participantRows.map((entry) => [entry.id, entry.kind]),
        );
        const report = toApiTeacherReport(teacher, students, { ...(await context()), participantKinds });
        if (row.status !== "partial" && report.classReport !== null) {
          return c.json({ status: "ready" as const, report });
        }
        return c.json({ status: "partial" as const, report, missing: ["class_report"] });
      }
      if (!students) return c.json({ status: "failed" as const, error: { code: "corrupted_report" as const } });
      const own = owned.find(({ id }) => students[id] !== undefined);
      if (!own) fail(404, "not_found");
      return c.json({ status: "ready" as const, report: toApiStudentReport(own.id, students, await context()) });
    });
}
