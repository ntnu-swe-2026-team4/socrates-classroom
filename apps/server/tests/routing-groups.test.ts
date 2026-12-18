import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { RoutingGroupSchema, RoutingSettingsSchema } from "@socrates/contract";
import { all, one, run } from "@socrates/lib/d1";
import { beforeAll, describe, expect, inject, test } from "vitest";
import { call, cookieOf, must, scopedEnv, str, verifyUserEmail } from "./helpers";
import { seedFixture } from "../src/seed";

const migrations = inject("d1Migrations");

const AT = "2026-12-01T00:00:00.000Z";

interface KeySeed {
  provider: string;
  models: { model: string; sortOrder: number }[];
  sortOrder: number;
}

async function seedTeacherWithKeys(userId: string, email: string, keys: KeySeed[]): Promise<void> {
  await run(
    env.DB,
    `INSERT INTO users (id, name, email, password_hash, lang, created_at)
     VALUES ($id, '王老師', $email, 'x', 'zh', $at)`,
    { id: userId, email, at: AT },
  );
  for (const key of keys) {
    await run(
      env.DB,
      `INSERT INTO teacher_keys (user_id, provider_id, key_enc, last4, sort_order, updated_at)
       VALUES ($uid, $pid, 'enc', 'zzzz', $order, $at)`,
      { uid: userId, pid: key.provider, order: key.sortOrder, at: AT },
    );
    for (const model of key.models) {
      await run(
        env.DB,
        `INSERT INTO teacher_key_models (user_id, provider_id, model, max_concurrency, sort_order, updated_at)
         VALUES ($uid, $pid, $model, NULL, $order, $at)`,
        { uid: userId, pid: key.provider, model: model.model, order: model.sortOrder, at: AT },
      );
    }
  }
}

async function seedGroup(
  userId: string,
  groupId: string,
  members: { provider: string; model: string }[],
): Promise<void> {
  await run(
    env.DB,
    `INSERT INTO teacher_groups (id, user_id, name, strategy, sort_order, created_at, updated_at)
     VALUES ($id, $uid, $name, 'order', 0, $at, $at)`,
    { id: groupId, uid: userId, name: `group-${groupId}`, at: AT },
  );
  for (const [index, member] of members.entries()) {
    await run(
      env.DB,
      `INSERT INTO teacher_group_members (group_id, provider_id, model, sort_order)
       VALUES ($id, $pid, $model, $order)`,
      { id: groupId, pid: member.provider, model: member.model, order: index },
    );
  }
}

describe("migration 041: existing teacher chains become a default order group", () => {
  test("pins the legacy chain as group members in chain order without binding any traffic class", async () => {
    await applyD1Migrations(
      env.DB,
      migrations.filter((migration) => migration.name < "041"),
    );
    await seedTeacherWithKeys("u_rg_legacy", "rg-legacy@example.com", [
      {
        provider: "openrouter",
        sortOrder: 0,
        models: [
          { model: "z-ai/glm-4.7-flash", sortOrder: 0 },
          { model: "z-ai/glm-5.3-flash", sortOrder: 1 },
        ],
      },
      { provider: "deepseek", sortOrder: 1, models: [{ model: "glm-4.6", sortOrder: 0 }] },
    ]);
    await applyD1Migrations(
      env.DB,
      migrations.filter((migration) => migration.name >= "041"),
    );

    const group = await one<{ id: string; name: string; strategy: string }>(
      env.DB,
      "SELECT id, name, strategy FROM teacher_groups WHERE user_id = 'u_rg_legacy'",
    );
    expect(group).toMatchObject({ name: "default", strategy: "order" });
    const members = await all<{ provider_id: string; model: string; sort_order: number }>(
      env.DB,
      "SELECT provider_id, model, sort_order FROM teacher_group_members WHERE group_id = $id ORDER BY sort_order",
      { id: must(group, "default group").id },
    );
    expect(members).toEqual([
      { provider_id: "openrouter", model: "z-ai/glm-4.7-flash", sort_order: 0 },
      { provider_id: "openrouter", model: "z-ai/glm-5.3-flash", sort_order: 1 },
      { provider_id: "deepseek", model: "glm-4.6", sort_order: 2 },
    ]);
    expect(await all(env.DB, "SELECT 1 FROM teacher_group_bindings WHERE user_id = 'u_rg_legacy'")).toEqual([]);
    expect(
      await all(env.DB, "SELECT 1 FROM teacher_groups WHERE user_id != 'u_rg_legacy' AND name = 'default'"),
    ).toEqual([]);
    const { keyedMembersOf } = await import("@socrates/gateway/credentials");
    const members2 = await keyedMembersOf(env, "u_rg_legacy", "interactive");
    expect(members2.map((member) => [member.provider, member.model])).toEqual([
      ["openrouter", "z-ai/glm-4.7-flash"],
      ["openrouter", "z-ai/glm-5.3-flash"],
      ["deepseek", "glm-4.6"],
    ]);
  }, 60_000);
});

