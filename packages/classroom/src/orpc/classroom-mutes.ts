import {
  activityMuteExpiry,
  classroomMuteHistory,
  classroomMuteTargets,
  createClassroomMute,
  requireMuteManager,
  revokeClassroomMute,
} from "../services/classroom-mutes";
import { requireUserOf, type ClassroomImplementer } from "./ports";

export function registerClassroomMutes(implementer: ClassroomImplementer) {
  const list = implementer.mutes.list.handler(async ({ input, context }) => {
    const user = requireUserOf(context);
    await requireMuteManager(context.classroomPorts.db, input.id, user);
    return await classroomMuteHistory(context.classroomPorts.db, input.id, input.before);
  });

  const targets = implementer.mutes.targets.handler(async ({ input, context }) => {
    const user = requireUserOf(context);
    await requireMuteManager(context.classroomPorts.db, input.id, user);
    return await classroomMuteTargets(context.classroomPorts.db, input.id);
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

  const selfMute = implementer.activity.selfMute.handler(async ({ input, context }) => {
    const user = requireUserOf(context);
    return { expiresAt: await activityMuteExpiry(context.classroomPorts.db, input.id, user.id) };
  });

  return { mutes: { list, targets, create, revoke }, selfMute };
}
