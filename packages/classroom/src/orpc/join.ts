import { all, fail, nowIso, one, run, startParticipantSession, uniqueViolationColumns } from "@socrates/lib";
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

async function selectJoinActivity(
  db: Parameters<typeof all>[0],
  classroomId: string,
  activityId: string | undefined,
  allowAmbiguous = false,
): Promise<JoinActivityRow> {
  if (activityId !== undefined) {
    const explicit = await one<JoinActivityRow>(
      db,
      "SELECT id, topic_id, finished_at FROM activities WHERE classroom_id = $cid AND id = $id AND mode = 'live'",
      { cid: classroomId, id: activityId },
    );
    if (!explicit) fail(404, "not_found");
    return explicit;
  }
  const active = await all<JoinActivityRow>(db, ACTIVE_LIVE_SQL, { cid: classroomId });
  if (active.length > 1 && !allowAmbiguous) fail(422, "validation");
  if (active[0] !== undefined) return active[0];
  const latest = await one<JoinActivityRow>(db, LATEST_LIVE_SQL, { cid: classroomId });
  if (!latest) fail(404, "join_code_invalid");
  return latest;
}

export function registerJoin(implementer: ClassroomImplementer) {
  const info = implementer.join.info.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const classroom = await one<ClassroomRow>(ports.db, "SELECT * FROM classrooms WHERE join_code = $code", {
      code: input.code,
    });
    if (!classroom) fail(404, "join_code_invalid");
    const active = await all<JoinActivityRow>(ports.db, ACTIVE_LIVE_SQL, { cid: classroom.id });
    const chosen =
      active.length > 0
        ? active
        : await all<JoinActivityRow>(
            ports.db,
            "SELECT id, topic_id, finished_at FROM activities WHERE classroom_id = $cid AND mode = 'live' ORDER BY created_at DESC, id DESC LIMIT 1",
            { cid: classroom.id },
          );
    if (chosen.length === 0) fail(404, "join_code_invalid");
    const activities = await Promise.all(
      chosen.map(async (row) => ({
        activityId: row.id,
        topic: await localizedTopicOf(translationContextOf(context), row.topic_id),
      })),
    );
    return { code: classroom.join_code, classroomName: classroom.name, activities };
  });

  const join = implementer.join.join.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const sink = headersCookieSink(context.resHeaders);
    if (input.tosAccepted !== true) fail(422, "tos_required");
    const classroom = await one<ClassroomRow>(ports.db, "SELECT * FROM classrooms WHERE join_code = $code", {
      code: input.code,
    });
    if (!classroom) fail(404, "join_code_invalid");
    const user = userOf(context);
    const activity = await selectJoinActivity(
      ports.db,
      classroom.id,
      input.activityId,
      user?.id === classroom.teacher_id,
    );
    const activityId = activity.id;
    const finished = Boolean(activity.finished_at);

    if (user) {
      if (classroom.teacher_id === user.id) {
        return { kind: "teacher" as const, user, activityId, classroomId: classroom.id };
      }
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
