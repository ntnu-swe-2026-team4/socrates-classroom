import type { z } from "zod";
import { env } from "cloudflare:workers";
import { applyD1Migrations, evictAllDurableObjects, listDurableObjectIds, runInDurableObject } from "cloudflare:test";
import { AdminHealthSchema } from "@socrates/contract";
import { afterEach, beforeAll, describe, expect, inject, onTestFinished, test, vi } from "vitest";
import { run } from "@socrates/lib/d1";
import { FIXTURE_PASSWORD, seedFixture } from "../src/seed";
import { call, cookieOf, str } from "./helpers";

const migrations = inject("d1Migrations");

function jsonInit(body: unknown, cookie?: string): RequestInit {
  return {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(body),
  };
}

async function login(email: string, password = FIXTURE_PASSWORD): Promise<string> {
  const res = await call("/api/auth/login", jsonInit({ email, password }));
  expect(res.status).toBe(200);
  return cookieOf(res);
}

function ledgerNamespace() {
  const namespace = env.RoutingLedger;
  if (!namespace) throw new Error("RoutingLedger binding missing");
  return namespace;
}

async function reserve(credential: string, provider: string, model: string, maxConcurrency = 4): Promise<string> {
  const reservation = await ledgerNamespace()
    .getByName(credential)
    .reserve([{ key: { provider, model, credential }, maxConcurrency }], 60_000);
  if (!reservation) throw new Error("reservation refused");
  return reservation.lease;
}

async function settle(credential: string, lease: string, kind: "ok" | "rate_limit"): Promise<void> {
  await ledgerNamespace().getByName(credential).settle(lease, kind);
}

async function healthOf(cookie: string): Promise<z.infer<typeof AdminHealthSchema>> {
  const res = await call("/api/admin/health", { headers: { Cookie: cookie } });
  expect(res.status).toBe(200);
  return AdminHealthSchema.parse(await res.json());
}

async function insertAdminKey(id: string, provider: string, verifiedAt: string): Promise<void> {
  await run(
    env.DB,
    `INSERT INTO admin_keys (id, provider_id, key_enc, last4, max_concurrency, monthly_quota_usd, sort_order, updated_at, zdr_status, zdr_retention_source, zdr_verified_at)
     VALUES ($id, $provider, 'enc', 'abcd', 4, NULL, 0, $at, 'approved', 'https://example.com/retention', $verified)`,
    { id, provider, at: new Date().toISOString(), verified: verifiedAt },
  );
  await run(
    env.DB,
    `INSERT INTO admin_key_models (admin_key_id, model, max_concurrency, sort_order, updated_at)
     VALUES ($id, 'z-ai/glm-5.3-flash', 4, 0, $at)`,
    { id, at: new Date().toISOString() },
  );
}

let admin: string;
let student: string;

afterEach(async () => {
  const namespace = ledgerNamespace();
  for (const id of await listDurableObjectIds(namespace)) {
    await runInDurableObject(namespace.get(id), async (_instance, state) => {
      await state.storage.deleteAlarm();
      await state.storage.deleteAll();
    });
  }
  await evictAllDurableObjects();
});

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
  admin = await login("admin@socrates.tw");
  student = await login("student-a@socrates.tw");
});

