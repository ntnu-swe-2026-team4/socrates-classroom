import { fakeEnv, must, scopedEnv, symbolValue } from "./helpers";
import { afterEach, describe, expect, inject, it, onTestFinished, vi } from "vitest";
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
  transitionCooldown,
} from "@socrates/gateway/gateway/ledger";
import { LEDGER_TOMBSTONE_CAP, LEDGER_TOMBSTONE_TTL_MS } from "@socrates/gateway/routing-ledger";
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
      ledger.settle(key, "error");
    }
    expect(ledger.inCooldown(key)).toBe(true);
    expect(ledger.inCooldown(key, Date.now() + 61_000)).toBe(false);
  });

  it("five consecutive errors open a cooldown; ok resets the failure count", () => {
    const ledger = new GatewayLedger();
    for (let i = 0; i < 5; i += 1) {
      ledger.record(key);
      ledger.settle(key, "error");
    }
    expect(ledger.inCooldown(key)).toBe(true);

    const ledger2 = new GatewayLedger();
    for (let i = 0; i < 4; i += 1) {
      ledger2.record(key);
      ledger2.settle(key, "error");
    }
    ledger2.record(key);
    ledger2.settle(key, "ok");
    for (let i = 0; i < 4; i += 1) {
      ledger2.record(key);
      ledger2.settle(key, "error");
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
    ledger.settle(key, "error");
    expect(ledger.inFlight(key)).toBe(0);
  });
});

describe("cooldown state machine (transitionCooldown is the sole entry/exit rule)", () => {
  const at = (ms: number) => ({ verdict: "error" as const, at: ms });

  it("healthy accumulates failures until the threshold opens a window", () => {
    let state = initialCooldownState();
    expect(state).toEqual({ kind: "healthy", failures: 0 });
    for (let i = 0; i < 4; i += 1) state = transitionCooldown(state, at(1_000));
    expect(state).toEqual({ kind: "healthy", failures: 4 });
    expect(inCooldownState(state, 2_000)).toBe(false);
    state = transitionCooldown(state, at(5_000));
    expect(state).toEqual({ kind: "cooling", failures: 5, until: 5_000 + 60_000 });
    expect(inCooldownState(state, 64_999)).toBe(true);
    expect(inCooldownState(state, 65_000)).toBe(false);
  });

  it("ok resets to healthy from anywhere", () => {
    const cooled = { kind: "cooling" as const, failures: 7, until: 999_999 }; // hypothetical long window
    expect(transitionCooldown(cooled, { verdict: "ok", at: 1_000 })).toEqual({ kind: "healthy", failures: 0 });
    expect(transitionCooldown(initialCooldownState(), { verdict: "ok", at: 1_000 })).toEqual({
      kind: "healthy",
      failures: 0,
    });
  });

  it("an error inside an open window re-arms it: sustained failure stays down instead of probing on expiry", () => {
    const cooled = { kind: "cooling" as const, failures: 5, until: 61_000 };
    // at 60_999 still inside the window: the window slides instead of admitting at 61_000
    const next = transitionCooldown(cooled, at(60_999));
    expect(next).toEqual({ kind: "cooling", failures: 6, until: 120_999 });
    expect(inCooldownState(next, 61_000)).toBe(true);
  });

  it("a post-expiry error re-opens from the healthy branch (old behavior preserved)", () => {
    // expiry only affects reads (inCooldownState), never the stored state: the machine has no timer
    const cooled = { kind: "cooling" as const, failures: 5, until: 1_000 };
    const next = transitionCooldown(cooled, at(70_000));
    expect(next).toEqual({ kind: "cooling", failures: 6, until: 130_000 });
  });

  it("a swept lease's late error verdict still counts toward cooldown (#590)", () => {
    const ledger = new GatewayLedger();
    const key = { provider: "openrouter", model: "z-ai/glm-5.3-flash", credential: "teacher:t_late_unit" };
    for (let i = 0; i < 4; i += 1) {
      ledger.record(key);
      ledger.begin(key);
      ledger.settle(key, "error");
    }
    // lease swept by the TTL alarm: the slot is reclaimed without a settle call
    ledger.record(key);
    ledger.begin(key);
    ledger.end(key);
    ledger.recordVerdict(key, "error");
    expect(ledger.inCooldown(key)).toBe(true);
    expect(ledger.inFlight(key)).toBe(0);
  });

  it("a late ok after a sweep resets the count but never resurrects a slot", () => {
    const ledger = new GatewayLedger();
    const key = { provider: "openrouter", model: "z-ai/glm-5.3-flash", credential: "teacher:t_late_ok" };
    for (let i = 0; i < 5; i += 1) {
      ledger.record(key);
      ledger.begin(key);
      ledger.settle(key, "error");
    }
    ledger.begin(key);
    ledger.end(key);
    ledger.recordVerdict(key, "ok");
    expect(ledger.inCooldown(key)).toBe(false);
    expect(ledger.inFlight(key)).toBe(0);
  });
});

