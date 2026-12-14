import { fail, nowIso, one, run, startParticipantSession, uniqueViolationColumns, type Db } from "@socrates/lib";
import { enforceIpLimitByHeader } from "@socrates/lib/http";
import { headersCookieSink } from "@socrates/lib/session";
import { publishClassroom } from "../classroom-events";
import {
  createGuestParticipant,
  ensureParticipant,
  localizedTopicOf,
  participantOf,
  type ClassroomRow,
  type MemberRow,
} from "../services/members";
import { heldParticipantOf, translationContextOf, userOf, type ClassroomImplementer } from "./ports";

async function classroomForJoin(db: Db, code: string) {
  const room = await one<ClassroomRow & { topic_id: string | null; finished_at: string | null }>(
    db,
    `SELECT c.id, c.name, c.teacher_id, c.join_code, c.current_activity_id, a.topic_id, a.finished_at
       FROM classrooms c
       LEFT JOIN activities a ON a.id = c.current_activity_id AND a.classroom_id = c.id AND a.mode = 'live'
       WHERE c.join_code = $code`,
    { code },
  );
  if (!room) fail(404, "join_code_invalid");
  if (room.current_activity_id === null) return { classroom: room, activity: null };
  if (room.topic_id === null) fail(404, "join_code_invalid");
  return {
    classroom: room,
    activity: { id: room.current_activity_id, topicId: room.topic_id, finished: room.finished_at !== null },
  };
}

export function registerJoin(implementer: ClassroomImplementer) {
  const info = implementer.join.info.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    await enforceIpLimitByHeader(ports.rateLimiter, context.connectingIp, "join-code", 60);
    const { classroom, activity } = await classroomForJoin(ports.db, input.code);
    const topic = activity ? await localizedTopicOf(translationContextOf(context), activity.topicId) : null;
    return { code: classroom.join_code, classroomName: classroom.name, topic };
  });

  const join = implementer.join.join.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const sink = headersCookieSink(context.resHeaders);
    if (input.tosAccepted !== true) fail(422, "tos_required");
    await enforceIpLimitByHeader(ports.rateLimiter, context.connectingIp, "join", 30);
    const { classroom, activity } = await classroomForJoin(ports.db, input.code);
    const user = userOf(context);

    if (user) {
      if (!activity && user.id === classroom.teacher_id) {
        return { kind: "classroom_only" as const, user, classroomId: classroom.id, activityId: null };
      }
      const existing = await one<MemberRow>(
        ports.db,
        "SELECT * FROM members WHERE classroom_id = $cid AND user_id = $uid",
        { cid: classroom.id, uid: user.id },
      );
      if (!existing) {
        if (activity?.finished) fail(409, "activity_finished");
        try {
          const inserted = await run(
            ports.db,
            `INSERT INTO members (classroom_id, user_id, name, tos_accepted_at, joined_at)
             VALUES ($cid, $uid, $name, $at, $at) ON CONFLICT (classroom_id, user_id) DO NOTHING`,
            { cid: classroom.id, uid: user.id, name: user.name, at: nowIso() },
          );
          if (inserted.meta.changes > 0) {
            await publishClassroom({ ClassroomEvents: ports.classroomEvents }, classroom.id, "members");
          }
        } catch (error) {
          const taken = uniqueViolationColumns(error).some(
            ([table, column]) => table === "members" && column === "name",
          );
          if (taken) fail(409, "name_taken");
          throw error;
        }
      }
      if (!activity) return { kind: "classroom_only" as const, user, classroomId: classroom.id, activityId: null };
      if (activity.finished) return { kind: "classroom_only" as const, user, activityId: activity.id };
      const participant = await ensureParticipant(ports.db, activity.id, user, nowIso());
      return { kind: "member" as const, user, activityId: activity.id, participantId: participant.id };
    }

    if (!activity) fail(401, "unauthorized");
    const activityId = activity.id;
    const held = await heldParticipantOf(context);
    if (held?.activityId === activityId) {
      const participant = await participantOf(ports.db, activityId, held.participantId);
      if (participant && participant.user_id === null) {
        await startParticipantSession(
          { env: { AUTH_SECRET: ports.authSecret, ENVIRONMENT: ports.environment }, req: { url: context.url } },
          sink,
          activityId,
          participant.id,
        );
        return { kind: "guest" as const, activityId, participantId: participant.id };
      }
    }

    if (activity.finished) fail(409, "activity_finished");
    const name = input.name?.trim();
    if (!name) fail(422, "validation");
    const participant = await createGuestParticipant(ports.db, activityId, name, nowIso());
    await startParticipantSession(
      { env: { AUTH_SECRET: ports.authSecret, ENVIRONMENT: ports.environment }, req: { url: context.url } },
      sink,
      activityId,
      participant.id,
    );
    return { kind: "guest" as const, activityId, participantId: participant.id };
  });

  return { info, join };
}
