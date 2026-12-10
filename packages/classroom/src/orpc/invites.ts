import { InviteJoinInputSchema, type ActivityInvite, type InviteInfo, type InviteJoined } from "@socrates/contract";
import { fail, newId, nowIso, one, startParticipantSession } from "@socrates/lib";
import { headersCookieSink } from "@socrates/lib/session";
import { enforceIpLimitByHeader } from "@socrates/lib/http";
import type { RestContext } from "@socrates/contract/orpc";
import {
  activityAccess,
  createGuestParticipant,
  displayKindOf,
  ensureParticipant,
  participantOf,
  resolveInvite,
  topicOf,
  type InviteRow,
  type MemberRow,
} from "../services/members";
import type { ClassroomPorts } from "./ports";
import { heldParticipantOf, userOf, requireUserOf } from "./ports";
import { z } from "zod";

type ClassroomUser = NonNullable<ReturnType<typeof userOf>>;

async function activeInvite(db: import("@socrates/lib/d1").Db, activityId: string): Promise<InviteRow | null> {
  return await one<InviteRow>(
    db,
    `SELECT * FROM activity_invites
     WHERE activity_id = $aid AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > $at)
     ORDER BY created_at DESC LIMIT 1`,
    { aid: activityId, at: nowIso() },
  );
}

/** Structural surface of the classroom implementer this module needs. */
interface InvitesImplementer {
  invites: {
    create: { handler(h: (options: { input: unknown }) => unknown): unknown };
    preview: { handler(h: (options: { input: unknown }) => unknown): unknown };
    join: { handler(h: (options: { input: unknown }) => unknown): unknown };
  };
}

export function registerInvites<I extends InvitesImplementer>(
  implementer: I,
  ports: ClassroomPorts,
  context: RestContext,
) {
  const baseUrl = ports.publicBaseUrl?.replace(/\/$/, "") ?? "";
  const sink = context.resHeaders ? headersCookieSink(context.resHeaders) : undefined;

  const create = implementer.invites.create.handler(async ({ input }): Promise<ActivityInvite> => {
    const user = requireUserOf(context);
    const { id } = input as { id: string };
    const { activity, classroom } = await activityAccess(ports.db, id, { user, participant: null });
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

  const preview = implementer.invites.preview.handler(async ({ input }): Promise<InviteInfo> => {
    await enforceIpLimitByHeader(ports.rateLimiter, context.connectingIp, "invite-preview", 60);
    const { token } = input as { token: string };
    const { invite, activity, classroom } = await resolveInvite(ports.db, token);
    const base = {
      token: invite.token,
      activityId: activity.id,
      classroomName: classroom.name,
      topic: await topicOf(ports.db, activity.topic_id, context.lang),
    };
    return activity.finished_at === null
      ? { ...base, status: "active", finishedAt: null }
      : { ...base, status: "finished", finishedAt: activity.finished_at };
  });

  const join = implementer.invites.join.handler(async ({ input }): Promise<InviteJoined> => {
    const { token, ...parsed } = InviteJoinInputSchema.extend({ token: z.string() }).parse(input);
    if (parsed.tosAccepted !== true) fail(422, "tos_required");
    await enforceIpLimitByHeader(ports.rateLimiter, context.connectingIp, "invite-join", 30);
    const { activity } = await resolveInvite(ports.db, token);
    if (activity.finished_at) fail(409, "activity_finished");

    const user: ClassroomUser | null = userOf(context);
    const held = await heldParticipantOf(context, ports);
    if (held?.activityId === activity.id) {
      const existing = await participantOf(ports.db, activity.id, held.participantId);
      if (existing && existing.user_id === (user?.id ?? null)) {
        if (!sink) fail(500, "internal_error");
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
      if (!sink) fail(500, "internal_error");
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
    if (!sink) fail(500, "internal_error");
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
      kind: "guest",
    };
  });

  return {
    create: create as ReturnType<I["invites"]["create"]["handler"]>,
    preview: preview as ReturnType<I["invites"]["preview"]["handler"]>,
    join: join as ReturnType<I["invites"]["join"]["handler"]>,
  };
}
