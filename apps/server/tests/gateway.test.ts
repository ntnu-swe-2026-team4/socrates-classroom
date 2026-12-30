import { fakeEnv, must, pinnedClock, scopedEnv, stepClock, symbolValue } from "./helpers";
import { afterEach, describe, expect, inject, it, vi } from "vitest";
import { env } from "cloudflare:workers";
import {
  evictAllDurableObjects,
  listDurableObjectIds,
  runDurableObjectAlarm,
  runInDurableObject,
} from "cloudflare:test";
import {
  GatewayLedger,
  initialCooldownState,
  inCooldownState,
  isCooldownState,
  transitionCooldown,
  cooldownDurationMs,
  CREDIT_REST_MS,
  GENERAL_COOLDOWN_CAP_MS,
  RATE_LIMIT_COOLDOWN_CAP_MS,
  QUOTA_REST_MS,
  FAILURE_BASE_MS,
} from "@socrates/gateway/gateway/ledger";
import { classifyFailure } from "@socrates/gateway/gateway/failure-class";
import { quotaWindowOf } from "@socrates/gateway/gateway/quota-window";
import { LEDGER_TOMBSTONE_CAP, LEDGER_TOMBSTONE_TTL_MS } from "@socrates/gateway/routing-ledger";
import { registerTestProvider } from "@socrates/gateway/endpoint/adapter";
import type { LlmEndpoint } from "@socrates/gateway/endpoint/contract";
import { createProvider } from "@earendil-works/pi-ai/models";
import { lazyStream } from "@earendil-works/pi-ai/api/lazy";
import type { AssistantMessageEvent, Model } from "@earendil-works/pi-ai";
import { run } from "@socrates/lib/d1";
import type { Env } from "../src/env";
import type { LedgerKey } from "@socrates/gateway/gateway/gateway-schema";

const fakeAi = { run: async () => ({}), toMarkdown: async () => ({ format: "markdown", data: "" }) };

const ledgerEnv = (overrides: Record<string, unknown> = {}): Env => scopedEnv({ AI: fakeAi, ...overrides });

const ledgerShard = (name: string) => {
  const namespace = must(env.RoutingLedger, "RoutingLedger binding");
  return namespace.get(namespace.idFromName(name));
};

afterEach(async () => {
  const namespace = must(env.RoutingLedger, "RoutingLedger binding");
  for (const id of await listDurableObjectIds(namespace)) {
    await runInDurableObject(namespace.get(id), async (_instance, state) => {
      await state.storage.deleteAlarm();
      await state.storage.deleteAll();
    });
  }
  await evictAllDurableObjects();
});

describe("gateway ledger (pi has no structured error state → records ok/error only; consecutive errors trigger cooldown)", () => {
  const key = { provider: "workers-ai", model: "@cf/zai-org/glm-5.3", credential: "platform" };

  it("cooldown expires naturally without probing", () => {
    const ledger = new GatewayLedger();
    for (let i = 0; i < 5; i += 1) {
      ledger.record(key);
      ledger.settle(key, "general");
    }
    expect(ledger.inCooldown(key)).toBe(true);
    expect(ledger.inCooldown(key, Date.now() + 61_000)).toBe(false);
  });

  it("five consecutive errors open a cooldown; ok resets the failure count", () => {
    const ledger = new GatewayLedger();
    for (let i = 0; i < 5; i += 1) {
      ledger.record(key);
      ledger.settle(key, "general");
    }
    expect(ledger.inCooldown(key)).toBe(true);

    const ledger2 = new GatewayLedger();
    for (let i = 0; i < 4; i += 1) {
      ledger2.record(key);
      ledger2.settle(key, "general");
    }
    ledger2.record(key);
    ledger2.settle(key, "ok");
    for (let i = 0; i < 4; i += 1) {
      ledger2.record(key);
      ledger2.settle(key, "general");
    }
    expect(ledger2.inCooldown(key)).toBe(false);
  });

  it("begin/end bracket inFlight; settle decrements the concurrency count", () => {
    const ledger = new GatewayLedger();
    ledger.begin(key);
    ledger.begin(key);
    expect(ledger.inFlight(key)).toBe(2);
    ledger.settle(key, "ok");
    expect(ledger.inFlight(key)).toBe(1);
    ledger.settle(key, "general");
    expect(ledger.inFlight(key)).toBe(0);
  });
});

describe("cooldown state machine (transitionCooldown is the sole entry/exit rule)", () => {
  const at = (ms: number) => ({ verdict: "general" as const, at: ms, retryAfterMs: null });

  it("healthy accumulates failures until the threshold opens a window", () => {
    let state = initialCooldownState();
    expect(state).toEqual({ kind: "healthy", failures: 0 });
    for (let i = 0; i < 4; i += 1) state = transitionCooldown(state, at(1_000));
    expect(state).toEqual({ kind: "healthy", failures: 4 });
    expect(inCooldownState(state, 2_000)).toBe(false);
    state = transitionCooldown(state, at(5_000));
    expect(state).toEqual({ kind: "cooling", failures: 5, failureClass: "general", until: 5_000 + 60_000 });
    expect(inCooldownState(state, 64_999)).toBe(true);
    expect(inCooldownState(state, 65_000)).toBe(false);
  });

  it("ok resets to healthy from anywhere", () => {
    const cooled = {
      kind: "cooling" as const,
      failures: 7,
      failureClass: "general" as const,
      until: 999_999,
    };
    expect(transitionCooldown(cooled, { verdict: "ok", at: 1_000, retryAfterMs: null })).toEqual({
      kind: "healthy",
      failures: 0,
    });
    expect(transitionCooldown(initialCooldownState(), { verdict: "ok", at: 1_000, retryAfterMs: null })).toEqual({
      kind: "healthy",
      failures: 0,
    });
  });

  it("an error inside an open window re-arms it at the doubled general-failure duration", () => {
    const cooled = { kind: "cooling" as const, failures: 5, failureClass: "general" as const, until: 61_000 };
    const next = transitionCooldown(cooled, at(60_999));
    expect(next).toEqual({ kind: "cooling", failures: 6, failureClass: "general", until: 60_999 + 120_000 });
    expect(inCooldownState(next, 61_000)).toBe(true);
  });

  it("a post-expiry error re-opens from the healthy branch (old behavior preserved)", () => {
    const cooled = { kind: "cooling" as const, failures: 5, failureClass: "general" as const, until: 1_000 };
    const next = transitionCooldown(cooled, at(70_000));
    expect(next).toEqual({ kind: "cooling", failures: 6, failureClass: "general", until: 70_000 + 120_000 });
  });

  it("a swept lease's late error verdict still counts toward cooldown (#590)", () => {
    const ledger = new GatewayLedger();
    const key = { provider: "openrouter", model: "z-ai/glm-5.3-flash", credential: "teacher:t_late_unit" };
    for (let i = 0; i < 4; i += 1) {
      ledger.record(key);
      ledger.begin(key);
      ledger.settle(key, "general");
    }
    ledger.record(key);
    ledger.begin(key);
    ledger.end(key);
    ledger.recordVerdict(key, "general");
    expect(ledger.inCooldown(key)).toBe(true);
    expect(ledger.inFlight(key)).toBe(0);
  });

  it("rest durations are class-specific: flat rests for quota-like classes, the ladder for the rest", () => {
    expect(cooldownDurationMs(5, "general", null)).toBe(60_000);
    expect(cooldownDurationMs(6, "general", null)).toBe(120_000);
    expect(cooldownDurationMs(8, "general", null)).toBe(480_000);
    expect(cooldownDurationMs(9, "general", null)).toBe(GENERAL_COOLDOWN_CAP_MS);
    expect(cooldownDurationMs(6, "rate_limit", null)).toBe(120_000);
    expect(cooldownDurationMs(9, "rate_limit", null)).toBe(960_000);
    expect(cooldownDurationMs(10, "rate_limit", null)).toBe(RATE_LIMIT_COOLDOWN_CAP_MS);
    expect(cooldownDurationMs(30, "rate_limit", null)).toBe(RATE_LIMIT_COOLDOWN_CAP_MS);
    expect(cooldownDurationMs(5, "credit", null)).toBe(CREDIT_REST_MS);
    expect(cooldownDurationMs(5, "quota", null)).toBe(QUOTA_REST_MS);
    expect(cooldownDurationMs(30, "credit", null)).toBe(CREDIT_REST_MS);
  });

  it("Retry-After from the upstream body is respected within the class cap, never below it guessed", () => {
    expect(cooldownDurationMs(5, "rate_limit", 45_000)).toBe(45_000);
    expect(cooldownDurationMs(5, "rate_limit", 3_600_000)).toBe(RATE_LIMIT_COOLDOWN_CAP_MS);
    expect(cooldownDurationMs(5, "general", 90_000)).toBe(90_000);
    expect(cooldownDurationMs(5, "general", 900_000)).toBe(GENERAL_COOLDOWN_CAP_MS);
    expect(cooldownDurationMs(5, "credit", 1_000)).toBe(CREDIT_REST_MS);
    expect(cooldownDurationMs(5, "quota", 1_000)).toBe(QUOTA_REST_MS);
  });

  it("hydrated cooldown shapes with a non-finite counter are rejected (#473)", () => {
    expect(
      isCooldownState({ kind: "cooling", failures: Number.POSITIVE_INFINITY, failureClass: "general", until: 1_000 }),
    ).toBe(false);
  });

  it("a late ok after a sweep resets the count but never resurrects a slot", () => {
    const ledger = new GatewayLedger();
    const key = { provider: "openrouter", model: "z-ai/glm-5.3-flash", credential: "teacher:t_late_ok" };
    for (let i = 0; i < 5; i += 1) {
      ledger.record(key);
      ledger.begin(key);
      ledger.settle(key, "general");
    }
    ledger.begin(key);
    ledger.end(key);
    ledger.recordVerdict(key, "ok");
    expect(ledger.inCooldown(key)).toBe(false);
    expect(ledger.inFlight(key)).toBe(0);
  });
});

