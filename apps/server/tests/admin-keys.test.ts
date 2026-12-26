import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { AdminKeyModelEchoSchema, AdminKeyStatusSchema } from "@socrates/contract";
import { beforeAll, describe, expect, test } from "vitest";
import { inject } from "vitest";
import { FIXTURE_PASSWORD, seedFixture } from "../src/seed";
import { one, run } from "@socrates/lib/d1";
import { call, cookieOf, field, must, rows, str } from "./helpers";

const migrations = inject("d1Migrations");

function jsonInit(body: unknown, cookie?: string): RequestInit {
  return {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(body),
  };
}

function putInit(body: unknown, cookie: string): RequestInit {
  return {
    method: "PUT",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify(body),
  };
}

function patchInit(body: unknown, cookie: string): RequestInit {
  return {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify(body),
  };
}

async function login(email: string, password = FIXTURE_PASSWORD): Promise<string> {
  const res = await call("/api/auth/login", jsonInit({ email, password }));
  expect(res.status).toBe(200);
  return cookieOf(res);
}

async function createAdminKey(cookie: string, provider = "openrouter", key = "sk-or-v1-abcdefgh") {
  const res = await call("/api/admin/keys", jsonInit({ provider, key }, cookie));
  expect(res.status).toBe(201);
  const created = AdminKeyStatusSchema.parse(await res.json());
  return { id: created.id, provider: created.provider, last4: created.last4 };
}

let admin: string;
let student: string;

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
  admin = await login("admin@socrates.tw");
  student = await login("student-a@socrates.tw");
});

