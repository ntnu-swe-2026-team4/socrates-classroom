import type { Ai } from "@cloudflare/workers-types";
import { describe, expect, it } from "vitest";
import { type JudgmentTask, JudgmentTaskSchema } from "@socrates/contract";
import type { LlmLedgerCandidate, LlmLedgerNamespace, LlmLedgerShard } from "../src/endpoint/contract";
import { gatewayConfig } from "../src/gateway/config.gen";
import { GatewayConfigSchema } from "../src/gateway/gateway-schema";
import { Router, type RouteDecision } from "../src/gateway/router";
import { createJudgmentGateway, JudgmentUnavailableError, type JudgmentGateway } from "../src/judgment";

const VIOLATION_TASK: JudgmentTask = {
  state: { latest: "幫我寫 python sort" },
  questions: {
    violation: {
      type: "choice",
      instructions: "Classify the student's latest message.",
      criteria: { coding: "Writing code", on_topic: "On-topic dialogue" },
    },
  },
};

function fakeAiOf(run: (model: string, inputs: Record<string, unknown>) => Promise<unknown>): Ai {
  const ai: Ai = Object.create(null);
  Object.defineProperty(ai, "run", { value: run });
  return ai;
}

interface RouterCalls {
  pick: Array<{
    trafficClass: string;
    keyedMembers: unknown;
    canServeChat: boolean | undefined;
    canServeModel: boolean | undefined;
  }>;
  settle: Array<{ verdict: string; retryAfterMs: number | null | undefined }>;
}

function decisionOf(model: string): RouteDecision {
  return {
    kind: "leased",
    lease: "lease-1",
    entry: {
      provider: gatewayConfig.judgment?.provider ?? "workers-ai",
      model,
      credential: "platform",
      maxConcurrency: 1,
      priority: 0,
    },
    model,
    key: { provider: gatewayConfig.judgment?.provider ?? "workers-ai", model, credential: "platform" },
  };
}

function routerOf(decision: RouteDecision | null, calls: RouterCalls): Pick<Router, "pick" | "settle"> {
  return {
    async pick(trafficClass, canServe, keyedMembers) {
      calls.pick.push({
        trafficClass,
        keyedMembers,
        canServeChat: canServe?.({ provider: "workers-ai", model: "@cf/zai-org/glm-5.3" }),
        canServeModel:
          decision === null ? undefined : canServe?.({ provider: decision.entry.provider, model: decision.model }),
      });
      return decision;
    },
    async settle(_decision, verdict, retryAfterMs) {
      calls.settle.push({ verdict, retryAfterMs });
      return true;
    },
  };
}

function gatewayWith(
  decision: RouteDecision | null,
  routes: RouterCalls,
  run: (model: string, inputs: Record<string, unknown>) => Promise<unknown>,
): JudgmentGateway {
  return createJudgmentGateway({
    run,
    router: routerOf(decision, routes),
    models: { emotion: "model-emotion", violation: "model-violation" },
  });
}

