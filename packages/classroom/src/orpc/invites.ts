import { fail, memberOfClassroom, newId, nowIso, one, run, startSession } from "@socrates/lib";
import { anonymousUserOf, createAnonymousAccount } from "@socrates/lib/anonymous";
import type { Db } from "@socrates/lib/d1";
import { headersCookieSink } from "@socrates/lib/session";
import {
  activityAccess,
  displayKindOf,
  ensureParticipant,
  localizedTopicOf,
  resolveInvite,
  type InviteRow,
} from "../services/members";
import { requireUserOf, translationContextOf, userOf, type ClassroomImplementer } from "./ports";

async function activeInvite(db: Db, activityId: string): Promise<InviteRow | null> {
  return await one<InviteRow>(
    db,
    `SELECT * FROM activity_invites
     WHERE activity_id = $aid AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > $at)
     ORDER BY created_at DESC LIMIT 1`,
    { aid: activityId, at: nowIso() },
  );
}

export function registerInvites(implementer: ClassroomImplementer) {
  const create = implementer.invites.create.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const baseUrl = ports.publicBaseUrl?.replace(/\/$/, "") ?? "";
    const user = requireUserOf(context);
    const { activity, classroom } = await activityAccess(ports.db, input.id, { user });
    if (classroom.teacher_id !== user.id) fail(403, "forbidden");
    if (activity.mode === "test") fail(409, "conflict");
    if (activity.finished_at) fail(409, "activity_finished");

    let invite = await activeInvite(ports.db, activity.id);
    if (!invite) {
      const token = newId();
      await one(
        ports.db,
        `INSERT INTO activity_invites (token, activity_id, created_by, created_at)
         VALUES ($token, $aid, $uid, $at)
         ON CONFLICT DO NOTHING RETURNING token`,
        { token, aid: activity.id, uid: user.id, at: nowIso() },
      );
      invite = await activeInvite(ports.db, activity.id);
      if (!invite) fail(500, "internal_error");
    }
    return {
      token: invite.token,
      activityId: activity.id,
      url: `${baseUrl}/join/a/${invite.token}`,
      createdAt: invite.created_at,
      expiresAt: invite.expires_at,
    };
  });

  const preview = implementer.invites.preview.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const { invite, activity, classroom } = await resolveInvite(ports.db, input.token);
    const base = {
      token: invite.token,
      activityId: activity.id,
      classroomName: classroom.name,
      topic: await localizedTopicOf(translationContextOf(context), activity.topic_id),
    };
    return activity.finished_at === null
      ? { ...base, status: "active" as const, finishedAt: null }
      : { ...base, status: "finished" as const, finishedAt: activity.finished_at };
  });

  const join = implementer.invites.join.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const sink = headersCookieSink(context.resHeaders);
    const { token, ...parsed } = input;
    if (parsed.tosAccepted !== true) fail(422, "tos_required");
    const { activity, classroom } = await resolveInvite(ports.db, token);
    if (activity.finished_at) fail(409, "activity_finished");

    const existingUser = userOf(context);
    if (existingUser && classroom.teacher_id === existingUser.id) {
      return { kind: "teacher" as const, activityId: activity.id, classroomId: classroom.id };
    }
    const scope = {
      env: { AUTH_SECRET: ports.authSecret, ENVIRONMENT: ports.environment },
      req: { url: context.url },
    };
    const at = nowIso();
    if (!existingUser) {
      const name = parsed.name?.trim();
      if (!name) fail(422, "validation");
      const account = await createAnonymousAccount(ports.db, { name, lang: context.lang });
      const anonymous = anonymousUserOf(account);
      try {
        const participant = await ensureParticipant(ports.db, activity.id, anonymous, at, "guest");
        if ((await startSession(ports.db, scope, sink, anonymous)).kind === "user_missing") {
          fail(500, "internal_error");
        }
        return {
          activityId: activity.id,
          participantId: participant.id,
          displayName: participant.display_name,
          kind: displayKindOf(participant.kind),
        };
      } catch (error) {
        await run(ports.db, "DELETE FROM users WHERE id = $id AND is_anonymous = 1", { id: account.id }).catch(
          () => null,
        );
        throw error;
      }
    }

    const member = existingUser.isAnonymous
      ? null
      : await memberOfClassroom(ports.db, activity.classroom_id, existingUser.id);
    const participant = await ensureParticipant(ports.db, activity.id, existingUser, at, member ? "member" : "guest");
    return {
      activityId: activity.id,
      participantId: participant.id,
      displayName: participant.display_name,
      kind: displayKindOf(participant.kind),
    };
  });

  return { create, preview, join };
}
