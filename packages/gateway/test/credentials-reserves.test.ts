import { describe, expect, it, vi } from "vitest";
import type { LlmEnv } from "../src/env";
import { RESERVES_READ_DEADLINE_MS, reservesOf } from "../src/credentials";

const envWithReserves = (report: () => Promise<Record<string, number>>): Pick<LlmEnv, "RoutingLedger"> => ({
  RoutingLedger: {
    getByName: () => ({
      reserve: async () => null,
      admit: async () => [],
      reservesOf: report,
      release: async () => {},
      settle: async () => {},
      health: async () => [],
      snapshot: async () => [],
    }),
  },
});

describe("reservesOf ledger read (#476)", () => {
  it("returns the shard report and clears its deadline timer when the shard answers", async () => {
    vi.useFakeTimers();
    try {
      const env = envWithReserves(() => Promise.resolve({ "openrouter|glm-4.6": 0.4 }));
      const pending = reservesOf(env, "admin:ak_1");
      await expect(pending).resolves.toEqual({ "openrouter|glm-4.6": 0.4 });
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("fails open to an empty report when the shard read rejects", async () => {
    const env = envWithReserves(() => Promise.reject(new Error("ledger down")));
    await expect(reservesOf(env, "admin:ak_1")).resolves.toEqual({});
  });

  it("fails open to an empty report when the shard read outlives the deadline", async () => {
    vi.useFakeTimers();
    try {
      const env = envWithReserves(() => new Promise<Record<string, number>>(() => {}));
      const pending = reservesOf(env, "admin:ak_1");
      await vi.advanceTimersByTimeAsync(RESERVES_READ_DEADLINE_MS);
      await expect(pending).resolves.toEqual({});
    } finally {
      vi.useRealTimers();
    }
  });
});
