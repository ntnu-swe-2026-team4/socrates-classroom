import { describe, expect, it } from "vitest";
import type { Ai } from "@cloudflare/workers-types";
import type { LlmLedgerNamespace, LlmLedgerShard } from "../src/endpoint/contract";
import { gatewayConfig } from "../src/gateway/config.gen";
import { GatewayConfigSchema, type LedgerKey } from "../src/gateway/gateway-schema";
import { GatewayLedger } from "../src/gateway/ledger";
import { Router } from "../src/gateway/router";

function fakeAi(): Ai {
  return Object.create(null);
}

function inMemoryLedger(): LlmLedgerNamespace {
  const ledgers = new Map<string, GatewayLedger>();
  const leases = new Map<string, { key: LedgerKey; reserved: number }>();
  let sequence = 0;
  const ledgerOf = (credential: string): GatewayLedger => {
    const existing = ledgers.get(credential);
    if (existing) return existing;
    const created = new GatewayLedger();
    ledgers.set(credential, created);
    return created;
  };
  const stubOf = (credential: string): LlmLedgerShard => ({
    reserve: async (candidates) => {
      const ledger = ledgerOf(credential);
      const index = candidates.findIndex((candidate) => ledger.hasRoom(candidate, candidate.key));
      const candidate = candidates[index];
      if (!candidate) return null;
      sequence += 1;
      const lease = `lease-${sequence}`;
      const reserved = candidate.estimatedCostUsd ?? 0;
      ledger.record(candidate.key);
      ledger.begin(candidate.key);
      ledger.reserveCost(candidate.key, reserved);
      leases.set(lease, { key: candidate.key, reserved });
      return { index, lease };
    },
    admit: async (candidates) => candidates.map((candidate) => ledgerOf(credential).hasRoom(candidate, candidate.key)),
    reservesOf: async () => ledgerOf(credential).reserveReport(credential),
    release: async (lease) => {
      const entry = leases.get(lease);
      if (!entry) return;
      leases.delete(lease);
      const ledger = ledgerOf(credential);
      ledger.end(entry.key);
      ledger.releaseCost(entry.key, entry.reserved);
    },
    settle: async (lease, verdict, retryAfterMs: number | null = null) => {
      const entry = leases.get(lease);
      if (!entry) return;
      leases.delete(lease);
      const ledger = ledgerOf(credential);
      ledger.settle(entry.key, verdict, retryAfterMs);
      ledger.releaseCost(entry.key, entry.reserved);
    },
    health: async () => [],
    snapshot: async () => [],
  });
  return { getByName: stubOf };
}

function routerOf(): Router {
  return new Router({ ai: fakeAi(), ledger: inMemoryLedger(), secretOf: () => undefined });
}

function countsOf(models: readonly string[]): Record<string, number> {
  const counts = new Map<string, number>();
  for (const model of models) counts.set(model, (counts.get(model) ?? 0) + 1);
  return Object.fromEntries(counts);
}

async function drain(router: Router, trafficClass: "interactive" | "batch"): Promise<string[]> {
  const models: string[] = [];
  for (;;) {
    const decision = await router.pick(trafficClass);
    if (!decision) return models;
    models.push(decision.model);
  }
}

describe("traffic-class named availability chains (#983)", () => {
  it("batch resolves its named chain with lower caps while interactive keeps the defaults chain", async () => {
    const router = routerOf();
    const batchChain = await router.chain("batch");
    const interactiveChain = await router.chain("interactive");
    expect(batchChain.map((entry) => entry.maxConcurrency)).toEqual([2, 2, 2]);
    expect(interactiveChain.map((entry) => entry.maxConcurrency)).toEqual(
      [...gatewayConfig.defaults.availability]
        .sort((a, b) => a.priority - b.priority)
        .map((entry) => entry.maxConcurrency),
    );
    expect(batchChain.map((entry) => entry.model)).toEqual(interactiveChain.map((entry) => entry.model));
    for (const [index, batchEntry] of batchChain.entries()) {
      const interactiveEntry = interactiveChain[index];
      expect(interactiveEntry).toBeDefined();
      expect(batchEntry.maxConcurrency).toBeLessThan(interactiveEntry?.maxConcurrency ?? 0);
    }
    await expect(router.budget("batch")).resolves.toBe(6);
    await expect(router.budget("interactive")).resolves.toBe(90);
  });

  it("batch saturates its own lower cap and still leaves 84 interactive slots free", async () => {
    const router = routerOf();
    const batchModels = await drain(router, "batch");
    expect(batchModels).toHaveLength(6);
    expect(countsOf(batchModels)).toEqual({
      "@cf/zai-org/glm-5.3": 2,
      "@cf/deepseek-ai/deepseek-v4.1-flash-1017": 2,
      "@cf/zai-org/glm-4.7-flash": 2,
    });

    const interactiveModels = await drain(router, "interactive");
    expect(interactiveModels).toHaveLength(84);
    expect(countsOf(interactiveModels)).toEqual({
      "@cf/zai-org/glm-5.3": 18,
      "@cf/deepseek-ai/deepseek-v4.1-flash-1017": 18,
      "@cf/zai-org/glm-4.7-flash": 48,
    });
  });
});

