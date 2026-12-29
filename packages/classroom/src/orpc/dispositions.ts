import {
  createDisposition,
  dispositionTargets,
  listDispositions,
  requireDispositionManager,
  revokeDisposition,
} from "../services/violation-dispositions";
import { requireUserOf, type ClassroomImplementer } from "./ports";

export function registerDispositions(implementer: ClassroomImplementer) {
  const list = implementer.dispositions.list.handler(async ({ input, context }) => {
    const user = requireUserOf(context);
    await requireDispositionManager(context.classroomPorts.db, input.id, user);
    const { id, ...query } = input;
    return await listDispositions(context.classroomPorts.db, id, query);
  });

  const targets = implementer.dispositions.targets.handler(async ({ input, context }) => {
    const user = requireUserOf(context);
    const classroomName = await requireDispositionManager(context.classroomPorts.db, input.id, user);
    return { classroomName, items: await dispositionTargets(context.classroomPorts.db, input.id) };
  });

  const create = implementer.dispositions.create.handler(async ({ input, context }) => {
    const user = requireUserOf(context);
    const { id, ...disposition } = input;
    await requireDispositionManager(context.classroomPorts.db, id, user);
    return await createDisposition(context.classroomPorts.db, id, user.id, disposition);
  });

  const revoke = implementer.dispositions.revoke.handler(async ({ input, context }) => {
    const user = requireUserOf(context);
    await requireDispositionManager(context.classroomPorts.db, input.id, user);
    return await revokeDisposition(context.classroomPorts.db, input.id, input.dispositionId, user.id);
  });

  return { list, targets, create, revoke };
}
