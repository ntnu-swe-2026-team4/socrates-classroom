import {
  ACTIVITY_SLOT_MAX,
  type ActivitySlot,
  type EngagementVisibility,
  type Lang,
  type ParticipantKindValue,
} from "@socrates/contract";
import { all, fail, fetchPage, newId, nowIso, one, run, uniqueViolationColumns } from "@socrates/lib";
import { publishClassroom } from "../classroom-events";
import { retryReport, startReport } from "../report-launch";
import { toApiStudentReport, toApiTeacherReport } from "../report-mapper";
import { reclaimExpiredLaunch, storedReportsOf } from "../report-store";
import {
  activityLiveSnapshot,
  activitySelfStatusOf,
  backfillTargets,
  byokQuotaOf,
  byokQuotaRows,
} from "../services/activity-live";
import { systemHealthOf } from "@socrates/gateway/gateway/health";
import { insertSlots, slotNames } from "../services/activity-slots";
import { concludedAtOf, storedTranscriptsOf, unprojectedOf } from "../services/chat-transcripts";
import {
  ACTIVITY_TOPIC_COLUMNS,
  ACTIVITY_TOPIC_JOINS,
  activityAccess,
  activityOf,
  activityTopicFields,
  activityTopicTitle,
  axesFromJson,
  classroomAccess,
  ensureParticipant,
  localizedTopicOf,
  participantOf,
  type ActivityAccess,
  type ActivityRow,
  type ActivityTopicRow,
  type ParticipantRow,
} from "../services/members";
import { topicTranslationsFor } from "../services/topic-translation-jobs";
import {
  activityAccessOfContext,
  requireUserOf,
  translationContextOf,
  userOf,
  type ClassroomContext,
  type ClassroomImplementer,
  type ClassroomPorts,
} from "./ports";

const LIVE_BACKFILL_PER_POLL = 8;
const LIVE_BACKFILL_BUCKET_MS = 5_000;
const REPORT_RETRY_AFTER_SECONDS = "4";

const SLOT_NAME: Record<Lang, string> = {
  zh: "測試",
  en: "Test",
  es: "Prueba",
  ja: "テスト",
  de: "Test",
  fr: "Test",
  pt: "Teste",
  ko: "테스트",
  th: "ทดสอบ",
};

interface SlotRow {
  id: string;
  display_name: string;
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

async function slotsPayload(context: ClassroomContext, activityId: string) {
  const ports = context.classroomPorts;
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

async function selfParticipantOf(ports: ClassroomPorts, access: ActivityAccess): Promise<ParticipantRow | null> {
  const { activity, participant, member, isTeacher, user } = access;
  if (isTeacher || activity.finished_at || !user) return participant;
  return (
    participant ??
    (await ensureParticipant(ports.db, activity.id, { id: user.id, name: member?.name ?? user.id }, nowIso()))
  );
}

export function registerActivity(implementer: ClassroomImplementer) {
  const info = implementer.activity.info.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const { id, participantId: requested } = input;
    const access = await activityAccessOfContext(context, id);
    const { activity, classroom, isTeacher, user } = access;
    let self = await selfParticipantOf(ports, access);
    if (isTeacher && requested) {
      const slot = activity.mode === "test" ? await participantOf(ports.db, activity.id, requested) : null;
      if (slot?.kind !== "teacher" || slot.user_id !== user?.id) fail(403, "forbidden");
      self = slot;
    }
    const topic = await localizedTopicOf(translationContextOf(context), activity.topic_id);
    const baseUrl = ports.publicBaseUrl?.replace(/\/$/, "") ?? "";
    const joinCode = isTeacher && activity.mode === "live" && activity.finished_at === null ? activity.join_code : null;
    const base = {
      id: activity.id,
      classroomId: classroom.id,
      classroomName: classroom.name,
      participantId: self?.id ?? null,
      participantKind: self?.kind ?? null,
      mode: activity.mode,
      joinCode,
      joinUrl: joinCode === null ? null : `${baseUrl}/join/${joinCode}`,
      idleTimeoutMinutes: activity.idle_timeout_minutes,
      topic,
    };
    return activity.finished_at === null
      ? { ...base, status: "active" as const, finishedAt: null }
      : { ...base, status: "finished" as const, finishedAt: activity.finished_at };
  });