describe("routing group chain resolution", () => {
  test("an unbound traffic class walks the legacy key chain", async () => {
    await applyD1Migrations(env.DB, migrations);
    await seedTeacherWithKeys("u_rg_unbound", "rg-unbound@example.com", [
      { provider: "deepseek", sortOrder: 0, models: [{ model: "glm-4.6", sortOrder: 0 }] },
      { provider: "openrouter", sortOrder: 1, models: [{ model: "z-ai/glm-4.7-flash", sortOrder: 0 }] },
    ]);
    await seedGroup("u_rg_unbound", "tg-unbound-1", [{ provider: "openrouter", model: "z-ai/glm-4.7-flash" }]);

    const { keyedMembersOf } = await import("@socrates/gateway/credentials");
    const interactive = await keyedMembersOf(env, "u_rg_unbound", "interactive");
    expect(interactive.map((member) => [member.provider, member.model])).toEqual([
      ["deepseek", "glm-4.6"],
      ["openrouter", "z-ai/glm-4.7-flash"],
    ]);
  }, 60_000);

  test("a bound traffic class walks the group's member order; other classes keep the legacy chain", async () => {
    await applyD1Migrations(env.DB, migrations);
    await seedTeacherWithKeys("u_rg_bound", "rg-bound@example.com", [
      {
        provider: "openrouter",
        sortOrder: 0,
        models: [
          { model: "z-ai/glm-4.7-flash", sortOrder: 0 },
          { model: "z-ai/glm-5.3-flash", sortOrder: 1 },
        ],
      },
      { provider: "deepseek", sortOrder: 1, models: [{ model: "glm-4.6", sortOrder: 0 }] },
    ]);
    await seedGroup("u_rg_bound", "tg-bound-1", [
      { provider: "deepseek", model: "glm-4.6" },
      { provider: "openrouter", model: "z-ai/glm-5.3-flash" },
      { provider: "openrouter", model: "z-ai/glm-4.7-flash" },
    ]);
    await run(
      env.DB,
      `INSERT INTO teacher_group_bindings (user_id, traffic_class, group_id, updated_at)
       VALUES ('u_rg_bound', 'interactive', 'tg-bound-1', $at)`,
      { at: AT },
    );

    const { keyedMembersOf } = await import("@socrates/gateway/credentials");
    const interactive = await keyedMembersOf(env, "u_rg_bound", "interactive");
    expect(interactive.map((member) => [member.provider, member.model, member.credential])).toEqual([
      ["deepseek", "glm-4.6", "teacher:u_rg_bound"],
      ["openrouter", "z-ai/glm-5.3-flash", "teacher:u_rg_bound"],
      ["openrouter", "z-ai/glm-4.7-flash", "teacher:u_rg_bound"],
    ]);
    const batch = await keyedMembersOf(env, "u_rg_bound", "batch");
    expect(batch.map((member) => [member.provider, member.model])).toEqual([
      ["openrouter", "z-ai/glm-4.7-flash"],
      ["openrouter", "z-ai/glm-5.3-flash"],
      ["deepseek", "glm-4.6"],
    ]);
  }, 60_000);

  test("group members without a live key model are skipped; disabling the key removes the whole provider", async () => {
    await applyD1Migrations(env.DB, migrations);
    await seedTeacherWithKeys("u_rg_dead", "rg-dead@example.com", [
      { provider: "openrouter", sortOrder: 0, models: [{ model: "z-ai/glm-4.7-flash", sortOrder: 0 }] },
      { provider: "deepseek", sortOrder: 1, models: [{ model: "glm-4.6", sortOrder: 0 }] },
    ]);
    await seedGroup("u_rg_dead", "tg-dead-1", [
      { provider: "openrouter", model: "z-ai/glm-5.3-flash" },
      { provider: "deepseek", model: "glm-4.6" },
      { provider: "openrouter", model: "z-ai/glm-4.7-flash" },
    ]);
    await run(
      env.DB,
      `INSERT INTO teacher_group_bindings (user_id, traffic_class, group_id, updated_at)
       VALUES ('u_rg_dead', 'judgment', 'tg-dead-1', $at)`,
      { at: AT },
    );

    const { keyedMembersOf } = await import("@socrates/gateway/credentials");
    const before = await keyedMembersOf(env, "u_rg_dead", "judgment");
    expect(before.map((member) => member.model)).toEqual(["glm-4.6", "z-ai/glm-4.7-flash"]);

    await run(env.DB, "DELETE FROM teacher_key_models WHERE user_id = 'u_rg_dead' AND provider_id = 'deepseek'");
    const afterModelGone = await keyedMembersOf(env, "u_rg_dead", "judgment");
    expect(afterModelGone.map((member) => member.model)).toEqual(["z-ai/glm-4.7-flash"]);

    await run(
      env.DB,
      "UPDATE teacher_keys SET disabled_at = $at WHERE user_id = 'u_rg_dead' AND provider_id = 'openrouter'",
      { at: AT },
    );
    const afterKeyDisabled = await keyedMembersOf(env, "u_rg_dead", "judgment");
    expect(afterKeyDisabled).toEqual([]);
  }, 60_000);
});

