import { fail, newId, nowIso, one, startParticipantSession } from "@socrates/lib";
import type { Db } from "@socrates/lib/d1";
import { enforceIpLimitByHeader } from "@socrates/lib/http";
import { headersCookieSink } from "@socrates/lib/session";
import { requireClassroomInteraction } from "../services/classroom-bans";
import {
  activityAccess,
  createGuestParticipant,
  displayKindOf,
  ensureParticipant,
  localizedTopicOf,
  participantOf,
  resolveInvite,
  type InviteRow,
  type MemberRow,
} from "../services/members";
import { heldParticipantOf, requireUserOf, translationContextOf, userOf, type ClassroomImplementer } from "./ports";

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
    const { activity, classroom } = await activityAccess(ports.db, input.id, { user, participant: null });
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
    await enforceIpLimitByHeader(ports.rateLimiter, context.connectingIp, "invite-preview", 60);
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
    await enforceIpLimitByHeader(ports.rateLimiter, context.connectingIp, "invite-join", 30);
    const { activity } = await resolveInvite(ports.db, token);
    if (activity.finished_at) fail(409, "activity_finished");

    const user = userOf(context);
    if (user) await requireClassroomInteraction(ports.db, activity.classroom_id, user.id);
    const held = await heldParticipantOf(context);
    if (held?.activityId === activity.id) {
      const existing = await participantOf(ports.db, activity.id, held.participantId);
      if (existing && existing.user_id === (user?.id ?? null)) {
        await startParticipantSession(
          { env: { AUTH_SECRET: ports.authSecret, ENVIRONMENT: ports.environment }, req: { url: context.url } },
          sink,
          activity.id,
          existing.id,
        );
        return {
          activityId: activity.id,
          participantId: existing.id,
          displayName: existing.display_name,
          kind: displayKindOf(existing.kind),
        };
      }
    }

    const at = nowIso();
    if (user) {
      const member = await one<MemberRow>(
        ports.db,
        "SELECT * FROM members WHERE classroom_id = $cid AND user_id = $uid",
        { cid: activity.classroom_id, uid: user.id },
      );
      const participant = await ensureParticipant(ports.db, activity.id, user, at, member ? "member" : "guest");
      await startParticipantSession(
        { env: { AUTH_SECRET: ports.authSecret, ENVIRONMENT: ports.environment }, req: { url: context.url } },
        sink,
        activity.id,
        participant.id,
      );
      return {
        activityId: activity.id,
        participantId: participant.id,
        displayName: participant.display_name,
        kind: displayKindOf(participant.kind),
      };
    }

    const name = parsed.name?.trim();
    if (!name) fail(422, "validation");
    const participant = await createGuestParticipant(ports.db, activity.id, name, at);
    await startParticipantSession(
      { env: { AUTH_SECRET: ports.authSecret, ENVIRONMENT: ports.environment }, req: { url: context.url } },
      sink,
      activity.id,
      participant.id,
    );
    return {
      activityId: activity.id,
      participantId: participant.id,
      displayName: participant.display_name,
      kind: "guest" as const,
    };
  });

  return { create, preview, join };
}