  const selfStatus = implementer.activity.selfStatus.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const access = await activityAccessOfContext(context, input.id);
    const self = await selfParticipantOf(ports, access);
    if (!self) fail(404, "not_found");
    const snapshot = await activityLiveSnapshot(ports.db, access.activity.id);
    if (!snapshot) fail(404, "not_found");
    if (snapshot.reproject.includes(self.id) && context.waitUntil) {
      context.waitUntil(Promise.allSettled([ports.chat.getByName(`${access.activity.id}:${self.id}`).projectAll()]));
    }
    const status = activitySelfStatusOf(snapshot, self.id);
    if (!status) fail(404, "not_found");
    return status;
  });

  const live = implementer.activity.live.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const user = requireUserOf(context);
    const { activity, classroom } = await activityOf(ports.db, input.id);
    if (classroom.teacher_id !== user.id) fail(403, "forbidden");
    if (activity.mode !== "live") fail(409, "conflict");
    const [snapshot, systemHealth, byokQuota] = await Promise.all([
      activityLiveSnapshot(ports.db, activity.id),
      systemHealthOf(ports.llm.RoutingLedger ?? null, classroom.teacher_id),
      byokQuotaRows(ports.db, classroom.teacher_id).then(byokQuotaOf),
    ]);
    if (!snapshot) fail(404, "not_found");
    const selected = backfillTargets(
      snapshot.reproject,
      Math.floor(Date.now() / LIVE_BACKFILL_BUCKET_MS),
      LIVE_BACKFILL_PER_POLL,
    );
    if (selected.length && context.waitUntil) {
      context.waitUntil(
        Promise.allSettled(selected.map((id) => ports.chat.getByName(`${activity.id}:${id}`).projectAll())),
      );
    }
    const baseUrl = ports.publicBaseUrl?.replace(/\/$/, "") ?? "";
    const joinCode = snapshot.live.status === "active" ? activity.join_code : null;
    const joinFields = { joinCode, joinUrl: joinCode === null ? null : `${baseUrl}/join/${joinCode}` };
    return snapshot.live.status === "active"
      ? { ...snapshot.live, ...joinFields, status: "active" as const, finishedAt: null, systemHealth, byokQuota }
      : {
          ...snapshot.live,
          ...joinFields,
          status: "finished" as const,
          finishedAt: snapshot.live.finishedAt,
          systemHealth,
          byokQuota,
        };
  });

  const slots = implementer.activity.slots.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const user = requireUserOf(context);
    const { activity, classroom } = await activityAccess(ports.db, input.id, { user });
    if (classroom.teacher_id !== user.id) fail(403, "forbidden");
    if (activity.mode !== "test") fail(409, "conflict");
    return slotsPayload(context, activity.id);
  });
  const createSlots = implementer.activity.createSlots.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const user = requireUserOf(context);
    const { id, count } = input;
    const { activity, classroom } = await activityAccess(ports.db, id, { user });
    if (classroom.teacher_id !== user.id) fail(403, "forbidden");
    if (activity.mode !== "test") fail(409, "conflict");
    if (activity.finished_at) fail(409, "activity_finished");
    const existing = await one<{ n: number }>(
      ports.db,
      "SELECT COUNT(*) AS n FROM activity_participants WHERE activity_id = $aid AND kind = 'teacher'",
      { aid: activity.id },
    );
    const taken = existing?.n ?? 0;
    if (taken + count > ACTIVITY_SLOT_MAX) fail(409, "conflict");
    const used = new Set(
      (
        await all<{ display_name: string }>(
          ports.db,
          "SELECT display_name FROM activity_participants WHERE activity_id = $aid",
          { aid: activity.id },
        )
      ).map((row) => row.display_name),
    );
    const names = slotNames(SLOT_NAME[context.lang], taken, used, count);
    let inserted: boolean;
    try {
      inserted = await insertSlots(ports.db, {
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
    return slotsPayload(context, activity.id);
  });

  const finish = implementer.activity.finish.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const user = requireUserOf(context);
    const { activity, classroom } = await activityAccess(ports.db, input.id, { user });
    if (classroom.teacher_id !== user.id) fail(403, "forbidden");
    const teacherAxes = activity.report_axes === "teacher" ? axesFromJson(activity.topic_axes) : null;
    const finished = await run(
      ports.db,
      "UPDATE activities SET finished_at = $at WHERE id = $id AND finished_at IS NULL",
      { id: activity.id, at: nowIso() },
    );
    if (finished.meta.changes) {
      await publishClassroom({ ClassroomEvents: ports.classroomEvents }, classroom.id, "activities");
    }
    const result = await startReport(ports.llm, {
      activityId: activity.id,
      ...(teacherAxes ? { axes: { count: teacherAxes.length, teacher: teacherAxes } } : {}),
    });
    if (result === "started") {
      context.resHeaders.set("Location", `/api/activities/${activity.id}/report`);
      context.resHeaders.set("Retry-After", REPORT_RETRY_AFTER_SECONDS);
    }
    return { status: 202 as const, body: { status: result } };
  });

  const retry = implementer.activity.retry.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const user = requireUserOf(context);
    const { activity, classroom } = await activityAccess(ports.db, input.id, { user });
    if (classroom.teacher_id !== user.id) fail(403, "forbidden");
    if (!activity.finished_at) fail(409, "conflict");
    const teacherAxes = activity.report_axes === "teacher" ? axesFromJson(activity.topic_axes) : null;
    const result = await retryReport(ports.llm, {
      activityId: activity.id,
      ...(teacherAxes ? { axes: { count: teacherAxes.length, teacher: teacherAxes } } : {}),
    });
    if (result === "started") {
      context.resHeaders.set("Location", `/api/activities/${activity.id}/report`);
      context.resHeaders.set("Retry-After", REPORT_RETRY_AFTER_SECONDS);
    }
    return { status: 202 as const, body: { status: result } };
  });

  const setEngagementVisibility = implementer.activity.setEngagementVisibility.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const user = requireUserOf(context);
    const { id, ...visibility } = input;
    const { activity, classroom } = await activityAccess(ports.db, id, { user });
    if (classroom.teacher_id !== user.id) fail(403, "forbidden");
    await run(
      ports.db,
      "UPDATE activities SET engagement_to_class = $cls, engagement_to_student = $stu WHERE id = $id",
      { id: activity.id, cls: visibility.classReport ? 1 : 0, stu: visibility.student ? 1 : 0 },
    );
    return visibility;
  });

  const setIdleTimeout = implementer.activity.setIdleTimeout.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const user = requireUserOf(context);
    const { id, idleTimeoutMinutes } = input;
    const { activity, classroom } = await activityAccess(ports.db, id, { user });
    if (classroom.teacher_id !== user.id) fail(403, "forbidden");
    if (activity.finished_at) fail(409, "activity_finished");
    await run(ports.db, "UPDATE activities SET idle_timeout_minutes = $minutes WHERE id = $id", {
      id: activity.id,
      minutes: idleTimeoutMinutes,
    });
    await publishClassroom({ ClassroomEvents: ports.classroomEvents }, classroom.id, "activities");
    return { idleTimeoutMinutes };
  });

  const mine = implementer.reports.mine.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const user = requireUserOf(context);
    const translations = topicTranslationsFor(translationContextOf(context));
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
          ports.db,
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
      input,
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
    return page;
  });

  const report = implementer.activity.report.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    context.resHeaders.set("Cache-Control", "no-store");
    const activityId = input.id;
    const user = userOf(context);
    if (!user) {
      await activityAccessOfContext(context, activityId);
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
      run_episode: number;
      updated_at: string;
      started_at: string | null;
      failure_code: string | null;
      progress: number;
      teacher_report: string | null;
      student_reports: string | null;
    }>(
      ports.db,
      "SELECT status, run_episode, updated_at, started_at, failure_code, progress, teacher_report, student_reports FROM reports WHERE activity_id = $id",
      { id: activity.id },
    );
    if (!row || row.status === "pending") {
      if (await reclaimExpiredLaunch(ports.db, activity, row, nowIso())) {
        return { status: "failed" as const, error: { code: "generation_failed" as const } };
      }
      return { status: "pending" as const };
    }
    if (row.status === "generating") {
      return row.started_at
        ? { status: "generating" as const, startedAt: row.started_at, progress: row.progress }
        : { status: "pending" as const };
    }
    if (row.status === "failed") {
      return {
        status: "failed" as const,
        error: {
          code:
            row.failure_code === "generation_timeout"
              ? ("generation_timeout" as const)
              : ("generation_failed" as const),
        },
      };
    }
    const topic = await activityTopicTitle(translationContextOf(context), activity.topic_id);
    const reportContext = { ...topic, engagementVisibility: engagementVisibilityOf(activity) };
    const { teacher, students } = storedReportsOf(row);
    if (isTeacher) {
      if (teacher === undefined || students === undefined) {
        return { status: "failed" as const, error: { code: "corrupted_report" as const } };
      }
      const participantRows = await all<{ id: string; kind: ParticipantKindValue }>(
        ports.db,
        "SELECT id, kind FROM activity_participants WHERE activity_id = $aid",
        { aid: activity.id },
      );
      const participantKinds = new Map<string, ParticipantKindValue>(
        participantRows.map((entry) => [entry.id, entry.kind]),
      );
      const transcripts = await storedTranscriptsOf(ports.db, activityId, Object.keys(students));
      const teacherReport = toApiTeacherReport(teacher, students, { ...reportContext, participantKinds, transcripts });
      if (row.status !== "partial" && teacherReport.classReport !== null) {
        return { status: "ready" as const, report: { ...teacherReport, classReport: teacherReport.classReport } };
      }
      return {
        status: "partial" as const,
        report: { ...teacherReport, classReport: null },
        missing: ["class_report" as const],
      };
    }
    if (!students) return { status: "failed" as const, error: { code: "corrupted_report" as const } };
    const own = owned.find(({ id }) => students[id] !== undefined);
    if (!own) fail(404, "not_found");
    const transcripts = await storedTranscriptsOf(ports.db, activityId, [own.id]);
    return {
      status: "ready" as const,
      report: toApiStudentReport(own.id, students, { ...reportContext, transcripts }),
    };
  });

  return {
    info,
    selfStatus,
    live,
    slots,
    createSlots,
    finish,
    retry,
    setEngagementVisibility,
    setIdleTimeout,
    report,
    mine,
  };
}