describe("router chain walk (config-driven, cooldown-filtered)", () => {
  it("mock env (no AI binding): empty chain → pick returns null", async () => {
    const { getRouter } = await import("@socrates/gateway/gateway/router");
    const env = fakeEnv({ LLM_PROVIDER: "mock" });
    const router = getRouter(env);
    await expect(router.pick("interactive")).resolves.toBeNull();
  });

  it("config: workers-ai is one provider with two model entries, priority ordering correct", async () => {
    const { gatewayConfig } = await import("@socrates/gateway/gateway/config.gen");
    const wa = gatewayConfig.providers["workers-ai"];
    expect(wa?.kind).toBe("binding");
    expect(wa?.models?.map((m) => m.id)).toEqual(["@cf/zai-org/glm-5.3", "@cf/zai-org/glm-4.7-flash"]);
    const waEntries = gatewayConfig.defaults.availability.filter((e) => e.provider === "workers-ai");
    expect(waEntries.map((e) => e.model)).toEqual(["@cf/zai-org/glm-5.3", "@cf/zai-org/glm-4.7-flash"]);
    expect(must(waEntries[0], "first workers-ai leg").priority).toBeLessThan(
      must(waEntries[1], "second workers-ai leg").priority,
    );
  });

  it("ledger unit = (provider, model, credential) — same provider, different models, accounted separately", async () => {
    const { ledgerKey } = await import("@socrates/gateway/gateway/gateway-schema");
    const cfg = (await import("@socrates/gateway/gateway/config.gen")).gatewayConfig;
    const def = must(cfg.providers["workers-ai"], "workers-ai provider def");
    const flash = ledgerKey(
      { ...must(cfg.defaults.availability[0], "first availability"), credential: "teacher:t_unit_models" },
      def,
    );
    const free = ledgerKey(
      { ...must(cfg.defaults.availability[1], "second availability"), credential: "teacher:t_unit_models" },
      def,
    );
    const stub = ledgerShard("teacher:t_unit_models");
    const only = (key: LedgerKey) => [{ key, maxConcurrency: 1 }];
    expect(await stub.reserve(only(flash))).not.toBeNull();
    expect(await stub.reserve(only(flash))).toBeNull();
    expect(await stub.reserve(only(free))).not.toBeNull();
    expect(await stub.admit(only(flash))).toEqual([false]);
  });
});