describe("failure classification (#473: pi's composed error text is the only channel; unparseable → general)", () => {
  const classify = (errorMessage?: string) => classifyFailure({ errorMessage });

  it("a composed 429 classifies rate_limit and parses the body's Retry-After", () => {
    expect(
      classify(
        '(429): {"error":{"message":"Rate limit exceeded: free-models per-day: limit reached, please try again in 3s"}}',
      ),
    ).toEqual({ failureClass: "rate_limit", retryAfterMs: 3_000 });
    expect(classify("429: Rate limit exceeded")).toEqual({ failureClass: "rate_limit", retryAfterMs: null });
    expect(classify("Too many requests, slow down")).toEqual({ failureClass: "rate_limit", retryAfterMs: null });
  });

  it("Retry-After parsing accepts spelled-out, unit-less, and pi-ladder wordings (#473)", () => {
    expect(classify("Rate limit exceeded, please try again in 60 seconds")).toEqual({
      failureClass: "rate_limit",
      retryAfterMs: 60_000,
    });
    expect(classify("Rate limit exceeded, please try again in 1 minute")).toEqual({
      failureClass: "rate_limit",
      retryAfterMs: 60_000,
    });
    expect(classify("429: Too Many Requests. Retry-After: 120")).toEqual({
      failureClass: "rate_limit",
      retryAfterMs: 120_000,
    });
    expect(classify("Rate limit exceeded, please try again in 1 hour")).toEqual({
      failureClass: "rate_limit",
      retryAfterMs: 3_600_000,
    });
    expect(classify("Server requested 30s retry delay (max: 60s). Rate limit exceeded")).toEqual({
      failureClass: "rate_limit",
      retryAfterMs: 30_000,
    });
  });

  it("a general failure whose body carries a retry hint is honored within the cap", () => {
    expect(classify("500: upstream unavailable, try again in 45s")).toEqual({
      failureClass: "general",
      retryAfterMs: 45_000,
    });
  });

  it("credit exhaustion: the 402 status or the body's money wording — even under other statuses", () => {
    expect(classify('(402): {"error":{"message":"Insufficient credits"}}')).toEqual({
      failureClass: "credit",
      retryAfterMs: null,
    });
    expect(classify("Insufficient balance: your plan has run out")).toEqual({
      failureClass: "credit",
      retryAfterMs: null,
    });
    expect(classify("Your credit balance is too low")).toEqual({ failureClass: "credit", retryAfterMs: null });
  });

  it("quota exhaustion beats a bare 429: OpenAI returns insufficient_quota under 429", () => {
    expect(classify("429: You exceeded your current quota, please check your plan and billing details.")).toEqual({
      failureClass: "quota",
      retryAfterMs: null,
    });
    expect(classify("billing error on the account")).toEqual({ failureClass: "quota", retryAfterMs: null });
  });

  it("misclassification boundaries: unparseable and non-exhaustion shapes fall to general", () => {
    expect(classify("500: Internal Server Error")).toEqual({ failureClass: "general", retryAfterMs: null });
    expect(classify("403 status code (no body)")).toEqual({ failureClass: "general", retryAfterMs: null });
    expect(classify("Connection error while talking to the provider")).toEqual({
      failureClass: "general",
      retryAfterMs: null,
    });
    expect(classify(undefined)).toEqual({ failureClass: "general", retryAfterMs: null });
    expect(classify("")).toEqual({ failureClass: "general", retryAfterMs: null });
  });

  it("a 500 whose body mentions quota is quota: wording beats status, but a bare status never guesses a class", () => {
    expect(classify('500: {"error":{"message":"daily quota exceeded"}}')).toEqual({
      failureClass: "quota",
      retryAfterMs: null,
    });
  });
});

describe("class-based rests through the state machine (#473)", () => {
  it("a rate_limit threshold failure rests the 60s base; the ladder doubles inside the window", () => {
    let state = transitionCooldown(initialCooldownState(), { verdict: "rate_limit", at: 1_000, retryAfterMs: null });
    for (let i = 0; i < 3; i += 1)
      state = transitionCooldown(state, { verdict: "rate_limit", at: 1_000, retryAfterMs: null });
    state = transitionCooldown(state, { verdict: "rate_limit", at: 5_000, retryAfterMs: null });
    expect(state).toEqual({ kind: "cooling", failures: 5, failureClass: "rate_limit", until: 65_000 });
    state = transitionCooldown(state, { verdict: "rate_limit", at: 10_000, retryAfterMs: null });
    expect(state).toEqual({ kind: "cooling", failures: 6, failureClass: "rate_limit", until: 130_000 });
  });

  it("a Retry-After rest is the server's word within the cap, not the ladder rung", () => {
    let state = transitionCooldown(initialCooldownState(), { verdict: "rate_limit", at: 1_000, retryAfterMs: 45_000 });
    for (let i = 0; i < 3; i += 1)
      state = transitionCooldown(state, { verdict: "rate_limit", at: 1_000, retryAfterMs: 45_000 });
    state = transitionCooldown(state, { verdict: "rate_limit", at: 5_000, retryAfterMs: 45_000 });
    expect(state).toEqual({ kind: "cooling", failures: 5, failureClass: "rate_limit", until: 50_000 });
  });

  it("a credit-classified failure rests the flat 30 minutes from the threshold failure", () => {
    let state = transitionCooldown(initialCooldownState(), { verdict: "credit", at: 1_000, retryAfterMs: null });
    for (let i = 0; i < 3; i += 1)
      state = transitionCooldown(state, { verdict: "credit", at: 1_000, retryAfterMs: null });
    state = transitionCooldown(state, { verdict: "credit", at: 5_000, retryAfterMs: null });
    expect(state).toEqual({ kind: "cooling", failures: 5, failureClass: "credit", until: 5_000 + CREDIT_REST_MS });
    expect(inCooldownState(state, 5_000 + CREDIT_REST_MS - 1)).toBe(true);
    expect(inCooldownState(state, 5_000 + CREDIT_REST_MS)).toBe(false);
  });

  it("FAILURE_BASE_MS stays aligned with #99's platform 429 TTL", () => {
    expect(FAILURE_BASE_MS).toBe(60_000);
  });
});

describe("rest persistence (#473: the rest survives a DO restart; ok clears the snapshot)", () => {
  const key = { provider: "openrouter", model: "z-ai/glm-5.3-flash", credential: "teacher:t_persist" };
  const candidate = [{ key, maxConcurrency: 1 }];

  it("a restarted shard hydrates the rest from storage and admits again only past expiry", async () => {
    const clock = stepClock();

    const first = ledgerShard("teacher:t_persist");
    for (let i = 0; i < 5; i += 1) {
      const { lease } = must(await first.reserve(candidate, 60_000), "reservation");
      await first.settle(lease, "general");
    }
    expect(await first.status(key)).toMatchObject({ cooldown: true, failureClass: "general" });

    await evictAllDurableObjects();
    clock.advance(30_000);

    const restarted = ledgerShard("teacher:t_persist");
    expect(await restarted.reserve(candidate, 60_000)).toBeNull();
    expect(await restarted.status(key)).toMatchObject({ cooldown: true });

    clock.advance(31_000);
    expect(await restarted.reserve(candidate, 60_000)).not.toBeNull();
    expect(await restarted.status(key)).toMatchObject({ cooldown: false });
  });

  it("an ok settle after a restart deletes the snapshot instead of keeping a stale rest", async () => {
    const clock = stepClock();

    const first = ledgerShard("teacher:t_persist_ok");
    for (let i = 0; i < 5; i += 1) {
      const { lease } = must(await first.reserve(candidate, 60_000), "reservation");
      await first.settle(lease, "general");
    }
    await evictAllDurableObjects();

    const restarted = ledgerShard("teacher:t_persist_ok");
    clock.advance(61_000);
    const { lease } = must(await restarted.reserve(candidate, 60_000), "post-rest reservation");
    await restarted.settle(lease, "ok");
    await evictAllDurableObjects();

    const again = ledgerShard("teacher:t_persist_ok");
    expect(await again.reserve(candidate, 60_000)).not.toBeNull();
    expect(await again.status(key)).toMatchObject({ cooldown: false });
  });
});