describe("admin BYOK credential layer (#354)", () => {
  test("key CRUD is admin-only, echoes last4 only, and keeps one key per provider", async () => {
    const anonymous = await call("/api/admin/keys");
    expect(anonymous.status).toBe(401);

    const denied = await call("/api/admin/keys", { headers: { Cookie: student } });
    expect(denied.status).toBe(403);
    expect(str(await denied.json(), "code")).toBe("forbidden");

    const key = await createAdminKey(admin);
    expect(key.provider).toBe("openrouter");
    expect(key.last4).toBe("efgh");
    expect(JSON.stringify(key)).not.toContain("sk-or-v1");

    const anonymousCreate = await call(
      "/api/admin/keys",
      jsonInit({ provider: "openrouter", key: "sk-or-v1-anon0001" }),
    );
    expect(anonymousCreate.status).toBe(401);
    const deniedCreate = await call(
      "/api/admin/keys",
      jsonInit({ provider: "openrouter", key: "sk-or-v1-student01" }, student),
    );
    expect(deniedCreate.status).toBe(403);
    expect(str(await deniedCreate.json(), "code")).toBe("forbidden");
    const deniedUpdate = await call(`/api/admin/keys/${key.id}`, putInit({ monthlyQuotaUsd: 5 }, student));
    expect(deniedUpdate.status).toBe(403);
    const deniedDelete = await call(`/api/admin/keys/${key.id}`, { method: "DELETE", headers: { Cookie: student } });
    expect(deniedDelete.status).toBe(403);

    const dupe = await call("/api/admin/keys", jsonInit({ provider: "openrouter", key: "sk-or-v1-zzzzzzzz" }, admin));
    expect(dupe.status).toBe(409);

    const listed = await call("/api/admin/keys", { headers: { Cookie: admin } });
    expect(listed.status).toBe(200);
    const keyList = AdminKeyStatusSchema.array().parse(await listed.json());
    expect(keyList).toHaveLength(1);
    expect(keyList[0]).toMatchObject({ provider: "openrouter", last4: "efgh", models: [] });
    expect(JSON.stringify(keyList)).not.toContain("sk-or-v1");

    const badProvider = await call("/api/admin/keys", jsonInit({ provider: "nope", key: "sk-nope-abcdefgh" }, admin));
    expect(badProvider.status).toBe(422);
    expect(str(await badProvider.json(), "code")).toBe("byok_provider_invalid");

    const rekey = await call(
      `/api/admin/keys/${key.id}`,
      putInit({ key: "sk-or-v1-newkey123", maxConcurrency: 6 }, admin),
    );
    expect(rekey.status).toBe(200);
    expect(await rekey.json()).toMatchObject({ id: key.id, provider: "openrouter", last4: "y123", maxConcurrency: 6 });

    const quotaOnly = await call(
      `/api/admin/keys/${key.id}`,
      putInit({ monthlyQuotaUsd: 5, maxConcurrency: 3 }, admin),
    );
    expect(quotaOnly.status).toBe(200);
    expect(await quotaOnly.json()).toMatchObject({
      id: key.id,
      last4: "y123",
      monthlyQuotaUsd: 5,
      maxConcurrency: 3,
    });

    const missing = await call("/api/admin/keys/ak_none", putInit({ monthlyQuotaUsd: 5 }, admin));
    expect(missing.status).toBe(404);

    const removed = await call(`/api/admin/keys/${key.id}`, { method: "DELETE", headers: { Cookie: admin } });
    expect(removed.status).toBe(204);
    const again = await call(`/api/admin/keys/${key.id}`, { method: "DELETE", headers: { Cookie: admin } });
    expect(again.status).toBe(404);
  });

  test("model members validate against the provider catalog and order per key", async () => {
    const key = await createAdminKey(admin, "openrouter", "sk-or-v1-legtest01");

    const legA = await call(
      `/api/admin/keys/${key.id}/models`,
      putInit({ model: "z-ai/glm-5.3-flash", maxConcurrency: 2 }, admin),
    );
    expect(legA.status).toBe(200);
    expect(AdminKeyModelEchoSchema.parse(await legA.json()).maxConcurrency).toBe(2);

    const legB = await call(`/api/admin/keys/${key.id}/models`, putInit({ model: "z-ai/glm-4.7-flash" }, admin));
    expect(legB.status).toBe(200);

    const badModel = await call(`/api/admin/keys/${key.id}/models`, putInit({ model: "not-a-model" }, admin));
    expect(badModel.status).toBe(422);

    const badLimit = await call(
      `/api/admin/keys/${key.id}/models`,
      putInit({ model: "z-ai/glm-5.3-flash", maxConcurrency: 0 }, admin),
    );
    expect(badLimit.status).toBe(422);

    const catalog = await call("/api/admin/keys/providers/openrouter/models", { headers: { Cookie: admin } });
    expect(catalog.status).toBe(200);
    expect(rows(await catalog.json()).some((entry) => str(entry, "id") === "z-ai/glm-5.3-flash")).toBe(true);
    const deniedCatalog = await call("/api/admin/keys/providers/openrouter/models", {
      headers: { Cookie: student },
    });
    expect(deniedCatalog.status).toBe(403);

    const cfKey = await createAdminKey(admin, "cloudflare-workers-ai", "cf-token-legtest01");
    const toolless = await call(
      `/api/admin/keys/${cfKey.id}/models`,
      putInit({ model: "@cf/openai/gpt-oss-20b" }, admin),
    );
    expect(toolless.status).toBe(422);
    expect(str(await toolless.json(), "code")).toBe("byok_model_no_tools");
    const cfCatalog = await call("/api/admin/keys/providers/cloudflare-workers-ai/models", {
      headers: { Cookie: admin },
    });
    const cfIds = rows(await cfCatalog.json()).map((entry) => str(entry, "id"));
    expect(cfIds).toContain("@cf/zai-org/glm-4.7-flash");
    expect(cfIds).not.toContain("@cf/openai/gpt-oss-20b");
    const removed = await call(`/api/admin/keys/${cfKey.id}`, { method: "DELETE", headers: { Cookie: admin } });
    expect(removed.status).toBe(204);

    const reorder = await call(
      `/api/admin/keys/${key.id}/models/order`,
      putInit({ models: ["z-ai/glm-4.7-flash", "z-ai/glm-5.3-flash"] }, admin),
    );
    expect(reorder.status).toBe(200);
    const keyList = AdminKeyStatusSchema.array().parse(
      await (await call("/api/admin/keys", { headers: { Cookie: admin } })).json(),
    );
    expect(keyList[0]?.models.map((member) => member.model)).toEqual(["z-ai/glm-4.7-flash", "z-ai/glm-5.3-flash"]);

    const dropLeg = await call(`/api/admin/keys/${key.id}/models/${encodeURIComponent("z-ai/glm-4.7-flash")}`, {
      method: "DELETE",
      headers: { Cookie: admin },
    });
    expect(dropLeg.status).toBe(204);

    await call(`/api/admin/keys/${key.id}`, { method: "DELETE", headers: { Cookie: admin } });
  });

  test("quota window and per-leg rpm/spend caps persist through the admin write API (#476)", async () => {
    const badCreateWindow = await call(
      "/api/admin/keys",
      jsonInit({ provider: "openrouter", key: "sk-or-v1-badwindow476", quotaWindow: "daily" }, admin),
    );
    expect(badCreateWindow.status).toBe(422);

    const create = await call(
      "/api/admin/keys",
      jsonInit({ provider: "openrouter", key: "sk-or-v1-limits476", quotaWindow: "weekly" }, admin),
    );
    expect(create.status).toBe(201);
    const created = AdminKeyStatusSchema.parse(await create.json());
    expect(created.quotaWindow).toBe("weekly");

    const badWindow = await call(`/api/admin/keys/${created.id}`, putInit({ quotaWindow: "daily" }, admin));
    expect(badWindow.status).toBe(422);

    const windowed = await call(`/api/admin/keys/${created.id}`, putInit({ quotaWindow: "rolling7d" }, admin));
    expect(windowed.status).toBe(200);
    expect(AdminKeyStatusSchema.parse(await windowed.json()).quotaWindow).toBe("rolling7d");

    const preservedWindow = await call(`/api/admin/keys/${created.id}`, putInit({ maxConcurrency: 4 }, admin));
    expect(preservedWindow.status).toBe(200);
    expect(AdminKeyStatusSchema.parse(await preservedWindow.json())).toMatchObject({
      maxConcurrency: 4,
      quotaWindow: "rolling7d",
    });

    const leg = await call(
      `/api/admin/keys/${created.id}/models`,
      putInit({ model: "z-ai/glm-5.3-flash", rpmLimit: 120, spendCapMonthly: 4.5 }, admin),
    );
    expect(leg.status).toBe(200);
    expect(AdminKeyModelEchoSchema.parse(await leg.json())).toMatchObject({ rpmLimit: 120, spendCapMonthly: 4.5 });

    const badRpm = await call(
      `/api/admin/keys/${created.id}/models`,
      putInit({ model: "z-ai/glm-5.3-flash", rpmLimit: 10001 }, admin),
    );
    expect(badRpm.status).toBe(422);
    const badCap = await call(
      `/api/admin/keys/${created.id}/models`,
      putInit({ model: "z-ai/glm-5.3-flash", spendCapMonthly: 0 }, admin),
    );
    expect(badCap.status).toBe(422);
    const zeroRpm = await call(
      `/api/admin/keys/${created.id}/models`,
      putInit({ model: "z-ai/glm-5.3-flash", rpmLimit: 0 }, admin),
    );
    expect(zeroRpm.status).toBe(422);
    const hugeCap = await call(
      `/api/admin/keys/${created.id}/models`,
      putInit({ model: "z-ai/glm-5.3-flash", spendCapMonthly: 100001 }, admin),
    );
    expect(hugeCap.status).toBe(422);

    const preserved = await call(
      `/api/admin/keys/${created.id}/models`,
      putInit({ model: "z-ai/glm-5.3-flash", maxConcurrency: 2 }, admin),
    );
    expect(preserved.status).toBe(200);
    expect(AdminKeyModelEchoSchema.parse(await preserved.json())).toMatchObject({
      maxConcurrency: 2,
      rpmLimit: 120,
      spendCapMonthly: 4.5,
    });

    const listed = AdminKeyStatusSchema.array().parse(
      await (await call("/api/admin/keys", { headers: { Cookie: admin } })).json(),
    );
    const row = must(
      listed.find((entry) => entry.id === created.id),
      "created admin key",
    );
    expect(row.quotaWindow).toBe("rolling7d");
    expect(row.models).toContainEqual(
      expect.objectContaining({ model: "z-ai/glm-5.3-flash", maxConcurrency: 2, rpmLimit: 120, spendCapMonthly: 4.5 }),
    );

    const cleared = await call(
      `/api/admin/keys/${created.id}/models`,
      putInit({ model: "z-ai/glm-5.3-flash", rpmLimit: null, spendCapMonthly: null }, admin),
    );
    expect(cleared.status).toBe(200);
    expect(AdminKeyModelEchoSchema.parse(await cleared.json())).toMatchObject({
      rpmLimit: null,
      spendCapMonthly: null,
    });
    const afterClear = AdminKeyStatusSchema.array().parse(
      await (await call("/api/admin/keys", { headers: { Cookie: admin } })).json(),
    );
    const clearedRow = must(
      afterClear.find((entry) => entry.id === created.id),
      "cleared admin key",
    );
    expect(clearedRow.models).toContainEqual(
      expect.objectContaining({
        model: "z-ai/glm-5.3-flash",
        maxConcurrency: 2,
        rpmLimit: null,
        spendCapMonthly: null,
      }),
    );

    await call(`/api/admin/keys/${created.id}`, { method: "DELETE", headers: { Cookie: admin } });
  });

  test("key order endpoint reorders the platform pool", async () => {
    const a = await createAdminKey(admin, "deepseek", "sk-ds-aaaa1111");
    const b = await createAdminKey(admin, "groq", "sk-gq-bbbb2222");

    const reordered = await call("/api/admin/keys/order", putInit({ keys: [b.id, a.id] }, admin));
    expect(reordered.status).toBe(200);
    const keyList = AdminKeyStatusSchema.array().parse(
      await (await call("/api/admin/keys", { headers: { Cookie: admin } })).json(),
    );
    expect(keyList.map((row) => row.id)).toEqual([b.id, a.id]);

    await call(`/api/admin/keys/${a.id}`, { method: "DELETE", headers: { Cookie: admin } });
    await call(`/api/admin/keys/${b.id}`, { method: "DELETE", headers: { Cookie: admin } });
  });

  test("the keyable provider list is admin-only", async () => {
    const res = await call("/api/admin/keys/providers", { headers: { Cookie: admin } });
    expect(res.status).toBe(200);
    expect(rows(await res.json()).some((entry) => str(entry, "id") === "openrouter")).toBe(true);

    const denied = await call("/api/admin/keys/providers", { headers: { Cookie: student } });
    expect(denied.status).toBe(403);
    expect(str(await denied.json(), "code")).toBe("forbidden");
  });
});