describe("cooldown skip through a bound group (real RoutingLedger)", () => {
  test("a cooled-down group member is skipped; the next member takes over and the platform chain stays last", async () => {
    await applyD1Migrations(env.DB, migrations);
    await seedTeacherWithKeys("u_rg_cool", "rg-cool@example.com", [
      { provider: "openrouter", sortOrder: 0, models: [{ model: "z-ai/glm-4.7-flash", sortOrder: 0 }] },
      { provider: "deepseek", sortOrder: 1, models: [{ model: "glm-4.6", sortOrder: 0 }] },
    ]);
    await seedGroup("u_rg_cool", "tg-cool-1", [
      { provider: "openrouter", model: "z-ai/glm-4.7-flash" },
      { provider: "deepseek", model: "glm-4.6" },
    ]);
    await run(
      env.DB,
      `INSERT INTO teacher_group_bindings (user_id, traffic_class, group_id, updated_at)
       VALUES ('u_rg_cool', 'interactive', 'tg-cool-1', $at)`,
      { at: AT },
    );

    const { keyedMembersOf } = await import("@socrates/gateway/credentials");
    const { getRouter } = await import("@socrates/gateway/gateway/router");
    const router = getRouter(
      scopedEnv({ AI: { run: async () => ({}), toMarkdown: async () => ({ format: "markdown", data: "" }) } }),
    );
    const members = await keyedMembersOf(env, "u_rg_cool", "interactive");
    for (let i = 0; i < 5; i += 1) {
      const decision = must(await router.pick("interactive", undefined, members), "group head decision");
      expect(decision.entry.model).toBe("z-ai/glm-4.7-flash");
      await router.settle(decision, "general");
    }
    const chain = await router.chain("interactive", undefined, await keyedMembersOf(env, "u_rg_cool", "interactive"));
    expect(chain.some((entry) => entry.model === "z-ai/glm-4.7-flash")).toBe(false);
    expect(must(chain[0], "next group member")).toMatchObject({
      provider: "deepseek",
      credential: "teacher:u_rg_cool",
    });
    expect(must(chain.at(-1), "platform tail").credential).toBe("platform");
  }, 60_000);
});

