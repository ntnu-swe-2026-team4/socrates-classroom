import { fail, nowIso, one, run, startParticipantSession, uniqueViolationColumns } from "@socrates/lib";
import { enforceIpLimitByHeader } from "@socrates/lib/http";
import { headersCookieSink } from "@socrates/lib/session";
import { publishClassroom } from "../classroom-events";
import { classroomInteractionAllowedSql, requireClassroomInteraction } from "../services/classroom-bans";
import {
  createGuestParticipant,
  ensureParticipant,
  localizedTopicOf,
  participantOf,
  type ClassroomRow,
  type MemberRow,
} from "../services/members";
import { heldParticipantOf, translationContextOf, userOf, type ClassroomImplementer } from "./ports";

export function registerJoin(implementer: ClassroomImplementer) {
  const info = implementer.join.info.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    await enforceIpLimitByHeader(ports.rateLimiter, context.connectingIp, "join-code", 60);
    const classroom = await one<ClassroomRow>(ports.db, "SELECT * FROM classrooms WHERE join_code = $code", {
      code: input.code,
    });
    if (!classroom?.current_activity_id) fail(404, "join_code_invalid");
    const activity = await one<{ topic_id: string }>(ports.db, "SELECT topic_id FROM activities WHERE id = $id", {
      id: classroom.current_activity_id,
    });
    if (!activity) fail(404, "join_code_invalid");
    const topic = await localizedTopicOf(translationContextOf(context), activity.topic_id);
    return { code: classroom.join_code, classroomName: classroom.name, topic };
  });

  const join = implementer.join.join.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const sink = headersCookieSink(context.resHeaders);
    if (input.tosAccepted !== true) fail(422, "tos_required");
    await enforceIpLimitByHeader(ports.rateLimiter, context.connectingIp, "join", 30);
    const classroom = await one<ClassroomRow>(ports.db, "SELECT * FROM classrooms WHERE join_code = $code", {
      code: input.code,
    });
    if (!classroom?.current_activity_id) fail(404, "join_code_invalid");
    const activityId = classroom.current_activity_id;
    const activity = await one<{ finished_at: string | null }>(
      ports.db,
      "SELECT finished_at FROM activities WHERE id = $id",
      { id: activityId },
    );
    const finished = Boolean(activity?.finished_at);
    const user = userOf(context);

    if (user) {
      await requireClassroomInteraction(ports.db, classroom.id, user.id);
      const existing = await one<MemberRow>(
        ports.db,
        "SELECT * FROM members WHERE classroom_id = $cid AND user_id = $uid",
        { cid: classroom.id, uid: user.id },
      );
      if (!existing) {
        if (finished) fail(409, "activity_finished");
        const clash = await one<{ user_id: string }>(
          ports.db,
          "SELECT user_id FROM members WHERE classroom_id = $cid AND name = $name",
          { cid: classroom.id, name: user.name },
        );
        if (clash) fail(409, "name_taken");
        try {
          const added = await run(
            ports.db,
            `INSERT INTO members (classroom_id, user_id, name, tos_accepted_at, joined_at)
             SELECT $cid, $uid, $name, $at, $at WHERE ${classroomInteractionAllowedSql("$cid", "$uid")}`,
            { cid: classroom.id, uid: user.id, name: user.name, at: nowIso() },
          );
          if (!added.meta.changes) fail(403, "classroom_banned");
        } catch (error) {
          const taken = uniqueViolationColumns(error).some(
            ([table, column]) => table === "members" && column === "name",
          );
          if (taken) fail(409, "name_taken");
          throw error;
        }
        await publishClassroom({ ClassroomEvents: ports.classroomEvents }, classroom.id, "members");
      }
      const participant = finished ? null : await ensureParticipant(ports.db, activityId, user, nowIso());
      return participant === null
        ? { kind: "classroom_only" as const, user, activityId }
        : { kind: "member" as const, user, activityId, participantId: participant.id };
    }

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

    if (finished) fail(409, "activity_finished");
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
