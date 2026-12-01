import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { beforeAll, describe, expect, it, inject } from "vitest";
import { all, run } from "../src/db/d1";
import { encryptKey } from "../src/auth-crypto";
import { recordKeyedUsage } from "../src/gateway/usage";
import { createProvider } from "@earendil-works/pi-ai/models";
import { lazyStream } from "@earendil-works/pi-ai/api/lazy";
import type { AssistantMessage, AssistantMessageEvent, Model, StreamOptions } from "@earendil-works/pi-ai";
import { createEndpoint, groupModelIdOf, parseGroupModelId, registerTestProvider } from "../src/llm/endpoint/adapter";
import { fakeAiOf } from "./helpers";
import type { LlmEndpointPorts, LlmUsageSample } from "../src/llm/endpoint/contract";
import type { UsageSample } from "../src/gateway/usage";

const migrations = inject("d1Migrations");

async function seedPools(): Promise<void> {
  await run(
    env.DB,
    `INSERT INTO users (id, name, email, password_hash, lang, created_at)
     VALUES ('u_attr', '歸因老師', 'attr@example.com', 'x', 'zh', '2026-11-18T00:00:00.000Z')`,
  );
  await run(
    env.DB,
    `INSERT INTO teacher_keys (user_id, provider_id, key_enc, last4, sort_order, updated_at, monthly_quota_usd)
     VALUES ('u_attr', 'openrouter', $enc, 'tch1', 0, '2026-11-18T00:00:00.000Z', 0.1)`,
    { enc: await encryptKey(env, "sk-or-v1-teacherkey") },
  );
  await run(
    env.DB,
    `INSERT INTO admin_keys (id, provider_id, key_enc, last4, sort_order, updated_at, monthly_quota_usd)
     VALUES ('ak_attr', 'openrouter', $enc, 'adm1', 0, '2026-11-18T00:00:00.000Z', 5)`,
    { enc: await encryptKey(env, "sk-or-v1-adminkey01") },
  );
}

function sample(provider: string, costUsd: number): UsageSample {
  return {
    provider,
    model: "z-ai/glm-5.3-flash",
    usage: {
      input: 10,
      output: 5,
      cacheRead: 0,
      cacheWrite: 0,
      totalTokens: 15,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: costUsd },
    },
  };
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedPools();
});

describe("usage attribution by the decided credential (#356)", () => {
  it("an admin-leg turn lands in the platform pool and leaves the teacher's quota untouched", async () => {
    const before = await all<{ n: number }>(
      env.DB,
      "SELECT COUNT(*) AS n FROM teacher_key_usage WHERE user_id = 'u_attr'",
    );
    await recordKeyedUsage(env, { provider: "openrouter", credential: "admin:ak_attr" }, sample("openrouter", 3));

    const adminRows = await all<{ admin_key_id: string; cost_usd: number }>(
      env.DB,
      "SELECT admin_key_id, cost_usd FROM admin_key_usage WHERE admin_key_id = 'ak_attr'",
    );
    expect(adminRows).toHaveLength(1);
    expect(adminRows[0]?.cost_usd).toBe(3);

    const after = await all<{ n: number }>(
      env.DB,
      "SELECT COUNT(*) AS n FROM teacher_key_usage WHERE user_id = 'u_attr'",
    );
    expect(after[0]?.n).toBe(before[0]?.n ?? 0);
    const alerts = await all<{ n: number }>(
      env.DB,
      "SELECT COUNT(*) AS n FROM teacher_quota_alerts WHERE user_id = 'u_attr'",
    );
    expect(alerts[0]?.n).toBe(0);
  });

  it("a teacher-leg turn records against the teacher pool", async () => {
    await recordKeyedUsage(env, { provider: "openrouter", credential: "teacher:u_attr" }, sample("openrouter", 0.02));
    const rows = await all<{ user_id: string; cost_usd: number }>(
      env.DB,
      "SELECT user_id, cost_usd FROM teacher_key_usage WHERE user_id = 'u_attr'",
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.cost_usd).toBeCloseTo(0.02, 6);
  });

  it("a platform leg or an unknown decision records nothing in either keyed pool", async () => {
    await recordKeyedUsage(env, null, sample("openrouter", 9));
    await recordKeyedUsage(env, { provider: "workers-ai", credential: "platform" }, sample("openrouter", 9));
    const teacherRows = await all<{ n: number }>(
      env.DB,
      "SELECT COUNT(*) AS n FROM teacher_key_usage WHERE user_id = 'u_attr' AND cost_usd = 9",
    );
    const adminRows = await all<{ n: number }>(
      env.DB,
      "SELECT COUNT(*) AS n FROM admin_key_usage WHERE admin_key_id = 'ak_attr' AND cost_usd = 9",
    );
    expect(teacherRows[0]?.n ?? 0).toBe(0);
    expect(adminRows[0]?.n ?? 0).toBe(0);
  });
});