describe("GET /api/admin/health (#753)", () => {
  test("is denied to anonymous callers and to non-admin sessions", async () => {
    expect((await call("/api/admin/health")).status).toBe(401);
    const denied = await call("/api/admin/health", { headers: { Cookie: student } });
    expect(denied.status).toBe(403);
    expect(str(await denied.json(), "code")).toBe("forbidden");
  });

  test("reports readable D1 storage and an undegraded ledger to admins", async () => {
    const health = await healthOf(admin);
    expect(health.storage).toMatchObject({ limitBytes: 10_000_000_000, state: "ok" });
    expect(health.storage.bytes).toBeGreaterThan(0);
    expect(health.ledger.degraded).toBe(false);
  });

  test("surfaces learned cooldowns and live leases of the platform shard", async () => {
    for (let i = 0; i < 5; i += 1) {
      const lease = await reserve("platform", "openrouter", "z-ai/glm-5.3-flash");
      await settle("platform", lease, "rate_limit");
    }
    const busyLease = await reserve("platform", "workers-ai", "@cf/zai-org/glm-5.3");

    const health = await healthOf(admin);
    expect(health.ledger.degraded).toBe(false);
    expect(health.ledger.credentials).toEqual([
      expect.objectContaining({
        provider: "openrouter",
        model: "z-ai/glm-5.3-flash",
        credential: "platform",
        cooldown: true,
        failureClass: "rate_limit",
        failures: 5,
        inFlight: 0,
        leases: 0,
        tombstones: 0,
      }),
      expect.objectContaining({
        provider: "workers-ai",
        model: "@cf/zai-org/glm-5.3",
        credential: "platform",
        cooldown: false,
        inFlight: 1,
        leases: 1,
        tombstones: 0,
      }),
    ]);
    await settle("platform", busyLease, "ok");
  });

  test("polls each attested admin BYOK key as its own shard", async () => {
    await insertAdminKey("ak_health_1", "openrouter", new Date().toISOString().slice(0, 10));
    const credential = "admin:ak_health_1";
    const lease = await reserve(credential, "openrouter", "z-ai/glm-5.3-flash");
    const health = await healthOf(admin);
    expect(health.ledger.credentials).toEqual([
      expect.objectContaining({ credential, provider: "openrouter", inFlight: 1, leases: 1 }),
    ]);
    await settle(credential, lease, "ok");
  });

  test("admin keys without a fresh attestation stay outside the observed fleet", async () => {
    await insertAdminKey("ak_health_stale", "glm", "2020-01-01");
    const credential = "admin:ak_health_stale";
    const lease = await reserve(credential, "glm", "z-ai/glm-5.3-flash");
    const health = await healthOf(admin);
    expect(health.ledger.credentials.some((entry) => entry.credential === credential)).toBe(false);
    await settle(credential, lease, "ok");
  });
});

describe("RoutingLedger.snapshot (#753)", () => {
  test("counts leases and tombstones per key and sweeps expired leases on read", async () => {
    const credential = "teacher:t_snapshot";
    const key = { provider: "openrouter", model: "z-ai/glm-5.3-flash", credential };
    const otherKey = { provider: "workers-ai", model: "@cf/zai-org/glm-5.3", credential };
    const stub = ledgerNamespace().getByName(credential);
    const first = await stub.reserve([{ key, maxConcurrency: 1 }], 60_000);
    if (!first) throw new Error("first reservation refused");
    const second = await stub.reserve([{ key, maxConcurrency: 2 }], 60_000);
    if (!second) throw new Error("second reservation refused");
    await stub.release(first.lease);
    const extra = await stub.reserve([{ key: otherKey, maxConcurrency: 2 }], 60_000);
    if (!extra) throw new Error("extra reservation refused");
    await stub.release(extra.lease);

    expect(await stub.snapshot()).toEqual([
      {
        provider: key.provider,
        model: key.model,
        credential,
        inFlight: 1,
        inFlightProvider: 1,
        cooldown: false,
        failureClass: null,
        failures: 0,
        leases: 1,
        tombstones: 0,
      },
      {
        provider: otherKey.provider,
        model: otherKey.model,
        credential,
        inFlight: 0,
        inFlightProvider: 0,
        cooldown: false,
        failureClass: null,
        failures: 0,
        leases: 0,
        tombstones: 0,
      },
    ]);

    let now = Date.now();
    const clock = vi.spyOn(Date, "now").mockImplementation(() => now);
    onTestFinished(() => clock.mockRestore());
    now += 60_000;
    expect(await stub.snapshot()).toEqual([
      expect.objectContaining({
        provider: key.provider,
        credential,
        inFlight: 0,
        inFlightProvider: 0,
        leases: 0,
        tombstones: 1,
      }),
      expect.objectContaining({
        provider: otherKey.provider,
        credential,
        inFlight: 0,
        inFlightProvider: 0,
        leases: 0,
        tombstones: 0,
      }),
    ]);
    await stub.release(second.lease);
  });
});
