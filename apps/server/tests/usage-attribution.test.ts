import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { beforeAll, describe, expect, it, inject, vi } from "vitest";
import { all, run } from "@socrates/lib";
import { encryptKey } from "@socrates/gateway/secret-box";
import { recordKeyedUsage } from "@socrates/gateway/gateway/usage";
import { createProvider } from "@earendil-works/pi-ai/models";
import { lazyStream } from "@earendil-works/pi-ai/api/lazy";
import type { AssistantMessage, AssistantMessageEvent, Model, StreamOptions } from "@earendil-works/pi-ai";
import {
  createEndpoint,
  groupModelIdOf,
  parseGroupModelId,
  registerTestProvider,
} from "@socrates/gateway/endpoint/adapter";
import { fakeAiOf } from "./helpers";
import type { LlmEndpointPorts, LlmUsageSample } from "@socrates/gateway/endpoint/contract";
import type { UsageSample } from "@socrates/gateway/gateway/usage";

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
  it("an admin-member turn lands in the platform pool and leaves the teacher's quota untouched", async () => {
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

  it("a teacher-member turn records against the teacher pool", async () => {
    await recordKeyedUsage(env, { provider: "openrouter", credential: "teacher:u_attr" }, sample("openrouter", 0.02));
    const rows = await all<{ user_id: string; cost_usd: number }>(
      env.DB,
      "SELECT user_id, cost_usd FROM teacher_key_usage WHERE user_id = 'u_attr'",
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.cost_usd).toBeCloseTo(0.02, 6);
  });

  it("a platform member or an unknown decision records nothing in either keyed pool", async () => {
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
  function fakePorts(overrides: Partial<Extract<LlmEndpointPorts, { mode: "mock" }>> = {}): LlmEndpointPorts {
    return {
      mode: "mock",
      ai: null,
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

  function errorMessage(provider: string, model: string, text: string, totalTokens: number): AssistantMessage {
    return {
      ...assistantResult(provider, model, text),
      stopReason: "error",
      errorMessage: text,
      usage: {
        input: 10,
        output: totalTokens - 10,
        cacheRead: 0,
        cacheWrite: 0,
        totalTokens,
        cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
      },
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
                  rpmLimit: null,
                  estimatedCostUsd: 0,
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

    const modelA = endpoint.groupOf("u_a", "interactive");
    const modelB = endpoint.groupOf("u_b", "interactive");
    expect(modelA.id).toBe("teacher:u_a:interactive");
    expect(modelB.id).toBe("teacher:u_b:interactive");

    const [resA, resB] = await Promise.all([
      endpoint.models.completeSimple(modelA, {
        messages: [{ role: "user", content: "from-a", timestamp: Date.now() }],
      }),
      endpoint.models.completeSimple(modelB, {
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

  it("concurrent teacher and admin streams each resolve and record their own captured decision (#356)", async () => {
    const seenKeys: Array<{ prompt: string; apiKey: string | undefined }> = [];
    const recorded: Array<{ model: string; credential: string | null }> = [];
    let adminRecorded!: () => void;
    const adminRecordedP = new Promise<void>((resolve) => {
      adminRecorded = resolve;
    });

    const keyedStream = (
      model: Model<"openai-completions">,
      ctx: { messages: Array<{ content: unknown }> },
      options?: StreamOptions,
    ) =>
      lazyStream(model, async () =>
        (async function* (): AsyncGenerator<AssistantMessageEvent> {
          const prompt = String(ctx.messages[0]?.content ?? "");
          seenKeys.push({ prompt, apiKey: options?.apiKey });
          yield {
            type: "done",
            reason: "stop",
            message: assistantResult("pool-gw", model.id, `reply:${options?.apiKey}`),
          };
        })(),
      );

    const testProvider = createProvider({
      id: "pool-gw",
      name: "pool-gw",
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
          id: "m-teacher",
          name: "m-teacher",
          api: "openai-completions",
          provider: "pool-gw",
          baseUrl: "https://example.test",
          reasoning: false,
          input: ["text"],
          contextWindow: 128_000,
          maxTokens: 4096,
          cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
        },
        {
          id: "m-admin",
          name: "m-admin",
          api: "openai-completions",
          provider: "pool-gw",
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
          stream: keyedStream,
          streamSimple: keyedStream,
        },
      },
    });

    const endpoint = createEndpoint(
      fakePorts({
        keyedMembersOf: async (teacherId) => [
          teacherId === "u_pool"
            ? {
                provider: "pool-gw",
                model: "m-teacher",
                credential: "teacher:u_pool",
                maxConcurrency: 4,
                providerMaxConcurrency: null,
                priority: 0,
                rpmLimit: null,
                estimatedCostUsd: 0,
              }
            : {
                provider: "pool-gw",
                model: "m-admin",
                credential: "admin:ak_pool",
                maxConcurrency: 4,
                providerMaxConcurrency: null,
                priority: 0,
                rpmLimit: null,
                estimatedCostUsd: 0,
              },
        ],
        keyOf: async (ref) => {
          if (ref.credential === "teacher:u_pool") {
            await adminRecordedP;
            return "sk-teacher";
          }
          return ref.credential === "admin:ak_pool" ? "sk-admin" : null;
        },
        recordKeyedUsage: async (decided, sample) => {
          recorded.push({ model: sample.model, credential: decided?.credential ?? null });
          if (decided?.credential === "admin:ak_pool") adminRecorded();
        },
      }),
    );
    registerTestProvider(endpoint, testProvider);

    const [resTeacher, resAdmin] = await Promise.all([
      endpoint.models.completeSimple(endpoint.groupOf("u_pool", "interactive"), {
        messages: [{ role: "user", content: "from-teacher", timestamp: Date.now() }],
      }),
      endpoint.models.completeSimple(endpoint.groupOf(null, "interactive"), {
        messages: [{ role: "user", content: "from-admin", timestamp: Date.now() }],
      }),
    ]);

    expect(resTeacher.stopReason).toBe("stop");
    expect(resAdmin.stopReason).toBe("stop");
    expect(seenKeys).toEqual(
      expect.arrayContaining([
        { prompt: "from-teacher", apiKey: "sk-teacher" },
        { prompt: "from-admin", apiKey: "sk-admin" },
      ]),
    );
    expect(recorded).toEqual(
      expect.arrayContaining([
        { model: "m-teacher", credential: "teacher:u_pool" },
        { model: "m-admin", credential: "admin:ak_pool" },
      ]),
    );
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
            rpmLimit: null,
            estimatedCostUsd: 0,
          },
        ],
        keyOf: async () => null,
        envSecretOf: () => "ambient-secret-must-not-be-used",
      }),
    );
    registerTestProvider(endpoint, provider);

    const model = endpoint.groupOf("u_missing", "interactive");
    const res = await endpoint.models.completeSimple(model, {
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

  it.each(["empty", "unavailable"])("keeps binding calls keyless when lookup is %s", async (lookup) => {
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

    const endpoint = createEndpoint(
      fakePorts({
        mode: "mock",
        ai: fakeAiOf({}),
        keyedMembersOf: async () => {
          if (lookup === "unavailable") throw new Error("D1 unavailable");
          return [];
        },
      }),
    );
    registerTestProvider(endpoint, spyProvider);

    const model = endpoint.groupOf(null, "interactive");
    const res = await endpoint.models.completeSimple(
      model,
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
      settleOrder.push("settle");
      settleCalls.push({ lease, verdict });
    };

    const endpoint = createEndpoint(
      fakePorts({
        ledger: {
          getByName: () => ({
            reserve: async () => ({ index: 0, lease: "lease-1" }),
            admit: async () => [true],
            reservesOf: async () => ({}),
            release: async () => {},
            health: async () => [],
            settle,
            snapshot: async () => [],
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
            rpmLimit: null,
            estimatedCostUsd: 0,
          },
        ],
        keyOf: async () => "sk-settle",
        recordKeyedUsage: async () => {
          settleOrder.push("usage");
        },
      }),
    );
    registerTestProvider(endpoint, testProvider);

    const model = endpoint.groupOf("u_settle", "interactive");
    const res = await endpoint.models.completeSimple(model, {
      messages: [{ role: "user", content: "hi", timestamp: Date.now() }],
    });
    expect(res.stopReason).toBe("stop");
    expect(settleCalls).toEqual([{ lease: "lease-1", verdict: "ok" }]);
    expect(settleOrder).toEqual(["usage", "settle"]);
  });

  it("an error event with token usage records usage like done before settling error (#592)", async () => {
    const settleOrder: string[] = [];
    const settleCalls: Array<{ lease: string; verdict: string }> = [];
    const recorded: LlmUsageSample[] = [];
    const testProvider = createProvider({
      id: "test-errusage",
      name: "test-errusage",
      baseUrl: "https://example.test",
      auth: { apiKey: { name: "unused", resolve: async () => ({ auth: {}, source: "routed" }) } },
      models: [
        {
          id: "m-1",
          name: "m-1",
          api: "openai-completions",
          provider: "test-errusage",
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
                  type: "error",
                  reason: "error",
                  error: errorMessage("test-errusage", "m-1", "upstream exploded", 42),
                };
              })(),
            ),
          streamSimple: (model: Model<"openai-completions">) =>
            lazyStream(model, async () =>
              (async function* (): AsyncGenerator<AssistantMessageEvent> {
                yield {
                  type: "error",
                  reason: "error",
                  error: errorMessage("test-errusage", "m-1", "upstream exploded", 42),
                };
              })(),
            ),
        },
      },
    });

    const endpoint = createEndpoint(
      fakePorts({
        ledger: {
          getByName: () => ({
            reserve: async () => ({ index: 0, lease: "lease-err" }),
            admit: async () => [true],
            reservesOf: async () => ({}),
            release: async () => {},
            health: async () => [],
            settle: async (lease: string, verdict: string) => {
              settleOrder.push("settle");
              settleCalls.push({ lease, verdict });
            },
            snapshot: async () => [],
          }),
        },
        keyedMembersOf: async () => [
          {
            provider: "test-errusage",
            model: "m-1",
            credential: "teacher:u_errusage",
            maxConcurrency: 4,
            providerMaxConcurrency: null,
            priority: 0,
            rpmLimit: null,
            estimatedCostUsd: 0,
          },
        ],
        keyOf: async () => "sk-errusage",
        recordKeyedUsage: async (_decided, sample) => {
          settleOrder.push("usage");
          recorded.push(sample);
        },
      }),
    );
    registerTestProvider(endpoint, testProvider);

    const model = endpoint.groupOf("u_errusage", "interactive");
    const res = await endpoint.models.completeSimple(model, {
      messages: [{ role: "user", content: "hi", timestamp: Date.now() }],
    });
    expect(res.stopReason).toBe("error");
    expect(recorded).toHaveLength(1);
    expect(recorded[0]?.usage.totalTokens).toBe(42);
    expect(settleCalls).toEqual([{ lease: "lease-err", verdict: "general" }]);
    expect(settleOrder).toEqual(["usage", "settle"]);
  });

  it("an aborted error event settles ok and records no usage", async () => {
    const settleCalls: Array<{ lease: string; verdict: string }> = [];
    const recorded: LlmUsageSample[] = [];
    const testProvider = createProvider({
      id: "test-abort",
      name: "test-abort",
      baseUrl: "https://example.test",
      auth: { apiKey: { name: "unused", resolve: async () => ({ auth: {}, source: "routed" }) } },
      models: [
        {
          id: "m-1",
          name: "m-1",
          api: "openai-completions",
          provider: "test-abort",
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
                  type: "error",
                  reason: "aborted",
                  error: errorMessage("test-abort", "m-1", "aborted", 7),
                };
              })(),
            ),
          streamSimple: (model: Model<"openai-completions">) =>
            lazyStream(model, async () =>
              (async function* (): AsyncGenerator<AssistantMessageEvent> {
                yield {
                  type: "error",
                  reason: "aborted",
                  error: errorMessage("test-abort", "m-1", "aborted", 7),
                };
              })(),
            ),
        },
      },
    });

    const endpoint = createEndpoint(
      fakePorts({
        ledger: {
          getByName: () => ({
            reserve: async () => ({ index: 0, lease: "lease-abort" }),
            admit: async () => [true],
            reservesOf: async () => ({}),
            release: async () => {},
            health: async () => [],
            settle: async (lease: string, verdict: string) => {
              settleCalls.push({ lease, verdict });
            },
            snapshot: async () => [],
          }),
        },
        keyedMembersOf: async () => [
          {
            provider: "test-abort",
            model: "m-1",
            credential: "teacher:u_abort",
            maxConcurrency: 4,
            providerMaxConcurrency: null,
            priority: 0,
            rpmLimit: null,
            estimatedCostUsd: 0,
          },
        ],
        keyOf: async () => "sk-abort",
        recordKeyedUsage: async (_decided, sample) => {
          recorded.push(sample);
        },
      }),
    );
    registerTestProvider(endpoint, testProvider);

    const model = endpoint.groupOf("u_abort", "interactive");
    const res = await endpoint.models.completeSimple(model, {
      messages: [{ role: "user", content: "hi", timestamp: Date.now() }],
    });
    expect(recorded).toHaveLength(0);
    expect(settleCalls).toEqual([{ lease: "lease-abort", verdict: "ok" }]);
    expect(["aborted", "error"]).toContain(res.stopReason);
  });

  it("a whitespace-only API key fails fast as credential_unavailable (#606)", async () => {
    const testProvider = createProvider({
      id: "test-blank",
      name: "test-blank",
      baseUrl: "https://example.test",
      auth: { apiKey: { name: "unused", resolve: async () => ({ auth: {}, source: "routed" }) } },
      models: [
        {
          id: "m-1",
          name: "m-1",
          api: "openai-completions",
          provider: "test-blank",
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
            lazyStream(model, async () => ({
              [Symbol.asyncIterator]: (): AsyncIterator<AssistantMessageEvent> => ({
                next: async (): Promise<IteratorResult<AssistantMessageEvent>> => {
                  throw new Error("must not reach the provider with a blank key");
                },
              }),
            })),
          streamSimple: (model: Model<"openai-completions">) =>
            lazyStream(model, async () => ({
              [Symbol.asyncIterator]: (): AsyncIterator<AssistantMessageEvent> => ({
                next: async (): Promise<IteratorResult<AssistantMessageEvent>> => {
                  throw new Error("must not reach the provider with a blank key");
                },
              }),
            })),
        },
      },
    });

    const settleCalls: string[] = [];
    const endpoint = createEndpoint(
      fakePorts({
        ledger: {
          getByName: () => ({
            reserve: async () => ({ index: 0, lease: "lease-blank" }),
            admit: async () => [true],
            reservesOf: async () => ({}),
            release: async () => {},
            health: async () => [],
            settle: async (lease: string, verdict: string) => {
              settleCalls.push(`${lease}:${verdict}`);
            },
            snapshot: async () => [],
          }),
        },
        keyedMembersOf: async () => [
          {
            provider: "test-blank",
            model: "m-1",
            credential: "teacher:u_blank",
            maxConcurrency: 4,
            providerMaxConcurrency: null,
            priority: 0,
            rpmLimit: null,
            estimatedCostUsd: 0,
          },
        ],
        keyOf: async () => "   ",
        recordKeyedUsage: async () => {},
      }),
    );
    registerTestProvider(endpoint, testProvider);

    const model = endpoint.groupOf("u_blank", "interactive");
    const res = await endpoint.models.completeSimple(model, {
      messages: [{ role: "user", content: "hi", timestamp: Date.now() }],
    });
    expect(res.stopReason).toBe("error");
    expect(res.errorMessage).toContain("credential_unavailable:test-blank");
    expect(settleCalls).toEqual(["lease-blank:general"]);
  });

  it("a consumer that aborts mid-stream without .return() settles ok through its AbortSignal and records no usage (#590)", async () => {
    const settleCalls: Array<{ lease: string; verdict: string }> = [];
    const recorded: LlmUsageSample[] = [];
    let innerClosed = false;
    const controller = new AbortController();
    const testProvider = createProvider({
      id: "test-abandon",
      name: "test-abandon",
      baseUrl: "https://example.test",
      auth: { apiKey: { name: "unused", resolve: async () => ({ auth: {}, source: "routed" }) } },
      models: [
        {
          id: "m-1",
          name: "m-1",
          api: "openai-completions",
          provider: "test-abandon",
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
          stream: (model: Model<"openai-completions">, _ctx, options?: StreamOptions) =>
            lazyStream(model, async () =>
              (async function* (): AsyncGenerator<AssistantMessageEvent> {
                try {
                  yield {
                    type: "text_delta",
                    contentIndex: 0,
                    delta: "dangling",
                    partial: assistantResult("test-abandon", "m-1", "dangling"),
                  };
                  await new Promise<void>((resolve) => {
                    options?.signal?.addEventListener("abort", () => resolve(), { once: true });
                  });
                  yield {
                    type: "error",
                    reason: "aborted",
                    error: errorMessage("test-abandon", "m-1", "aborted", 7),
                  };
                } finally {
                  innerClosed = true;
                }
              })(),
            ),
          streamSimple: (model: Model<"openai-completions">, _ctx, options?: StreamOptions) =>
            lazyStream(model, async () =>
              (async function* (): AsyncGenerator<AssistantMessageEvent> {
                try {
                  yield {
                    type: "text_delta",
                    contentIndex: 0,
                    delta: "dangling",
                    partial: assistantResult("test-abandon", "m-1", "dangling"),
                  };
                  await new Promise<void>((resolve) => {
                    options?.signal?.addEventListener("abort", () => resolve(), { once: true });
                  });
                  yield {
                    type: "error",
                    reason: "aborted",
                    error: errorMessage("test-abandon", "m-1", "aborted", 7),
                  };
                } finally {
                  innerClosed = true;
                }
              })(),
            ),
        },
      },
    });

    const endpoint = createEndpoint(
      fakePorts({
        ledger: {
          getByName: () => ({
            reserve: async () => ({ index: 0, lease: "lease-abandon" }),
            admit: async () => [true],
            reservesOf: async () => ({}),
            release: async () => {},
            health: async () => [],
            settle: async (lease: string, verdict: string) => {
              settleCalls.push({ lease, verdict });
            },
            snapshot: async () => [],
          }),
        },
        keyedMembersOf: async () => [
          {
            provider: "test-abandon",
            model: "m-1",
            credential: "teacher:u_abandon",
            maxConcurrency: 4,
            providerMaxConcurrency: null,
            priority: 0,
            rpmLimit: null,
            estimatedCostUsd: 0,
          },
        ],
        keyOf: async () => "sk-abandon",
        recordKeyedUsage: async (_decided, sample) => {
          recorded.push(sample);
        },
      }),
    );
    registerTestProvider(endpoint, testProvider);

    const model = endpoint.groupOf("u_abandon", "interactive");
    const stream = endpoint.models.streamSimple(
      model,
      { messages: [{ role: "user", content: "hi", timestamp: Date.now() }] },
      { signal: controller.signal },
    );
    const iterator = stream[Symbol.asyncIterator]();
    const first = await iterator.next();
    expect(first.value?.type).toBe("text_delta");
    controller.abort();
    const aborted = await iterator.next();
    expect(aborted.value?.type).toBe("error");
    expect(await iterator.next()).toMatchObject({ done: true });
    await vi.waitFor(() => expect(innerClosed).toBe(true), { timeout: 5_000, interval: 25 });
    expect(settleCalls).toEqual([{ lease: "lease-abandon", verdict: "ok" }]);
    expect(recorded).toEqual([]);
  }, 20_000);

  it("a consumer that never resumes after done does not leak the caller-abort listener", async () => {
    const settleCalls: Array<{ lease: string; verdict: string }> = [];
    const attached: unknown[] = [];
    const detached: unknown[] = [];
    const controller = new AbortController();
    const fakeSignal: AbortSignal = new Proxy(controller.signal, {
      get(target, prop) {
        if (prop === "addEventListener") {
          return (
            type: string,
            listener: EventListenerOrEventListenerObject,
            options?: boolean | AddEventListenerOptions,
          ): void => {
            attached.push(listener);
            target.addEventListener(type, listener, options);
          };
        }
        if (prop === "removeEventListener") {
          return (
            type: string,
            listener: EventListenerOrEventListenerObject,
            options?: boolean | EventListenerOptions,
          ): void => {
            detached.push(listener);
            target.removeEventListener(type, listener, options);
          };
        }
        const value = Reflect.get(target, prop, target);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });

    const testProvider = createProvider({
      id: "test-listener",
      name: "test-listener",
      baseUrl: "https://example.test",
      auth: { apiKey: { name: "unused", resolve: async () => ({ auth: {}, source: "routed" }) } },
      models: [
        {
          id: "m-1",
          name: "m-1",
          api: "openai-completions",
          provider: "test-listener",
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
                  type: "text_delta",
                  contentIndex: 0,
                  delta: "hi",
                  partial: assistantResult("test-listener", "m-1", "hi"),
                };
                yield { type: "done", reason: "stop", message: assistantResult("test-listener", "m-1", "done") };
              })(),
            ),
          streamSimple: (model: Model<"openai-completions">) =>
            lazyStream(model, async () =>
              (async function* (): AsyncGenerator<AssistantMessageEvent> {
                yield {
                  type: "text_delta",
                  contentIndex: 0,
                  delta: "hi",
                  partial: assistantResult("test-listener", "m-1", "hi"),
                };
                yield { type: "done", reason: "stop", message: assistantResult("test-listener", "m-1", "done") };
              })(),
            ),
        },
      },
    });

    const endpoint = createEndpoint(
      fakePorts({
        ledger: {
          getByName: () => ({
            reserve: async () => ({ index: 0, lease: "lease-listener" }),
            admit: async () => [true],
            reservesOf: async () => ({}),
            release: async () => {},
            health: async () => [],
            settle: async (lease: string, verdict: string) => {
              settleCalls.push({ lease, verdict });
            },
            snapshot: async () => [],
          }),
        },
        keyedMembersOf: async () => [
          {
            provider: "test-listener",
            model: "m-1",
            credential: "teacher:u_listener",
            maxConcurrency: 4,
            providerMaxConcurrency: null,
            priority: 0,
            rpmLimit: null,
            estimatedCostUsd: 0,
          },
        ],
        keyOf: async () => "sk-listener",
        recordKeyedUsage: async () => {},
      }),
    );
    registerTestProvider(endpoint, testProvider);

    const model = endpoint.groupOf("u_listener", "interactive");
    const stream = endpoint.models.streamSimple(
      model,
      { messages: [{ role: "user", content: "hi", timestamp: Date.now() }] },
      { signal: fakeSignal },
    );
    const iterator = stream[Symbol.asyncIterator]();
    await iterator.next();
    const terminal = await iterator.next();
    expect(terminal.value?.type).toBe("done");
    const groupListener = attached.at(-1);
    expect(groupListener).toBeDefined();
    expect(detached).toContain(groupListener);
    expect(settleCalls).toEqual([{ lease: "lease-listener", verdict: "ok" }]);
  });

  it("a provider that never emits settles error at the stall ceiling and unblocks the consumer (#590)", async () => {
    const settleCalls: Array<{ lease: string; verdict: string }> = [];
    const testProvider = createProvider({
      id: "test-stall",
      name: "test-stall",
      baseUrl: "https://example.test",
      auth: { apiKey: { name: "unused", resolve: async () => ({ auth: {}, source: "routed" }) } },
      models: [
        {
          id: "m-1",
          name: "m-1",
          api: "openai-completions",
          provider: "test-stall",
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
          stream: (model: Model<"openai-completions">, _ctx, options?: StreamOptions) =>
            lazyStream(model, async () =>
              (async function* (): AsyncGenerator<AssistantMessageEvent> {
                await new Promise<never>((_, reject) => {
                  options?.signal?.addEventListener("abort", () => reject(new Error("stalled provider aborted")), {
                    once: true,
                  });
                });
                yield {
                  type: "text_delta",
                  contentIndex: 0,
                  delta: "unreachable",
                  partial: assistantResult("test-stall", "m-1", "unreachable"),
                };
              })(),
            ),
          streamSimple: (model: Model<"openai-completions">, _ctx, options?: StreamOptions) =>
            lazyStream(model, async () =>
              (async function* (): AsyncGenerator<AssistantMessageEvent> {
                await new Promise<never>((_, reject) => {
                  options?.signal?.addEventListener("abort", () => reject(new Error("stalled provider aborted")), {
                    once: true,
                  });
                });
                yield {
                  type: "text_delta",
                  contentIndex: 0,
                  delta: "unreachable",
                  partial: assistantResult("test-stall", "m-1", "unreachable"),
                };
              })(),
            ),
        },
      },
    });

    const endpoint = createEndpoint(
      fakePorts({
        streamProviderStallMs: 50,
        ledger: {
          getByName: () => ({
            reserve: async () => ({ index: 0, lease: "lease-stall" }),
            admit: async () => [true],
            reservesOf: async () => ({}),
            release: async () => {},
            health: async () => [],
            settle: async (lease: string, verdict: string) => {
              settleCalls.push({ lease, verdict });
            },
            snapshot: async () => [],
          }),
        },
        keyedMembersOf: async () => [
          {
            provider: "test-stall",
            model: "m-1",
            credential: "teacher:u_stall",
            maxConcurrency: 4,
            providerMaxConcurrency: null,
            priority: 0,
            rpmLimit: null,
            estimatedCostUsd: 0,
          },
        ],
        keyOf: async () => "sk-stall",
        recordKeyedUsage: async () => {},
      }),
    );
    registerTestProvider(endpoint, testProvider);

    const model = endpoint.groupOf("u_stall", "interactive");
    const res = await endpoint.models.completeSimple(model, {
      messages: [{ role: "user", content: "hi", timestamp: Date.now() }],
    });
    expect(res.stopReason).toBe("error");
    expect(res.errorMessage).toContain("stalled provider aborted");
    await vi.waitFor(
      () => {
        expect(settleCalls).toEqual([{ lease: "lease-stall", verdict: "general" }]);
      },
      { timeout: 5_000, interval: 25 },
    );
  }, 20_000);

  it("every event re-arms the stall window, so a stream alive with gaps under the window is never killed (#590)", async () => {
    const settleCalls: Array<{ lease: string; verdict: string }> = [];
    const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
    const testProvider = createProvider({
      id: "test-gaps",
      name: "test-gaps",
      baseUrl: "https://example.test",
      auth: { apiKey: { name: "unused", resolve: async () => ({ auth: {}, source: "routed" }) } },
      models: [
        {
          id: "m-1",
          name: "m-1",
          api: "openai-completions",
          provider: "test-gaps",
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
                for (let i = 0; i < 6; i += 1) {
                  await sleep(30);
                  yield {
                    type: "text_delta",
                    contentIndex: 0,
                    delta: "x",
                    partial: assistantResult("test-gaps", "m-1", "x"),
                  };
                }
                yield { type: "done", reason: "stop", message: assistantResult("test-gaps", "m-1", "kept alive") };
              })(),
            ),
          streamSimple: (model: Model<"openai-completions">) =>
            lazyStream(model, async () =>
              (async function* (): AsyncGenerator<AssistantMessageEvent> {
                for (let i = 0; i < 6; i += 1) {
                  await sleep(30);
                  yield {
                    type: "text_delta",
                    contentIndex: 0,
                    delta: "x",
                    partial: assistantResult("test-gaps", "m-1", "x"),
                  };
                }
                yield { type: "done", reason: "stop", message: assistantResult("test-gaps", "m-1", "kept alive") };
              })(),
            ),
        },
      },
    });

    const endpoint = createEndpoint(
      fakePorts({
        streamProviderStallMs: 50,
        ledger: {
          getByName: () => ({
            reserve: async () => ({ index: 0, lease: "lease-gaps" }),
            admit: async () => [true],
            reservesOf: async () => ({}),
            release: async () => {},
            health: async () => [],
            settle: async (lease: string, verdict: string) => {
              settleCalls.push({ lease, verdict });
            },
            snapshot: async () => [],
          }),
        },
        keyedMembersOf: async () => [
          {
            provider: "test-gaps",
            model: "m-1",
            credential: "teacher:u_gaps",
            maxConcurrency: 4,
            providerMaxConcurrency: null,
            priority: 0,
            rpmLimit: null,
            estimatedCostUsd: 0,
          },
        ],
        keyOf: async () => "sk-gaps",
        recordKeyedUsage: async () => {},
      }),
    );
    registerTestProvider(endpoint, testProvider);

    const model = endpoint.groupOf("u_gaps", "interactive");
    const res = await endpoint.models.completeSimple(model, {
      messages: [{ role: "user", content: "hi", timestamp: Date.now() }],
    });
    expect(res.stopReason).toBe("stop");
    expect(settleCalls).toEqual([{ lease: "lease-gaps", verdict: "ok" }]);
  }, 20_000);

  it("the default provider-stall ceiling is lease-TTL-scale: slow TTFT is never aggressively killed (#590)", async () => {
    const { STREAM_PROVIDER_STALL_MS } = await import("@socrates/gateway/endpoint/adapter");
    const { LEDGER_LEASE_TTL_MS } = await import("@socrates/gateway/gateway/ledger");
    expect(STREAM_PROVIDER_STALL_MS).toBe(LEDGER_LEASE_TTL_MS);

    const settleCalls: Array<{ lease: string; verdict: string }> = [];
    const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
    const testProvider = createProvider({
      id: "test-ttft",
      name: "test-ttft",
      baseUrl: "https://example.test",
      auth: { apiKey: { name: "unused", resolve: async () => ({ auth: {}, source: "routed" }) } },
      models: [
        {
          id: "m-1",
          name: "m-1",
          api: "openai-completions",
          provider: "test-ttft",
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
                await sleep(150);
                yield {
                  type: "done",
                  reason: "stop",
                  message: assistantResult("test-ttft", "m-1", "thought it through"),
                };
              })(),
            ),
          streamSimple: (model: Model<"openai-completions">) =>
            lazyStream(model, async () =>
              (async function* (): AsyncGenerator<AssistantMessageEvent> {
                await sleep(150);
                yield {
                  type: "done",
                  reason: "stop",
                  message: assistantResult("test-ttft", "m-1", "thought it through"),
                };
              })(),
            ),
        },
      },
    });

    const endpoint = createEndpoint(
      fakePorts({
        ledger: {
          getByName: () => ({
            reserve: async () => ({ index: 0, lease: "lease-ttft" }),
            admit: async () => [true],
            reservesOf: async () => ({}),
            release: async () => {},
            health: async () => [],
            settle: async (lease: string, verdict: string) => {
              settleCalls.push({ lease, verdict });
            },
            snapshot: async () => [],
          }),
        },
        keyedMembersOf: async () => [
          {
            provider: "test-ttft",
            model: "m-1",
            credential: "teacher:u_ttft",
            maxConcurrency: 4,
            providerMaxConcurrency: null,
            priority: 0,
            rpmLimit: null,
            estimatedCostUsd: 0,
          },
        ],
        keyOf: async () => "sk-ttft",
        recordKeyedUsage: async () => {},
      }),
    );
    registerTestProvider(endpoint, testProvider);

    const model = endpoint.groupOf("u_ttft", "interactive");
    const res = await endpoint.models.completeSimple(model, {
      messages: [{ role: "user", content: "hi", timestamp: Date.now() }],
    });
    expect(res.stopReason).toBe("stop");
    expect(settleCalls).toEqual([{ lease: "lease-ttft", verdict: "ok" }]);
  }, 20_000);
});
