import {
  all,
  type Db,
  classroomById,
  classroomByJoinCode,
  fail,
  nowIso,
  one,
  run,
  startSession,
  uniqueViolationColumns,
} from "@socrates/lib";
import { anonymousUserOf, createAnonymousAccount } from "@socrates/lib/anonymous";
import { headersCookieSink } from "@socrates/lib/session";
import type { User } from "@socrates/contract";
import { publishClassroom } from "../classroom-events";
import { activityByJoinCode } from "../services/join-code";
import { ensureParticipant, localizedTopicOf } from "../services/members";
import {
  translationContextOf,
  userOf,
  type ClassroomContext,
  type ClassroomImplementer,
  type ClassroomPorts,
} from "./ports";

interface JoinActivityRow {
  id: string;
  topic_id: string;
  finished_at: string | null;
}

const ACTIVE_LIVE_SQL = `SELECT id, topic_id, finished_at FROM activities
  WHERE classroom_id = $cid AND mode = 'live' AND finished_at IS NULL
  ORDER BY created_at, id`;

const LATEST_LIVE_SQL = `SELECT id, topic_id, finished_at FROM activities
  WHERE classroom_id = $cid AND mode = 'live'
  ORDER BY created_at DESC, id DESC LIMIT 1`;

async function joinActivities(db: Db, classroomId: string): Promise<JoinActivityRow[]> {
  const active = await all<JoinActivityRow>(db, ACTIVE_LIVE_SQL, { cid: classroomId });
  if (active.length > 0) return active;
  const latest = await one<JoinActivityRow>(db, LATEST_LIVE_SQL, { cid: classroomId });
  return latest ? [latest] : [];
}

async function explicitActivity(db: Db, classroomId: string, activityId: string): Promise<JoinActivityRow> {
  const explicit = await one<JoinActivityRow>(
    db,
    "SELECT id, topic_id, finished_at FROM activities WHERE classroom_id = $cid AND id = $id AND mode = 'live'",
    { cid: classroomId, id: activityId },
  );
  if (!explicit) fail(404, "not_found");
  return explicit;
}

async function enrollClassroomMember(ports: ClassroomPorts, classroomId: string, user: User): Promise<void> {
  try {
    const inserted = await run(
      ports.db,
      `INSERT INTO members (classroom_id, user_id, name, tos_accepted_at, joined_at)
       VALUES ($cid, $uid, $name, $at, $at) ON CONFLICT (classroom_id, user_id) DO NOTHING`,
      { cid: classroomId, uid: user.id, name: user.name, at: nowIso() },
    );
    if (inserted.meta.changes > 0) {
      await publishClassroom({ ClassroomEvents: ports.classroomEvents }, classroomId, "members");
    }
  } catch (error) {
    const taken = uniqueViolationColumns(error).some(([table, column]) => table === "members" && column === "name");
    if (taken) fail(409, "name_taken");
    throw error;
  }
}

type ParticipantSink = ReturnType<typeof headersCookieSink>;

async function joinAsAnonymous(
  ports: ClassroomPorts,
  context: ClassroomContext,
  sink: ParticipantSink,
  activity: JoinActivityRow,
  rawName: string | undefined,
) {
  if (activity.finished_at) fail(409, "activity_finished");
  const name = rawName?.trim();
  if (!name) fail(422, "validation");
  const account = await createAnonymousAccount(ports.db, { name, lang: context.lang });
  const anonymous = anonymousUserOf(account);
  try {
    const participant = await ensureParticipant(ports.db, activity.id, anonymous, nowIso(), "guest");
    const started = await startSession(
      ports.db,
      { env: { AUTH_SECRET: ports.authSecret, ENVIRONMENT: ports.environment }, req: { url: context.url } },
      sink,
      anonymous,
    );
    if (started.kind === "user_missing") fail(500, "internal_error");
    return { kind: "guest" as const, activityId: activity.id, participantId: participant.id };
  } catch (error) {
    await run(ports.db, "DELETE FROM users WHERE id = $id AND is_anonymous = 1", { id: account.id }).catch(() => null);
    throw error;
  }
}

async function joinAsAnonymousUser(ports: ClassroomPorts, activity: JoinActivityRow, user: User) {
  if (activity.finished_at) fail(409, "activity_finished");
  const participant = await ensureParticipant(ports.db, activity.id, user, nowIso(), "guest");
  return { kind: "guest" as const, activityId: activity.id, participantId: participant.id };
}