describe("endpoint-path classification (#473: the endpoint settles the classified rest; the external frame is unchanged)", () => {
  const RATE_LIMIT_MESSAGE =
    '(429): {"error":{"message":"Rate limit exceeded: free-models per-day: limit reached, please try again in 3s"}}';
  const member = {
    provider: "test-live",
    model: "m-1",
    credential: "teacher:t_live",
    maxConcurrency: 4,
    providerMaxConcurrency: null,
    priority: 0,
    rpmLimit: null,
    estimatedCostUsd: 0,
  };

  function errorEventOf(message: string): AssistantMessageEvent {
    return {
      type: "error",
      reason: "error",
      error: {
        role: "assistant",
        content: [],
        api: "openai-completions",
        provider: "test-live",
        model: "m-1",
        usage: {
          input: 0,
          output: 0,
          cacheRead: 0,
          cacheWrite: 0,
          totalTokens: 0,
          cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
        },
        stopReason: "error",
        errorMessage: message,
        timestamp: Date.now(),
      },
    };
  }

  function erroringProvider(message: string) {
    const stream = (model: Model<"openai-completions">) =>
      lazyStream(model, async () =>
        (async function* (): AsyncGenerator<AssistantMessageEvent> {
          yield errorEventOf(message);
        })(),
      );
    return createProvider({
      id: "test-live",
      name: "test-live",
      baseUrl: "https://example.test",
      auth: { apiKey: { name: "Test API key", resolve: async () => ({ auth: { apiKey: "sk-test" }, source: "key" }) } },
      models: [
        {
          id: "m-1",
          name: "m-1",
          api: "openai-completions",
          provider: "test-live",
          baseUrl: "https://example.test",
          reasoning: false,
          input: ["text"],
          contextWindow: 128_000,
          maxTokens: 4096,
          cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
        },
      ],
      api: { "openai-completions": { stream, streamSimple: stream } },
    });
  }

  function livePorts() {
    const namespace = must(env.RoutingLedger, "RoutingLedger binding");
    return {
      mode: "mock" as const,
      ledger: namespace,
      keyedMembersOf: async () => [member],
      keyOf: async () => "sk-test",
      recordKeyedUsage: async () => {},
      envSecretOf: () => undefined,
    };
  }

  async function streamOnce(endpoint: LlmEndpoint): Promise<AssistantMessageEvent[]> {
    const model = endpoint.groupOf("t_live", "interactive");
    const events: AssistantMessageEvent[] = [];
    const stream = endpoint.models.streamSimple(model, { messages: [{ role: "user", content: "hi", timestamp: 0 }] });
    for await (const event of stream) events.push(event);
    return events;
  }

  it("an upstream 429 settles rate_limit and the Retry-After rest expires on the server's word", async () => {
    const clock = stepClock();

    const { createEndpoint } = await import("@socrates/gateway/endpoint/adapter");
    const ports = livePorts();
    const endpoint = createEndpoint(ports);
    registerTestProvider(endpoint, erroringProvider(RATE_LIMIT_MESSAGE));

    for (let i = 0; i < 5; i += 1) await streamOnce(endpoint);

    const key = { provider: "test-live", model: "m-1", credential: "teacher:t_live" };
    const stub = ledgerShard("teacher:t_live");
    expect(await stub.status(key)).toMatchObject({ cooldown: true, failureClass: "rate_limit" });

    clock.advance(3_100);
    expect(await stub.status(key)).toMatchObject({ cooldown: false });
  }, 20_000);

  it("the external error frame is byte-identical: classification never leaks into the yielded event", async () => {
    const { createEndpoint } = await import("@socrates/gateway/endpoint/adapter");
    const endpoint = createEndpoint(livePorts());
    registerTestProvider(endpoint, erroringProvider(RATE_LIMIT_MESSAGE));

    const events = await streamOnce(endpoint);
    const errorEvent = must(
      events.find((event) => event.type === "error"),
      "error event",
    );
    expect(new Set(Object.keys(errorEvent))).toEqual(new Set(["type", "reason", "error"]));
    expect(errorEvent.reason).toBe("error");
    expect(errorEvent.error.errorMessage).toBe(RATE_LIMIT_MESSAGE);

    const { ERROR_CODES } = await import("@socrates/contract");
    expect(ERROR_CODES).toContain("llm_unavailable");
    expect(ERROR_CODES).not.toContain("llm_rate_limited");
  }, 20_000);
});

describe("router chain walk (config-driven, cooldown-filtered)", () => {
  it("mock env (no AI binding): empty chain → pick returns null", async () => {
    const { getRouter } = await import("@socrates/gateway/gateway/router");
    const env = fakeEnv({ LLM_PROVIDER: "mock" });
    const router = getRouter(env);
    await expect(router.pick("interactive")).resolves.toBeNull();
  });

  it("config: workers-ai is one provider with three model entries, priority ordering correct (#708)", async () => {
    const { gatewayConfig } = await import("@socrates/gateway/gateway/config.gen");
    const wa = gatewayConfig.providers["workers-ai"];
    expect(wa?.kind).toBe("binding");
    const expected = ["@cf/zai-org/glm-5.3", "@cf/deepseek-ai/deepseek-v4.1-flash-1017", "@cf/zai-org/glm-4.7-flash"];
    expect(wa?.models?.map((m) => m.id)).toEqual(expected);
    const waEntries = gatewayConfig.defaults.availability.filter((e) => e.provider === "workers-ai");
    expect(waEntries.map((e) => e.model)).toEqual(expected);
    expect(must(waEntries[0], "first workers-ai member").priority).toBeLessThan(
      must(waEntries[1], "second workers-ai member").priority,
    );
    expect(must(waEntries[1], "second workers-ai member").priority).toBeLessThan(
      must(waEntries[2], "third workers-ai member").priority,
    );
  });

  it("config: a workers-ai availability member on a model without tool support is rejected (#670)", async () => {
    const { gatewayConfig } = await import("@socrates/gateway/gateway/config.gen");
    const { GatewayConfigSchema } = await import("@socrates/gateway/gateway/gateway-schema");
    const cfg = structuredClone(gatewayConfig);
    must(cfg.providers["workers-ai"]?.models, "workers-ai models").push({ id: "@cf/openai/gpt-oss-20b" });
    cfg.defaults.availability.push({
      ...must(cfg.defaults.availability[0], "first member"),
      model: "@cf/openai/gpt-oss-20b",
      priority: 9,
    });
    const parsed = GatewayConfigSchema.safeParse(cfg);
    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues.map((issue) => issue.message).join("\n")).toContain("tool");
  });

  it("ledger unit = (provider, model, credential) — same provider, different models, accounted separately", async () => {
    const { ledgerKey } = await import("@socrates/gateway/gateway/gateway-schema");
    const cfg = (await import("@socrates/gateway/gateway/config.gen")).gatewayConfig;
    const def = must(cfg.providers["workers-ai"], "workers-ai provider def");
    const platformLegOf = (model: string) =>
      must(
        cfg.defaults.availability.find((entry) => entry.provider === "workers-ai" && entry.model === model),
        `workers-ai member ${model}`,
      );
    const glm53 = ledgerKey({ ...platformLegOf("@cf/zai-org/glm-5.3"), credential: "teacher:t_unit_models" }, def);
    const deepseek = ledgerKey(
      { ...platformLegOf("@cf/deepseek-ai/deepseek-v4.1-flash-1017"), credential: "teacher:t_unit_models" },
      def,
    );
    const stub = ledgerShard("teacher:t_unit_models");
    const only = (key: LedgerKey) => [{ key, maxConcurrency: 1 }];
    expect(await stub.reserve(only(glm53))).not.toBeNull();
    expect(await stub.reserve(only(glm53))).toBeNull();
    expect(await stub.reserve(only(deepseek))).not.toBeNull();
    expect(await stub.admit(only(glm53))).toEqual([false]);
  });
});

describe("teacherMembersOf (#152: one member per (provider, model), each its own max_concurrency)", () => {
  it("joins keys and model members: order = provider sort_order then model sort_order; NULL limit falls back to the config default", async () => {
    const { env } = await import("cloudflare:workers");
    const { applyD1Migrations } = await import("cloudflare:test");
    const { teacherMembersOf } = await import("@socrates/gateway/credentials");
    const { gatewayConfig } = await import("@socrates/gateway/gateway/config.gen");
    await applyD1Migrations(env.DB, inject("d1Migrations"));

    const at = "2026-11-18T00:00:00.000Z";
    await run(
      env.DB,
      `INSERT INTO users (id, name, email, password_hash, lang, created_at)
       VALUES ('u_members', '王老師', 'members@example.com', 'x', 'zh', $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO teacher_keys (user_id, provider_id, key_enc, last4, sort_order, updated_at)
       VALUES ('u_members', 'openrouter', 'enc', 'zzzz', 0, $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO teacher_keys (user_id, provider_id, key_enc, last4, sort_order, updated_at, max_concurrency)
       VALUES ('u_members', 'deepseek', 'enc', 'aaaa', 1, $at, 6)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO teacher_key_models (user_id, provider_id, model, max_concurrency, sort_order, updated_at)
       VALUES ('u_members', 'openrouter', 'z-ai/glm-5.3-flash', NULL, 1, $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO teacher_key_models (user_id, provider_id, model, max_concurrency, sort_order, updated_at)
       VALUES ('u_members', 'openrouter', 'z-ai/glm-4.7-flash', 2, 0, $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO teacher_key_models (user_id, provider_id, model, max_concurrency, sort_order, updated_at)
       VALUES ('u_members', 'deepseek', 'glm-4.6', NULL, 0, $at)`,
      { at },
    );

    const members = await teacherMembersOf(env, "u_members");
    const fallback = gatewayConfig.teacherChain.maxConcurrency;
    expect(members).toEqual([
      {
        provider: "openrouter",
        model: "z-ai/glm-4.7-flash",
        credential: "teacher:u_members",
        maxConcurrency: 2,
        priority: 0,
        providerMaxConcurrency: null,
        rpmLimit: null,
        estimatedCostUsd: 0,
      },
      {
        provider: "openrouter",
        model: "z-ai/glm-5.3-flash",
        credential: "teacher:u_members",
        maxConcurrency: fallback,
        priority: 0,
        providerMaxConcurrency: null,
        rpmLimit: null,
        estimatedCostUsd: 0,
      },
      {
        provider: "deepseek",
        model: "glm-4.6",
        credential: "teacher:u_members",
        maxConcurrency: fallback,
        priority: 0,
        providerMaxConcurrency: 6,
        rpmLimit: null,
        estimatedCostUsd: 0,
      },
    ]);
  }, 60_000);

  it("a teacher with no keys yields no members", async () => {
    const { env } = await import("cloudflare:workers");
    const { applyD1Migrations } = await import("cloudflare:test");
    const { teacherMembersOf } = await import("@socrates/gateway/credentials");
    await applyD1Migrations(env.DB, inject("d1Migrations"));
    expect(await teacherMembersOf(env, "u_nobody")).toEqual([]);
  }, 60_000);
});

