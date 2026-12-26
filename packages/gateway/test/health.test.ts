import { describe, expect, it, vi } from "vitest";
import type { LlmLedgerCooldown, LlmLedgerNamespace } from "../src/endpoint/contract";
import type { FailureClass } from "../src/gateway/failure-class";
import type { CooldownState } from "../src/gateway/ledger";
import {
  coolingSnapshotsOf,
  LEDGER_HEALTH_DEADLINE_MS,
  scopeOfCredential,
  systemHealthOf,
  systemHealthOfShards,
} from "../src/gateway/health";

const NOW = 1_000_000;

const cooling = (until: number, failureClass: FailureClass = "general"): CooldownState => ({
  kind: "cooling",
  failures: 6,
  failureClass,
  until,
});

const healthy = (failures = 0): CooldownState => ({ kind: "healthy", failures });

const namespaceOf = (
  shards: Record<string, { health(teacherId: string | null): Promise<LlmLedgerCooldown[]> }>,
  requested: string[] = [],
): LlmLedgerNamespace => ({
  getByName: (shard: string) => {
    requested.push(shard);
    const stub = shards[shard];
    if (!stub) throw new Error(`unexpected shard: ${shard}`);
    return {
      reserve: async () => null,
      admit: async () => [],
      reservesOf: async () => ({}),
      release: async () => {},
      settle: async () => {},
      health: stub.health,
      snapshot: async () => [],
    };
  },
});

describe("scopeOfCredential", () => {
  it("maps platform and admin credentials to the platform scope", () => {
    expect(scopeOfCredential("platform", null)).toBe("platform");
    expect(scopeOfCredential("admin:k_1", null)).toBe("platform");
    expect(scopeOfCredential("admin:k_1", "u_1")).toBe("platform");
  });

  it("maps only the owner's teacher credential to the teacher scope", () => {
    expect(scopeOfCredential("teacher:u_1", "u_1")).toBe("teacher");
    expect(scopeOfCredential("teacher:u_1", "u_2")).toBeNull();
    expect(scopeOfCredential("teacher:u_1", null)).toBeNull();
    expect(scopeOfCredential("teacher:u_12", "u_1")).toBeNull();
  });
});

describe("coolingSnapshotsOf", () => {
  it("keeps only in-scope, still-cooling entries", () => {
    const snapshots = coolingSnapshotsOf(
      [
        { provider: "glm", credential: "teacher:u_1", cooldown: cooling(NOW + 60_000) },
        { provider: "openrouter", credential: "teacher:u_2", cooldown: cooling(NOW + 60_000) },
        { provider: "openrouter", credential: "teacher:u_1", cooldown: cooling(NOW - 1) },
        { provider: "workers-ai", credential: "platform", cooldown: healthy(3) },
        { provider: "openrouter", credential: "admin:k_1", cooldown: cooling(NOW + 30_000, "rate_limit") },
      ],
      "u_1",
      NOW,
    );
    expect(snapshots).toEqual([
      { provider: "glm", failureClass: "general", until: NOW + 60_000 },
      { provider: "openrouter", failureClass: "rate_limit", until: NOW + 30_000 },
    ]);
  });
});

describe("systemHealthOfShards", () => {
  it("is healthy when no shard carries an active cooldown", () => {
    expect(systemHealthOfShards([{ scope: "platform", cooldowns: [] }], NOW)).toEqual({ kind: "healthy" });
    expect(systemHealthOfShards([], NOW)).toEqual({ kind: "healthy" });
  });

  it("reports an expired cooldown as recovered", () => {
    expect(
      systemHealthOfShards(
        [{ scope: "teacher", cooldowns: [{ provider: "glm", failureClass: "credit", until: NOW - 1 }] }],
        NOW,
      ),
    ).toEqual({
      kind: "healthy",
    });
  });

  it("folds each scope into a degraded signal with unique sorted providers and the earliest recovery time", () => {
    expect(
      systemHealthOfShards(
        [
          {
            scope: "teacher",
            cooldowns: [
              { provider: "openrouter", failureClass: "quota", until: NOW + 900_000 },
              { provider: "glm", failureClass: "credit", until: NOW + 60_000 },
              { provider: "glm", failureClass: "credit", until: NOW + 30_000 },
            ],
          },
        ],
        NOW,
      ),
    ).toEqual({
      kind: "degraded",
      scope: "teacher",
      providers: ["glm", "openrouter"],
      retryableAt: new Date(NOW + 30_000).toISOString(),
    });
  });

  it("prefers platform degradation over a simultaneously degraded teacher key", () => {
    expect(
      systemHealthOfShards(
        [
          { scope: "platform", cooldowns: [{ provider: "workers-ai", failureClass: "general", until: NOW + 60_000 }] },
          { scope: "teacher", cooldowns: [{ provider: "glm", failureClass: "credit", until: NOW + 120_000 }] },
        ],
        NOW,
      ),
    ).toEqual({
      kind: "degraded",
      scope: "platform",
      providers: ["workers-ai"],
      retryableAt: new Date(NOW + 60_000).toISOString(),
    });
  });

  it("falls back to the teacher scope when the platform shard is healthy", () => {
    expect(
      systemHealthOfShards(
        [
          { scope: "platform", cooldowns: [{ provider: "workers-ai", failureClass: "general", until: NOW - 1 }] },
          { scope: "teacher", cooldowns: [{ provider: "glm", failureClass: "credit", until: NOW + 120_000 }] },
        ],
        NOW,
      ).kind,
    ).toBe("degraded");
  });
});