export function registerJoin(implementer: ClassroomImplementer) {
  const info = implementer.join.info.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const activity = await activityByJoinCode(ports.db, input.code);
    if (activity) {
      if (activity.finished_at) fail(409, "activity_finished");
      const classroom = await classroomById(ports.db, activity.classroom_id);
      if (!classroom) fail(404, "join_code_invalid");
      const topic = await localizedTopicOf(translationContextOf(context), activity.topic_id);
      return {
        scope: "activity" as const,
        code: activity.join_code,
        classroomName: classroom.name,
        activity: { activityId: activity.id, topic },
      };
    }
    const classroom = await classroomByJoinCode(ports.db, input.code);
    if (!classroom) fail(404, "join_code_invalid");
    const chosen = await joinActivities(ports.db, classroom.id);
    const activities = await Promise.all(
      chosen.map(async (row) => ({
        activityId: row.id,
        topic: await localizedTopicOf(translationContextOf(context), row.topic_id),
      })),
    );
    return {
      scope: "classroom" as const,
      code: classroom.join_code,
      classroomName: classroom.name,
      activities,
    };
  });

  const join = implementer.join.join.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const sink = headersCookieSink(context.resHeaders);
    if (input.tosAccepted !== true) fail(422, "tos_required");
    const user = userOf(context);
    const activityTarget = await activityByJoinCode(ports.db, input.code);
    if (activityTarget) {
      if (activityTarget.finished_at) fail(409, "activity_finished");
      if (input.activityId !== undefined && input.activityId !== activityTarget.id) fail(404, "not_found");
      const classroom = await classroomById(ports.db, activityTarget.classroom_id);
      if (!classroom) fail(404, "join_code_invalid");
      if (user?.id === classroom.teacher_id) {
        return { kind: "teacher" as const, user, activityId: activityTarget.id, classroomId: classroom.id };
      }
      if (user?.isAnonymous) {
        return await joinAsAnonymousUser(ports, activityTarget, user);
      }
      if (user) {
        await enrollClassroomMember(ports, classroom.id, user);
        const participant = await ensureParticipant(ports.db, activityTarget.id, user, nowIso());
        return { kind: "member" as const, user, activityId: activityTarget.id, participantId: participant.id };
      }
      return await joinAsAnonymous(
        ports,
        context,
        sink,
        { id: activityTarget.id, topic_id: activityTarget.topic_id, finished_at: null },
        input.name,
      );
    }
    const classroom = await classroomByJoinCode(ports.db, input.code);
    if (!classroom) fail(404, "join_code_invalid");
    const explicit =
      input.activityId === undefined ? null : await explicitActivity(ports.db, classroom.id, input.activityId);
    const active = await all<JoinActivityRow>(ports.db, ACTIVE_LIVE_SQL, { cid: classroom.id });
    const single = active.length === 1 ? active[0] : undefined;

    if (user) {
      if (user.id === classroom.teacher_id) {
        const chosen =
          explicit ??
          single ??
          active[0] ??
          (await one<JoinActivityRow>(ports.db, LATEST_LIVE_SQL, { cid: classroom.id })) ??
          undefined;
        return chosen
          ? { kind: "teacher" as const, user, activityId: chosen.id, classroomId: classroom.id }
          : { kind: "classroom_only" as const, user, classroomId: classroom.id, activityId: null };
      }
      if (user.isAnonymous) {
        if (active.length > 1 && !explicit) fail(422, "validation");
        const chosen =
          explicit ?? single ?? (await one<JoinActivityRow>(ports.db, LATEST_LIVE_SQL, { cid: classroom.id }));
        if (!chosen) fail(401, "unauthorized");
        if (chosen.finished_at) return { kind: "classroom_only" as const, user, activityId: chosen.id };
        return await joinAsAnonymousUser(ports, chosen, user);
      }
      await enrollClassroomMember(ports, classroom.id, user);
      const chosen = explicit ?? single;
      if (chosen) {
        if (chosen.finished_at) return { kind: "classroom_only" as const, user, activityId: chosen.id };
        const participant = await ensureParticipant(ports.db, chosen.id, user, nowIso());
        return { kind: "member" as const, user, activityId: chosen.id, participantId: participant.id };
      }
      if (active.length > 1)
        return { kind: "classroom_only" as const, user, classroomId: classroom.id, activityId: null };
      const latest = await one<JoinActivityRow>(ports.db, LATEST_LIVE_SQL, { cid: classroom.id });
      if (latest) return { kind: "classroom_only" as const, user, activityId: latest.id };
      return { kind: "classroom_only" as const, user, classroomId: classroom.id, activityId: null };
    }

    let activity: JoinActivityRow;
    if (explicit) {
      activity = explicit;
    } else if (active.length === 1 && single) {
      activity = single;
    } else if (active.length > 1) {
      fail(422, "validation");
    } else {
      const latest = await one<JoinActivityRow>(ports.db, LATEST_LIVE_SQL, { cid: classroom.id });
      if (!latest) fail(401, "unauthorized");
      activity = latest;
    }
    return await joinAsAnonymous(ports, context, sink, activity, input.name);
  });

  return { info, join };
}
