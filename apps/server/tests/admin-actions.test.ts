import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { AdminActionSchema, StoredAdminJsonCodec } from "@socrates/contract";
import { beforeAll, describe, expect, test } from "vitest";
import { inject } from "vitest";
import { z } from "zod";
import { all, run } from "@socrates/lib/d1";
import { FIXTURE_PASSWORD, seedFixture } from "../src/seed";
import { call, cookieOf, field, must, str } from "./helpers";

const migrations = inject("d1Migrations");

const AdminActionFeedSchema = z.object({
  items: z.array(AdminActionSchema),
  nextCursor: z.number().nullable(),
});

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

async function login(email: string, password = FIXTURE_PASSWORD): Promise<string> {
  const res = await call("/api/auth/login", jsonInit({ email, password }));
  expect(res.status).toBe(200);
  return cookieOf(res);
}

async function createAdminKey(cookie: string, key = "sk-or-v1-audittest1") {
  const res = await call("/api/admin/keys", jsonInit({ provider: "openrouter", key }, cookie));
  expect(res.status).toBe(201);
  return { id: str(await res.json(), "id") };
}

async function actions(): Promise<Array<Record<string, unknown>>> {
  return await all<Record<string, unknown>>(
    env.DB,
    "SELECT actor_id, action, target, before_json, after_json FROM admin_actions ORDER BY id DESC",
  );
}

function payload(column: unknown): unknown {
  return StoredAdminJsonCodec.decode(JSON.parse(String(column)));
}

let admin: string;
let student: string;

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
  admin = await login("admin@socrates.tw");
  student = await login("student-a@socrates.tw");
});

