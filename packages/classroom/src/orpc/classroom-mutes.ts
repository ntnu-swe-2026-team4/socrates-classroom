import { enforceUserLimitById } from "@socrates/lib/http";
import { classroomBanHistory, createClassroomBan, revokeClassroomBan } from "../services/classroom-bans";
import {
  activityRestriction,
  classroomMuteHistory,
  classroomMuteTargets,
  createClassroomMute,
  requireMuteManager,
  revokeClassroomMute,
} from "../services/classroom-mutes";
import { reportParticipant } from "../services/moderation-history";
import { requireUserOf, type ClassroomImplementer } from "./ports";

export function registerClassroomMutes(implementer: ClassroomImplementer) {
  const list = implementer.mutes.list.handler(async ({ input, context }) => {
    const user = requireUserOf(context);
    await requireMuteManager(context.classroomPorts.db, input.id, user);
    return await classroomMuteHistory(context.classroomPorts.db, input.id, input.before);
  });

  const targets = implementer.mutes.targets.handler(async ({ input, context }) => {
    const user = requireUserOf(context);
    const classroomName = await requireMuteManager(context.classroomPorts.db, input.id, user);
    const items = await classroomMuteTargets(context.classroomPorts.db, input.id);
    return { classroomName, items };
  });

  const create = implementer.mutes.create.handler(async ({ input, context }) => {
    const user = requireUserOf(context);
    const { id, userId, reason, expiresAt } = input;
    await requireMuteManager(context.classroomPorts.db, id, user);
    return await createClassroomMute(context.classroomPorts.db, id, user.id, { userId, reason, expiresAt });
  });

  const revoke = implementer.mutes.revoke.handler(async ({ input, context }) => {
    const user = requireUserOf(context);
    await requireMuteManager(context.classroomPorts.db, input.id, user);
    return await revokeClassroomMute(context.classroomPorts.db, input.id, input.muteId, user.id);
  });

  const listBans = implementer.bans.list.handler(async ({ input, context }) => {
    const user = requireUserOf(context);
    await requireMuteManager(context.classroomPorts.db, input.id, user);
    return await classroomBanHistory(context.classroomPorts.db, input.id, input.before);
  });

  const createBan = implementer.bans.create.handler(async ({ input, context }) => {
    const user = requireUserOf(context);
    const { id, userId, reason } = input;
    await requireMuteManager(context.classroomPorts.db, id, user);
    await enforceUserLimitById(context.classroomPorts.rateLimiter, user.id, "classroom-ban-create", 15);
    return await createClassroomBan(context.classroomPorts.db, id, user.id, { userId, reason });
  });

  const revokeBan = implementer.bans.revoke.handler(async ({ input, context }) => {
    const user = requireUserOf(context);
    await requireMuteManager(context.classroomPorts.db, input.id, user);
    await enforceUserLimitById(context.classroomPorts.rateLimiter, user.id, "classroom-ban-revoke", 15);
    return await revokeClassroomBan(context.classroomPorts.db, input.id, input.banId, user.id);
  });

  const moderation = implementer.activity.moderation.handler(async ({ input, context }) => {
    const user = requireUserOf(context);
    const { db } = context.classroomPorts;
    const { id, participantId, beforeBan, beforeMute } = input;
    const scope = await reportParticipant(db, id, participantId, user.id);
    if (scope.kind !== "records") return scope;
    const firstPage = !beforeBan && !beforeMute;
    const empty = { items: [], nextCursor: null };
    const [bans, mutes] = await Promise.all([
      firstPage || beforeBan ? classroomBanHistory(db, scope.cid, beforeBan, scope.window) : empty,
      firstPage || beforeMute ? classroomMuteHistory(db, scope.cid, beforeMute, scope.window) : empty,
    ]);
    return { kind: "records" as const, bans, mutes };
  });

  const selfMute = implementer.activity.selfMute.handler(async ({ input, context }) => {
    const user = requireUserOf(context);
    return await activityRestriction(context.classroomPorts.db, input.id, user.id);
  });

  return {
    bans: { list: listBans, create: createBan, revoke: revokeBan },
    mutes: { list, targets, create, revoke },
    selfMute,
    moderation,
  };
}
