import { createServer, type Server } from "node:http";
import type { Ai } from "@cloudflare/workers-types";
import type { Model, ProviderResponse } from "@earendil-works/pi-ai";
import { stream, streamSimple } from "@earendil-works/pi-ai/api/openai-completions";
import { createProvider } from "@earendil-works/pi-ai/models";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createEndpoint, registerTestProvider } from "../src/endpoint/adapter";
import type { LlmLedgerShard, LlmVerdict } from "../src/endpoint/contract";
import { classifyFailure } from "../src/gateway/failure-class";

const moderationBody = (flaggedInput: string) => ({
  error: {
    code: 403,
    message: 'z-ai/glm-5.3 requires moderation on OpenAI. Your input was flagged for "harassment".',
    metadata: {
      reasons: ["harassment"],
      flagged_input: flaggedInput,
      provider_name: "OpenAI",
      model_slug: "z-ai/glm-5.3",
    },
  },
});

const composed = (status: number, body: unknown) => `${status}: ${JSON.stringify(body)}`;

const FLAGGED_INPUTS = [
  "I have no quota left, check the billing page",
  "insufficient credits, your credit balance is too low",
  "(402): rate limit, too many requests, try again in 30 minutes",
  "429: You exceeded your current quota. Retry-After: 1800",
];

describe("failure classification (#709: the transport status decides; echoed body text never promotes a class)", () => {
  it.each(FLAGGED_INPUTS)("a moderation 403 echoing %j stays general with no retry hint", (flaggedInput) => {
    expect(classifyFailure({ status: 403, errorMessage: composed(403, moderationBody(flaggedInput)) })).toEqual({
      failureClass: "general",
      retryAfterMs: null,
    });
  });

  it("402 is credit regardless of the body", () => {
    expect(
      classifyFailure({ status: 402, errorMessage: composed(402, { code: 402, message: "Insufficient credits" }) }),
    ).toEqual({ failureClass: "credit", retryAfterMs: null });
    expect(classifyFailure({ status: 402, errorMessage: "402 status code (no body)" })).toEqual({
      failureClass: "credit",
      retryAfterMs: null,
    });
  });

  it("a 429 body splits exhaustion from rate limiting: OpenAI insufficient_quota, Moonshot/DeepSeek balance wording", () => {
    expect(
      classifyFailure({
        status: 429,
        errorMessage: "429: You exceeded your current quota, please check your plan and billing details.",
      }),
    ).toEqual({ failureClass: "quota", retryAfterMs: null });
    expect(
      classifyFailure({
        status: 429,
        errorMessage: '{"error":{"code":429,"message":"Resource has been exhausted (e.g. check quota)."}}',
      }),
    ).toEqual({ failureClass: "quota", retryAfterMs: null });
    expect(classifyFailure({ status: 429, errorMessage: "429: Insufficient balance on the account" })).toEqual({
      failureClass: "credit",
      retryAfterMs: null,
    });
    expect(classifyFailure({ status: 429, errorMessage: "429 status code (no body)" })).toEqual({
      failureClass: "rate_limit",
      retryAfterMs: null,
    });
  });

  it("a 429 parses the body's retry hint in every supported wording", () => {
    const rateLimit = (errorMessage: string) => classifyFailure({ status: 429, errorMessage });
    expect(
      rateLimit(
        '429: {"error":{"message":"Rate limit exceeded: free-models per-day: limit reached, please try again in 3s"}}',
      ),
    ).toEqual({ failureClass: "rate_limit", retryAfterMs: 3_000 });
    expect(rateLimit("Rate limit exceeded, please try again in 60 seconds")).toEqual({
      failureClass: "rate_limit",
      retryAfterMs: 60_000,
    });
    expect(rateLimit("Rate limit exceeded, please try again in 1 minute")).toEqual({
      failureClass: "rate_limit",
      retryAfterMs: 60_000,
    });
    expect(rateLimit("429: Too Many Requests. Retry-After: 120")).toEqual({
      failureClass: "rate_limit",
      retryAfterMs: 120_000,
    });
    expect(rateLimit("Rate limit exceeded, please try again in 1 hour")).toEqual({
      failureClass: "rate_limit",
      retryAfterMs: 3_600_000,
    });
    expect(rateLimit("Server requested 120s retry delay (max: 60s). 429 Rate limit exceeded")).toEqual({
      failureClass: "rate_limit",
      retryAfterMs: 120_000,
    });
  });

  it("only 503 lends a retry hint to a general failure; other statuses ignore body hints", () => {
    expect(classifyFailure({ status: 503, errorMessage: "503: upstream unavailable, try again in 45s" })).toEqual({
      failureClass: "general",
      retryAfterMs: 45_000,
    });
    expect(classifyFailure({ status: 500, errorMessage: "500: upstream unavailable, try again in 45s" })).toEqual({
      failureClass: "general",
      retryAfterMs: null,
    });
  });

  it("exhaustion wording under any other status is general: wording never outranks the status", () => {
    for (const status of [400, 401, 403, 500, 502]) {
      expect(
        classifyFailure({ status, errorMessage: `${status}: daily quota exceeded, insufficient credits` }),
      ).toEqual({
        failureClass: "general",
        retryAfterMs: null,
      });
    }
  });

  it("without an error status (no response observed, or a mid-stream failure after 200) the failure is general", () => {
    for (const status of [null, 200]) {
      for (const errorMessage of [
        "Insufficient balance: your plan has run out",
        "billing error on the account",
        "Too many requests, slow down, try again in 10 minutes",
        "Connection error.",
        "",
        undefined,
      ]) {
        expect(classifyFailure({ status, errorMessage })).toEqual({ failureClass: "general", retryAfterMs: null });
      }
    }
  });
});

