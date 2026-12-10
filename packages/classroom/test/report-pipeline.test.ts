import { setImmediate } from "node:timers/promises";
import { describe, expect, it, vi } from "vitest";
import { createEndpoint } from "@socrates/gateway/endpoint/adapter";
import { fauxAssistantMessage } from "@earendil-works/pi-ai";
import { judgeBatch, studentAnalysisOf } from "../src/report-pipeline";
import { ReportExecution } from "../src/report-execution";

function gate() {
  let resolve = () => {};
  const promise = new Promise<void>((release) => {
    resolve = release;
  });
  return { promise, resolve: () => resolve() };
}

describe("report batch lifetime", () => {
  it.each(["error", "aborted"] as const)(
    "does not spend another model attempt after a provider stream %s",
    async (stopReason) => {
      const endpoint = createEndpoint({
        mode: "mock",
        keyedMembersOf: async () => [],
        keyOf: async () => null,
        recordKeyedUsage: async () => {},
        envSecretOf: () => undefined,
      });
      endpoint.faux?.setResponses([fauxAssistantMessage([], { stopReason, errorMessage: "PRIVATE_PROVIDER_TEXT" })]);
      const groupOf = endpoint.groupOf.bind(endpoint);
      let attempts = 0;
      endpoint.groupOf = (...args) => {
        attempts += 1;
        return groupOf(...args);
      };
      const logs = vi.spyOn(console, "error").mockImplementation(() => {});
      try {
        await expect(
          studentAnalysisOf(
            { endpoint },
            { title: "topic", statement: "statement" },
            "student argument",
            1,
            null,
            "zh",
          ),
        ).rejects.toThrow("report_model_request_failed");
        expect(attempts).toBe(1);
        expect(JSON.stringify(logs.mock.calls)).not.toContain("PRIVATE");
      } finally {
        logs.mockRestore();
      }
    },
  );

  it("cancels the gateway request at the call cap without spending another attempt", async () => {
    vi.useFakeTimers();
    const logs = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const endpoint = createEndpoint({
        mode: "mock",
        fauxTokensPerSecond: 100,
        keyedMembersOf: async () => [],
        keyOf: async () => null,
        recordKeyedUsage: async () => {},
        envSecretOf: () => undefined,
      });
      const groupOf = endpoint.groupOf.bind(endpoint);
      let attempts = 0;
      endpoint.groupOf = (...args) => {
        attempts += 1;
        return groupOf(...args);
      };
      const streamSimple = endpoint.openStream.bind(endpoint);
      let abortedAt: number | undefined;
      endpoint.openStream = (model, context, options) => {
        options?.signal?.addEventListener(
          "abort",
          () => {
            abortedAt = Date.now();
          },
          { once: true },
        );
        return streamSimple(model, context, options);
      };
      const startedAt = Date.now();
      const execution = new ReportExecution(Date.now() + 1_800_000, 20);
      let settled = false;
      const outcome = studentAnalysisOf(
        { endpoint, execution },
        { title: "topic", statement: "statement" },
        "PRIVATE_STUDENT_TRANSCRIPT",
        1,
        null,
        "zh",
      ).catch((error: unknown) => {
        settled = true;
        return error;
      });
      await vi.advanceTimersByTimeAsync(20);
      expect(abortedAt).toBe(startedAt + 20);
      await vi.advanceTimersByTimeAsync(40);
      expect(settled).toBe(true);
      expect(await outcome).toMatchObject({ code: "report_call_timeout" });
      expect(attempts).toBe(1);
      expect(JSON.stringify(logs.mock.calls)).not.toContain("PRIVATE");
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      logs.mockRestore();
      vi.useRealTimers();
    }
  });

  it("does not start another model call after the report deadline", async () => {
    const endpoint = createEndpoint({
      mode: "mock",
      keyedMembersOf: async () => [],
      keyOf: async () => null,
      recordKeyedUsage: async () => {},
      envSecretOf: () => undefined,
    });
    const deps = { endpoint, deadlineAt: Date.now() - 1 };
    await expect(
      studentAnalysisOf(deps, { title: "topic", statement: "statement" }, "student transcript", 1, null, "zh"),
    ).rejects.toThrow("report_deadline_exceeded");
  });

  it("aborts sibling calls and waits for their cleanup before reporting a failed batch", async () => {
    const failure = new Error("student_call_failed");
    const releaseCall = gate();
    const releaseCleanup = gate();
    let aborted = false;
    let active = 0;
    let settled = false;
    const outcome = judgeBatch(
      async (_transcript, _spokenLines, participantId, signal?: AbortSignal) => {
        if (participantId === "broken") throw failure;
        active += 1;
        try {
          await new Promise<void>((resolve, reject) => {
            releaseCall.promise.then(resolve, reject);
            signal?.addEventListener(
              "abort",
              () => {
                aborted = true;
                reject(signal.reason);
              },
              { once: true },
            );
          });
          return "finished";
        } finally {
          await releaseCleanup.promise;
          active -= 1;
        }
      },
      [{ id: "slow" }, { id: "broken" }],
      {},
      new Map(),
    ).then(
      () => {
        settled = true;
        return null;
      },
      (error: unknown) => {
        settled = true;
        return error;
      },
    );
    try {
      await setImmediate();
      expect(aborted).toBe(true);
      expect(active).toBe(1);
      expect(settled).toBe(false);
      releaseCleanup.resolve();
      expect(await outcome).toBe(failure);
      expect(active).toBe(0);
    } finally {
      releaseCall.resolve();
      releaseCleanup.resolve();
      await outcome;
    }
  });

  it("preserves successful and unavailable student judgments", async () => {
    const result = await judgeBatch(
      async (transcript, spokenLines, participantId) =>
        participantId === "missing" ? null : { transcript, spokenLines },
      [{ id: "student" }, { id: "missing" }],
      { student: { messages: [], turns: 3, violations: [] } },
      new Map([["student", { text: "student transcript", violations: [] }]]),
    );
    expect(result).toEqual({ student: { transcript: "student transcript", spokenLines: 3 }, missing: null });
  });

  it("cancels a real gateway stream without another model attempt or private failure text", async () => {
    const endpoint = createEndpoint({
      mode: "mock",
      fauxTokensPerSecond: 1,
      keyedMembersOf: async () => [],
      keyOf: async () => null,
      recordKeyedUsage: async () => {},
      envSecretOf: () => undefined,
    });
    const groupOf = endpoint.groupOf.bind(endpoint);
    let calls = 0;
    endpoint.groupOf = (...args) => {
      calls += 1;
      if (calls === 2) throw new Error("PRIVATE_PROVIDER_ERROR");
      return groupOf(...args);
    };
    const logs = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const outcome = judgeBatch(
        (transcript, spokenLines, _id, signal) =>
          studentAnalysisOf(
            { endpoint },
            { title: "topic", statement: "statement" },
            transcript,
            spokenLines,
            null,
            "zh",
            signal,
          ),
        [{ id: "slow" }, { id: "broken" }],
        {},
        new Map([
          ["slow", { text: "PRIVATE_STUDENT_TRANSCRIPT", violations: [] }],
          ["broken", { text: "PRIVATE_STUDENT_TRANSCRIPT", violations: [] }],
        ]),
      );
      await expect(outcome).rejects.toThrow("report_model_request_failed");
      expect(calls).toBe(2);
      expect(logs.mock.calls).toEqual([
        [
          "[report] model call failed",
          {
            stage: "student-report",
            callAttempt: 1,
            elapsedMs: expect.any(Number),
            code: "request_failed",
          },
        ],
      ]);
      expect(JSON.stringify(logs.mock.calls)).not.toContain("PRIVATE");
    } finally {
      logs.mockRestore();
    }
  });
});
