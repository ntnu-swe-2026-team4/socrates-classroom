import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { beforeAll, describe, expect, inject, it } from "vitest";
import { createProvider } from "@earendil-works/pi-ai/models";
import {
  createAssistantMessageEventStream,
  type AssistantMessage,
  type Model,
  type StreamOptions,
} from "@earendil-works/pi-ai";
import { createEndpoint, registerTestProvider } from "@socrates/gateway/endpoint/adapter";
import { transcriptOf } from "./helpers";

beforeAll(async () => {
  await applyD1Migrations(env.DB, inject("d1Migrations"));
});

const CREDENTIAL = "teacher:u_abort";
const LEDGER_KEY = { provider: "test-keyed", model: "m-1", credential: CREDENTIAL };

function silentExitStream(
  _model: Model<"openai-completions">,
  _ctx: unknown,
  options?: StreamOptions,
): ReturnType<typeof createAssistantMessageEventStream> {
  const stream = createAssistantMessageEventStream();
  const signal = options?.signal;
  const endSilently = () => stream.end(silentResult());
  if (signal?.aborted) {
    endSilently();
    return stream;
  }
  signal?.addEventListener("abort", endSilently, { once: true });
  return stream;
}

function silentResult(): AssistantMessage {
  return {
    role: "assistant",
    content: [],
    api: "openai-completions",
    provider: "test-keyed",
    model: "m-1",
    usage: {
      input: 0,
      output: 0,
      cacheRead: 0,
      cacheWrite: 0,
      totalTokens: 0,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
    },
    stopReason: "aborted",
    timestamp: Date.now(),
  };
}

function throwingProvider() {
  return createProvider({
    id: "test-keyed",
    name: "test-keyed",
    baseUrl: "https://example.test",
    auth: {
      apiKey: {
        name: "Test API key",
        resolve: async () => ({ auth: { apiKey: "sk-a" }, source: "key" }),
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
        stream: silentExitStream,
        streamSimple: silentExitStream,
      },
    },
  });
}

describe("groupStream settlement on caller abort", () => {
  it("a caller abort on a silently-exiting underlying stream settles ok instead of cooling the credential down", async () => {
    const endpoint = createEndpoint({
      mode: "mock",
      ai: null,
      ledger: env.RoutingLedger,
      keyedMembersOf: async (teacherId) =>
        teacherId === "u_abort"
          ? [
              {
                provider: "test-keyed",
                model: "m-1",
                rpmLimit: null,
                estimatedCostUsd: 0,
                credential: CREDENTIAL,
                maxConcurrency: 4,
                providerMaxConcurrency: null,
                priority: 0,
              },
            ]
          : [],
      keyOf: async () => "sk-a",
      recordKeyedUsage: async () => {},
      envSecretOf: () => undefined,
    });
    registerTestProvider(endpoint, throwingProvider());

    const shard = env.RoutingLedger.get(env.RoutingLedger.idFromName(CREDENTIAL));
    for (let i = 0; i < 4; i += 1) {
      const reservation = await shard.reserve(
        [{ key: LEDGER_KEY, maxConcurrency: 4, providerMaxConcurrency: null, rpmLimit: null, estimatedCostUsd: 0 }],
        60_000,
      );
      if (reservation === null) throw new Error("seed reservation failed");
      await shard.settle(reservation.lease, "general");
    }
    const seeded = await shard.status(LEDGER_KEY);
    if (seeded.cooldown) throw new Error("seed must stay below the cooldown threshold");

    const model = endpoint.groupOf("u_abort", "interactive");
    const controller = new AbortController();
    const stream = endpoint.openStream(model, transcriptOf("hi"), { signal: controller.signal });
    const drain = async (): Promise<void> => {
      try {
        for await (const _event of stream.events) {
        }
      } catch {}
    };
    const consumed = drain();
    await new Promise((resolve) => setTimeout(resolve, 50));
    controller.abort();
    await consumed;
    await stream.settled;

    const stub = env.RoutingLedger.get(env.RoutingLedger.idFromName(CREDENTIAL));
    const status = await stub.status(LEDGER_KEY);
    expect(status.cooldown, "a caller abort must settle ok and never cool the shared credential down").toBe(false);
    expect(status.leases).toBe(0);
    const reopened = await stub.reserve(
      [{ key: LEDGER_KEY, maxConcurrency: 4, providerMaxConcurrency: null, rpmLimit: null, estimatedCostUsd: 0 }],
      60_000,
    );
    expect(reopened).not.toBeNull();
  });
});