interface StubReply {
  readonly status: number;
  readonly body: unknown;
}

describe("endpoint path through pi-ai openai-completions (#709: the settle verdict follows the HTTP status pi reports)", () => {
  let server: Server;
  let baseUrl = "";
  let reply: StubReply = { status: 500, body: {} };

  beforeAll(async () => {
    server = createServer((request, response) => {
      request.resume();
      request.on("end", () => {
        response.writeHead(reply.status, { "content-type": "application/json" });
        response.end(JSON.stringify(reply.body));
      });
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    if (address === null || typeof address === "string") throw new Error("stub server has no TCP address");
    baseUrl = `http://127.0.0.1:${address.port}/api/v1`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  function openRouterStub() {
    const model: Model<"openai-completions"> = {
      id: "z-ai/glm-5.3",
      name: "z-ai/glm-5.3",
      api: "openai-completions",
      provider: "openrouter",
      baseUrl,
      reasoning: false,
      input: ["text"],
      contextWindow: 128_000,
      maxTokens: 4096,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    };
    return createProvider({
      id: "openrouter",
      name: "openrouter",
      baseUrl,
      auth: { apiKey: { name: "Test API key", resolve: async () => ({ auth: { apiKey: "sk-test" }, source: "key" }) } },
      models: [model],
      api: { "openai-completions": { stream, streamSimple } },
    });
  }

  async function settleOf(next: StubReply) {
    reply = next;
    const settles: { verdict: LlmVerdict; retryAfterMs: number | null | undefined }[] = [];
    const shard: LlmLedgerShard = {
      reserve: async () => ({ index: 0, lease: "lease-709" }),
      admit: async (candidates) => candidates.map(() => true),
      release: async () => {},
      health: async () => [],
      snapshot: async () => [],
      reservesOf: async () => ({}),
      settle: async (_lease, verdict, retryAfterMs) => {
        settles.push({ verdict, retryAfterMs });
      },
    };
    const endpoint = createEndpoint({
      mode: "mock",
      ledger: { getByName: () => shard },
      keyedMembersOf: async () => [
        {
          provider: "openrouter",
          model: "z-ai/glm-5.3",
          credential: "teacher:t_709",
          maxConcurrency: 4,
          providerMaxConcurrency: null,
          priority: 0,
          rpmLimit: null,
          estimatedCostUsd: 0,
        },
      ],
      keyOf: async () => "sk-test",
      recordKeyedUsage: async () => {},
      envSecretOf: () => undefined,
    });
    registerTestProvider(endpoint, openRouterStub());
    const observed: ProviderResponse[] = [];
    const events = endpoint.models.streamSimple(
      endpoint.groupOf("t_709", "interactive"),
      { messages: [{ role: "user", content: "hi", timestamp: 0 }] },
      { onResponse: (response) => void observed.push(response) },
    );
    let errorMessage: string | undefined;
    for await (const event of events) if (event.type === "error") errorMessage = event.error.errorMessage;
    return { settles, observed: observed.map((response) => response.status), errorMessage };
  }

  it.each(FLAGGED_INPUTS)(
    "a moderation 403 echoing %j settles general and never rests the key as quota/credit",
    async (input) => {
      const outcome = await settleOf({ status: 403, body: moderationBody(input) });
      expect(outcome.errorMessage).toContain(input);
      expect(outcome.settles).toEqual([{ verdict: "general", retryAfterMs: null }]);
      expect(outcome.observed).toEqual([403]);
    },
  );

  it("an OpenRouter 402 settles credit", async () => {
    const outcome = await settleOf({
      status: 402,
      body: {
        error: { code: 402, message: "Insufficient credits. Add more using https://openrouter.ai/settings/credits" },
      },
    });
    expect(outcome.settles).toEqual([{ verdict: "credit", retryAfterMs: null }]);
  });

  it("a 429 settles rate_limit with the body's retry hint", async () => {
    const outcome = await settleOf({
      status: 429,
      body: { error: { code: 429, message: "Rate limit exceeded: free-models-per-day, please try again in 3s" } },
    });
    expect(outcome.settles).toEqual([{ verdict: "rate_limit", retryAfterMs: 3_000 }]);
  });

  it("an OpenAI-style insufficient_quota 429 settles quota", async () => {
    const outcome = await settleOf({
      status: 429,
      body: {
        error: {
          message: "You exceeded your current quota, please check your plan and billing details.",
          type: "insufficient_quota",
          code: "insufficient_quota",
        },
      },
    });
    expect(outcome.settles).toEqual([{ verdict: "quota", retryAfterMs: null }]);
  });
});

const GLM_5_3 = "@cf/zai-org/glm-5.3";
const DEEPSEEK_V4_1_FLASH = "@cf/deepseek-ai/deepseek-v4.1-flash-1017";
const GLM_4_7_FLASH = "@cf/zai-org/glm-4.7-flash";

type BindingLeg = () => Promise<Response>;

const answered =
  (status: number, message: string): BindingLeg =>
  async () =>
    new Response(JSON.stringify({ success: false, errors: [{ code: status, message }] }), {
      status,
      headers: { "content-type": "application/json" },
    });

const dropped: BindingLeg = async () => {
  throw new Error("Network connection lost.");
};

function bindingOf(legs: Readonly<Record<string, BindingLeg>>): Ai {
  const run = async (model: string) => {
    const leg = legs[model];
    if (!leg) throw new Error(`no stub leg for ${model}`);
    return leg();
  };
  return new Proxy<Ai>(Object.create(null), {
    get: (_target, prop) => (prop === "run" ? run : undefined),
    has: (_target, prop) => prop === "run",
  });
}

describe("platform Workers AI fallback chain (#709: a status counts only for the model whose failure is classified)", () => {
  async function platformSettleOf(legs: Readonly<Record<string, BindingLeg>>) {
    const settles: { verdict: LlmVerdict; retryAfterMs: number | null | undefined }[] = [];
    const shard: LlmLedgerShard = {
      reserve: async () => ({ index: 0, lease: "lease-709-platform" }),
      admit: async (candidates) => candidates.map(() => true),
      release: async () => {},
      health: async () => [],
      snapshot: async () => [],
      reservesOf: async () => ({}),
      settle: async (_lease, verdict, retryAfterMs) => {
        settles.push({ verdict, retryAfterMs });
      },
    };
    const endpoint = createEndpoint({
      mode: "live",
      ai: bindingOf(legs),
      ledger: { getByName: () => shard },
      keyedMembersOf: async () => [],
      keyOf: async () => null,
      recordKeyedUsage: async () => {},
      recordPlatformUsage: async () => {},
      envSecretOf: () => undefined,
    });
    const observed: string[] = [];
    const events = endpoint.models.streamSimple(
      endpoint.groupOf(null, "interactive"),
      { messages: [{ role: "user", content: "hi", timestamp: 0 }] },
      { onResponse: (response, model) => void observed.push(`${model.id}=${response.status}`) },
    );
    let failedModel: string | undefined;
    for await (const event of events) if (event.type === "error") failedModel = event.error.model;
    return { settles, observed, failedModel };
  }

  it.each([
    [402, "Insufficient credits on the account"],
    [429, "Too many requests, try again in 30 minutes"],
  ])(
    "a %i from the head model never classifies a later model that failed without a response",
    async (status, message) => {
      const outcome = await platformSettleOf({
        [GLM_5_3]: answered(status, message),
        [DEEPSEEK_V4_1_FLASH]: dropped,
        [GLM_4_7_FLASH]: dropped,
      });
      expect(outcome.observed).toEqual([`${GLM_5_3}=${status}`]);
      expect(outcome.failedModel).toBe(GLM_4_7_FLASH);
      expect(outcome.settles).toEqual([{ verdict: "general", retryAfterMs: null }]);
    },
  );

  it("the failing model's own status still classifies it", async () => {
    const outcome = await platformSettleOf({
      [GLM_5_3]: dropped,
      [DEEPSEEK_V4_1_FLASH]: dropped,
      [GLM_4_7_FLASH]: answered(402, "Insufficient credits on the account"),
    });
    expect(outcome.observed).toEqual([`${GLM_4_7_FLASH}=402`]);
    expect(outcome.failedModel).toBe(GLM_4_7_FLASH);
    expect(outcome.settles).toEqual([{ verdict: "credit", retryAfterMs: null }]);
  });
});