describe("createEndpoint per-call credential & scope isolation (zero shared mutable state)", () => {
  function fakePorts(overrides: Partial<LlmEndpointPorts> = {}): LlmEndpointPorts {
    return {
      mode: "mock",
      ai: null,
      dgxBaseUrl: undefined,
      fauxTokensPerSecond: undefined,
      ledger: null,
      keyedMembersOf: async () => [],
      keyOf: async () => null,
      recordKeyedUsage: async () => {},
      envSecretOf: () => undefined,
      ...overrides,
    };
  }

  function assistantResult(provider: string, model: string, text: string): AssistantMessage {
    return {
      role: "assistant",
      content: [{ type: "text", text }],
      api: "openai-completions",
      provider,
      model,
      usage: {
        input: 10,
        output: 5,
        cacheRead: 0,
        cacheWrite: 0,
        totalTokens: 15,
        cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0.01 },
      },
      stopReason: "stop",
      timestamp: Date.now(),
    };
  }

  it("isolates teacher scope and API keys across concurrent streams on a shared endpoint", async () => {
    const seenKeys: Array<{ prompt: string; apiKey: string | undefined }> = [];
    const recorded: Array<{ credential: string | null; sample: LlmUsageSample }> = [];
    let releaseFirst!: () => void;
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    let startedCount = 0;

    const testProvider = createProvider({
      id: "test-keyed",
      name: "test-keyed",
      baseUrl: "https://example.test",
      auth: {
        apiKey: {
          name: "Test API key",
          resolve: async ({ credential }) =>
            credential?.key ? { auth: { apiKey: credential.key }, source: "key" } : undefined,
        },
      },
      models: [
        {
          id: "m-1",
          name: "m-1",
          api: "openai-completions",
          provider: "test-keyed",
          baseUrl: "https://example.test",
          reasoning: true,
          input: ["text"],
          contextWindow: 128_000,
          maxTokens: 4096,
          cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
        },
      ],
      api: {
        "openai-completions": {
          stream: (model: Model<"openai-completions">, ctx, options?: StreamOptions) =>
            lazyStream(model, async () =>
              (async function* (): AsyncGenerator<AssistantMessageEvent> {
                const prompt = String(ctx.messages[0]?.content ?? "");
                seenKeys.push({ prompt, apiKey: options?.apiKey });
                startedCount += 1;
                if (startedCount === 1) await firstGate;
                else releaseFirst();
                const message = assistantResult("test-keyed", "m-1", `reply:${options?.apiKey}`);
                yield { type: "done", reason: "stop", message };
              })(),
            ),
          streamSimple: (model: Model<"openai-completions">, ctx, options?: StreamOptions) =>
            lazyStream(model, async () =>
              (async function* (): AsyncGenerator<AssistantMessageEvent> {
                const prompt = String(ctx.messages[0]?.content ?? "");
                seenKeys.push({ prompt, apiKey: options?.apiKey });
                startedCount += 1;
                if (startedCount === 1) await firstGate;
                else releaseFirst();
                const message = assistantResult("test-keyed", "m-1", `reply:${options?.apiKey}`);
                yield { type: "done", reason: "stop", message };
              })(),
            ),
        },
      },
    });

    const endpoint = createEndpoint(
      fakePorts({
        keyedMembersOf: async (teacherId) =>
          teacherId
            ? [
                {
                  provider: "test-keyed",
                  model: "m-1",
                  credential: `teacher:${teacherId}`,
                  maxConcurrency: 4,
                  providerMaxConcurrency: null,
                  priority: 0,
                },
              ]
            : [],
        keyOf: async (member) =>
          member.credential === "teacher:u_a" ? "sk-a" : member.credential === "teacher:u_b" ? "sk-b" : null,
        recordKeyedUsage: async (decided, sampleValue) => {
          recorded.push({ credential: decided?.credential ?? null, sample: sampleValue });
        },
      }),
    );
    registerTestProvider(endpoint, testProvider);

    const groupA = await endpoint.groupOf("u_a", "interactive");
    const groupB = await endpoint.groupOf("u_b", "interactive");
    expect(groupA?.model.id).toBe("teacher:u_a:interactive");
    expect(groupB?.model.id).toBe("teacher:u_b:interactive");
    if (!groupA || !groupB) throw new Error();

    const [resA, resB] = await Promise.all([
      endpoint.models.completeSimple(groupA.model, {
        messages: [{ role: "user", content: "from-a", timestamp: Date.now() }],
      }),
      endpoint.models.completeSimple(groupB.model, {
        messages: [{ role: "user", content: "from-b", timestamp: Date.now() }],
      }),
    ]);

    expect(resA.stopReason).toBe("stop");
    expect(resB.stopReason).toBe("stop");
    expect(seenKeys).toEqual(
      expect.arrayContaining([
        { prompt: "from-a", apiKey: "sk-a" },
        { prompt: "from-b", apiKey: "sk-b" },
      ]),
    );
    expect(recorded.map((entry) => entry.credential)).toEqual(expect.arrayContaining(["teacher:u_a", "teacher:u_b"]));
    expect(recorded).toHaveLength(2);
  });

  it("fails fast with no silent env fallback when keyOf returns null", async () => {
    const provider = createProvider({
      id: "test-missing",
      name: "test-missing",
      baseUrl: "https://example.test",
      auth: {
        apiKey: {
          name: "Test",
          resolve: async ({ credential }) =>
            credential?.key ? { auth: { apiKey: credential.key }, source: "key" } : undefined,
        },
      },
      models: [
        {
          id: "m-1",
          name: "m-1",
          api: "openai-completions",
          provider: "test-missing",
          baseUrl: "https://example.test",
          reasoning: false,
          input: ["text"],
          contextWindow: 128_000,
          maxTokens: 4096,
          cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
        },
      ],
      api: {
        "openai-completions": {
          stream: (model: Model<"openai-completions">) =>
            lazyStream(model, async () =>
              (async function* (): AsyncGenerator<AssistantMessageEvent> {
                yield { type: "done", reason: "stop", message: assistantResult("test-missing", "m-1", "unexpected") };
              })(),
            ),
          streamSimple: (model: Model<"openai-completions">) =>
            lazyStream(model, async () =>
              (async function* (): AsyncGenerator<AssistantMessageEvent> {
                yield { type: "done", reason: "stop", message: assistantResult("test-missing", "m-1", "unexpected") };
              })(),
            ),
        },
      },
    });

    const endpoint = createEndpoint(
      fakePorts({
        keyedMembersOf: async () => [
          {
            provider: "test-missing",
            model: "m-1",
            credential: "teacher:u_missing",
            maxConcurrency: 4,
            providerMaxConcurrency: null,
            priority: 0,
          },
        ],
        keyOf: async () => null,
        envSecretOf: () => "ambient-secret-must-not-be-used",
      }),
    );
    registerTestProvider(endpoint, provider);

    const group = await endpoint.groupOf("u_missing", "interactive");
    if (!group) throw new Error();
    const res = await endpoint.models.completeSimple(group.model, {
      messages: [{ role: "user", content: "hi", timestamp: Date.now() }],
    });
    expect(res.stopReason).toBe("error");
    expect(res.errorMessage).toContain("credential_unavailable:test-missing");
  });

  it("materializes scoped group models on demand for cold DO eviction recovery", () => {
    const endpoint = createEndpoint(fakePorts());
    const cold = endpoint.models.getModel("socrates", "teacher:u_cold:interactive");
    expect(cold).toBeDefined();
    expect(cold?.id).toBe("teacher:u_cold:interactive");
    expect(endpoint.models.getModel("socrates", "invalid:model")).toBeUndefined();
    expect(parseGroupModelId(groupModelIdOf("u_1", "batch"))).toEqual({
      teacherId: "u_1",
      trafficClass: "batch",
    });
    expect(parseGroupModelId(groupModelIdOf(null, "interactive"))).toEqual({
      teacherId: null,
      trafficClass: "interactive",
    });
  });

  it("never leaks a routed placeholder key: unkeyed/platform legs see options.apiKey undefined", async () => {
    const seenKeys: Array<{ apiKey: string | undefined }> = [];
    const spyProvider = createProvider({
      id: "workers-ai",
      name: "workers-ai",
      baseUrl: "https://example.test",
      auth: {
        apiKey: {
          name: "binding spy",
          resolve: async () => ({ auth: {}, source: "binding" }),
        },
      },
      models: [
        {
          id: "@cf/zai-org/glm-5.3",
          name: "@cf/zai-org/glm-5.3",
          api: "openai-completions",
          provider: "workers-ai",
          baseUrl: "https://example.test",
          reasoning: false,
          input: ["text"],
          contextWindow: 128_000,
          maxTokens: 4096,
          cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
        },
      ],
      api: {
        "openai-completions": {
          stream: (model: Model<"openai-completions">) =>
            lazyStream(model, async () =>
              (async function* (): AsyncGenerator<AssistantMessageEvent> {
                yield {
                  type: "done",
                  reason: "stop",
                  message: assistantResult("workers-ai", "@cf/zai-org/glm-5.3", "unexpected"),
                };
              })(),
            ),
          streamSimple: (model: Model<"openai-completions">, _ctx, options?: StreamOptions) =>
            lazyStream(model, async () =>
              (async function* (): AsyncGenerator<AssistantMessageEvent> {
                seenKeys.push({ apiKey: options?.apiKey });
                yield {
                  type: "done",
                  reason: "stop",
                  message: assistantResult("workers-ai", "@cf/zai-org/glm-5.3", "ok"),
                };
              })(),
            ),
        },
      },
    });

    const endpoint = createEndpoint(fakePorts({ mode: "mock", ai: fakeAiOf({}) }));
    registerTestProvider(endpoint, spyProvider);

    const group = await endpoint.groupOf(null, "interactive");
    if (!group) throw new Error();
    const res = await endpoint.models.completeSimple(
      group.model,
      {
        messages: [{ role: "user", content: "hi", timestamp: Date.now() }],
      },
      {
        apiKey: "caller-placeholder",
      },
    );
    expect(res.stopReason).toBe("stop");
    expect(seenKeys).toEqual([{ apiKey: undefined }]);
  });

  it("settles the router lease before completeSimple resolves", async () => {
    const settleOrder: string[] = [];
    const testProvider = createProvider({
      id: "test-settle",
      name: "test-settle",
      baseUrl: "https://example.test",
      auth: { apiKey: { name: "unused", resolve: async () => ({ auth: {}, source: "routed" }) } },
      models: [
        {
          id: "m-1",
          name: "m-1",
          api: "openai-completions",
          provider: "test-settle",
          baseUrl: "https://example.test",
          reasoning: false,
          input: ["text"],
          contextWindow: 128_000,
          maxTokens: 4096,
          cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
        },
      ],
      api: {
        "openai-completions": {
          stream: (model: Model<"openai-completions">) =>
            lazyStream(model, async () =>
              (async function* (): AsyncGenerator<AssistantMessageEvent> {
                yield { type: "done", reason: "stop", message: assistantResult("test-settle", "m-1", "unexpected") };
              })(),
            ),
          streamSimple: (model: Model<"openai-completions">) =>
            lazyStream(model, async () =>
              (async function* (): AsyncGenerator<AssistantMessageEvent> {
                yield { type: "done", reason: "stop", message: assistantResult("test-settle", "m-1", "ok") };
              })(),
            ),
        },
      },
    });

    const settleCalls: Array<{ lease: string; verdict: string }> = [];
    const settle = async (lease: string, verdict: string) => {
      settleCalls.push({ lease, verdict });
    };

    const endpoint = createEndpoint(
      fakePorts({
        ledger: {
          idFromName: (name) => ({ toString: () => name, equals: () => false, name }),
          get: () => ({
            reserve: async () => ({ index: 0, lease: "lease-1" }),
            admit: async () => [true],
            release: async () => {},
            settle,
          }),
        },
        keyedMembersOf: async () => [
          {
            provider: "test-settle",
            model: "m-1",
            credential: "teacher:u_settle",
            maxConcurrency: 4,
            providerMaxConcurrency: null,
            priority: 0,
          },
        ],
        keyOf: async () => "sk-settle",
        recordKeyedUsage: async () => {
          settleOrder.push("usage");
        },
      }),
    );
    registerTestProvider(endpoint, testProvider);

    const group = await endpoint.groupOf("u_settle", "interactive");
    if (!group) throw new Error();
    const res = await endpoint.models.completeSimple(group.model, {
      messages: [{ role: "user", content: "hi", timestamp: Date.now() }],
    });
    expect(res.stopReason).toBe("stop");
    expect(settleCalls).toEqual([{ lease: "lease-1", verdict: "ok" }]);
    expect(settleOrder).toEqual(["usage"]);
  });
});