describe("teacher-key managed-disable state (#603)", () => {
  async function seedTeacherKey(): Promise<{ userId: string; provider: string }> {
    const res = await call("/api/settings/keys/openrouter", putInit({ key: "sk-or-v1-pairing123" }, student));
    expect(res.status).toBe(200);
    const row = must(
      await one<{ user_id: string; provider_id: string }>(
        env.DB,
        "SELECT user_id, provider_id FROM teacher_keys WHERE last4 = $last4 ORDER BY updated_at DESC LIMIT 1",
        { last4: "g123" },
      ),
      "seeded teacher key",
    );
    return { userId: row.user_id, provider: row.provider_id };
  }

  test("toggle disable/enable writes disabled_by and disabled_at together", async () => {
    const key = await seedTeacherKey();
    const disable = await call(
      `/api/admin/teacher-keys/${key.userId}/${key.provider}`,
      patchInit({ disabled: true }, admin),
    );
    expect(disable.status).toBe(200);
    expect(await disable.json()).toMatchObject({ userId: key.userId, disabled: true });
    const disabledRow = await one<{ disabled_by: string | null; disabled_at: string | null }>(
      env.DB,
      "SELECT disabled_by, disabled_at FROM teacher_keys WHERE user_id = $uid AND provider_id = $pid",
      { uid: key.userId, pid: key.provider },
    );
    expect(disabledRow?.disabled_by).not.toBeNull();
    expect(disabledRow?.disabled_at).not.toBeNull();

    const enable = await call(
      `/api/admin/teacher-keys/${key.userId}/${key.provider}`,
      patchInit({ disabled: false }, admin),
    );
    expect(enable.status).toBe(200);
    expect(await enable.json()).toMatchObject({ userId: key.userId, disabled: false, disabledAt: null });
    const enabledRow = await one<{ disabled_by: string | null; disabled_at: string | null }>(
      env.DB,
      "SELECT disabled_by, disabled_at FROM teacher_keys WHERE user_id = $uid AND provider_id = $pid",
      { uid: key.userId, pid: key.provider },
    );
    expect(enabledRow?.disabled_by).toBeNull();
    expect(enabledRow?.disabled_at).toBeNull();
  });

  test("an orphan author (disabled_by without disabled_at) renders fail-closed without taking down the admin console", async () => {
    const key = await seedTeacherKey();
    await run(env.DB, "DROP TRIGGER teacher_keys_disable_orphan_author_update");
    await run(env.DB, "UPDATE teacher_keys SET disabled_by = $actor WHERE user_id = $uid AND provider_id = $pid", {
      actor: "u_fx_admin",
      uid: key.userId,
      pid: key.provider,
    });
    await run(
      env.DB,
      "CREATE TRIGGER teacher_keys_disable_orphan_author_update BEFORE UPDATE ON teacher_keys WHEN NEW.disabled_by IS NOT NULL AND NEW.disabled_at IS NULL BEGIN SELECT RAISE(ABORT, 'teacher_keys.disabled_by without disabled_at'); END",
    );

    const list = await call("/api/admin/teacher-keys", { headers: { Cookie: admin } });
    expect(list.status).toBe(200);
    const statuses = rows(await list.json());
    const corrupted = statuses.find(
      (row) => str(row, "userId") === key.userId && str(row, "provider") === key.provider,
    );
    expect(field(corrupted, "disabled")).toBe(true);
    expect(field(corrupted, "disabledAt")).toBeNull();

    const reenable = await call(
      `/api/admin/teacher-keys/${key.userId}/${key.provider}`,
      patchInit({ disabled: false }, admin),
    );
    expect(reenable.status).toBe(200);
    expect(await reenable.json()).toMatchObject({ userId: key.userId, provider: key.provider, disabled: false });
    const repaired = await one<{ disabled_by: string | null; disabled_at: string | null }>(
      env.DB,
      "SELECT disabled_by, disabled_at FROM teacher_keys WHERE user_id = $uid AND provider_id = $pid",
      { uid: key.userId, pid: key.provider },
    );
    expect(repaired?.disabled_by).toBeNull();
    expect(repaired?.disabled_at).toBeNull();
  });

  test("the DB boundary aborts an orphan author; ON DELETE SET NULL keeps the key disabled (#603)", async () => {
    const key = await seedTeacherKey();
    await expect(
      run(env.DB, "UPDATE teacher_keys SET disabled_by = $actor WHERE user_id = $uid AND provider_id = $pid", {
        actor: "u_fx_admin",
        uid: key.userId,
        pid: key.provider,
      }),
    ).rejects.toThrow(/disabled_by without disabled_at/);
    await expect(
      run(
        env.DB,
        "INSERT INTO teacher_keys (user_id, provider_id, key_enc, last4, disabled_by) VALUES ($uid, 'openrouter', 'enc', '0000', $actor)",
        {
          uid: `u_${crypto.randomUUID()}`,
          actor: "u_fx_admin",
        },
      ),
    ).rejects.toThrow(/disabled_by without disabled_at/);

    const disabler = `u_${crypto.randomUUID()}`;
    await run(env.DB, "INSERT INTO users (id, name, lang, created_at) VALUES ($id, 'disabler', 'zh', $at)", {
      id: disabler,
      at: new Date().toISOString(),
    });
    await run(
      env.DB,
      "UPDATE teacher_keys SET disabled_by = $actor, disabled_at = $at WHERE user_id = $uid AND provider_id = $pid",
      { actor: disabler, at: new Date().toISOString(), uid: key.userId, pid: key.provider },
    );
    await run(env.DB, "DELETE FROM users WHERE id = $id", { id: disabler });
    const row = await one<{ disabled_by: string | null; disabled_at: string | null }>(
      env.DB,
      "SELECT disabled_by, disabled_at FROM teacher_keys WHERE user_id = $uid AND provider_id = $pid",
      { uid: key.userId, pid: key.provider },
    );
    expect(row?.disabled_by).toBeNull();
    expect(row?.disabled_at).not.toBeNull();
    const list = await call("/api/admin/teacher-keys", { headers: { Cookie: admin } });
    expect(list.status).toBe(200);
    const status = rows(await list.json()).find(
      (r) => str(r, "userId") === key.userId && str(r, "provider") === key.provider,
    );
    expect(field(status, "disabled")).toBe(true);
    expect(field(status, "disabledAt")).not.toBeNull();
  });

  test("paired writes stay legal under the trigger", async () => {
    const key = await seedTeacherKey();
    await run(
      env.DB,
      "UPDATE teacher_keys SET disabled_by = $actor, disabled_at = $at WHERE user_id = $uid AND provider_id = $pid",
      { actor: "u_fx_admin", at: new Date().toISOString(), uid: key.userId, pid: key.provider },
    );
    await run(
      env.DB,
      "UPDATE teacher_keys SET disabled_by = NULL, disabled_at = NULL WHERE user_id = $uid AND provider_id = $pid",
      { uid: key.userId, pid: key.provider },
    );
    const row = await one<{ disabled_by: string | null; disabled_at: string | null }>(
      env.DB,
      "SELECT disabled_by, disabled_at FROM teacher_keys WHERE user_id = $uid AND provider_id = $pid",
      { uid: key.userId, pid: key.provider },
    );
    expect(row?.disabled_by).toBeNull();
    expect(row?.disabled_at).toBeNull();
  });
});
