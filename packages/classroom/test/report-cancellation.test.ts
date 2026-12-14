import { setImmediate } from "node:timers/promises";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fauxAssistantMessage,
  fauxProvider,
  type AssistantMessageEvent,
  type StreamOptions,
} from "@earendil-works/pi-ai";
import { lazyStream } from "@earendil-works/pi-ai/api/lazy";
import { runStructured } from "@socrates/agent/agents/structured";
import { createEndpoint, registerTestProvider } from "@socrates/gateway/endpoint/adapter";
import { ReportExecution } from "../src/report-execution";
import { submitClassReport } from "../src/report-submit";
import { studentAnalysisOf } from "../src/report-pipeline";

function gate() {
  let resolve = () => {};
  const promise = new Promise<void>((release) => {
    resolve = release;
  });
  return { promise, resolve: () => resolve() };
}

function controlledEndpoint(
  mode: "buffered" | "silent",
  settle: () => Promise<void> = async () => {},
  stallMs?: number,
) {
  const started = gate();
  const cleanup = gate();
  const faux = fauxProvider({ provider: "cancel-test", models: [{ id: "controlled" }] });
  const member = faux.getModel();
  const verdicts: string[] = [];
  const observed = { attempts: 0, cleaned: false, settlements: 0, verdicts };
  const stream = (model: typeof member, _context: unknown, options?: Pick<StreamOptions, "signal">) =>
    lazyStream(model, async () =>
      (async function* (): AsyncGenerator<AssistantMessageEvent> {
        observed.attempts += 1;
        const partial = fauxAssistantMessage("buffered", { stopReason: "aborted" });
        const aborted = new Promise<void>((resolve) =>
          options?.signal?.addEventListener("abort", () => resolve(), { once: true }),
        );
        started.resolve();
        await aborted;
        if (mode === "buffered") {
          yield { type: "text_delta", contentIndex: 0, delta: "buffered", partial };
          await cleanup.promise;
        }
        observed.cleaned = true;
        yield { type: "error", reason: "aborted", error: partial };
      })(),
    );
  const endpoint = createEndpoint({
    mode: "mock",
    streamProviderStallMs: stallMs ?? (mode === "silent" ? 10 : 600_000),
    keyedMembersOf: async () => [
      {
        provider: member.provider,
        model: member.id,
        credential: "teacher:test",
        maxConcurrency: 1,
        providerMaxConcurrency: null,
        priority: 0,
        rpmLimit: null,
        estimatedCostUsd: 0,
      },
    ],
    keyOf: async () => "test-key",
    recordKeyedUsage: async () => {},
    envSecretOf: () => undefined,
    ledger: {
      getByName: () => ({
        reserve: async () => ({ index: 0, lease: "test-lease" }),
        admit: async () => [true],
        reservesOf: async () => ({}),
        release: async () => {},
        health: async () => [],
        settle: async (_lease, verdict) => {
          await settle();
          observed.settlements += 1;
          observed.verdicts.push(verdict);
        },
        snapshot: async () => [],
      }),
    },
  });
  registerTestProvider(endpoint, { ...faux.provider, stream, streamSimple: stream });
  return { endpoint, started, cleanup, observed };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("report cancellation through the gateway", () => {
  it("joins an in-flight ledger settlement started by the silence guard", async () => {
    vi.useFakeTimers();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const settlement = gate();
    const fixture = controlledEndpoint("silent", () => settlement.promise);
    const execution = new ReportExecution(Date.now() + 180, 50);
    let finished = false;
    const outcome = studentAnalysisOf(
      { endpoint: fixture.endpoint, execution },
      { title: "title", statement: "statement" },
      "input",
      1,
      "test",
      "zh",
    ).catch((error: unknown) => {
      finished = true;
      return error;
    });
    try {
      await vi.advanceTimersByTimeAsync(25);
      expect(finished).toBe(false);
      expect(fixture.observed.settlements).toBe(0);
      settlement.resolve();
      await expect(outcome).resolves.toMatchObject({ code: "report_provider_stall" });
      expect(fixture.observed.settlements).toBe(1);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      settlement.resolve();
      await outcome;
    }
  });

  it("drains a buffered post-abort delta and asynchronous provider cleanup before stopping", async () => {
    vi.useFakeTimers();
    const fixture = controlledEndpoint("buffered");
    const controller = new AbortController();
    const execution = new ReportExecution(Date.now() + 1_800_000, 600_000);
    const reason = new Error("report_batch_cancelled");
    const outcome = execution
      .call(
        (signal) =>
          runStructured({
            endpoint: fixture.endpoint,
            teacherId: "test",
            systemPrompt: "system",
            input: "input",
            tool: submitClassReport,
            parse: (value) => value,
            signal,
          }),
        controller.signal,
      )
      .catch((error: unknown) => error);
    try {
      await fixture.started.promise;
      controller.abort(reason);
      await setImmediate();
      let stopped = false;
      const stopping = execution.stop(reason).then(() => {
        stopped = true;
      });
      await setImmediate();
      expect(stopped).toBe(false);
      expect(fixture.observed.cleaned).toBe(false);
      expect(fixture.observed.settlements).toBe(0);
      fixture.cleanup.resolve();
      await stopping;
      expect(await outcome).toBe(reason);
      expect(fixture.observed.cleaned).toBe(true);
      expect(fixture.observed.settlements).toBe(1);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      fixture.cleanup.resolve();
      await outcome;
      await setImmediate();
    }
  });

  it("treats a gateway silence timeout as terminal even when the call cap is longer", async () => {
    vi.useFakeTimers();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const fixture = controlledEndpoint("silent");
    const execution = new ReportExecution(Date.now() + 180, 50);
    const outcome = studentAnalysisOf(
      { endpoint: fixture.endpoint, execution },
      { title: "title", statement: "statement" },
      "student input",
      1,
      "test",
      "zh",
    ).catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(25);
    expect(await outcome).toMatchObject({ code: "report_provider_stall" });
    expect(fixture.observed.attempts).toBe(1);
    expect(fixture.observed.settlements).toBe(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("does not attribute a caller-aborted stream to provider_stall while cleanup is still running", async () => {
    vi.useFakeTimers();
    const fixture = controlledEndpoint("buffered", async () => {}, 10);
    const controller = new AbortController();
    const execution = new ReportExecution(Date.now() + 1_800_000, 600_000);
    const reason = new Error("report_batch_cancelled");
    const outcome = execution
      .call(
        (signal) =>
          runStructured({
            endpoint: fixture.endpoint,
            teacherId: "test",
            systemPrompt: "system",
            input: "input",
            tool: submitClassReport,
            parse: (value) => value,
            signal,
          }),
        controller.signal,
      )
      .catch((error: unknown) => error);
    try {
      await fixture.started.promise;
      controller.abort(reason);
      await setImmediate();
      await vi.advanceTimersByTimeAsync(25);
      expect(fixture.observed.settlements).toBe(0);
      expect(fixture.observed.verdicts).toEqual([]);
      fixture.cleanup.resolve();
      expect(await outcome).toBe(reason);
      expect(fixture.observed.verdicts).toEqual(["ok"]);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      fixture.cleanup.resolve();
      await outcome;
      await setImmediate();
    }
  });
});