describe("teacherLegsOf (#152: one leg per (provider, model), each its own max_concurrency)", () => {
  it("joins keys and model legs: order = provider sort_order then model sort_order; NULL limit falls back to the config default", async () => {
    const { env } = await import("cloudflare:workers");
    const { applyD1Migrations } = await import("cloudflare:test");
    const { teacherLegsOf } = await import("@socrates/gateway/credentials");
    const { gatewayConfig } = await import("@socrates/gateway/gateway/config.gen");
    await applyD1Migrations(env.DB, inject("d1Migrations"));

    const at = "2026-11-18T00:00:00.000Z";
    await run(
      env.DB,
      `INSERT INTO users (id, name, email, password_hash, lang, created_at)
       VALUES ('u_legs', '腿老師', 'legs@example.com', 'x', 'zh', $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO teacher_keys (user_id, provider_id, key_enc, last4, sort_order, updated_at)
       VALUES ('u_legs', 'openrouter', 'enc', 'zzzz', 0, $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO teacher_keys (user_id, provider_id, key_enc, last4, sort_order, updated_at, max_concurrency)
       VALUES ('u_legs', 'deepseek', 'enc', 'aaaa', 1, $at, 6)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO teacher_key_models (user_id, provider_id, model, max_concurrency, sort_order, updated_at)
       VALUES ('u_legs', 'openrouter', 'z-ai/glm-5.3-flash', NULL, 1, $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO teacher_key_models (user_id, provider_id, model, max_concurrency, sort_order, updated_at)
       VALUES ('u_legs', 'openrouter', 'z-ai/glm-4.7-flash', 2, 0, $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO teacher_key_models (user_id, provider_id, model, max_concurrency, sort_order, updated_at)
       VALUES ('u_legs', 'deepseek', 'glm-4.6', NULL, 0, $at)`,
      { at },
    );

    const legs = await teacherLegsOf(env, "u_legs");
    const fallback = gatewayConfig.teacherChain.maxConcurrency;
    expect(legs).toEqual([
      {
        provider: "openrouter",
        model: "z-ai/glm-4.7-flash",
        credential: "teacher:u_legs",
        maxConcurrency: 2,
        priority: 0,
        providerMaxConcurrency: null,
      },
      {
        provider: "openrouter",
        model: "z-ai/glm-5.3-flash",
        credential: "teacher:u_legs",
        maxConcurrency: fallback,
        priority: 0,
        providerMaxConcurrency: null,
      },
      {
        provider: "deepseek",
        model: "glm-4.6",
        credential: "teacher:u_legs",
        maxConcurrency: fallback,
        priority: 0,
        providerMaxConcurrency: 6,
      },
    ]);
  }, 60_000);

  it("a teacher with no keys yields no legs", async () => {
    const { env } = await import("cloudflare:workers");
    const { applyD1Migrations } = await import("cloudflare:test");
    const { teacherLegsOf } = await import("@socrates/gateway/credentials");
    await applyD1Migrations(env.DB, inject("d1Migrations"));
    expect(await teacherLegsOf(env, "u_nobody")).toEqual([]);
  }, 60_000);
});