describe("provider aggregate cap (#152 follow-up: teacher_keys.max_concurrency bounds all of a provider's members together)", () => {
  const members = (providerMaxConcurrency: number | null) => [
    {
      provider: "openrouter",
      model: "z-ai/glm-4.7-flash",
      credential: "teacher:t_cap",
      maxConcurrency: 4,
      priority: 0,
      providerMaxConcurrency,
    },
    {
      provider: "openrouter",
      model: "z-ai/glm-5.3-flash",
      credential: "teacher:t_cap",
      maxConcurrency: 4,
      priority: 1,
      providerMaxConcurrency,
    },
  ];

  const own = (member: { provider: string }) => member.provider === "openrouter" || member.provider === "deepseek";

  it("chain skips a provider's members once their combined in-flight hits the provider cap; null cap never binds", async () => {
    const { getRouter } = await import("@socrates/gateway/gateway/router");
    const router = getRouter(ledgerEnv());

    const capped = members(2);
    expect(await router.pick("interactive", own, capped)).not.toBeNull();
    expect(await router.pick("interactive", own, capped)).not.toBeNull();
    expect(await router.pick("interactive", own, capped)).toBeNull();

    const uncapped = members(null);
    expect(await router.pick("interactive", own, uncapped)).not.toBeNull();
    expect(await router.pick("interactive", own, uncapped)).not.toBeNull();
    expect(await router.pick("interactive", own, uncapped)).not.toBeNull();
    expect(await router.pick("interactive", own, uncapped)).not.toBeNull();
  });

  it("budget = sum over providers of min(sum of members, provider cap)", async () => {
    const { getRouter } = await import("@socrates/gateway/gateway/router");
    const router = getRouter(ledgerEnv());
    const capped = members(2);
    const other = [
      { provider: "deepseek", model: "glm-4.6", credential: "teacher:t_cap", maxConcurrency: 2, priority: 2 },
    ];
    expect(await router.budget("interactive", [...capped, ...other], own)).toBe(4);
    expect(await router.budget("interactive", [...members(null), ...other], own)).toBe(10);
  });
});

describe("teacher members (#82: teacher keys first, platform chain as fallback)", () => {
  const teacherLeg = {
    provider: "openrouter",
    model: "z-ai/glm-5.3-flash",
    credential: "teacher:u_teacher",
    maxConcurrency: 4,
    priority: 0,
  };

  it("teacher member precedes the platform chain; canServe rejection falls through to the platform chain", async () => {
    const { getRouter } = await import("@socrates/gateway/gateway/router");
    const router = getRouter(ledgerEnv({}));
    const chain = await router.chain("interactive", undefined, [teacherLeg]);
    expect(must(chain[0], "first chain member")).toMatchObject({
      provider: "openrouter",
      credential: "teacher:u_teacher",
    });
    expect(must(chain[1], "second chain member").provider).toBe("workers-ai");

    const blocked = await router.chain("interactive", () => false, [teacherLeg]);
    expect(blocked.every((e) => e.credential !== "teacher:u_teacher")).toBe(true);
  });

  it("cooldown filters Router.chain: a member with five straight failures is evicted, the next member takes over", async () => {
    const { getRouter } = await import("@socrates/gateway/gateway/router");
    const router = getRouter(ledgerEnv());
    const failed: { entry: { provider: string; credential: string }; model: string }[] = [];
    for (let i = 0; i < 5; i += 1) {
      const decision = must(await router.pick("interactive"), "interactive decision");
      failed.push(decision);
      await router.settle(decision, "general");
    }
    const cooled = must(failed[0], "first failed decision");
    const chain = await router.chain("interactive");
    expect(chain.some((e) => e.provider === cooled.entry.provider && e.model === cooled.model)).toBe(false);
    expect(chain.length).toBeGreaterThan(0);
  });

  it("teacher member is accounted independently: its cooldown does not affect the platform chain", async () => {
    const { getRouter } = await import("@socrates/gateway/gateway/router");
    const router = getRouter(ledgerEnv());
    for (let i = 0; i < 5; i += 1) {
      const decision = must(await router.pick("interactive", undefined, [teacherLeg]), "interactive teacher decision");
      expect(decision.key.credential).toBe("teacher:u_teacher");
      await router.settle(decision, "general");
    }
    const platform = must(await router.pick("interactive", undefined, [teacherLeg]), "fallback decision");
    expect(platform.key.credential).toBe("platform");
  });
});

describe("dialogue run fallback members (endpoint wiring)", () => {
  it("with AI binding: the head model in the registry carries the fallback symbol (wrapped by the provider catalog)", async () => {
    const { createEndpoint } = await import("@socrates/gateway/endpoint/adapter");
    const { portsOf } = await import("@socrates/gateway/endpoint");
    const fakeAi = {
      run: async () => ({}),
      toMarkdown: async () => ({ format: "markdown", data: "" }),
    };
    const endpoint = createEndpoint(portsOf(fakeEnv({ AI: fakeAi })));
    const model = endpoint.models.getModel("cloudflare", "@cf/zai-org/glm-5.3");
    expect(model).toBeDefined();
    const OPTIONS = Symbol.for("agents.models.pi-ai.options");
    const options = symbolValue<{ fallback?: string[] }>(must(model, "workers-ai model"), OPTIONS);
    expect(options?.fallback).toEqual(["@cf/deepseek-ai/deepseek-v4.1-flash-1017", "@cf/zai-org/glm-4.7-flash"]);
  }, 20_000);

  it("mock mode: faux has no fallback (the faux model bypasses createAI)", async () => {
    const { createEndpoint } = await import("@socrates/gateway/endpoint/adapter");
    const { portsOf } = await import("@socrates/gateway/endpoint");
    const endpoint = createEndpoint(portsOf(fakeEnv({ LLM_PROVIDER: "mock" })));
    expect(endpoint.faux).toBeDefined();
    const model = endpoint.models.getModel("faux", "faux-1");
    expect(model).toBeDefined();
  });
});

describe("gateway schema (availability reference validation — typos fail fast instead of silently dropping a member)", () => {
  const base = {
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
    trafficClasses: {},
  };

  it("reference to a nonexistent provider → parse rejects", async () => {
    const { GatewayConfigSchema } = await import("@socrates/gateway/gateway/gateway-schema");
    const result = GatewayConfigSchema.safeParse({
      ...base,
      defaults: { availability: [{ provider: "typo-name", credential: "platform", maxConcurrency: 1, priority: 1 }] },
    });
    expect(result.success).toBe(false);
  });

  it.each([
    { callTimeoutMs: 1_000_000, stepTimeoutMs: 900_000, runTimeoutMs: 1_800_000 },
    { callTimeoutMs: 600_000, stepTimeoutMs: 1_900_000, runTimeoutMs: 1_800_000 },
  ])("rejects report budgets that invert their containment: %j", async (budgets) => {
    const { GatewayConfigSchema } = await import("@socrates/gateway/gateway/gateway-schema");
    const config = { ...base, report: { ...base.report, ...budgets }, defaults: { availability: [] } };
    expect(GatewayConfigSchema.safeParse({ ...config, report: base.report }).success).toBe(true);
    expect(GatewayConfigSchema.safeParse(config).success).toBe(false);
  });

  it("reference to a model the provider does not offer → parse rejects", async () => {
    const { GatewayConfigSchema } = await import("@socrates/gateway/gateway/gateway-schema");
    const result = GatewayConfigSchema.safeParse({
      ...base,
      defaults: {
        availability: [
          {
            provider: "workers-ai",
            model: "@cf/zai-org/nonexistent",
            credential: "platform",
            maxConcurrency: 1,
            priority: 1,
          },
        ],
      },
    });
    expect(result.success).toBe(false);
  });

  it("missing adminChain.attestationFreshnessWeeks → parse rejects (fail fast on the ZDR gate config)", async () => {
    const { GatewayConfigSchema } = await import("@socrates/gateway/gateway/gateway-schema");
    const result = GatewayConfigSchema.safeParse({
      ...base,
      adminChain: { maxConcurrency: 4 },
      defaults: { availability: [] },
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.map((issue) => issue.path.join("/"))).toContain(
        "adminChain/attestationFreshnessWeeks",
      );
    }
  });

  it("classifier/voice binding ids: typo or missing key fails fast", async () => {
    const { GatewayConfigSchema } = await import("@socrates/gateway/gateway/gateway-schema");
    const typoed = GatewayConfigSchema.safeParse({
      ...base,
      classifiers: { emotion: "clef-flash", violation: "@cf/cloudflare/clef-flash" },
    });
    expect(typoed.success).toBe(false);
    const missing = GatewayConfigSchema.safeParse({
      ...base,
      classifiers: { emotion: "@cf/cloudflare/clef-flash" },
    });
    expect(missing.success).toBe(false);
    const invalidAxes = GatewayConfigSchema.safeParse({
      ...base,
      report: { ...base.report, axes: "invalid" },
      defaults: {
        availability: [
          {
            provider: "workers-ai",
            model: "@cf/zai-org/glm-4.7-flash",
            credential: "platform",
            maxConcurrency: 1,
            priority: 1,
          },
        ],
      },
    });
    expect(invalidAxes.success).toBe(false);
  });

  it("valid references → parse passes", async () => {
    const { GatewayConfigSchema } = await import("@socrates/gateway/gateway/gateway-schema");
    const result = GatewayConfigSchema.safeParse({
      ...base,
      defaults: {
        availability: [
          {
            provider: "workers-ai",
            model: "@cf/zai-org/glm-4.7-flash",
            credential: "platform",
            maxConcurrency: 1,
            priority: 1,
          },
        ],
      },
    });
    expect(result.success).toBe(true);
  });
});

describe("Router.withRoute (reservation → verdict lifecycle; ConversationBusy must not leak the slot)", () => {
  const members = (maxConcurrency: number) => [
    {
      provider: "openrouter",
      model: "z-ai/glm-5.3-flash",
      credential: "teacher:t_withroute",
      maxConcurrency,
      priority: 0,
    },
  ];
  const own = (entry: { provider: string }) => entry.provider === "openrouter";

  it("ConversationBusy releases the slot without recording a failure", async () => {
    const { getRouter } = await import("@socrates/gateway/gateway/router");
    const router = getRouter(ledgerEnv());
    for (let i = 0; i < 6; i += 1) {
      const decision = must(await router.pick("interactive", own, members(1)), "interactive decision");
      const busy = new Error("conversation busy");
      busy.name = "ConversationBusy";
      await expect(router.withRoute(decision, () => Promise.reject(busy))).rejects.toThrow();
    }
    expect(await router.pick("interactive", own, members(1))).not.toBeNull();
  });

  it("a real failure settles as error: five straight failures cool the member down", async () => {
    const { getRouter } = await import("@socrates/gateway/gateway/router");
    const router = getRouter(ledgerEnv());
    for (let i = 0; i < 5; i += 1) {
      const decision = must(await router.pick("interactive", own, members(1)), "interactive decision");
      await expect(router.withRoute(decision, () => Promise.reject(new Error("boom")))).rejects.toThrow();
    }
    await expect(router.chain("interactive", own, members(1))).resolves.toEqual([]);
  });

  it("success path leaves the slot to the caller's settle", async () => {
    const { getRouter } = await import("@socrates/gateway/gateway/router");
    const router = getRouter(ledgerEnv());
    const decision = must(await router.pick("interactive", own, members(1)), "interactive decision");
    await expect(router.withRoute(decision, () => Promise.resolve("receipt"))).resolves.toBe("receipt");
    expect(await router.pick("interactive", own, members(1))).toBeNull();
    await router.settle(decision, "ok");
    expect(await router.pick("interactive", own, members(1))).not.toBeNull();
  });
});