describe("admin action audit log (#359)", () => {
  test("key CRUD writes audit rows atomically, never with key material", async () => {
    const key = await createAdminKey(admin);
    let rows = await actions();
    expect(rows[0]).toMatchObject({
      actor_id: "u_fx_admin",
      action: "admin_key.create",
      target: `admin_key:${key.id}`,
    });
    const createdRow = rows[0];
    expect(field(createdRow, "before_json")).toBeNull();
    expect(payload(field(createdRow, "after_json"))).toEqual({
      provider: "openrouter",
      last4: "est1",
      maxConcurrency: null,
      monthlyQuotaUsd: null,
      quotaWindow: "monthly",
    });
    expect(JSON.stringify(createdRow)).not.toContain("sk-or-");

    const updated = await call(`/api/admin/keys/${key.id}`, putInit({ monthlyQuotaUsd: 5, maxConcurrency: 3 }, admin));
    expect(updated.status).toBe(200);
    rows = await actions();
    expect(rows[0]).toMatchObject({ action: "admin_key.update", target: `admin_key:${key.id}` });
    const before = payload(rows[0]?.before_json);
    const after = payload(rows[0]?.after_json);
    expect(before).toEqual({
      provider: "openrouter",
      last4: "est1",
      maxConcurrency: null,
      monthlyQuotaUsd: null,
      quotaWindow: "monthly",
    });
    expect(after).toEqual({
      provider: "openrouter",
      last4: "est1",
      maxConcurrency: 3,
      monthlyQuotaUsd: 5,
      quotaWindow: "monthly",
    });
    expect(JSON.stringify(rows[0])).not.toContain("sk-or-");

    const memberRow = await call(
      `/api/admin/keys/${key.id}/models`,
      putInit({ model: "z-ai/glm-5.3-flash", maxConcurrency: 2 }, admin),
    );
    expect(memberRow.status).toBe(200);
    rows = await actions();
    expect(rows[0]).toMatchObject({
      action: "admin_key_model.upsert",
      target: `admin_key:${key.id}`,
    });
    expect(payload(rows[0]?.after_json)).toMatchObject({
      model: "z-ai/glm-5.3-flash",
      maxConcurrency: 2,
    });

    const removed = await call(`/api/admin/keys/${key.id}`, { method: "DELETE", headers: { Cookie: admin } });
    expect(removed.status).toBe(204);
    rows = await actions();
    expect(rows[0]).toMatchObject({ action: "admin_key.delete", target: `admin_key:${key.id}` });
  });

  test("quota window and per-leg caps are recorded in audit payloads (#476)", async () => {
    const created = await call(
      "/api/admin/keys",
      jsonInit({ provider: "openrouter", key: "sk-or-v1-auditquota476", quotaWindow: "weekly" }, admin),
    );
    expect(created.status).toBe(201);
    const id = str(await created.json(), "id");
    try {
      let rows = await actions();
      expect(rows[0]).toMatchObject({ action: "admin_key.create", target: `admin_key:${id}` });
      expect(payload(rows[0]?.after_json)).toMatchObject({ quotaWindow: "weekly" });

      const updated = await call(`/api/admin/keys/${id}`, putInit({ quotaWindow: "rolling7d" }, admin));
      expect(updated.status).toBe(200);
      rows = await actions();
      expect(rows[0]).toMatchObject({ action: "admin_key.update", target: `admin_key:${id}` });
      expect(payload(rows[0]?.before_json)).toMatchObject({ quotaWindow: "weekly" });
      expect(payload(rows[0]?.after_json)).toMatchObject({ quotaWindow: "rolling7d" });

      const firstLeg = await call(
        `/api/admin/keys/${id}/models`,
        putInit({ model: "z-ai/glm-5.3-flash", rpmLimit: 120, spendCapMonthly: 4.5 }, admin),
      );
      expect(firstLeg.status).toBe(200);
      rows = await actions();
      expect(rows[0]).toMatchObject({ action: "admin_key_model.upsert", target: `admin_key:${id}` });
      expect(rows[0]?.before_json).toBeNull();
      expect(payload(rows[0]?.after_json)).toMatchObject({ rpmLimit: 120, spendCapMonthly: 4.5 });

      const capped = await call(
        `/api/admin/keys/${id}/models`,
        putInit({ model: "z-ai/glm-5.3-flash", rpmLimit: 60, spendCapMonthly: 2.5 }, admin),
      );
      expect(capped.status).toBe(200);
      rows = await actions();
      expect(payload(rows[0]?.before_json)).toMatchObject({ rpmLimit: 120, spendCapMonthly: 4.5 });
      expect(payload(rows[0]?.after_json)).toMatchObject({ rpmLimit: 60, spendCapMonthly: 2.5 });

      const droppedLeg = await call(`/api/admin/keys/${id}/models/${encodeURIComponent("z-ai/glm-5.3-flash")}`, {
        method: "DELETE",
        headers: { Cookie: admin },
      });
      expect(droppedLeg.status).toBe(204);
      rows = await actions();
      expect(rows[0]).toMatchObject({ action: "admin_key_model.delete", target: `admin_key:${id}` });
      expect(payload(rows[0]?.before_json)).toMatchObject({
        model: "z-ai/glm-5.3-flash",
        rpmLimit: 60,
        spendCapMonthly: 2.5,
      });

      const removed = await call(`/api/admin/keys/${id}`, { method: "DELETE", headers: { Cookie: admin } });
      expect(removed.status).toBe(204);
      rows = await actions();
      expect(rows[0]).toMatchObject({ action: "admin_key.delete", target: `admin_key:${id}` });
      expect(payload(rows[0]?.before_json)).toMatchObject({ quotaWindow: "rolling7d" });
    } finally {
      await call(`/api/admin/keys/${id}`, { method: "DELETE", headers: { Cookie: admin } });
    }
  });

  test("a failed write leaves no audit row behind (same-batch rollback)", async () => {
    const key = await createAdminKey(admin, "sk-or-v1-rollback01");
    const before = await actions();

    const dupe = await call("/api/admin/keys", jsonInit({ provider: "openrouter", key: "sk-or-v1-rollback02" }, admin));
    expect(dupe.status).toBe(409);
    expect(await actions()).toEqual(before);

    const missing = await call("/api/admin/keys/ak_none", putInit({ monthlyQuotaUsd: 5 }, admin));
    expect(missing.status).toBe(404);
    expect(await actions()).toEqual(before);

    const dupeUser = await call(
      "/api/admin/users",
      jsonInit({ name: "重複", email: "admin@socrates.tw", password: "Pw7qx9Kz2Vt!mQe" }, admin),
    );
    expect(dupeUser.status).toBe(409);
    expect(await actions()).toEqual(before);

    await call(`/api/admin/keys/${key.id}`, { method: "DELETE", headers: { Cookie: admin } });
  });

  test("the action feed is admin-only, newest first, paginated", async () => {
    const anonymous = await call("/api/admin/actions");
    expect(anonymous.status).toBe(401);

    const denied = await call("/api/admin/actions", { headers: { Cookie: student } });
    expect(denied.status).toBe(403);
    expect(str(await denied.json(), "code")).toBe("forbidden");

    const feed = await call("/api/admin/actions?limit=3", { headers: { Cookie: admin } });
    expect(feed.status).toBe(200);
    const page = AdminActionFeedSchema.parse(await feed.json());
    expect(page.items.length).toBeLessThanOrEqual(3);
    const ids = page.items.map((item) => item.id);
    expect([...ids].sort((a, b) => b - a)).toEqual(ids);

    const cursor = page.nextCursor;
    if (cursor !== null) {
      const next = await call(`/api/admin/actions?limit=3&cursor=${cursor}`, { headers: { Cookie: admin } });
      expect(next.status).toBe(200);
      const nextPage = AdminActionFeedSchema.parse(await next.json());
      expect(nextPage.items.length).toBeGreaterThan(0);
      expect(nextPage.items.every((item) => item.id < cursor)).toBe(true);
    }
  });

  test("the feed filters by target prefix and time window", async () => {
    const key = await createAdminKey(admin, "sk-or-v1-auditfilter");
    const user = await call(
      "/api/admin/users",
      jsonInit({ name: "稽核測試", email: "audit-filter@socrates.tw", password: "Pw7qx9Kz2Vt!mQe" }, admin),
    );
    expect(user.status).toBe(201);
    const userId = str(await user.json(), "id");

    const byUser = AdminActionFeedSchema.parse(
      await (
        await call(`/api/admin/actions?target=${encodeURIComponent(`user:${userId}`)}`, { headers: { Cookie: admin } })
      ).json(),
    );
    expect(byUser.items.length).toBeGreaterThanOrEqual(1);
    expect(byUser.items.every((item) => item.target === `user:${userId}`)).toBe(true);

    const byKeyPrefix = AdminActionFeedSchema.parse(
      await (await call("/api/admin/actions?target=admin_key", { headers: { Cookie: admin } })).json(),
    );
    expect(byKeyPrefix.items.length).toBeGreaterThanOrEqual(1);
    expect(byKeyPrefix.items.every((item) => item.target.startsWith("admin_key"))).toBe(true);
    expect(byKeyPrefix.items.some((item) => item.target.startsWith("user:"))).toBe(false);

    const anchor = Date.parse(must(byKeyPrefix.items[0], "latest audit row").createdAt);
    const since = new Date(anchor - 60_000).toISOString();
    const until = new Date(anchor + 60_000).toISOString();
    const windowed = AdminActionFeedSchema.parse(
      await (
        await call(`/api/admin/actions?since=${encodeURIComponent(since)}&until=${encodeURIComponent(until)}`, {
          headers: { Cookie: admin },
        })
      ).json(),
    );
    expect(windowed.items.length).toBeGreaterThanOrEqual(1);

    const empty = AdminActionFeedSchema.parse(
      await (await call("/api/admin/actions?until=2000-01-01T00:00:00.000Z", { headers: { Cookie: admin } })).json(),
    );
    expect(empty.items).toEqual([]);

    const coarse = await call("/api/admin/actions?since=2026-01-01T00:00:00Z", { headers: { Cookie: admin } });
    expect(coarse.status).toBe(422);

    const bad = await call("/api/admin/actions?since=not-a-date", { headers: { Cookie: admin } });
    expect(bad.status).toBe(422);

    await run(env.DB, "INSERT INTO admin_actions (actor_id, action, target, created_at) VALUES ($a, $act, $t, $at)", {
      a: "u_fx_admin",
      act: "admin_key.update",
      t: "admin_ke%sentinel",
      at: new Date().toISOString(),
    });
    const escaped = AdminActionFeedSchema.parse(
      await (
        await call(`/api/admin/actions?target=${encodeURIComponent("admin_ke%")}`, { headers: { Cookie: admin } })
      ).json(),
    );
    expect(escaped.items.length).toBe(1);
    expect(escaped.items[0]?.target).toBe("admin_ke%sentinel");
    const noWildcard = AdminActionFeedSchema.parse(
      await (
        await call(`/api/admin/actions?target=${encodeURIComponent("admin_keX")}`, { headers: { Cookie: admin } })
      ).json(),
    );
    expect(noWildcard.items).toEqual([]);

    await call(`/api/admin/keys/${key.id}`, { method: "DELETE", headers: { Cookie: admin } });
  });

  test("user, settings, and notification mutations also write audit rows", async () => {
    const current = await call("/api/admin/settings", { headers: { Cookie: admin } });
    expect(current.status).toBe(200);
    const currentAxes = field(await current.json(), "reportAxes");

    const user = await call(
      "/api/admin/users",
      jsonInit({ name: "稽核帳號", email: "audit-user@socrates.tw", password: "Pw7qx9Kz2Vt!mQe" }, admin),
    );
    expect(user.status).toBe(201);
    const userId = str(await user.json(), "id");
    let rows = await actions();
    expect(rows[0]).toMatchObject({ actor_id: "u_fx_admin", action: "admin_user.create", target: `user:${userId}` });
    expect(payload(rows[0]?.after_json)).toEqual({ name: "稽核帳號", email: "audit-user@socrates.tw" });

    const disabled = await call(`/api/admin/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: admin },
      body: JSON.stringify({ disabled: true }),
    });
    expect(disabled.status).toBe(200);
    rows = await actions();
    expect(rows[0]).toMatchObject({ actor_id: "u_fx_admin", action: "admin_user.disable", target: `user:${userId}` });
    expect(payload(rows[0]?.before_json)).toEqual({ disabled: false });
    expect(payload(rows[0]?.after_json)).toEqual({ disabled: true });

    const settings = await call("/api/admin/settings", putInit({ reportAxes: "teacher" }, admin));
    expect(settings.status).toBe(200);
    rows = await actions();
    expect(rows[0]).toMatchObject({ actor_id: "u_fx_admin", action: "settings.report_axes", target: "settings" });
    expect(payload(rows[0]?.before_json)).toEqual({ reportAxes: currentAxes });
    expect(payload(rows[0]?.after_json)).toEqual({ reportAxes: "teacher" });

    const notification = await call(
      "/api/admin/notifications",
      jsonInit({ title: "稽核測試通知", body: "audit log coverage" }, admin),
    );
    expect(notification.status).toBe(201);
    const notificationId = str(await notification.json(), "id");
    rows = await actions();
    expect(rows[0]).toMatchObject({
      actor_id: "u_fx_admin",
      action: "notification.broadcast",
      target: `notification:${notificationId}`,
    });
    expect(payload(rows[0]?.after_json)).toEqual({ title: "稽核測試通知" });
    expect(JSON.stringify(rows)).not.toContain("sk-or-");
  });

  test("topic translation admin endpoints write audit rows (#658)", async () => {
    await run(
      env.DB,
      `INSERT INTO topics (id, owner_id, title, statement, summary, prompts, created_at, source_lang)
       VALUES ('zz_audit_topic', 'u_fx_lin', '稽核主題', '稽核陳述', null, '[]', '2026-01-01', NULL)`,
    );
    try {
      const source = await call(
        "/api/admin/topics/zz_audit_topic/source-language",
        jsonInit({ sourceLang: "zh" }, admin),
      );
      expect(source.status).toBe(202);
      let rows = await actions();
      expect(rows[0]).toMatchObject({
        actor_id: "u_fx_admin",
        action: "topic_translation.source_language",
        target: "topic:zz_audit_topic",
      });
      expect(payload(rows[0]?.after_json)).toEqual({ sourceLang: "zh", axesLang: null });

      const backfill = await call("/api/admin/topics/backfill?after=zz_audit_", {
        method: "POST",
        headers: { Cookie: admin },
      });
      expect(backfill.status).toBe(202);
      rows = await actions();
      expect(rows[0]).toMatchObject({
        actor_id: "u_fx_admin",
        action: "topic_translation.backfill",
        target: "topic_translation_jobs",
      });
      expect(payload(rows[0]?.after_json)).toEqual({ after: "zz_audit_", retryFailed: false });
      expect(JSON.stringify(rows)).not.toContain("sk-or-");
    } finally {
      await run(env.DB, "DELETE FROM topic_translation_jobs WHERE topic_id = 'zz_audit_topic'");
      await run(env.DB, "DELETE FROM topics WHERE id = 'zz_audit_topic'");
    }
  });

  test("key and member ordering write audit rows without key material (#390)", async () => {
    const key = await createAdminKey(admin, "sk-or-v1-auditorder");
    const legRes = await call(`/api/admin/keys/${key.id}/models`, putInit({ model: "z-ai/glm-5.3-flash" }, admin));
    expect(legRes.status).toBe(200);
    const secondRes = await call(`/api/admin/keys/${key.id}/models`, putInit({ model: "z-ai/glm-4.7-flash" }, admin));
    expect(secondRes.status).toBe(200);

    const legOrder = await call(
      `/api/admin/keys/${key.id}/models/order`,
      putInit({ models: ["z-ai/glm-4.7-flash", "z-ai/glm-5.3-flash"] }, admin),
    );
    expect(legOrder.status).toBe(200);
    const keyOrder = await call("/api/admin/keys/order", putInit({ keys: [key.id] }, admin));
    expect(keyOrder.status).toBe(200);

    const rows = await actions();
    const legRow = rows.find((row) => row.action === "admin_key_model.order");
    expect(legRow?.target).toBe(`admin_key:${key.id}`);
    expect(payload(legRow?.after_json)).toEqual({
      models: ["z-ai/glm-4.7-flash", "z-ai/glm-5.3-flash"],
    });
    const keyRow = rows.find((row) => row.action === "admin_key.order");
    expect(keyRow?.target).toBe("admin_keys");
    expect(payload(keyRow?.after_json)).toEqual({ keys: [key.id] });
    expect(JSON.stringify(rows)).not.toContain("sk-or-");
  });
});