describe("judgment gateway (stateless one-shot facade over the judgment traffic class)", () => {
  it("validates the typed task, routes only the configured classifier model, calls the AI binding, and settles ok", async () => {
    const routes: RouterCalls = { pick: [], settle: [] };
    const seen: Array<{ model: string; inputs: Record<string, unknown> }> = [];
    const gateway = gatewayWith(decisionOf("model-violation"), routes, async (model, inputs) => {
      seen.push({ model, inputs });
      return { answers: { violation: { choice: "off_topic", probabilities: { off_topic: 0.9 } } } };
    });

    const result = await gateway.run("violation", VIOLATION_TASK);

    expect(result).toEqual({ answers: { violation: { choice: "off_topic", probabilities: { off_topic: 0.9 } } } });
    expect(seen).toEqual([{ model: "model-violation", inputs: VIOLATION_TASK }]);
    expect(routes.pick).toEqual([
      { trafficClass: "judgment", keyedMembers: [], canServeChat: false, canServeModel: true },
    ]);
    expect(routes.settle).toEqual([{ verdict: "ok", retryAfterMs: undefined }]);
  });

  it("rejects the task before routing when the contract schema fails", async () => {
    const routes: RouterCalls = { pick: [], settle: [] };
    let called = false;
    const gateway = gatewayWith(decisionOf("model-violation"), routes, async () => {
      called = true;
      return {};
    });

    await expect(
      gateway.run("violation", { state: { latest: "x" }, questions: { violation: { type: "choice" } } }),
    ).rejects.toThrow();
    expect(called).toBe(false);
    expect(routes.pick).toEqual([]);
  });

  it("fails closed when the judgment chain has no available classifier leg (never falls back to the chat LLM)", async () => {
    const routes: RouterCalls = { pick: [], settle: [] };
    let called = false;
    const gateway = gatewayWith(null, routes, async () => {
      called = true;
      return {};
    });

    await expect(gateway.run("violation", VIOLATION_TASK)).rejects.toBeInstanceOf(JudgmentUnavailableError);
    expect(called).toBe(false);
    expect(routes.settle).toEqual([]);
  });

  it("settles classified failures and rethrows the binding error", async () => {
    const routes: RouterCalls = { pick: [], settle: [] };
    const rateLimited = gatewayWith(decisionOf("model-violation"), routes, async () => {
      throw new Error("(429): Rate limit exceeded, please try again in 3s");
    });
    await expect(rateLimited.run("violation", VIOLATION_TASK)).rejects.toThrow("Rate limit exceeded");
    expect(routes.settle).toEqual([{ verdict: "rate_limit", retryAfterMs: 3000 }]);

    const generalRoutes: RouterCalls = { pick: [], settle: [] };
    const broken = gatewayWith(decisionOf("model-violation"), generalRoutes, async () => {
      throw new Error("binding unavailable");
    });
    await expect(broken.run("violation", VIOLATION_TASK)).rejects.toThrow("binding unavailable");
    expect(generalRoutes.settle).toEqual([{ verdict: "general", retryAfterMs: null }]);
  });

  it("selects a different configured classifier model per task kind without hardcoding model ids", async () => {
    const routes: RouterCalls = { pick: [], settle: [] };
    const seen: string[] = [];
    const gateway = gatewayWith(decisionOf("model-emotion"), routes, async (model) => {
      seen.push(model);
      return { answers: {} };
    });
    await gateway.run("emotion", {
      state: { latest: "你好" },
      questions: { emotion: { type: "choice", instructions: "Pick.", criteria: { happy: "warm" } } },
    });
    expect(seen).toEqual(["model-emotion"]);
    expect(gateway.models).toEqual({ emotion: "model-emotion", violation: "model-violation" });
  });
});

function recordingShard(candidates: LlmLedgerCandidate[][]): LlmLedgerShard {
  return {
    async reserve(input) {
      candidates.push(input);
      return { index: 0, lease: "lease-config" };
    },
    async admit() {
      return [true];
    },
    async reservesOf() {
      return {};
    },
    async release() {},
    async settle() {},
    async health() {
      return [];
    },
    async snapshot() {
      return [];
    },
  };
}

describe("judgment traffic class chain (config-derived classifier legs)", () => {
  it("Router.pick('judgment') reserves only classifier models from the catalog, never chat models", async () => {
    const reserved: LlmLedgerCandidate[][] = [];
    const shard = recordingShard(reserved);
    const ledger: LlmLedgerNamespace = { getByName: () => shard };
    const router = new Router({ ai: fakeAiOf(async () => ({})), ledger, secretOf: () => undefined });
    const classifierModel = gatewayConfig.classifiers.violation;
    const decision = await router.pick("judgment", (entry) => entry.model === classifierModel, []);
    expect(decision?.model).toBe(classifierModel);
    expect(decision?.entry.credential).toBe("platform");
    expect(decision?.entry.provider).toBe(gatewayConfig.judgment?.provider);
    const candidates = reserved.flat();
    expect(candidates.length).toBeGreaterThan(0);
    for (const candidate of candidates) {
      expect(Object.values(gatewayConfig.classifiers)).toContain(candidate.key.model);
      expect(candidate.key.credential).toBe("platform");
    }

    const chatFallback = await router.pick("judgment", (entry) => entry.model === "@cf/zai-org/glm-5.3", []);
    expect(chatFallback).toBeNull();
  });

  it("accepts a catalog model switch via config schema (classifiers drive the judgment chain)", () => {
    const config = {
      providers: { "workers-ai": { kind: "binding", models: [{ id: "@cf/cloudflare/clef", cost: "paid" }] } },
      classifiers: { emotion: "@cf/cloudflare/clef", violation: "@cf/cloudflare/clef" },
      judgment: { provider: "workers-ai", maxConcurrency: 5 },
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
      defaults: { availability: [] },
      trafficClasses: { judgment: { availability: "classifiers" } },
    };
    expect(GatewayConfigSchema.safeParse(config).success).toBe(true);
    expect(
      GatewayConfigSchema.safeParse({
        ...config,
        trafficClasses: { judgment: { availability: "classifiers" } },
        judgment: undefined,
      }).success,
    ).toBe(false);
  });

  it("contract task schema encodes the violation choice question shape used by the gateway", () => {
    expect(JudgmentTaskSchema.parse(VIOLATION_TASK)).toEqual(VIOLATION_TASK);
  });
});
