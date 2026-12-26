import type { RoutingBindings, RoutingGroup } from "@socrates/contract";
import { all, batch, fail, nowIso, one, run } from "@socrates/lib";
import type { Db } from "@socrates/lib/d1";
import { requireUserOf, type AuthImplementer } from "./ports";

interface GroupRow {
  id: string;
  name: string;
  strategy: "order";
  sort_order: number;
  created_at: string;
  updated_at: string;
}

interface MemberRow {
  group_id: string;
  provider_id: string;
  model: string;
  sort_order: number;
}

interface BindingRow {
  traffic_class: string;
  group_id: string;
}

const TRAFFIC_CLASSES = ["interactive", "judgment", "batch"] as const;

const bindingsOf = (rows: BindingRow[]): RoutingBindings => {
  const bindings: RoutingBindings = { interactive: null, judgment: null, batch: null };
  for (const row of rows) {
    if (row.traffic_class === "interactive" || row.traffic_class === "judgment" || row.traffic_class === "batch") {
      bindings[row.traffic_class] = row.group_id;
    }
  }
  return bindings;
};

async function groupEcho(db: Db, userId: string, groupId: string): Promise<RoutingGroup> {
  const group = await one<GroupRow>(
    db,
    "SELECT id, name, strategy, sort_order, created_at, updated_at FROM teacher_groups WHERE id = $id AND user_id = $uid",
    { id: groupId, uid: userId },
  );
  if (!group) fail(404, "not_found");
  const members = await all<MemberRow>(
    db,
    "SELECT group_id, provider_id, model, sort_order FROM teacher_group_members WHERE group_id = $id ORDER BY sort_order, provider_id, model",
    { id: groupId },
  );
  return {
    id: group.id,
    name: group.name,
    strategy: group.strategy,
    sortOrder: group.sort_order,
    createdAt: group.created_at,
    updatedAt: group.updated_at,
    members: members.map((member) => ({
      provider: member.provider_id,
      model: member.model,
      sortOrder: member.sort_order,
    })),
  };
}

