import {
  classroomByJoinCode,
  fail,
  memberOfClassroom,
  nowIso,
  one,
  run,
  startParticipantSession,
  uniqueViolationColumns,
  type Db,
} from "@socrates/lib";
import { headersCookieSink } from "@socrates/lib/session";
import { publishClassroom } from "../classroom-events";
import { createGuestParticipant, ensureParticipant, localizedTopicOf, participantOf } from "../services/members";
import { heldParticipantOf, translationContextOf, userOf, type ClassroomImplementer } from "./ports";

async function classroomForJoin(db: Db, code: string) {
  const classroom = await classroomByJoinCode(db, code);
  if (!classroom) fail(404, "join_code_invalid");
  const id = classroom.current_activity_id;
  if (id === null) return { classroom, activity: null };
  const row = await one<{ topic_id: string; finished_at: string | null }>(
    db,
    "SELECT topic_id, finished_at FROM activities WHERE id = $id AND classroom_id = $cid AND mode = 'live'",
    { id, cid: classroom.id },
  );
  if (!row) fail(404, "join_code_invalid");
  return { classroom, activity: { id, topicId: row.topic_id, finished: row.finished_at !== null } };
}

export function registerJoin(implementer: ClassroomImplementer) {
  const info = implementer.join.info.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const { classroom, activity } = await classroomForJoin(ports.db, input.code);
    const topic = activity ? await localizedTopicOf(translationContextOf(context), activity.topicId) : null;
    return { code: classroom.join_code, classroomName: classroom.name, topic };
  });

  const join = implementer.join.join.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const sink = headersCookieSink(context.resHeaders);
    if (input.tosAccepted !== true) fail(422, "tos_required");
    const { classroom, activity } = await classroomForJoin(ports.db, input.code);
    const user = userOf(context);

    if (user) {
      if (user.id === classroom.teacher_id) {
        return activity
          ? { kind: "teacher" as const, user, activityId: activity.id, classroomId: classroom.id }
          : { kind: "classroom_only" as const, user, classroomId: classroom.id, activityId: null };
      }
      const existing = await memberOfClassroom(ports.db, classroom.id, user.id);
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
