import { describe, expect, it, vi } from "vitest";
import { normalizeContext } from "@earendil-works/pi-ai";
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

function gate() {
  let resolve = () => {};
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function binding(usageData: typeof usage | null = usage, classifierOwner?: () => Promise<string | null>) {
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
    classifierOwner,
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
  return { ask, run, recordPlatformUsage, recordKeyedUsage, ports };
}

describe("platform usage (#211)", () => {
  const answer = { model: "clef-flash", answers: {}, usage: { input_tokens: 24, output_tokens: 3 } };
  const inputs = { state: "example", questions: {} };

  it("settles the platform lease while slow accounting remains bounded without a provider stall", async () => {
    const { ports, recordPlatformUsage } = binding();
    const entered = gate();
    const release = gate();
    recordPlatformUsage.mockImplementationOnce(async () => {
      entered.resolve();
      await release.promise;
    });
    const settle = vi.fn(async () => {});
    const endpoint = createEndpoint({
      ...ports,
      streamProviderStallMs: 5,
      usageDeadlineMs: 20,
      ledger: {
        getByName: () => ({
          reserve: async () => ({ index: 0, lease: "binding" }),
          settle,
          admit: vi.fn(),
          release: vi.fn(),
          health: vi.fn(),
          reservesOf: vi.fn(),
          snapshot: vi.fn(),
        }),
      },
    });
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const transcript = normalizeContext({
        messages: [{ role: "user", content: "local test", timestamp: Date.now() }],
      });
      const stream = endpoint.openStream(endpoint.groupOf("u1", "interactive"), transcript);
      const received: string[] = [];
      const done = (async () => {
        for await (const event of stream.events) received.push(event.type);
      })();
      await entered.promise;
      await vi.advanceTimersByTimeAsync(6);
      expect(settle).toHaveBeenCalledWith("binding", "ok", null);
      expect(received).not.toContain("done");
      await vi.advanceTimersByTimeAsync(15);
      expect(received.at(-1)).toBe("done");
      await done;
      await expect(stream.settled).resolves.toEqual({ kind: "settled" });
      expect(settle).toHaveBeenCalledTimes(1);
      expect(recordPlatformUsage).toHaveBeenCalledTimes(1);
    } finally {
      release.resolve();
      vi.useRealTimers();
    }
  });

  it.each(["owner", "write"])("bounds a stalled classifier %s without losing the answer", async (stage) => {
    const blocked = gate();
    const { ports, recordPlatformUsage } = binding(usage, async () => {
      if (stage === "owner") await blocked.promise;
      return "u1";
    });
    if (stage === "write") recordPlatformUsage.mockImplementationOnce(() => blocked.promise);
    const ai = fakeAiOf({ run: async () => answer });
    const { oneShot } = createEndpoint({ ...ports, ai, usageDeadlineMs: 20 });
    if (!oneShot) throw new Error("No AI binding");
    const delivered = vi.fn();
    vi.useFakeTimers();
    try {
      const result = oneShot.run(oneShot.models.classifiers.emotion, inputs).then(delivered);
      await vi.advanceTimersByTimeAsync(21);
      expect(delivered).toHaveBeenCalledWith(answer);
      blocked.resolve();
      await result;
      await vi.advanceTimersByTimeAsync(30);
      expect(recordPlatformUsage).toHaveBeenCalledTimes(stage === "owner" ? 0 : 1);
    } finally {
      blocked.resolve();
      vi.useRealTimers();
    }
  });

  it("attributes the two classifier calls independently and leaves speech unmetered", async () => {
    const owner = vi.fn(async () => "u1");
    const { ports, recordPlatformUsage, recordKeyedUsage } = binding(usage, owner);
    const ai = fakeAiOf({ run: async () => answer });
    const { oneShot } = createEndpoint({ ...ports, ai });
    if (!oneShot) throw new Error("No AI binding");
    for (const model of Object.values(oneShot.models.classifiers)) {
      expect(await oneShot.run(model, inputs)).toBe(answer);
    }
    expect(await oneShot.run(oneShot.models.voice.stt, inputs)).toBe(answer);
    expect(await oneShot.run(oneShot.models.voice.tts, inputs)).toBe(answer);
    expect(owner).toHaveBeenCalledTimes(2);
    expect(recordPlatformUsage).toHaveBeenCalledTimes(2);
    expect(recordPlatformUsage).toHaveBeenCalledWith("u1", "judgment", {
      provider: "workers-ai",
      model: oneShot.models.classifiers.emotion,
      usage: { input: 24, output: 3, totalTokens: 27, cacheRead: 0, cacheWrite: 0 },
    });
    expect(recordKeyedUsage).not.toHaveBeenCalled();
  });

  it("keeps aggregate counts when scope lookup fails and returns answers on write failure", async () => {
    const { ports, recordPlatformUsage } = binding(usage, async () => {
      throw new Error("scope unavailable");
    });
    recordPlatformUsage.mockRejectedValueOnce(new Error("write failed"));
    const { oneShot } = createEndpoint({ ...ports, ai: fakeAiOf({ run: async () => answer }) });
    if (!oneShot) throw new Error("No AI binding");
    expect(await oneShot.run(oneShot.models.classifiers.violation, inputs)).toBe(answer);
    expect(recordPlatformUsage).toHaveBeenCalledWith(null, "judgment", expect.any(Object));
  });

  it("ignores missing or invalid classifier usage, including unsafe sums, without reading the scope", async () => {
    const owner = vi.fn(async () => "u1");
    const { ports, recordPlatformUsage } = binding(usage, owner);
    for (const sample of [null, {}, ["1", 0], [-2, 7], [4, 0.5], [0, 0], [Number.MAX_SAFE_INTEGER, 2]]) {
      const result = {
        ...answer,
        usage: Array.isArray(sample) ? { input_tokens: sample[0], output_tokens: sample[1] } : sample,
      };
      const { oneShot } = createEndpoint({ ...ports, ai: fakeAiOf({ run: async () => result }) });
      if (!oneShot) throw new Error("No AI binding");
      expect(await oneShot.run(oneShot.models.classifiers.emotion, inputs)).toBe(result);
    }
    expect(recordPlatformUsage).not.toHaveBeenCalled();
    expect(owner).not.toHaveBeenCalled();
  });

  it("records input-only classifier tokens under a null scope and skips mock bindings", async () => {
    const { ports, recordPlatformUsage } = binding();
    const result = { ...answer, usage: { input_tokens: 12, output_tokens: 0 } };
    const ai = fakeAiOf({ run: async () => result });
    for (const mode of ["mock", "live"] as const) {
      const { oneShot } = createEndpoint({ ...ports, mode, ai });
      if (!oneShot) throw new Error("No AI binding");
      expect(await oneShot.run(oneShot.models.classifiers.emotion, inputs)).toBe(result);
      expect(recordPlatformUsage).toHaveBeenCalledTimes(mode === "mock" ? 0 : 1);
    }
    expect(recordPlatformUsage).toHaveBeenCalledWith(
      null,
      "judgment",
      expect.objectContaining({ usage: expect.objectContaining({ input: 12, totalTokens: 12 }) }),
    );
  });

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
