import { JoinInputSchema } from "@socrates/contract";
import { fail, nowIso, one, run, startParticipantSession, uniqueViolationColumns } from "@socrates/lib";
import { headersCookieSink } from "@socrates/lib/session";
import { enforceIpLimitByHeader } from "@socrates/lib/http";
import type { RestContext } from "@socrates/contract/orpc";
import { publishClassroom } from "../classroom-events";
import {
  createGuestParticipant,
  ensureParticipant,
  participantOf,
  topicOf,
  type ClassroomRow,
  type MemberRow,
} from "../services/members";
import type { ClassroomPorts } from "./ports";
import { heldParticipantOf, userOf } from "./ports";

type ClassroomUser = NonNullable<ReturnType<typeof userOf>>;

/** Structural surface of the classroom implementer this module needs. */
interface JoinImplementer {
  join: {
    info: { handler(h: (options: { input: unknown }) => unknown): unknown };
    join: { handler(h: (options: { input: unknown }) => unknown): unknown };
  };
}

export function registerJoin<I extends JoinImplementer>(implementer: I, ports: ClassroomPorts, context: RestContext) {
  const sink = context.resHeaders ? headersCookieSink(context.resHeaders) : undefined;

  const info = implementer.join.info.handler(async ({ input }) => {
    await enforceIpLimitByHeader(ports.rateLimiter, context.connectingIp, "join-code", 60);
    const { code } = input as { code: string };
    const classroom = await one<ClassroomRow>(ports.db, "SELECT * FROM classrooms WHERE join_code = $code", { code });
    if (!classroom?.current_activity_id) fail(404, "join_code_invalid");
    const activity = await one<{ topic_id: string }>(ports.db, "SELECT topic_id FROM activities WHERE id = $id", {
      id: classroom.current_activity_id,
    });
    if (!activity) fail(404, "join_code_invalid");
    const topic = await topicOf(ports.db, activity.topic_id, context.lang);
    return { code: classroom.join_code, classroomName: classroom.name, topic };
  });

  const join = implementer.join.join.handler(async ({ input }) => {
    const parsed = JoinInputSchema.parse(input);
    if (parsed.tosAccepted !== true) fail(422, "tos_required");
    await enforceIpLimitByHeader(ports.rateLimiter, context.connectingIp, "join", 30);
    const classroom = await one<ClassroomRow>(ports.db, "SELECT * FROM classrooms WHERE join_code = $code", {
      code: parsed.code,
    });
    if (!classroom?.current_activity_id) fail(404, "join_code_invalid");
    const activityId = classroom.current_activity_id;
    const activity = await one<{ finished_at: string | null }>(
      ports.db,
      "SELECT finished_at FROM activities WHERE id = $id",
      { id: activityId },
    );
    const finished = Boolean(activity?.finished_at);
    const user: ClassroomUser | null = userOf(context);

    if (user) {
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
          await run(
            ports.db,
            "INSERT INTO members (classroom_id, user_id, name, tos_accepted_at, joined_at) VALUES ($cid, $uid, $name, $at, $at)",
            { cid: classroom.id, uid: user.id, name: user.name, at: nowIso() },
          );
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
        ? { kind: "classroom_only", user, activityId }
        : { kind: "member", user, activityId, participantId: participant.id };
    }

    const held = await heldParticipantOf(context, ports);
    if (held?.activityId === activityId) {
      const participant = await participantOf(ports.db, activityId, held.participantId);
      if (participant && participant.user_id === null) {
        if (!sink) fail(500, "internal_error");
        await startParticipantSession(
          { env: { AUTH_SECRET: ports.authSecret, ENVIRONMENT: ports.environment }, req: { url: context.url } },
          sink,
          activityId,
          participant.id,
        );
        return { kind: "guest", activityId, participantId: participant.id };
      }
    }

    if (finished) fail(409, "activity_finished");
    const name = parsed.name?.trim();
    if (!name) fail(422, "validation");
    const participant = await createGuestParticipant(ports.db, activityId, name, nowIso());
    if (!sink) fail(500, "internal_error");
    await startParticipantSession(
      { env: { AUTH_SECRET: ports.authSecret, ENVIRONMENT: ports.environment }, req: { url: context.url } },
      sink,
      activityId,
      participant.id,
    );
    return { kind: "guest", activityId, participantId: participant.id };
  });

  return {
    info: info as ReturnType<I["join"]["info"]["handler"]>,
    join: join as ReturnType<I["join"]["join"]["handler"]>,
  };
}