export function registerRouting(implementer: AuthImplementer) {
  const settings = implementer.routing.settings.handler(async ({ context }) => {
    const user = requireUserOf(context);
    const db = context.authPorts.db;
    const groups = await all<GroupRow>(
      db,
      "SELECT id, name, strategy, sort_order, created_at, updated_at FROM teacher_groups WHERE user_id = $uid ORDER BY sort_order, created_at",
      { uid: user.id },
    );
    const members = await all<MemberRow>(
      db,
      `SELECT g.group_id, g.provider_id, g.model, g.sort_order FROM teacher_group_members g
       JOIN teacher_groups t ON t.id = g.group_id
       WHERE t.user_id = $uid
       ORDER BY g.sort_order, g.provider_id, g.model`,
      { uid: user.id },
    );
    const bindingRows = await all<BindingRow>(
      db,
      "SELECT traffic_class, group_id FROM teacher_group_bindings WHERE user_id = $uid",
      {
        uid: user.id,
      },
    );
    const membersByGroup = new Map<string, { provider: string; model: string; sortOrder: number }[]>();
    for (const member of members) {
      const list = membersByGroup.get(member.group_id) ?? [];
      list.push({ provider: member.provider_id, model: member.model, sortOrder: member.sort_order });
      membersByGroup.set(member.group_id, list);
    }
    return {
      groups: groups.map((group) => ({
        id: group.id,
        name: group.name,
        strategy: group.strategy,
        sortOrder: group.sort_order,
        createdAt: group.created_at,
        updatedAt: group.updated_at,
        members: membersByGroup.get(group.id) ?? [],
      })),
      bindings: bindingsOf(bindingRows),
    };
  });

  const groupCreate = implementer.routing.groupCreate.handler(async ({ input, context }) => {
    const user = requireUserOf(context);
    const db = context.authPorts.db;
    const last = await one<{ n: number }>(
      db,
      "SELECT COALESCE(MAX(sort_order), -1) AS n FROM teacher_groups WHERE user_id = $uid",
      {
        uid: user.id,
      },
    );
    const id = crypto.randomUUID();
    const at = nowIso();
    const created = await run(
      db,
      `INSERT INTO teacher_groups (id, user_id, name, strategy, sort_order, created_at, updated_at)
       VALUES ($id, $uid, $name, 'order', $order, $at, $at)
       ON CONFLICT(user_id, name) DO NOTHING`,
      { id, uid: user.id, name: input.name, order: (last?.n ?? -1) + 1, at },
    );
    if ((created.meta?.changes ?? 0) === 0) fail(422, "validation");
    return groupEcho(db, user.id, id);
  });

  const groupRename = implementer.routing.groupRename.handler(async ({ input, context }) => {
    const user = requireUserOf(context);
    const db = context.authPorts.db;
    const owned = await one<{ n: number }>(db, "SELECT 1 AS n FROM teacher_groups WHERE id = $id AND user_id = $uid", {
      id: input.id,
      uid: user.id,
    });
    if (!owned) fail(404, "not_found");
    if (input.name !== undefined) {
      const at = nowIso();
      const updated = await run(
        db,
        `UPDATE teacher_groups SET name = $name, updated_at = $at
         WHERE id = $id AND user_id = $uid
           AND NOT EXISTS (SELECT 1 AS n FROM teacher_groups WHERE user_id = $uid AND name = $name AND id IS NOT $id)`,
        { name: input.name, at, id: input.id, uid: user.id },
      );
      if ((updated.meta?.changes ?? 0) === 0) {
        const stillOwned = await one<{ n: number }>(
          db,
          "SELECT 1 AS n FROM teacher_groups WHERE id = $id AND user_id = $uid",
          { id: input.id, uid: user.id },
        );
        fail(stillOwned ? 422 : 404, stillOwned ? "validation" : "not_found");
      }
    }
    return groupEcho(db, user.id, input.id);
  });

  const groupDelete = implementer.routing.groupDelete.handler(async ({ input, context }) => {
    const user = requireUserOf(context);
    const result = await run(context.authPorts.db, "DELETE FROM teacher_groups WHERE id = $id AND user_id = $uid", {
      id: input.id,
      uid: user.id,
    });
    if ((result.meta?.changes ?? 0) === 0) fail(404, "not_found");
    return undefined;
  });

  const groupMembers = implementer.routing.groupMembers.handler(async ({ input, context }) => {
    const user = requireUserOf(context);
    const db = context.authPorts.db;
    const group = await one<{ n: number }>(db, "SELECT 1 AS n FROM teacher_groups WHERE id = $id AND user_id = $uid", {
      id: input.id,
      uid: user.id,
    });
    if (!group) fail(404, "not_found");
    const owned = new Set(
      (
        await all<{ provider_id: string; model: string }>(
          db,
          "SELECT provider_id, model FROM teacher_key_models WHERE user_id = $uid",
          { uid: user.id },
        )
      ).map((row) => `${row.provider_id}\u0000${row.model}`),
    );
    if (input.members.some((member) => !owned.has(`${member.provider}\u0000${member.model}`))) fail(422, "validation");
    const at = nowIso();
    await batch(db, [
      {
        sql: "DELETE FROM teacher_group_members WHERE group_id = $id AND user_id = $uid",
        params: { id: input.id, uid: user.id },
      },
      ...input.members.map((member, index) => ({
        sql: `INSERT INTO teacher_group_members (group_id, user_id, provider_id, model, sort_order)
              VALUES ($id, $uid, $pid, $model, $order)`,
        params: { id: input.id, uid: user.id, pid: member.provider, model: member.model, order: index },
      })),
      {
        sql: "UPDATE teacher_groups SET updated_at = $at WHERE id = $id AND user_id = $uid",
        params: { at, id: input.id, uid: user.id },
      },
    ]);
    return groupEcho(db, user.id, input.id);
  });

  const bindings = implementer.routing.bindings.handler(async ({ input, context }) => {
    const user = requireUserOf(context);
    const db = context.authPorts.db;
    const wanted = TRAFFIC_CLASSES.map((trafficClass) => input[trafficClass]).filter(
      (id): id is string => typeof id === "string",
    );
    const owned = new Set(
      (await all<{ id: string }>(db, "SELECT id FROM teacher_groups WHERE user_id = $uid", { uid: user.id })).map(
        (row) => row.id,
      ),
    );
    if (wanted.some((id) => !owned.has(id))) fail(422, "validation");
    const at = nowIso();
    const statements = TRAFFIC_CLASSES.flatMap((trafficClass) => {
      const groupId = input[trafficClass];
      if (groupId === undefined) return [];
      if (groupId === null) {
        return [
          {
            sql: "DELETE FROM teacher_group_bindings WHERE user_id = $uid AND traffic_class = $tc",
            params: { uid: user.id, tc: trafficClass },
          },
        ];
      }
      return [
        {
          sql: `INSERT INTO teacher_group_bindings (user_id, traffic_class, group_id, updated_at)
                VALUES ($uid, $tc, $gid, $at)
                ON CONFLICT(user_id, traffic_class) DO UPDATE SET group_id = $gid, updated_at = $at`,
          params: { uid: user.id, tc: trafficClass, gid: groupId, at },
        },
      ];
    });
    if (statements.length > 0) await batch(db, statements);
    const bindingRows = await all<BindingRow>(
      db,
      "SELECT traffic_class, group_id FROM teacher_group_bindings WHERE user_id = $uid",
      {
        uid: user.id,
      },
    );
    return bindingsOf(bindingRows);
  });

  return { settings, groupCreate, groupRename, groupDelete, groupMembers, bindings };
}
