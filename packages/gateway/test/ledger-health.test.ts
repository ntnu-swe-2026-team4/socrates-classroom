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

describe("Router.health (admin observability fan-out)", () => {
  it("aggregates snapshots from every requested shard in request order", async () => {
    const shards = {
      platform: shardOf(async () => [entry({ inFlight: 2, leases: 2 })]),
      "admin:ak_1": shardOf(async () => [
        entry({ credential: "admin:ak_1", cooldown: true, failureClass: "rate_limit" }),
      ]),
    };
    const health = await routerOf(namespaceOf(shards)).health(["platform", "admin:ak_1"]);
    expect(health).toEqual({
      degraded: false,
      credentials: [
        entry({ inFlight: 2, leases: 2 }),
        entry({ credential: "admin:ak_1", cooldown: true, failureClass: "rate_limit" }),
      ],
    });
  });

  it("marks the fleet degraded and keeps the reachable shards when one shard fails", async () => {
    const shards = {
      platform: shardOf(async () => [entry({ inFlight: 1 })]),
      "admin:ak_1": shardOf(async () => {
        throw new Error("rpc blown");
      }),
    };
    const health = await routerOf(namespaceOf(shards)).health(["platform", "admin:ak_1"]);
    expect(health.degraded).toBe(true);
    expect(health.credentials).toEqual([entry({ inFlight: 1 })]);
  });

  it("is degraded with no entries when the ledger namespace is absent", async () => {
    const health = await routerOf(null).health(["platform"]);
    expect(health).toEqual({ degraded: true, credentials: [] });
  });

  it("treats a shard that misses its deadline as failed without failing the whole read", async () => {
    const shards = {
      platform: shardOf(() => new Promise<LedgerHealthEntry[]>(() => {})),
      "admin:ak_1": shardOf(async () => [entry({ credential: "admin:ak_1", failures: 3 })]),
    };
    const health = await routerOf(namespaceOf(shards), 10).health(["platform", "admin:ak_1"]);
    expect(health.degraded).toBe(true);
    expect(health.credentials).toEqual([entry({ credential: "admin:ak_1", failures: 3 })]);
  });

  it("reports an empty healthy fleet when every shard is unknown to the ledger", async () => {
    const shards = { platform: shardOf(async () => []) };
    const health = await routerOf(namespaceOf(shards)).health(["platform"]);
    expect(health).toEqual({ degraded: false, credentials: [] });
  });
});
