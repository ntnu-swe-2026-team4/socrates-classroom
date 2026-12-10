import { Hono } from "hono";
import { getCookie } from "hono/cookie";
import { InviteJoinInputSchema, type InviteInfo, type InviteJoined } from "@socrates/contract";
import { one } from "@socrates/lib";
import { PARTICIPANT_COOKIE, contextCookieSink, lookupParticipant, startParticipantSession } from "@socrates/lib";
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
import {
  enforceIpLimit,
  fail,
  langOf,
  newId,
  nowIso,
  rateLimit,
  requireUser,
  sessionUserOf,
  validateJson,
} from "@socrates/lib";
import type { AppEnv } from "../env";

async function activeInvite(db: D1Database, activityId: string): Promise<InviteRow | null> {
  return await one<InviteRow>(
    db,
    `SELECT * FROM activity_invites
     WHERE activity_id = $aid AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > $at)
     ORDER BY created_at DESC LIMIT 1`,
    { aid: activityId, at: nowIso() },
  );
}

export function inviteRoutes() {
  return new Hono<AppEnv>()
    .post("/activities/:id/invites", async (c) => {
      const user = requireUser(c);
      const { activity, classroom } = await activityAccess(c.env.DB, c.req.param("id"), {
        user,
        participant: null,
      });
      if (classroom.teacher_id !== user.id) fail(403, "forbidden");
      if (activity.mode === "test") fail(409, "conflict");
      if (activity.finished_at) fail(409, "activity_finished");

      let invite = await activeInvite(c.env.DB, activity.id);
      if (!invite) {
        const token = newId();
        await one(
          c.env.DB,
          `INSERT INTO activity_invites (token, activity_id, created_by, created_at)
           VALUES ($token, $aid, $uid, $at)
           ON CONFLICT DO NOTHING RETURNING token`,
          { token, aid: activity.id, uid: user.id, at: nowIso() },
        );
        invite = await activeInvite(c.env.DB, activity.id);
        if (!invite) fail(500, "internal_error");
      }
      const base = c.env.PUBLIC_BASE_URL?.replace(/\/$/, "") ?? "";
      return c.json({
        token: invite.token,
        activityId: activity.id,
        url: `${base}/join/a/${invite.token}`,
        createdAt: invite.created_at,
        expiresAt: invite.expires_at,
      });
    })
    .get("/invites/:token", async (c) => {
      await enforceIpLimit(c, "invite-preview", 60);
      const { invite, activity, classroom } = await resolveInvite(c.env.DB, c.req.param("token"));
      const info = {
        token: invite.token,
        activityId: activity.id,
        classroomName: classroom.name,
        topic: await topicOf(c.env.DB, activity.topic_id, langOf(c)),
      };
      const payload: InviteInfo =
        activity.finished_at === null
          ? { ...info, status: "active", finishedAt: null }
          : { ...info, status: "finished", finishedAt: activity.finished_at };
      return c.json(payload);
    })
    .post("/invites/:token/join", rateLimit("invite-join", 30), validateJson(InviteJoinInputSchema), async (c) => {
      const input = c.req.valid("json");
      if (input.tosAccepted !== true) fail(422, "tos_required");
      const { activity } = await resolveInvite(c.env.DB, c.req.param("token"));
      if (activity.finished_at) fail(409, "activity_finished");

      const user = sessionUserOf(c);
      const held = await lookupParticipant({ env: c.env }, getCookie(c, PARTICIPANT_COOKIE));
      if (held?.activityId === activity.id) {
        const existing = await participantOf(c.env.DB, activity.id, held.participantId);
        if (existing && existing.user_id === (user?.id ?? null)) {
          await startParticipantSession(c, contextCookieSink(c), activity.id, existing.id);
          const payload: InviteJoined = {
            activityId: activity.id,
            participantId: existing.id,
            displayName: existing.display_name,
            kind: displayKindOf(existing.kind),
          };
          return c.json(payload);
        }
      }

      const at = nowIso();
      if (user) {
        const member = await one<MemberRow>(
          c.env.DB,
          "SELECT * FROM members WHERE classroom_id = $cid AND user_id = $uid",
          { cid: activity.classroom_id, uid: user.id },
        );
        const participant = await ensureParticipant(c.env.DB, activity.id, user, at, member ? "member" : "guest");
        await startParticipantSession(c, contextCookieSink(c), activity.id, participant.id);
        const payload: InviteJoined = {
          activityId: activity.id,
          participantId: participant.id,
          displayName: participant.display_name,
          kind: displayKindOf(participant.kind),
        };
        return c.json(payload);
      }

      const name = input.name?.trim();
      if (!name) fail(422, "validation");
      const participant = await createGuestParticipant(c.env.DB, activity.id, name, at);
      await startParticipantSession(c, contextCookieSink(c), activity.id, participant.id);
      const payload: InviteJoined = {
        activityId: activity.id,
        participantId: participant.id,
        displayName: participant.display_name,
        kind: "guest",
      };
      return c.json(payload);
    });
}