describe("platform chain (#708: head full routes to the 1M middle member, not the 131k tail)", () => {
  it("with the head's 20 slots held, pick routes to deepseek-v4.1-flash before glm-4.7-flash", async () => {
    const { getRouter } = await import("@socrates/gateway/gateway/router");
    const router = getRouter(ledgerEnv());
    const headModel = "@cf/zai-org/glm-5.3";
    const middleModel = "@cf/deepseek-ai/deepseek-v4.1-flash-1017";
    const tailModel = "@cf/zai-org/glm-4.7-flash";

    const headLeases = [];
    for (let i = 0; i < 20; i += 1) {
      const decision = must(await router.pick("interactive"), "head decision");
      expect(decision.model).toBe(headModel);
      headLeases.push(decision);
    }

    const overflowDecision = must(await router.pick("interactive"), "overflow decision");
    expect(overflowDecision.model).toBe(middleModel);

    const middleLease = overflowDecision;
    const middleLeases = [middleLease];
    for (let i = 1; i < 20; i += 1) {
      const decision = must(await router.pick("interactive"), "middle decision");
      expect(decision.model).toBe(middleModel);
      middleLeases.push(decision);
    }
    expect((await router.pick("interactive"))?.model).toBe(tailModel);

    await router.release(must(middleLeases[0], "middle lease"));
    expect((await router.pick("interactive"))?.model).toBe(middleModel);
    for (const lease of [...headLeases, ...middleLeases.slice(1)]) await router.release(lease);
  }, 30_000);
});

describe("RoutingLedger DO (real DO: limits and cooldowns are exact across isolates)", () => {
  const member = (model: string, maxConcurrency: number, providerMaxConcurrency: number | null = null) => [
    {
      provider: "openrouter",
      model,
      credential: "teacher:t_fleet",
      maxConcurrency,
      priority: 0,
      providerMaxConcurrency,
    },
  ];
  const twoLegs = (maxConcurrency: number, providerMaxConcurrency: number | null = null) => [
    ...member("z-ai/glm-4.7-flash", maxConcurrency, providerMaxConcurrency),
    { ...must(member("z-ai/glm-5.3-flash", maxConcurrency, providerMaxConcurrency)[0], "second member"), priority: 1 },
  ];
  const own = (entry: { provider: string }) => entry.provider === "openrouter";

  it("two Router instances (= two isolates) cannot overshoot one member's maxConcurrency", async () => {
    const { getRouter } = await import("@socrates/gateway/gateway/router");
    const isolateA = getRouter(ledgerEnv());
    const isolateB = getRouter(ledgerEnv());
    const members = member("z-ai/glm-4.7-flash", 2);
    expect(await isolateA.pick("interactive", own, members)).not.toBeNull();
    expect(await isolateB.pick("interactive", own, members)).not.toBeNull();
    expect(await isolateA.pick("interactive", own, members)).toBeNull();
    expect(await isolateB.pick("interactive", own, members)).toBeNull();
  });

  it("the per-provider cap spans both members and both isolates", async () => {
    const { getRouter } = await import("@socrates/gateway/gateway/router");
    const isolateA = getRouter(ledgerEnv());
    const isolateB = getRouter(ledgerEnv());
    expect(await isolateA.pick("interactive", own, twoLegs(4, 2))).not.toBeNull();
    expect(await isolateB.pick("interactive", own, twoLegs(4, 2))).not.toBeNull();
    expect(await isolateA.pick("interactive", own, twoLegs(4, 2))).toBeNull();
    expect(await isolateB.pick("interactive", own, twoLegs(4, 2))).toBeNull();
  });

  it("cooldown learned in one isolate filters the chain in another", async () => {
    const { getRouter } = await import("@socrates/gateway/gateway/router");
    const isolateA = getRouter(ledgerEnv());
    const isolateB = getRouter(ledgerEnv());
    for (let i = 0; i < 5; i += 1) {
      const decision = must(await isolateA.pick("interactive", own, twoLegs(4)), "teacher decision");
      await isolateA.settle(decision, "general");
    }
    const chain = await isolateB.chain("interactive", own, twoLegs(4));
    expect(chain.map((entry) => entry.model)).toEqual(["z-ai/glm-5.3-flash"]);
  });

  it("a live lease is protected from the alarm and releasable by its holder", async () => {
    const key = { provider: "openrouter", model: "z-ai/glm-5.3-flash", credential: "teacher:t_hold" };
    const candidate = [{ key, maxConcurrency: 1 }];
    const stub = ledgerShard("teacher:t_hold");
    const { lease } = must(await stub.reserve(candidate, 60_000), "fresh reservation");
    expect(await stub.reserve(candidate, 60_000)).toBeNull();
    expect(await stub.status(key)).toMatchObject({ inFlight: 1, leases: 1 });
    expect(await runDurableObjectAlarm(stub)).toBe(true);
    expect(await stub.status(key)).toMatchObject({ inFlight: 1, leases: 1 });
    await stub.release(lease);
    expect(await stub.status(key)).toMatchObject({ inFlight: 0, leases: 0 });
    expect(await stub.reserve(candidate, 60_000)).not.toBeNull();
  });

  it("an expired lease is reclaimed by the alarm sweeper after a caller crash", async () => {
    const clock = stepClock();

    const key = { provider: "openrouter", model: "z-ai/glm-5.3-flash", credential: "teacher:t_crash" };
    const candidate = [{ key, maxConcurrency: 1 }];
    const stub = ledgerShard("teacher:t_crash");
    expect(await stub.reserve(candidate, 60_000)).not.toBeNull();
    expect(await stub.reserve(candidate, 60_000)).toBeNull();
    clock.advance(60_000);
    expect(await runDurableObjectAlarm(stub)).toBe(true);
    expect(await stub.status(key)).toMatchObject({ inFlight: 0, leases: 0 });
    expect(await runDurableObjectAlarm(stub)).toBe(false);
    expect(await stub.reserve(candidate, 60_000)).not.toBeNull();
  });

  it("a settle after the TTL sweep still records the verdict: the failure reaches cooldown (#590)", async () => {
    const clock = stepClock();

    const key = { provider: "openrouter", model: "z-ai/glm-5.3-flash", credential: "teacher:t_late" };
    const candidate = [{ key, maxConcurrency: 1 }];
    const stub = ledgerShard("teacher:t_late");
    for (let i = 0; i < 4; i += 1) {
      const { lease } = must(await stub.reserve(candidate, 60_000), "reservation");
      await stub.settle(lease, "general");
    }
    const { lease } = must(await stub.reserve(candidate, 60_000), "swept reservation");
    clock.advance(60_000);
    expect(await runDurableObjectAlarm(stub)).toBe(true);
    expect(await stub.status(key)).toMatchObject({ inFlight: 0, leases: 0, cooldown: false });

    await stub.settle(lease, "general");
    expect(await stub.status(key)).toMatchObject({ inFlight: 0, cooldown: true });
    expect(await stub.reserve(candidate, 60_000)).toBeNull();
  });

  it("a second settle of the same lease is a no-op: the first verdict wins", async () => {
    const key = { provider: "openrouter", model: "z-ai/glm-5.3-flash", credential: "teacher:t_once" };
    const candidate = [{ key, maxConcurrency: 1 }];
    const stub = ledgerShard("teacher:t_once");
    for (let i = 0; i < 4; i += 1) {
      const { lease } = must(await stub.reserve(candidate, 60_000), "reservation");
      await stub.settle(lease, "general");
    }
    const { lease } = must(await stub.reserve(candidate, 60_000), "guard reservation");
    await stub.settle(lease, "ok");
    await stub.settle(lease, "general");
    expect(await stub.status(key)).toMatchObject({ cooldown: false, leases: 0, tombstones: 0 });
  });

  it("a settle after release is a no-op: a released run never reached the provider, so it counts no failure", async () => {
    const key = { provider: "openrouter", model: "z-ai/glm-5.3-flash", credential: "teacher:t_rel" };
    const candidate = [{ key, maxConcurrency: 1 }];
    const stub = ledgerShard("teacher:t_rel");
    const { lease } = must(await stub.reserve(candidate, 60_000), "reservation");
    await stub.release(lease);
    await stub.settle(lease, "general");
    expect(await stub.status(key)).toMatchObject({ inFlight: 0, leases: 0, tombstones: 0, cooldown: false });
  });

  it("only swept leases linger, as tombstones bounded by age and a hard cap (#590)", async () => {
    const clock = stepClock();

    const key = { provider: "openrouter", model: "z-ai/glm-5.3-flash", credential: "teacher:t_tomb" };
    const candidate = [{ key, maxConcurrency: 1000 }];
    const stub = ledgerShard("teacher:t_tomb");
    const settled = must(await stub.reserve(candidate, 60_000), "settled reservation");
    await stub.settle(settled.lease, "ok");
    const swept: Array<{ index: number; lease: string }> = [];
    for (let i = 0; i < LEDGER_TOMBSTONE_CAP + 6; i += 1) {
      swept.push(must(await stub.reserve(candidate, 60_000), "swept reservation"));
    }
    expect(await stub.status(key)).toMatchObject({ leases: LEDGER_TOMBSTONE_CAP + 6, tombstones: 0 });

    clock.advance(60_000);
    expect(await runDurableObjectAlarm(stub)).toBe(true);
    expect(await stub.status(key)).toMatchObject({ leases: 0, tombstones: LEDGER_TOMBSTONE_CAP });

    const late = must(await stub.reserve(candidate, 60_000), "late reservation");
    expect(await stub.status(key)).toMatchObject({ leases: 1, tombstones: LEDGER_TOMBSTONE_CAP });
    await stub.settle(late.lease, "general");
    await stub.settle(swept[LEDGER_TOMBSTONE_CAP - 1]?.lease ?? "missing", "general");
    expect(await stub.status(key)).toMatchObject({ leases: 0, tombstones: LEDGER_TOMBSTONE_CAP - 1 });

    clock.advance(LEDGER_TOMBSTONE_TTL_MS + 1);
    expect(await runDurableObjectAlarm(stub)).toBe(false);
    expect(await stub.reserve(candidate, 60_000)).not.toBeNull();
    expect(await stub.status(key)).toMatchObject({ leases: 1, tombstones: 0 });
  });

  it("releasing the last lease disarms the alarm; a new reservation arms it again", async () => {
    const key = { provider: "openrouter", model: "z-ai/glm-5.3-flash", credential: "teacher:t_disarm" };
    const candidate = [{ key, maxConcurrency: 1 }];
    const stub = ledgerShard("teacher:t_disarm");
    const { lease } = must(await stub.reserve(candidate, 60_000), "reservation");
    await stub.release(lease);
    expect(await runDurableObjectAlarm(stub)).toBe(false);
    expect(await stub.status(key)).toMatchObject({ leases: 0 });
    expect(await stub.reserve(candidate, 60_000)).not.toBeNull();
    expect(await runDurableObjectAlarm(stub)).toBe(true);
  });

  it("fail-open: an unreachable ledger routes untracked instead of failing", async () => {
    const { getRouter } = await import("@socrates/gateway/gateway/router");
    const down = () => Promise.reject(new Error("ledger down"));
    const broken = { getByName: () => ({ admit: down, reserve: down }) };
    const router = getRouter(ledgerEnv({ RoutingLedger: broken }));
    const members = member("z-ai/glm-4.7-flash", 1);
    const decision = must(await router.pick("interactive", own, members), "fail-open decision");
    expect(decision.kind).toBe("routed-untracked");
    expect(await router.pick("interactive", own, members)).not.toBeNull();
    await expect(router.settle(decision, "general")).resolves.toBe(true);
    await expect(router.chain("interactive", own, members)).resolves.toHaveLength(1);
  });

  it("fail-open: budget degrades to 0 (the report pipeline falls back to its fixed batch) and settle failures are swallowed", async () => {
    const { getRouter } = await import("@socrates/gateway/gateway/router");
    const broken = {
      getByName: () => ({
        admit: () => Promise.reject(new Error("ledger down")),
        reserve: () => Promise.resolve({ index: 0, lease: "l1" }),
        settle: () => Promise.reject(new Error("ledger down")),
      }),
    };
    const router = getRouter(ledgerEnv({ RoutingLedger: broken }));
    const members = member("z-ai/glm-4.7-flash", 1);
    await expect(router.budget("batch", members, own)).resolves.toBe(0);
    const decision = must(await router.pick("batch", own, members), "batch decision");
    expect(decision).toMatchObject({ kind: "leased", lease: "l1" });
    await expect(router.settle(decision, "general")).resolves.toBe(false);
  });

  it("a hanging settle RPC never stalls past its deadline; the verdict outcome is reported unknown", async () => {
    const { getRouter, LEDGER_SETTLE_DEADLINE_MS } = await import("@socrates/gateway/gateway/router");
    let resolveSettleStarted!: () => void;
    const settleStarted = new Promise<void>((resolve) => {
      resolveSettleStarted = resolve;
    });
    const broken = {
      getByName: () => ({
        admit: () => Promise.resolve([true]),
        reserve: () => Promise.resolve({ index: 0, lease: "l-hang" }),
        settle: () =>
          new Promise<void>(() => {
            resolveSettleStarted();
          }),
      }),
    };
    const router = getRouter(ledgerEnv({ RoutingLedger: broken }));
    const members = member("z-ai/glm-4.7-flash", 1);
    const decision = must(await router.pick("batch", own, members), "hung ledger decision");
    expect(decision).toMatchObject({ kind: "leased", lease: "l-hang" });

    const settled = router.settle(decision, "general");
    await settleStarted;
    const startedAt = performance.now();
    await expect(settled).resolves.toBe(false);
    expect(performance.now() - startedAt).toBeLessThan(LEDGER_SETTLE_DEADLINE_MS + 2_000);
  }, 20_000);
});