describe("provider aggregate cap (#152 follow-up: teacher_keys.max_concurrency bounds all of a provider's legs together)", () => {
  const legs = (providerMaxConcurrency: number | null) => [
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

  const own = (leg: { provider: string }) => leg.provider === "openrouter" || leg.provider === "deepseek";

  it("chain skips a provider's legs once their combined in-flight hits the provider cap; null cap never binds", async () => {
    const { getRouter } = await import("@socrates/gateway/gateway/router");
    const router = getRouter(ledgerEnv());

    const capped = legs(2);
    expect(await router.pick("interactive", own, capped)).not.toBeNull();
    expect(await router.pick("interactive", own, capped)).not.toBeNull();
    expect(await router.pick("interactive", own, capped)).toBeNull();

    const uncapped = legs(null);
    expect(await router.pick("interactive", own, uncapped)).not.toBeNull();
    expect(await router.pick("interactive", own, uncapped)).not.toBeNull();
    expect(await router.pick("interactive", own, uncapped)).not.toBeNull();
    expect(await router.pick("interactive", own, uncapped)).not.toBeNull();
  });

  it("budget = sum over providers of min(sum of legs, provider cap)", async () => {
    const { getRouter } = await import("@socrates/gateway/gateway/router");
    const router = getRouter(ledgerEnv());
    const capped = legs(2);
    const other = [
      { provider: "deepseek", model: "glm-4.6", credential: "teacher:t_cap", maxConcurrency: 2, priority: 2 },
    ];
    expect(await router.budget("interactive", [...capped, ...other], own)).toBe(4);
    expect(await router.budget("interactive", [...legs(null), ...other], own)).toBe(10);
  });
});

describe("teacher legs (#82: teacher keys first, platform chain as fallback)", () => {
  const teacherLeg = {
    provider: "openrouter",
    model: "z-ai/glm-5.3-flash",
    credential: "teacher:u_teacher",
    maxConcurrency: 4,
    priority: 0,
  };

  it("teacher leg precedes the platform chain; canServe rejection falls through to the platform chain", async () => {
    const { getRouter } = await import("@socrates/gateway/gateway/router");
    const router = getRouter(ledgerEnv({}));
    const chain = await router.chain("interactive", undefined, [teacherLeg]);
    expect(must(chain[0], "first chain leg")).toMatchObject({
      provider: "openrouter",
      credential: "teacher:u_teacher",
    });
    expect(must(chain[1], "second chain leg").provider).toBe("workers-ai");

    const blocked = await router.chain("interactive", () => false, [teacherLeg]);
    expect(blocked.every((e) => e.credential !== "teacher:u_teacher")).toBe(true);
  });

  it("cooldown filters Router.chain: a leg with five straight failures is evicted, the next leg takes over", async () => {
    const { getRouter } = await import("@socrates/gateway/gateway/router");
    const router = getRouter(ledgerEnv());
    const failed: { entry: { provider: string; credential: string }; model: string }[] = [];
    for (let i = 0; i < 5; i += 1) {
      const decision = must(await router.pick("interactive"), "interactive decision");
      failed.push(decision);
      await router.settle(decision, "error");
    }
    const cooled = must(failed[0], "first failed decision");
    const chain = await router.chain("interactive");
    expect(chain.some((e) => e.provider === cooled.entry.provider && e.model === cooled.model)).toBe(false);
    expect(chain.length).toBeGreaterThan(0);
  });

  it("teacher leg is accounted independently: its cooldown does not affect the platform chain", async () => {
    const { getRouter } = await import("@socrates/gateway/gateway/router");
    const router = getRouter(ledgerEnv());
    for (let i = 0; i < 5; i += 1) {
      const decision = must(await router.pick("interactive", undefined, [teacherLeg]), "interactive teacher decision");
      expect(decision.key.credential).toBe("teacher:u_teacher");
      await router.settle(decision, "error");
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
    // agents' MODEL_OPTIONS symbol: fallback members are bound on the model object
    const OPTIONS = Symbol.for("agents.models.pi-ai.options");
    const options = symbolValue<{ fallback?: string[] }>(must(model, "workers-ai model"), OPTIONS);
    expect(options?.fallback).toEqual(["@cf/zai-org/glm-4.7-flash"]);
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

describe("gateway schema (availability reference validation — typos fail fast instead of silently dropping a leg)", () => {
  const base = {
    providers: {
      "workers-ai": { kind: "binding", models: [{ id: "@cf/zai-org/glm-4.7-flash" }] },
    },
    classifiers: { emotion: "@cf/cloudflare/clef-flash", violation: "@cf/cloudflare/clef-flash" },
    voice: { stt: "@cf/openai/whisper-large-v3-turbo", tts: "@cf/myshell-ai/melotts" },
    report: {
      studentAttempts: 2,
      alarmAttempts: 3,
      alarmBackoffMs: 4000,
      alarmTimeoutMs: 300000,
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
    // defaults is present and valid (positive control: gateway.test.ts "valid references")
    // so the rejection isolates the missing attestationFreshnessWeeks key alone.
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
  const legs = (maxConcurrency: number) => [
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
      const decision = must(await router.pick("interactive", own, legs(1)), "interactive decision");
      const busy = new Error("conversation busy");
      busy.name = "ConversationBusy";
      await expect(router.withRoute(decision, () => Promise.reject(busy))).rejects.toThrow();
    }
    expect(await router.pick("interactive", own, legs(1))).not.toBeNull();
  });

  it("a real failure settles as error: five straight failures cool the leg down", async () => {
    const { getRouter } = await import("@socrates/gateway/gateway/router");
    const router = getRouter(ledgerEnv());
    for (let i = 0; i < 5; i += 1) {
      const decision = must(await router.pick("interactive", own, legs(1)), "interactive decision");
      await expect(router.withRoute(decision, () => Promise.reject(new Error("boom")))).rejects.toThrow();
    }
    await expect(router.chain("interactive", own, legs(1))).resolves.toEqual([]);
  });

  it("success path leaves the slot to the caller's settle", async () => {
    const { getRouter } = await import("@socrates/gateway/gateway/router");
    const router = getRouter(ledgerEnv());
    const decision = must(await router.pick("interactive", own, legs(1)), "interactive decision");
    await expect(router.withRoute(decision, () => Promise.resolve("receipt"))).resolves.toBe("receipt");
    expect(await router.pick("interactive", own, legs(1))).toBeNull();
    await router.settle(decision, "ok");
    expect(await router.pick("interactive", own, legs(1))).not.toBeNull();
  });
});

describe("RoutingLedger DO (real DO: limits and cooldowns are exact across isolates)", () => {
  const leg = (model: string, maxConcurrency: number, providerMaxConcurrency: number | null = null) => [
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
    ...leg("z-ai/glm-4.7-flash", maxConcurrency, providerMaxConcurrency),
    { ...must(leg("z-ai/glm-5.3-flash", maxConcurrency, providerMaxConcurrency)[0], "second leg"), priority: 1 },
  ];
  const own = (entry: { provider: string }) => entry.provider === "openrouter";

  it("two Router instances (= two isolates) cannot overshoot one leg's maxConcurrency", async () => {
    const { getRouter } = await import("@socrates/gateway/gateway/router");
    const isolateA = getRouter(ledgerEnv());
    const isolateB = getRouter(ledgerEnv());
    const legs = leg("z-ai/glm-4.7-flash", 2);
    expect(await isolateA.pick("interactive", own, legs)).not.toBeNull();
    expect(await isolateB.pick("interactive", own, legs)).not.toBeNull();
    expect(await isolateA.pick("interactive", own, legs)).toBeNull();
    expect(await isolateB.pick("interactive", own, legs)).toBeNull();
  });

  it("the per-provider cap spans both legs and both isolates", async () => {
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
      await isolateA.settle(decision, "error");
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
    let now = Date.now();
    const clock = vi.spyOn(Date, "now").mockImplementation(() => now);
    onTestFinished(() => clock.mockRestore());

    const key = { provider: "openrouter", model: "z-ai/glm-5.3-flash", credential: "teacher:t_crash" };
    const candidate = [{ key, maxConcurrency: 1 }];
    const stub = ledgerShard("teacher:t_crash");
    expect(await stub.reserve(candidate, 60_000)).not.toBeNull();
    expect(await stub.reserve(candidate, 60_000)).toBeNull();
    now += 60_000;
    expect(await runDurableObjectAlarm(stub)).toBe(true);
    expect(await stub.status(key)).toMatchObject({ inFlight: 0, leases: 0 });
    expect(await runDurableObjectAlarm(stub)).toBe(false);
    expect(await stub.reserve(candidate, 60_000)).not.toBeNull();
  });

  it("a settle after the TTL sweep still records the verdict: the failure reaches cooldown (#590)", async () => {
    let now = Date.now();
    const clock = vi.spyOn(Date, "now").mockImplementation(() => now);
    onTestFinished(() => clock.mockRestore());

    const key = { provider: "openrouter", model: "z-ai/glm-5.3-flash", credential: "teacher:t_late" };
    const candidate = [{ key, maxConcurrency: 1 }];
    const stub = ledgerShard("teacher:t_late");
    for (let i = 0; i < 4; i += 1) {
      const { lease } = must(await stub.reserve(candidate, 60_000), "reservation");
      await stub.settle(lease, "error");
    }
    const { lease } = must(await stub.reserve(candidate, 60_000), "swept reservation");
    now += 60_000;
    expect(await runDurableObjectAlarm(stub)).toBe(true);
    expect(await stub.status(key)).toMatchObject({ inFlight: 0, leases: 0, cooldown: false });

    await stub.settle(lease, "error");
    expect(await stub.status(key)).toMatchObject({ inFlight: 0, cooldown: true });
    expect(await stub.reserve(candidate, 60_000)).toBeNull();
  });

  it("a second settle of the same lease is a no-op: the first verdict wins", async () => {
    const key = { provider: "openrouter", model: "z-ai/glm-5.3-flash", credential: "teacher:t_once" };
    const candidate = [{ key, maxConcurrency: 1 }];
    const stub = ledgerShard("teacher:t_once");
    for (let i = 0; i < 4; i += 1) {
      const { lease } = must(await stub.reserve(candidate, 60_000), "reservation");
      await stub.settle(lease, "error");
    }
    const { lease } = must(await stub.reserve(candidate, 60_000), "guard reservation");
    await stub.settle(lease, "ok");
    await stub.settle(lease, "error");
    expect(await stub.status(key)).toMatchObject({ cooldown: false, leases: 0, tombstones: 0 });
  });

  it("a settle after release is a no-op: a released run never reached the provider, so it counts no failure", async () => {
    const key = { provider: "openrouter", model: "z-ai/glm-5.3-flash", credential: "teacher:t_rel" };
    const candidate = [{ key, maxConcurrency: 1 }];
    const stub = ledgerShard("teacher:t_rel");
    const { lease } = must(await stub.reserve(candidate, 60_000), "reservation");
    await stub.release(lease);
    await stub.settle(lease, "error");
    expect(await stub.status(key)).toMatchObject({ inFlight: 0, leases: 0, tombstones: 0, cooldown: false });
  });

  it("only swept leases linger, as tombstones bounded by age and a hard cap (#590)", async () => {
    let now = Date.now();
    const clock = vi.spyOn(Date, "now").mockImplementation(() => now);
    onTestFinished(() => clock.mockRestore());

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

    now += 60_000;
    expect(await runDurableObjectAlarm(stub)).toBe(true);
    expect(await stub.status(key)).toMatchObject({ leases: 0, tombstones: LEDGER_TOMBSTONE_CAP });

    const late = must(await stub.reserve(candidate, 60_000), "late reservation");
    expect(await stub.status(key)).toMatchObject({ leases: 1, tombstones: LEDGER_TOMBSTONE_CAP });
    await stub.settle(late.lease, "error");
    await stub.settle(swept[LEDGER_TOMBSTONE_CAP - 1]?.lease ?? "missing", "error");
    expect(await stub.status(key)).toMatchObject({ leases: 0, tombstones: LEDGER_TOMBSTONE_CAP - 1 });

    now += LEDGER_TOMBSTONE_TTL_MS + 1;
    // tombstone age purge is lazy housekeeping: no alarm of its own, it runs on the next RPC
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
    const legs = leg("z-ai/glm-4.7-flash", 1);
    const decision = must(await router.pick("interactive", own, legs), "fail-open decision");
    expect(decision.kind).toBe("routed-untracked");
    expect(await router.pick("interactive", own, legs)).not.toBeNull();
    await expect(router.settle(decision, "error")).resolves.toBe(true);
    await expect(router.chain("interactive", own, legs)).resolves.toHaveLength(1);
  });

  it("fail-open: budget degrades to 0 (report-runner falls back to its fixed batch) and settle failures are swallowed", async () => {
    const { getRouter } = await import("@socrates/gateway/gateway/router");
    const broken = {
      getByName: () => ({
        admit: () => Promise.reject(new Error("ledger down")),
        reserve: () => Promise.resolve({ index: 0, lease: "l1" }),
        settle: () => Promise.reject(new Error("ledger down")),
      }),
    };
    const router = getRouter(ledgerEnv({ RoutingLedger: broken }));
    const legs = leg("z-ai/glm-4.7-flash", 1);
    await expect(router.budget("batch", legs, own)).resolves.toBe(0);
    const decision = must(await router.pick("batch", own, legs), "batch decision");
    expect(decision).toMatchObject({ kind: "leased", lease: "l1" });
    await expect(router.settle(decision, "error")).resolves.toBe(false);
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
    const legs = leg("z-ai/glm-4.7-flash", 1);
    const decision = must(await router.pick("batch", own, legs), "hung ledger decision");
    expect(decision).toMatchObject({ kind: "leased", lease: "l-hang" });

    const settled = router.settle(decision, "error");
    await settleStarted;
    const at = Date.now();
    await expect(settled).resolves.toBe(false);
    expect(Date.now() - at).toBeLessThan(LEDGER_SETTLE_DEADLINE_MS + 2_000);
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

  it("adminLegsOf lists keys ordered by sort order with the adminChain fallback and skips quota-capped keys", async () => {
    await seedKeyedPools();
    const { env } = await import("cloudflare:workers");
    const { adminLegsOf } = await import("@socrates/gateway/credentials");
    const { gatewayConfig } = await import("@socrates/gateway/gateway/config.gen");
    const legs = await adminLegsOf(env);
    expect(legs).toEqual([
      {
        provider: "openrouter",
        model: "z-ai/glm-5.3-flash",
        credential: "admin:ak_a",
        maxConcurrency: gatewayConfig.adminChain.maxConcurrency,
        providerMaxConcurrency: null,
        priority: 0,
      },
    ]);
  });

  it("keyedLegsOf places teacher legs before admin legs; the chain keeps both ahead of the YAML binding legs", async () => {
    await seedKeyedPools();
    const { env } = await import("cloudflare:workers");
    const { keyedLegsOf } = await import("@socrates/gateway/credentials");
    const { getRouter } = await import("@socrates/gateway/gateway/router");

    const legs = await keyedLegsOf(env, "u_chain");
    expect(legs.map((leg) => leg.credential)).toEqual(["teacher:u_chain", "admin:ak_a"]);

    const router = getRouter(ledgerEnv());
    const entries = await router.chain("interactive", undefined, legs);
    expect(entries.map((entry) => entry.credential)).toEqual(["teacher:u_chain", "admin:ak_a", "platform", "platform"]);
    expect(entries.map((entry) => entry.provider)).toEqual(["openrouter", "openrouter", "workers-ai", "workers-ai"]);
  });

  it("same provider, teacher and admin credentials: cooldown on one leg does not touch the other", async () => {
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
      await router.settle(decision, "error");
    }
    const entries = await router.chain("interactive", undefined, [teacherLeg, adminLeg]);
    expect(entries.map((entry) => entry.credential)).toEqual(["admin:ak_a", "platform", "platform"]);

    for (let i = 0; i < 5; i += 1) {
      const decision = must(await router.pick("interactive", undefined, [teacherLeg, adminLeg]), "admin decision");
      expect(decision.key.credential).toBe("admin:ak_a");
      await router.settle(decision, "error");
    }
    const afterBothCooled = await router.chain("interactive", undefined, [teacherLeg, adminLeg]);
    expect(afterBothCooled.map((entry) => entry.credential)).toEqual(["platform", "platform"]);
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