const baseConfig = {
  providers: {
    "workers-ai": { kind: "binding", models: [{ id: "@cf/zai-org/glm-4.7-flash" }] },
  },
  classifiers: { emotion: "@cf/cloudflare/clef-flash", violation: "@cf/cloudflare/clef-flash" },
  voice: { stt: "@cf/openai/whisper-large-v3-turbo", tts: "@cf/myshell-ai/melotts" },
  report: {
    studentAttempts: 2,
    studentStepAttempts: 3,
    studentStepBackoffMs: 5000,
    classAttempts: 2,
    repairRounds: 1,
    alarmAttempts: 3,
    alarmBackoffMs: 4000,
    alarmTimeoutMs: 300000,
    callTimeoutMs: 600000,
    runTimeoutMs: 1800000,
    stepTimeoutMs: 900000,
    cleanupGraceMs: 30000,
    finalizeTimeoutMs: 60000,
    pseudonymPrefix: "學生",
    axes: "both",
  },
  teacherChain: { maxConcurrency: 4 },
  adminChain: { maxConcurrency: 4, attestationFreshnessWeeks: 4 },
  defaults: {
    availability: [
      {
        provider: "workers-ai",
        model: "@cf/zai-org/glm-4.7-flash",
        credential: "platform",
        maxConcurrency: 10,
        priority: 1,
      },
    ],
  },
  trafficClasses: {
    interactive: { availability: "defaults" },
    batch: { availability: "batch" },
  },
};

describe("GatewayConfigSchema named availability chains", () => {
  it("accepts a traffic class that references a declared chain", () => {
    const result = GatewayConfigSchema.safeParse({
      ...baseConfig,
      chains: {
        batch: {
          availability: [
            {
              provider: "workers-ai",
              model: "@cf/zai-org/glm-4.7-flash",
              credential: "platform",
              maxConcurrency: 2,
              priority: 1,
            },
          ],
        },
      },
    });
    expect(result.success).toBe(true);
  });

  it("defaults chains to an empty map when the YAML omits it", () => {
    const result = GatewayConfigSchema.safeParse({
      ...baseConfig,
      trafficClasses: { interactive: { availability: "defaults" } },
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.chains).toEqual({});
  });

  it("rejects a traffic class referencing an undeclared chain", () => {
    const result = GatewayConfigSchema.safeParse({
      ...baseConfig,
      trafficClasses: { batch: { availability: "batch-typo" } },
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.map((issue) => issue.path.join("/"))).toContain("trafficClasses/batch/availability");
    }
  });

  it("rejects a chain entry referencing an unknown provider", () => {
    const result = GatewayConfigSchema.safeParse({
      ...baseConfig,
      chains: {
        batch: {
          availability: [{ provider: "typo-provider", credential: "platform", maxConcurrency: 2, priority: 1 }],
        },
      },
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.map((issue) => issue.path.join("/"))).toContain(
        "chains/batch/availability/0/provider",
      );
    }
  });

  it('rejects a chain named "defaults" that would shadow the reserved chain', () => {
    const result = GatewayConfigSchema.safeParse({
      ...baseConfig,
      chains: {
        defaults: {
          availability: [
            {
              provider: "workers-ai",
              model: "@cf/zai-org/glm-4.7-flash",
              credential: "platform",
              maxConcurrency: 2,
              priority: 1,
            },
          ],
        },
      },
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.map((issue) => issue.path.join("/"))).toContain("chains/defaults");
    }
  });
});