describe("authContextOf (platform env backs only config-declared provider names)", () => {
  it("resolves exactly the env names providers declare (derivation pinned); refuses pi builtin keys and platform secrets", async () => {
    const { authContextOf, PROVIDER_ENV_NAMES } = await import("@socrates/gateway/endpoint/adapter");
    const { gatewayConfig } = await import("@socrates/gateway/gateway/config.gen");
    const { portsOf } = await import("@socrates/gateway/endpoint");
    const declared = Object.values(gatewayConfig.providers).flatMap((def) => (def.baseUrlEnv ? [def.baseUrlEnv] : []));
    expect([...PROVIDER_ENV_NAMES].sort((a, b) => a.localeCompare(b))).toEqual(
      [...declared].sort((a, b) => a.localeCompare(b)),
    );
    const ctx = authContextOf(
      portsOf(
        fakeEnv({
          LLM_PROVIDER: "mock",
          OPENROUTER_API_KEY: "platform-secret",
          AUTH_SECRET: "auth-secret",
        }),
      ),
    );
    await expect(ctx.env("TOTALLY_UNDECLARED_ENV")).resolves.toBeUndefined();
    await expect(ctx.env("OPENROUTER_API_KEY")).resolves.toBeUndefined();
    await expect(ctx.env("AUTH_SECRET")).resolves.toBeUndefined();
    await expect(ctx.fileExists("~/.aws/credentials")).resolves.toBe(false);
  });
});

describe("three-tier keyed chain (#355: teacher → admin → YAML binding; admin quota skip on month window)", () => {
  async function seedKeyedPools(): Promise<void> {
    const { env } = await import("cloudflare:workers");
    const { applyD1Migrations } = await import("cloudflare:test");
    await applyD1Migrations(env.DB, inject("d1Migrations"));
    await run(env.DB, "DELETE FROM admin_key_usage WHERE admin_key_id IN ('ak_a', 'ak_b')");
    await run(env.DB, "DELETE FROM admin_keys WHERE id IN ('ak_a', 'ak_b')");
    await run(env.DB, "DELETE FROM users WHERE id = 'u_chain'");
    const at = "2026-11-18T00:00:00.000Z";
    await run(
      env.DB,
      `INSERT INTO users (id, name, email, password_hash, lang, created_at)
       VALUES ('u_chain', '鏈老師', 'chain@example.com', 'x', 'zh', $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO teacher_keys (user_id, provider_id, key_enc, last4, sort_order, updated_at)
       VALUES ('u_chain', 'openrouter', 'enc', 'zzzz', 0, $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO teacher_key_models (user_id, provider_id, model, max_concurrency, sort_order, updated_at)
       VALUES ('u_chain', 'openrouter', 'z-ai/glm-5.3-flash', NULL, 0, $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO admin_keys (id, provider_id, key_enc, last4, sort_order, updated_at, monthly_quota_usd, zdr_status, zdr_verified_at)
       VALUES ('ak_a', 'openrouter', 'enc', 'aaaa', 0, $at, NULL, 'approved', strftime('%Y-%m-%d','now'))`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO admin_keys (id, provider_id, key_enc, last4, sort_order, updated_at, monthly_quota_usd, zdr_status, zdr_verified_at)
       VALUES ('ak_b', 'deepseek', 'enc', 'bbbb', 1, $at, 0.1, 'approved', strftime('%Y-%m-%d','now'))`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO admin_key_models (admin_key_id, model, max_concurrency, sort_order, updated_at)
       VALUES ('ak_a', 'z-ai/glm-5.3-flash', NULL, 0, $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO admin_key_models (admin_key_id, model, max_concurrency, sort_order, updated_at)
       VALUES ('ak_b', 'glm-4.6', 3, 0, $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO admin_key_usage (admin_key_id, provider_id, model, input_tokens, output_tokens, total_tokens, cost_usd, billed, created_at)
       VALUES ('ak_b', 'deepseek', 'glm-4.6', 1, 1, 2, 0.11, 0, $now)`,
      { now: new Date().toISOString() },
    );
  }

  it("adminMembersOf lists keys ordered by sort order with the adminChain fallback and skips quota-capped keys", async () => {
    await seedKeyedPools();
    const { env } = await import("cloudflare:workers");
    const { adminMembersOf } = await import("@socrates/gateway/credentials");
    const { gatewayConfig } = await import("@socrates/gateway/gateway/config.gen");
    const members = await adminMembersOf(env);
    expect(members).toEqual([
      {
        provider: "openrouter",
        model: "z-ai/glm-5.3-flash",
        credential: "admin:ak_a",
        maxConcurrency: gatewayConfig.adminChain.maxConcurrency,
        providerMaxConcurrency: null,
        priority: 0,
        rpmLimit: null,
        estimatedCostUsd: 0,
      },
    ]);
  });

  it("keyedMembersOf places teacher members before admin members; the chain keeps both ahead of the YAML binding members", async () => {
    await seedKeyedPools();
    const { env } = await import("cloudflare:workers");
    const { keyedMembersOf } = await import("@socrates/gateway/credentials");
    const { getRouter } = await import("@socrates/gateway/gateway/router");

    const members = await keyedMembersOf(env, "u_chain", "interactive");
    expect(members.map((member) => member.credential)).toEqual(["teacher:u_chain", "admin:ak_a"]);

    const router = getRouter(ledgerEnv());
    const entries = await router.chain("interactive", undefined, members);
    expect(entries.map((entry) => entry.credential)).toEqual([
      "teacher:u_chain",
      "admin:ak_a",
      "platform",
      "platform",
      "platform",
    ]);
    expect(entries.map((entry) => entry.provider)).toEqual([
      "openrouter",
      "openrouter",
      "workers-ai",
      "workers-ai",
      "workers-ai",
    ]);
  });

  it("same provider, teacher and admin credentials: cooldown on one member does not touch the other", async () => {
    const { getRouter } = await import("@socrates/gateway/gateway/router");
    const router = getRouter(ledgerEnv());
    const teacherLeg = {
      provider: "openrouter",
      model: "z-ai/glm-5.3-flash",
      credential: "teacher:u_chain",
      maxConcurrency: 4,
      priority: 0,
    };
    const adminLeg = { ...teacherLeg, credential: "admin:ak_a" };

    for (let i = 0; i < 5; i += 1) {
      const decision = must(await router.pick("interactive", undefined, [teacherLeg, adminLeg]), "teacher decision");
      expect(decision.key.credential).toBe("teacher:u_chain");
      await router.settle(decision, "general");
    }
    const entries = await router.chain("interactive", undefined, [teacherLeg, adminLeg]);
    expect(entries.map((entry) => entry.credential)).toEqual(["admin:ak_a", "platform", "platform", "platform"]);

    for (let i = 0; i < 5; i += 1) {
      const decision = must(await router.pick("interactive", undefined, [teacherLeg, adminLeg]), "admin decision");
      expect(decision.key.credential).toBe("admin:ak_a");
      await router.settle(decision, "general");
    }
    const afterBothCooled = await router.chain("interactive", undefined, [teacherLeg, adminLeg]);
    expect(afterBothCooled.map((entry) => entry.credential)).toEqual(["platform", "platform", "platform"]);
  });
});

