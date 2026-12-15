import { describe, expect, it, vi } from "vitest";
import type { Ai } from "@cloudflare/workers-types";
import { createEndpoint } from "../src/endpoint/adapter";
import { aiRunOf } from "@socrates/gateway/ai-run";

function fakeAiOf(fields: Record<string, unknown>): Ai {
  return new Proxy({} as Ai, {
    get(_target, prop: string | symbol) {
      if (typeof prop !== "string") return undefined;
      return fields[prop];
    },
    has(_target, prop: string | symbol) {
      return typeof prop === "string" && prop in fields;
    },
  });
}

interface BindingState {
  closed: boolean;
}

function bindingRun(this: BindingState, model: string, inputs: Record<string, unknown>) {
  if (this.closed !== false) throw new TypeError("binding state unreachable");
  return { model, inputs };
}

describe("aiRunOf (voice/classifier binding seam)", () => {
  it("calls run with the binding as receiver, keeping this-dependent state reachable", async () => {
    const run = aiRunOf(fakeAiOf({ closed: false, run: bindingRun }));
    expect(await run("@cf/test/clef-flash", { state: { latest: "幫我寫 python" } })).toEqual({
      model: "@cf/test/clef-flash",
      inputs: { state: { latest: "幫我寫 python" } },
    });
  });
});

const usage = { prompt_tokens: 11, completion_tokens: 7, total_tokens: 18 };

function binding(usageData: typeof usage | null = usage) {
  const run = vi.fn(async () =>
    Response.json({
      id: "local",
      model: "@cf/zai-org/glm-5.3",
      choices: [{ index: 0, message: { role: "assistant", content: "ok" }, finish_reason: "stop" }],
      usage: usageData,
    }),
  );
  const ai = fakeAiOf({ run });
  const recordPlatformUsage = vi.fn(async () => {});
  const recordKeyedUsage = vi.fn(async () => {});
  const ports = {
    mode: "live" as const,
    ai,
    ledger: null,
    keyedMembersOf: async () => [],
    keyOf: async () => null,
    recordPlatformUsage,
    recordKeyedUsage,
    envSecretOf: () => undefined,
  };
  const endpoint = createEndpoint(ports);
  const ask = (teacherId: string | null, platformOnly = false) =>
    endpoint.models.completeSimple(endpoint.groupOf(teacherId, "interactive", { platformOnly }), {
      messages: [{ role: "user", content: "local test", timestamp: Date.now() }],
    });
  return { ask, run, recordPlatformUsage, recordKeyedUsage };
}

describe("platform usage (#211)", () => {
  it("meters a binding result once per turn, retaining the scope only when present", async () => {
    const { ask, run, recordPlatformUsage, recordKeyedUsage } = binding();
    const replies = await Promise.all([ask("u1"), ask("u2", true)]);
    expect(replies.map((message) => message.stopReason)).toEqual(["stop", "stop"]);
    expect(run).toHaveBeenCalledTimes(2);
    expect(recordPlatformUsage).toHaveBeenCalledTimes(2);
    for (const id of ["u1", null]) {
      expect(recordPlatformUsage).toHaveBeenCalledWith(
        id,
        "interactive",
        expect.objectContaining({
          provider: "workers-ai",
          model: "@cf/zai-org/glm-5.3",
          usage: expect.objectContaining({ input: 11, output: 7, totalTokens: 18 }),
        }),
      );
    }
    expect(recordKeyedUsage).not.toHaveBeenCalled();
  });

  it("does not invent a token count for a response without usage", async () => {
    const { ask, recordPlatformUsage } = binding(null);
    expect((await ask("u1")).stopReason).toBe("stop");
    expect(recordPlatformUsage).not.toHaveBeenCalled();
  });

  it("meters a stream once from its reported usage, excluding cached input from fresh input", async () => {
    const { ask, run, recordPlatformUsage } = binding();
    const chunks = [
      { choices: [{ index: 0, delta: { role: "assistant", content: "ok" }, finish_reason: null }] },
      { choices: [{ index: 0, delta: {}, finish_reason: "stop" }] },
      { choices: [], usage: { ...usage, prompt_tokens_details: { cached_tokens: 3 } } },
    ];
    run.mockResolvedValueOnce(
      new Response(`${chunks.map((chunk) => `data: ${JSON.stringify(chunk)}\n\n`).join("")}data: [DONE]\n\n`, {
        headers: { "content-type": "text/event-stream" },
      }),
    );
    expect((await ask("u1")).stopReason).toBe("stop");
    expect(recordPlatformUsage).toHaveBeenCalledTimes(1);
    expect(recordPlatformUsage).toHaveBeenCalledWith(
      "u1",
      "interactive",
      expect.objectContaining({
        usage: expect.objectContaining({ input: 8, cacheRead: 3, totalTokens: 18 }),
      }),
    );
  });

  it("still delivers a successful response if the meter is unavailable", async () => {
    const { ask, recordPlatformUsage } = binding();
    recordPlatformUsage.mockRejectedValueOnce(new Error("usage unavailable"));
    expect((await ask(null)).stopReason).toBe("stop");
    expect(recordPlatformUsage).toHaveBeenCalledTimes(1);
  });
});
