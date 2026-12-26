import { describe, expect, it, vi } from "vitest";
import type { LedgerHealthEntry } from "@socrates/contract";
import { Router } from "@socrates/gateway/gateway/router";
import type { LlmLedgerNamespace, LlmLedgerShard } from "@socrates/gateway/endpoint/contract";

const entry = (overrides: Partial<LedgerHealthEntry> = {}): LedgerHealthEntry => ({
  provider: "openrouter",
  model: "z-ai/glm-5.3-flash",
  credential: "platform",
  inFlight: 0,
  inFlightProvider: 0,
  cooldown: false,
  failureClass: null,
  failures: 0,
  leases: 0,
  tombstones: 0,
  ...overrides,
});

function shardOf(snapshot: () => Promise<LedgerHealthEntry[]>): LlmLedgerShard {
  return {
    reserve: vi.fn(),
    admit: vi.fn(),
    release: vi.fn(),
    settle: vi.fn(),
    health: vi.fn(async () => []),
    reservesOf: vi.fn(async () => ({})),
    snapshot: vi.fn(snapshot),
  };
}

function namespaceOf(shards: Record<string, LlmLedgerShard>): LlmLedgerNamespace {
  return { getByName: (name) => must(shards[name], `shard ${name}`) };
}

function must<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`missing ${what}`);
  return value;
}

const routerOf = (ledger: LlmLedgerNamespace | null, settleDeadlineMs?: number) =>
  new Router({ ai: null, ledger, secretOf: () => undefined, settleDeadlineMs });

describe("Router.ledgerHealth (admin observability fan-out)", () => {
  it("aggregates snapshots from every requested shard in request order", async () => {
    const shards = {
      platform: shardOf(async () => [entry({ inFlight: 2, leases: 2 })]),
      "admin:ak_1": shardOf(async () => [
        entry({ credential: "admin:ak_1", cooldown: true, failureClass: "rate_limit" }),
      ]),
    };
    const health = await routerOf(namespaceOf(shards)).ledgerHealth(["platform", "admin:ak_1"]);
    expect(health).toEqual({
      degraded: false,
      credentials: [
        entry({ inFlight: 2, leases: 2 }),
        entry({ credential: "admin:ak_1", cooldown: true, failureClass: "rate_limit" }),
      ],
    });
  });

  it("marks the fleet degraded and keeps the reachable shards when one shard fails", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const shards = {
        platform: shardOf(async () => [entry({ inFlight: 1 })]),
        "admin:ak_1": shardOf(async () => {
          throw new Error("rpc blown");
        }),
      };
      const health = await routerOf(namespaceOf(shards)).ledgerHealth(["platform", "admin:ak_1"]);
      expect(health.degraded).toBe(true);
      expect(health.credentials).toEqual([entry({ inFlight: 1 })]);
      const logged = warn.mock.calls.map((call) => String(call[0])).join("\n");
      expect(logged).not.toContain("routing without accounting");
      expect(logged).toContain("health read marked degraded");
    } finally {
      warn.mockRestore();
    }
  });

  it("is degraded with no entries when the ledger namespace is absent", async () => {
    const health = await routerOf(null).ledgerHealth(["platform"]);
    expect(health).toEqual({ degraded: true, credentials: [] });
  });

  it("treats a shard that misses its deadline as failed without failing the whole read", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const shards = {
        platform: shardOf(() => new Promise<LedgerHealthEntry[]>(() => {})),
        "admin:ak_1": shardOf(async () => [entry({ credential: "admin:ak_1", failures: 3 })]),
      };
      const health = await routerOf(namespaceOf(shards), 10).ledgerHealth(["platform", "admin:ak_1"]);
      expect(health.degraded).toBe(true);
      expect(health.credentials).toEqual([entry({ credential: "admin:ak_1", failures: 3 })]);
      const logged = warn.mock.calls.map((call) => String(call[0])).join("\n");
      expect(logged).toContain("health read marked degraded");
      expect(logged).not.toContain("outcome unknown");
      expect(logged).not.toContain("routing without accounting");
    } finally {
      warn.mockRestore();
    }
  });

  it("keeps routing failure warnings distinct from health read failures", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const shard: LlmLedgerShard = {
        ...shardOf(async () => []),
        reserve: vi.fn(async () => {
          throw new Error("rpc down");
        }),
      };
      const router = routerOf(namespaceOf({ "teacher:t1": shard }));
      const decision = await router.pick("interactive", undefined, [
        {
          provider: "openrouter",
          model: "z-ai/glm-5.3-flash",
          credential: "teacher:t1",
          maxConcurrency: 1,
          priority: 0,
        },
      ]);
      expect(decision).toMatchObject({ kind: "routed-untracked" });
      const logged = warn.mock.calls.map((call) => String(call[0])).join("\n");
      expect(logged).toContain("routing without accounting");
      expect(logged).not.toContain("health read marked degraded");
    } finally {
      warn.mockRestore();
    }
  });

  it("reports an empty healthy fleet when every shard is unknown to the ledger", async () => {
    const shards = { platform: shardOf(async () => []) };
    const health = await routerOf(namespaceOf(shards)).ledgerHealth(["platform"]);
    expect(health).toEqual({ degraded: false, credentials: [] });
  });

  it.each([1, 2, 5])("polls all %i shards concurrently without serializing their deadlines", async (width) => {
    let active = 0;
    let peak = 0;
    const credentials = Array.from({ length: width }, (_, index) => (index === 0 ? "platform" : `admin:ak_${index}`));
    const shards: Record<string, LlmLedgerShard> = {};
    for (const credential of credentials) {
      shards[credential] = shardOf(async () => {
        active += 1;
        peak = Math.max(peak, active);
        await Promise.resolve();
        active -= 1;
        return [entry({ credential })];
      });
    }
    const health = await routerOf(namespaceOf(shards)).ledgerHealth(credentials);
    expect(peak).toBe(width);
    expect(health.credentials.map((item) => item.credential)).toEqual(credentials);
  });
});