describe("AI-only production registry (F1 regression: YAML provider id vs createAI id)", () => {
  it("pick resolves the workers-ai members through the real models registry without teacher keys", async () => {
    const { createEndpoint } = await import("@socrates/gateway/endpoint/adapter");
    const { portsOf } = await import("@socrates/gateway/endpoint");
    const { getRouter } = await import("@socrates/gateway/gateway/router");
    const fakeAi = { run: async () => ({}), toMarkdown: async () => ({ format: "markdown", data: "" }) };
    const env = fakeEnv({ AI: fakeAi });
    const endpoint = createEndpoint(portsOf(env));
    const models = endpoint.models;
    const fallback = endpoint.default;
    const router = getRouter(env);
    const canServe = (entry: { provider: string; model: string }): boolean =>
      models.getModel(entry.provider, entry.model) !== undefined;
    const decision = must(await router.pick("interactive", canServe), "interactive unserved decision");
    expect(decision.entry.provider).toBe("workers-ai");
    expect(decision.model).toBe("@cf/zai-org/glm-5.3");
    expect(fallback).toBeDefined();
  });
});

describe("#476 quota windows, in-flight reserves and per-leg limits", () => {
  async function seedEnv(): Promise<void> {
    const { applyD1Migrations } = await import("cloudflare:test");
    await applyD1Migrations(env.DB, inject("d1Migrations"));
    await run(env.DB, "DELETE FROM admin_keys");
    await run(env.DB, "DELETE FROM users WHERE id = 'u_476'");
    await run(
      env.DB,
      `INSERT INTO users (id, name, email, password_hash, lang, created_at)
       VALUES ('u_476', '窗老師', 'window476@example.com', 'x', 'zh', '2026-11-18T00:00:00.000Z')`,
    );
    await run(
      env.DB,
      `INSERT INTO teacher_keys (user_id, provider_id, key_enc, last4, sort_order, updated_at)
       VALUES ('u_476', 'openrouter', 'enc', 'zzzz', 0, '2026-11-18T00:00:00.000Z')`,
    );
  }

  async function seedAdminKey(
    id: string,
    options: { quota: number | null; window?: string; sort?: number; provider?: string },
  ): Promise<void> {
    await run(
      env.DB,
      `INSERT INTO admin_keys (id, provider_id, key_enc, last4, sort_order, updated_at, monthly_quota_usd, quota_window, zdr_status, zdr_verified_at)
       VALUES ($id, $pid, 'enc', 'zzzz', $sort, '2026-11-18T00:00:00.000Z', $quota, $win, 'approved', strftime('%Y-%m-%d','now'))`,
      {
        id,
        pid: options.provider ?? "openrouter",
        sort: options.sort ?? 0,
        quota: options.quota,
        win: options.window ?? "monthly",
      },
    );
  }

  async function seedAdminModel(id: string, model: string, spendCap: number | null): Promise<void> {
    await run(
      env.DB,
      `INSERT INTO admin_key_models (admin_key_id, model, max_concurrency, spend_cap_monthly, sort_order, updated_at)
       VALUES ($id, $model, NULL, $cap, 0, '2026-11-18T00:00:00.000Z')`,
      { id, model, cap: spendCap },
    );
  }

  async function seedUsage(
    table: "admin_key_usage" | "teacher_key_usage",
    owner: string,
    model: string,
    cost: number,
    createdAt: string,
  ): Promise<void> {
    const column = table === "admin_key_usage" ? "admin_key_id" : "user_id";
    const provider = "openrouter";
    await run(
      env.DB,
      `INSERT INTO ${table} (${column}, provider_id, model, input_tokens, output_tokens, total_tokens, cost_usd, billed, created_at)
       VALUES ($owner, $pid, $model, 1, 1, 2, $cost, 0, $at)`,
      { owner, pid: provider, model, cost, at: createdAt },
    );
  }

  const adminMemberOf = async (model: string) => {
    const { adminMembersOf } = await import("@socrates/gateway/credentials");
    const members = await adminMembersOf(env);
    return members.find((member) => member.model === model) ?? null;
  };

  const PINNED_NOW = "2026-11-18T12:00:00.000Z";
  const daysAgoIso = (days: number): string => new Date(Date.parse(PINNED_NOW) - days * 86_400_000).toISOString();

  it("rolling 7d window: settled spend inside the window skips the leg and the window slides it back in", async () => {
    pinnedClock(PINNED_NOW);
    await seedEnv();
    await seedAdminKey("ak_476_roll", { quota: 0.15, window: "rolling7d" });
    await seedAdminModel("ak_476_roll", "glm-4.6", null);

    await seedUsage("admin_key_usage", "ak_476_roll", "glm-4.6", 0.11, daysAgoIso(1));
    await seedUsage("admin_key_usage", "ak_476_roll", "glm-4.6", 0.11, daysAgoIso(6));
    expect(await adminMemberOf("glm-4.6")).toBeNull();

    await run(env.DB, "DELETE FROM admin_key_usage WHERE admin_key_id = 'ak_476_roll'");
    await seedUsage("admin_key_usage", "ak_476_roll", "glm-4.6", 0.16, daysAgoIso(8));
    expect(await adminMemberOf("glm-4.6")).toMatchObject({ credential: "admin:ak_476_roll", rpmLimit: null });
  });

  it("weekly window: spend this ISO week skips the leg while last week's spend does not", async () => {
    pinnedClock(PINNED_NOW);
    await seedEnv();
    await seedAdminKey("ak_476_week", { quota: 0.1, window: "weekly" });
    await seedAdminModel("ak_476_week", "glm-4.6", null);
    const weekStart = quotaWindowOf("weekly").start;
    const lastWeek = new Date(Date.parse(weekStart) - 86_400_000).toISOString();

    await seedUsage("admin_key_usage", "ak_476_week", "glm-4.6", 0.11, weekStart);
    expect(await adminMemberOf("glm-4.6")).toBeNull();

    await run(env.DB, "DELETE FROM admin_key_usage WHERE admin_key_id = 'ak_476_week'");
    await seedUsage("admin_key_usage", "ak_476_week", "glm-4.6", 0.11, lastWeek);
    expect(await adminMemberOf("glm-4.6")).toMatchObject({ credential: "admin:ak_476_week" });
  });

  it("in-flight reserves gate quota headroom atomically and release or settle frees it", async () => {
    pinnedClock(PINNED_NOW);
    await seedEnv();
    await seedAdminKey("ak_476_res", { quota: 1 });
    await seedAdminModel("ak_476_res", "glm-4.6", null);
    await seedUsage("admin_key_usage", "ak_476_res", "glm-4.6", 0.25, daysAgoIso(0));

    const { keyedMembersOf } = await import("@socrates/gateway/credentials");
    const member = must(
      (await keyedMembersOf(env, null, "interactive")).find((entry) => entry.credential === "admin:ak_476_res"),
      "member",
    );
    expect(member.estimatedCostUsd).toBeCloseTo(0.25);
    expect(member.keyHeadroomUsd).toBeCloseTo(0.75);
    vi.useRealTimers();

    const stub = ledgerShard("admin:ak_476_res");
    const leg = { provider: "openrouter", model: "glm-4.6", credential: "admin:ak_476_res" };
    const candidate = {
      key: leg,
      maxConcurrency: 4,
      providerMaxConcurrency: null,
      rpmLimit: null,
      estimatedCostUsd: member.estimatedCostUsd,
      keyHeadroomUsd: member.keyHeadroomUsd,
      legHeadroomUsd: member.legHeadroomUsd,
    };
    const reservations = await Promise.all([1, 2, 3, 4, 5].map(() => stub.reserve([candidate], 600_000)));
    const acquired = reservations.filter((reservation) => reservation !== null);
    expect(acquired).toHaveLength(3);

    await stub.release(must(acquired[0], "first lease").lease);
    expect(await stub.reserve([candidate], 600_000)).not.toBeNull();

    await stub.settle(must(acquired[1], "second lease").lease, "ok");
    expect(await stub.reserve([candidate], 600_000)).not.toBeNull();
  }, 20_000);

  it("a leg whose trailing average cost exceeds the remaining headroom still routes instead of starving", async () => {
    pinnedClock(PINNED_NOW);
    await seedEnv();
    await seedAdminKey("ak_476_starve", { quota: 0.1, window: "rolling7d" });
    await seedAdminModel("ak_476_starve", "glm-4.6", null);
    await seedUsage("admin_key_usage", "ak_476_starve", "glm-4.6", 0.25, daysAgoIso(8));

    const { keyedMembersOf } = await import("@socrates/gateway/credentials");
    const member = must(
      (await keyedMembersOf(env, null, "interactive")).find((entry) => entry.credential === "admin:ak_476_starve"),
      "member",
    );
    expect(member.estimatedCostUsd).toBeCloseTo(0.25);
    expect(member.keyHeadroomUsd).toBeCloseTo(0.1);
    vi.useRealTimers();

    const stub = ledgerShard("admin:ak_476_starve");
    const candidate = {
      key: { provider: "openrouter", model: "glm-4.6", credential: "admin:ak_476_starve" },
      maxConcurrency: 4,
      providerMaxConcurrency: null,
      rpmLimit: null,
      estimatedCostUsd: member.estimatedCostUsd,
      keyHeadroomUsd: member.keyHeadroomUsd,
      legHeadroomUsd: member.legHeadroomUsd,
    };
    const first = await stub.reserve([candidate], 600_000);
    expect(first).not.toBeNull();
    expect(await stub.reserve([candidate], 600_000)).toBeNull();
    await stub.release(must(first, "first lease").lease);
    expect(await stub.reserve([candidate], 600_000)).not.toBeNull();
  }, 20_000);

  it("router forwards candidate headroom through reserve and blocks the fourth concurrent pick", async () => {
    pinnedClock(PINNED_NOW);
    await seedEnv();
    await seedAdminKey("ak_476_router", { quota: 1 });
    await seedAdminModel("ak_476_router", "glm-4.6", null);
    await seedUsage("admin_key_usage", "ak_476_router", "glm-4.6", 0.25, daysAgoIso(0));

    const { keyedMembersOf } = await import("@socrates/gateway/credentials");
    const { getRouter } = await import("@socrates/gateway/gateway/router");
    const members = await keyedMembersOf(env, null, "interactive");
    vi.useRealTimers();
    const router = getRouter(ledgerEnv());
    const canServe = (entry: { provider: string; model: string }): boolean =>
      entry.provider === "openrouter" && entry.model === "glm-4.6";
    const first = must(await router.pick("interactive", canServe, members), "first pick");
    const second = must(await router.pick("interactive", canServe, members), "second pick");
    const third = must(await router.pick("interactive", canServe, members), "third pick");
    expect(await router.pick("interactive", canServe, members)).toBeNull();

    await router.release(first);
    const fourth = must(await router.pick("interactive", canServe, members), "fourth pick");
    await router.settle(second, "ok");
    const fifth = must(await router.pick("interactive", canServe, members), "fifth pick");
    await router.settle(third, "ok");
    await router.settle(fourth, "ok");
    await router.settle(fifth, "ok");
  }, 20_000);

  it("estimatedCostUsd averages the last 20 settled rows of its own leg, not a global sample", async () => {
    pinnedClock(PINNED_NOW);
    await seedEnv();
    await seedAdminKey("ak_476_avg", { quota: null });
    await seedAdminModel("ak_476_avg", "glm-4.6", null);
    await seedAdminModel("ak_476_avg", "glm-5.3", null);
    await seedUsage("admin_key_usage", "ak_476_avg", "glm-4.6", 0.1, daysAgoIso(2));
    await seedUsage("admin_key_usage", "ak_476_avg", "glm-4.6", 0.3, daysAgoIso(1));
    for (let index = 0; index < 205; index += 1) {
      await seedUsage("admin_key_usage", "ak_476_avg", "glm-5.3", 9, daysAgoIso(0));
    }

    const member = await adminMemberOf("glm-4.6");
    expect(member).toMatchObject({ credential: "admin:ak_476_avg" });
    expect(member).toMatchObject({ estimatedCostUsd: expect.closeTo(0.2) });
  }, 20_000);

  it("per-leg rpm_limit is enforced by the ledger before contacting the provider; NULL stays unlimited", async () => {
    await seedEnv();
    await run(
      env.DB,
      `INSERT INTO teacher_key_models (user_id, provider_id, model, rpm_limit, sort_order, updated_at)
       VALUES ('u_476', 'openrouter', 'z-ai/glm-5.3-flash', 2, 0, '2026-11-18T00:00:00.000Z')`,
    );
    const { keyedMembersOf } = await import("@socrates/gateway/credentials");
    const member = must(
      (await keyedMembersOf(env, "u_476", "interactive")).find((entry) => entry.credential === "teacher:u_476"),
      "teacher member",
    );
    expect(member.rpmLimit).toBe(2);

    const stub = ledgerShard("teacher:u_476");
    const leg = { provider: "openrouter", model: "z-ai/glm-5.3-flash", credential: "teacher:u_476" };
    const capped = { key: leg, maxConcurrency: 100, providerMaxConcurrency: null, rpmLimit: 2, estimatedCostUsd: 0 };
    const first = await stub.reserve([capped], 600_000);
    const second = await stub.reserve([capped], 600_000);
    const third = await stub.reserve([capped], 600_000);
    expect(first).not.toBeNull();
    expect(second).not.toBeNull();
    expect(third).toBeNull();

    await stub.release(must(first, "first lease").lease);
    expect(await stub.reserve([capped], 600_000)).toBeNull();

    const unlimited = await stub.reserve([{ ...capped, rpmLimit: null }], 600_000);
    expect(unlimited).not.toBeNull();
  }, 20_000);

  it("per-leg spend_cap_monthly filters only the capped leg; NULL legs keep flowing", async () => {
    pinnedClock(PINNED_NOW);
    await seedEnv();
    await seedAdminKey("ak_476_cap", { quota: null });
    await seedAdminModel("ak_476_cap", "glm-4.6", 0.05);
    await seedAdminModel("ak_476_cap", "glm-5.3", null);
    await seedUsage("admin_key_usage", "ak_476_cap", "glm-4.6", 0.05, daysAgoIso(0));
    await seedUsage("admin_key_usage", "ak_476_cap", "glm-5.3", 0.05, daysAgoIso(0));

    const members = await (async () => {
      const { adminMembersOf } = await import("@socrates/gateway/credentials");
      return await adminMembersOf(env);
    })();
    expect(members.map((member) => member.model)).toEqual(["glm-5.3"]);
  });

  it("teacher per-leg spend cap and rpm flow through keyedMembersOf", async () => {
    pinnedClock(PINNED_NOW);
    await seedEnv();
    await run(
      env.DB,
      `INSERT INTO teacher_key_models (user_id, provider_id, model, rpm_limit, spend_cap_monthly, sort_order, updated_at)
       VALUES ('u_476', 'openrouter', 'glm-4.6', 5, 0.05, 0, '2026-11-18T00:00:00.000Z'),
              ('u_476', 'openrouter', 'glm-5.3', NULL, NULL, 1, '2026-11-18T00:00:00.000Z')`,
    );
    await seedUsage("teacher_key_usage", "u_476", "glm-4.6", 0.05, daysAgoIso(0));
    const { keyedMembersOf } = await import("@socrates/gateway/credentials");
    const members = await keyedMembersOf(env, "u_476", "interactive");
    expect(members.map((member) => member.model)).toEqual(["glm-5.3"]);
  });

  it("reads reserves for every admin key in parallel instead of serializing shards", async () => {
    await seedEnv();
    await seedAdminKey("ak_476_par_a", { quota: null, provider: "openrouter" });
    await seedAdminModel("ak_476_par_a", "glm-4.6", null);
    await seedAdminKey("ak_476_par_b", { quota: null, provider: "deepseek" });
    await seedAdminModel("ak_476_par_b", "glm-4.6", null);
    const calls: string[] = [];
    const resolvers: Array<() => void> = [];
    const namespace = {
      getByName: () => ({
        reserve: async () => null,
        admit: async () => [],
        reservesOf: (credential: string) =>
          new Promise<Record<string, number>>((resolve) => {
            calls.push(credential);
            resolvers.push(() => resolve({}));
          }),
        release: async () => {},
        settle: async () => {},
      }),
    };
    const parallelEnv = scopedEnv({ DB: env.DB, RoutingLedger: namespace, AI: fakeAi });
    const { adminMembersOf } = await import("@socrates/gateway/credentials");
    const pending = adminMembersOf(parallelEnv);
    try {
      await vi.waitFor(() => expect(calls).toHaveLength(2), { timeout: 500 });
    } finally {
      for (const resolve of resolvers) resolve();
    }
    const members = await pending;
    expect(members.map((member) => member.credential).sort((a, b) => a.localeCompare(b))).toEqual([
      "admin:ak_476_par_a",
      "admin:ak_476_par_b",
    ]);
  }, 20_000);

  it("reservesOf fails open to an empty report when the ledger shard is unreachable", async () => {
    await seedEnv();
    await seedAdminKey("ak_476_open", { quota: 0.5 });
    await seedAdminModel("ak_476_open", "glm-4.6", null);
    const broken = {
      getByName: () => ({
        reserve: () => Promise.reject(new Error("ledger down")),
        admit: () => Promise.reject(new Error("ledger down")),
        reservesOf: () => Promise.reject(new Error("ledger down")),
        release: async () => {},
        settle: async () => {},
      }),
    };
    const brokenEnv = scopedEnv({ DB: env.DB, RoutingLedger: broken, AI: fakeAi });
    const { adminMembersOf } = await import("@socrates/gateway/credentials");
    await expect(adminMembersOf(brokenEnv)).resolves.toMatchObject([
      { credential: "admin:ak_476_open", estimatedCostUsd: 0 },
    ]);
  });
});