describe("systemHealthOf", () => {
  it("is healthy without a ledger namespace", async () => {
    await expect(systemHealthOf(null, "u_1", NOW)).resolves.toEqual({ kind: "healthy" });
  });

  it("queries only the platform and owner shards and folds their cooldowns", async () => {
    const snapshot: LlmLedgerCooldown = { provider: "glm", failureClass: "credit", until: NOW + 60_000 };
    const shards = {
      platform: { health: vi.fn(async () => []) },
      "teacher:u_1": { health: vi.fn(async () => [snapshot]) },
    };
    const requested: string[] = [];
    const health = await systemHealthOf(namespaceOf(shards, requested), "u_1", NOW);
    expect(requested).toEqual(["platform", "teacher:u_1"]);
    expect(shards.platform.health).toHaveBeenCalledWith("u_1");
    expect(shards["teacher:u_1"].health).toHaveBeenCalledWith("u_1");
    expect(health).toEqual({
      kind: "degraded",
      scope: "teacher",
      providers: ["glm"],
      retryableAt: new Date(NOW + 60_000).toISOString(),
    });
  });

  it("skips the teacher shard for platform-scoped callers", async () => {
    const requested: string[] = [];
    const shards = { platform: { health: vi.fn(async () => []) } };
    await expect(systemHealthOf(namespaceOf(shards, requested), null, NOW)).resolves.toEqual({ kind: "healthy" });
    expect(requested).toEqual(["platform"]);
  });

  it("fails open to healthy when a shard RPC rejects", async () => {
    const shards = {
      platform: { health: vi.fn(async () => []) },
      "teacher:u_1": { health: vi.fn(async () => Promise.reject(new Error("shard down"))) },
    };
    await expect(systemHealthOf(namespaceOf(shards), "u_1", NOW)).resolves.toEqual({ kind: "healthy" });
  });

  it("fails open to healthy when a shard never answers within the deadline", async () => {
    vi.useFakeTimers();
    try {
      const shards = {
        platform: { health: vi.fn(async () => []) },
        "teacher:u_1": { health: vi.fn(() => new Promise<LlmLedgerCooldown[]>(() => {})) },
      };
      let settled = false;
      const health = systemHealthOf(namespaceOf(shards), "u_1", NOW, 10).then((value) => {
        settled = true;
        return value;
      });
      await vi.advanceTimersByTimeAsync(9);
      expect(settled).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      expect(settled).toBe(true);
      await expect(health).resolves.toEqual({ kind: "healthy" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("applies the 2,000 ms default deadline when no explicit one is given", async () => {
    expect(LEDGER_HEALTH_DEADLINE_MS).toBe(2_000);
    vi.useFakeTimers();
    try {
      const shards = {
        platform: { health: vi.fn(async () => []) },
        "teacher:u_1": { health: vi.fn(() => new Promise<LlmLedgerCooldown[]>(() => {})) },
      };
      let settled = false;
      const health = systemHealthOf(namespaceOf(shards), "u_1", NOW).then((value) => {
        settled = true;
        return value;
      });
      await vi.advanceTimersByTimeAsync(1_999);
      expect(settled).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      expect(settled).toBe(true);
      await expect(health).resolves.toEqual({ kind: "healthy" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps the other shard's degradation when one shard times out", async () => {
    vi.useFakeTimers();
    try {
      const snapshot: LlmLedgerCooldown = { provider: "glm", failureClass: "credit", until: NOW + 60_000 };
      const shards = {
        platform: { health: vi.fn(() => new Promise<LlmLedgerCooldown[]>(() => {})) },
        "teacher:u_1": { health: vi.fn(async () => [snapshot]) },
      };
      let settled = false;
      const health = systemHealthOf(namespaceOf(shards), "u_1", NOW, 10).then((value) => {
        settled = true;
        return value;
      });
      await vi.advanceTimersByTimeAsync(9);
      expect(settled).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      expect(settled).toBe(true);
      await expect(health).resolves.toEqual({
        kind: "degraded",
        scope: "teacher",
        providers: ["glm"],
        retryableAt: new Date(NOW + 60_000).toISOString(),
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("fails open to healthy when the ledger namespace cannot resolve a shard", async () => {
    const throwing: LlmLedgerNamespace = {
      getByName: () => {
        throw new Error("namespace unavailable");
      },
    };
    await expect(systemHealthOf(throwing, "u_1", NOW)).resolves.toEqual({ kind: "healthy" });
  });

  it("keeps a degraded platform shard when only the teacher shard cannot be resolved", async () => {
    const snapshot: LlmLedgerCooldown = { provider: "workers-ai", failureClass: "general", until: NOW + 60_000 };
    const platform = namespaceOf({ platform: { health: vi.fn(async () => [snapshot]) } });
    const partiallyResolving: LlmLedgerNamespace = {
      getByName: (shard) => {
        if (shard === "platform") return platform.getByName(shard);
        throw new Error("teacher shard name rejected");
      },
    };
    await expect(systemHealthOf(partiallyResolving, "u_1", NOW)).resolves.toEqual({
      kind: "degraded",
      scope: "platform",
      providers: ["workers-ai"],
      retryableAt: new Date(NOW + 60_000).toISOString(),
    });
  });

  it("keeps a degraded teacher shard when only the platform shard cannot be resolved", async () => {
    const snapshot: LlmLedgerCooldown = { provider: "glm", failureClass: "credit", until: NOW + 60_000 };
    const partiallyResolving: LlmLedgerNamespace = {
      getByName: (shard) => {
        if (shard === "platform") throw new Error("platform shard name rejected");
        return namespaceOf({ [shard]: { health: vi.fn(async () => [snapshot]) } }).getByName(shard);
      },
    };
    await expect(systemHealthOf(partiallyResolving, "u_1", NOW)).resolves.toEqual({
      kind: "degraded",
      scope: "teacher",
      providers: ["glm"],
      retryableAt: new Date(NOW + 60_000).toISOString(),
    });
  });
});