describe("routing groups REST", () => {
  let teacher: string;
  let teacherId: string;
  let other: string;

  beforeAll(async () => {
    await applyD1Migrations(env.DB, migrations);
    await seedFixture(env.DB);
    teacherId = must(
      await one<{ id: string }>(env.DB, "SELECT id FROM users WHERE email = 'demo@socrates.tw'"),
      "seeded demo teacher",
    ).id;
    await run(
      env.DB,
      `INSERT INTO teacher_keys (user_id, provider_id, key_enc, last4, sort_order, updated_at)
       VALUES ($uid, 'openrouter', 'enc', 'zzzz', 0, $at)`,
      { uid: teacherId, at: AT },
    );
    await run(
      env.DB,
      `INSERT INTO teacher_key_models (user_id, provider_id, model, max_concurrency, sort_order, updated_at)
       VALUES ($uid, 'openrouter', 'z-ai/glm-4.7-flash', NULL, 0, $at)`,
      { uid: teacherId, at: AT },
    );
    const login = await call("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "demo@socrates.tw", password: "demo-demo" }),
    });
    expect(login.status).toBe(200);
    teacher = cookieOf(login);
    const signup = await call("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "rg-other@example.com",
        password: "other-pass-1",
        name: "另一位",
        tosAccepted: true,
      }),
    });
    expect(signup.status).toBe(200);
    await verifyUserEmail(str(await signup.json(), "id"));
    other = cookieOf(signup);
  }, 60_000);

  test("routing settings require a session", async () => {
    expect((await call("/api/settings/routing")).status).toBe(401);
    expect(
      (
        await call("/api/settings/routing/groups", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: "x" }),
        })
      ).status,
    ).toBe(401);
  });

  test("group CRUD: create, list, rename, foreign access 404, delete cascades bindings", async () => {
    const created = await call("/api/settings/routing/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: teacher },
      body: JSON.stringify({ name: "主鏈" }),
    });
    expect(created.status).toBe(200);
    const group = RoutingGroupSchema.parse(await created.json());
    expect(group.name).toBe("主鏈");
    expect(group.strategy).toBe("order");
    expect(group.members).toEqual([]);

    const duplicate = await call("/api/settings/routing/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: teacher },
      body: JSON.stringify({ name: "主鏈" }),
    });
    expect(duplicate.status).toBe(422);
    const blank = await call("/api/settings/routing/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: teacher },
      body: JSON.stringify({ name: "   " }),
    });
    expect(blank.status).toBe(422);

    const foreign = await call(`/api/settings/routing/groups/${group.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: other },
      body: JSON.stringify({ name: "搶走" }),
    });
    expect(foreign.status).toBe(404);
    const foreignDelete = await call(`/api/settings/routing/groups/${group.id}`, {
      method: "DELETE",
      headers: { Cookie: other },
    });
    expect(foreignDelete.status).toBe(404);

    const renamed = await call(`/api/settings/routing/groups/${group.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: teacher },
      body: JSON.stringify({ name: "備援鏈" }),
    });
    expect(renamed.status).toBe(200);
    expect(RoutingGroupSchema.parse(await renamed.json()).name).toBe("備援鏈");

    const settings = RoutingSettingsSchema.parse(
      await (await call("/api/settings/routing", { headers: { Cookie: teacher } })).json(),
    );
    expect(settings.groups).toHaveLength(1);
    expect(settings.bindings).toEqual({ interactive: null, judgment: null, batch: null });

    const removed = await call(`/api/settings/routing/groups/${group.id}`, {
      method: "DELETE",
      headers: { Cookie: teacher },
    });
    expect(removed.status).toBe(204);
    expect(
      (await call(`/api/settings/routing/groups/${group.id}`, { method: "DELETE", headers: { Cookie: teacher } }))
        .status,
    ).toBe(404);
  });

  test("member replacement validates ownership, rejects duplicates, and drives the bound chain", async () => {
    const created = await call("/api/settings/routing/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: teacher },
      body: JSON.stringify({ name: "members-chain" }),
    });
    const group = RoutingGroupSchema.parse(await created.json());

    await run(
      env.DB,
      `INSERT INTO teacher_keys (user_id, provider_id, key_enc, last4, sort_order, updated_at)
       VALUES ($uid, 'deepseek', 'enc', 'aaaa', 1, $at)`,
      { uid: teacherId, at: AT },
    );
    await run(
      env.DB,
      `INSERT INTO teacher_key_models (user_id, provider_id, model, max_concurrency, sort_order, updated_at)
       VALUES ($uid, 'deepseek', 'glm-4.6', NULL, 0, $at)`,
      { uid: teacherId, at: AT },
    );

    const unowned = await call(`/api/settings/routing/groups/${group.id}/members`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: teacher },
      body: JSON.stringify({ members: [{ provider: "openrouter", model: "not-a-catalog-model" }] }),
    });
    expect(unowned.status).toBe(422);

    const foreign = await call(`/api/settings/routing/groups/${group.id}/members`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: other },
      body: JSON.stringify({ members: [{ provider: "openrouter", model: "z-ai/glm-4.7-flash" }] }),
    });
    expect(foreign.status).toBe(404);

    const duplicate = await call(`/api/settings/routing/groups/${group.id}/members`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: teacher },
      body: JSON.stringify({
        members: [
          { provider: "openrouter", model: "z-ai/glm-4.7-flash" },
          { provider: "openrouter", model: "z-ai/glm-4.7-flash" },
        ],
      }),
    });
    expect(duplicate.status).toBe(422);

    const applied = await call(`/api/settings/routing/groups/${group.id}/members`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: teacher },
      body: JSON.stringify({
        members: [
          { provider: "deepseek", model: "glm-4.6" },
          { provider: "openrouter", model: "z-ai/glm-4.7-flash" },
        ],
      }),
    });
    expect(applied.status).toBe(200);
    expect(
      RoutingGroupSchema.parse(await applied.json()).members.map((member) => [member.provider, member.model]),
    ).toEqual([
      ["deepseek", "glm-4.6"],
      ["openrouter", "z-ai/glm-4.7-flash"],
    ]);

    const rebound = await call(`/api/settings/routing/groups/${group.id}/members`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: teacher },
      body: JSON.stringify({ members: [{ provider: "openrouter", model: "z-ai/glm-4.7-flash" }] }),
    });
    expect(RoutingGroupSchema.parse(await rebound.json()).members).toHaveLength(1);

    const bound = await call("/api/settings/routing/bindings", {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: teacher },
      body: JSON.stringify({ interactive: group.id, judgment: null, batch: null }),
    });
    expect(bound.status).toBe(200);
    expect(await bound.json()).toEqual({ interactive: group.id, judgment: null, batch: null });

    const { keyedMembersOf } = await import("@socrates/gateway/credentials");
    const interactive = await keyedMembersOf(env, teacherId, "interactive");
    expect(interactive.map((member) => [member.provider, member.model])).toEqual([
      ["openrouter", "z-ai/glm-4.7-flash"],
    ]);

    const foreignBinding = await call("/api/settings/routing/bindings", {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: other },
      body: JSON.stringify({ interactive: group.id, judgment: null, batch: null }),
    });
    expect(foreignBinding.status).toBe(422);
  });

  test("deleting a group releases its traffic class bindings", async () => {
    const created = await call("/api/settings/routing/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: teacher },
      body: JSON.stringify({ name: "doomed" }),
    });
    const group = RoutingGroupSchema.parse(await created.json());
    const bound = await call("/api/settings/routing/bindings", {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: teacher },
      body: JSON.stringify({ interactive: group.id, judgment: group.id, batch: null }),
    });
    expect(await bound.json()).toEqual({ interactive: group.id, judgment: group.id, batch: null });

    const removed = await call(`/api/settings/routing/groups/${group.id}`, {
      method: "DELETE",
      headers: { Cookie: teacher },
    });
    expect(removed.status).toBe(204);

    const settings = RoutingSettingsSchema.parse(
      await (await call("/api/settings/routing", { headers: { Cookie: teacher } })).json(),
    );
    expect(settings.groups).toHaveLength(1);
    expect(settings.bindings.interactive).toBeNull();
    expect(settings.bindings.judgment).toBeNull();
  });
});
