import { describe, expect, it } from "vitest";
import type { LlmLedgerNamespace, LlmLedgerShard } from "../src/endpoint/contract";
import type { AvailabilityEntry } from "../src/gateway/gateway-schema";
import { Router } from "../src/gateway/router";

const keyedMember: AvailabilityEntry = {
  provider: "test-keyed",
  model: "m-1",
  credential: "teacher:t1",
  maxConcurrency: 1,
  priority: 0,
};

function routerOf(shard: LlmLedgerShard): Router {
  const ledger: LlmLedgerNamespace = { getByName: () => shard };
  return new Router({ ai: null, ledger, secretOf: () => undefined });
}

describe("Router.pick lease hygiene", () => {
  it("releases the reserved lease instead of leaking it when the ledger reports an out-of-range index", async () => {
    const released: string[] = [];
    const shard: LlmLedgerShard = {
      reserve: async () => ({ index: 7, lease: "lease-orphan" }),
      admit: async () => [true],
      reservesOf: async () => ({}),
      release: async (lease) => {
        released.push(lease);
      },
      settle: async () => {},
      health: async () => [],
      snapshot: async () => [],
    };
    const router = routerOf(shard);
    const decision = await router.pick("interactive", undefined, [keyedMember]);
    expect(decision).toBeNull();
    expect(released).toEqual(["lease-orphan"]);
  });

  it("keeps returning the leased candidate when the index is in range", async () => {
    const released: string[] = [];
    const shard: LlmLedgerShard = {
      reserve: async () => ({ index: 0, lease: "lease-good" }),
      admit: async () => [true],
      reservesOf: async () => ({}),
      release: async (lease) => {
        released.push(lease);
      },
      settle: async () => {},
      health: async () => [],
      snapshot: async () => [],
    };
    const router = routerOf(shard);
    const decision = await router.pick("interactive", undefined, [keyedMember]);
    expect(decision).toMatchObject({ kind: "leased", lease: "lease-good" });
    expect(decision?.kind === "leased" && decision.entry.credential).toBe("teacher:t1");
    expect(released).toEqual([]);
  });
});
