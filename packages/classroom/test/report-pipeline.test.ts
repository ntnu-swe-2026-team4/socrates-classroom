import { setImmediate } from "node:timers/promises";
import { describe, expect, it, vi } from "vitest";
import { byCodeUnit } from "@socrates/contract";
import { createEndpoint } from "@socrates/gateway/endpoint/adapter";
import { fauxAssistantMessage, fauxToolCall } from "@earendil-works/pi-ai";
import {
  REPORT_BATCH_CONCURRENCY,
  ReportModelRequestError,
  collectTranscripts,
  isTransientReportModelError,
  judgeBatch,
  openClassReportOf,
  plannedClassReportOf,
  reportBatchSizeOf,
  rosterOf,
  studentAnalysisOf,
  transcriptRecordOf,
  type ReportPipelineDeps,
} from "../src/report-pipeline";
import { SUBMIT_CLASS_REPORT, SUBMIT_CLASS_AXES_REPORT } from "../src/report-submit";
import { ReportExecution } from "../src/report-execution";
import { cannedDbOf } from "./helpers";

function gate() {
  let resolve = () => {};
  const promise = new Promise<void>((release) => {
    resolve = release;
  });
  return { promise, resolve: () => resolve() };
}

function reportEndpointOf(fauxTokensPerSecond?: number) {
  const endpoint = createEndpoint({
    mode: "mock",
    fauxTokensPerSecond,
    keyedMembersOf: async () => [],
    keyOf: async () => null,
    recordKeyedUsage: async () => {},
    envSecretOf: () => undefined,
  });
  let calls = 0;
  const groupOf = endpoint.groupOf.bind(endpoint);
  endpoint.groupOf = (...args) => {
    calls += 1;
    return groupOf(...args);
  };
  return { endpoint, calls: () => calls };
}

type ClassMode = "open" | "planned";

function drainProjectionOf(failures: Record<string, Error> = {}, launched: string[] = []) {
  return async (activityId: string, participantId: string): Promise<void> => {
    launched.push(`${activityId}:${participantId}`);
    const failure = failures[participantId];
    if (failure) throw failure;
  };
}

function transcriptDepsOf(
  db: ReportPipelineDeps["db"],
  drainProjection: ReportPipelineDeps["drainProjection"],
): ReportPipelineDeps {
  return { db, drainProjection, endpoint: reportEndpointOf().endpoint, secret: "test-secret" };
}

function classPayloadOf(mode: ClassMode, studentId = "Student1"): Parameters<typeof fauxToolCall>[1] {
  const common = { students: [], unstated: [], overview: ["valid class report"] };
  const emergentAxes = [
    {
      name: "emergent",
      left: "left",
      right: "right",
      positions: [{ id: studentId, turns: [1], view: "view", side: "middle", strength: 1 }],
      why: "why",
    },
  ];
  return mode === "open"
    ? { ...common, emergentAxes }
    : {
        ...common,
        teacherAxes: [
          { positions: [{ id: studentId, turns: [1], view: "view", side: "left", strength: 1 }], why: "why" },
        ],
        emergentAxes,
      };
}

function classResponseOf(mode: ClassMode, payload: Parameters<typeof fauxToolCall>[1]) {
  return fauxAssistantMessage(
    [fauxToolCall(mode === "open" ? SUBMIT_CLASS_REPORT : SUBMIT_CLASS_AXES_REPORT, payload)],
    { stopReason: "toolUse" },
  );
}

function classCallOf(endpoint: ReturnType<typeof createEndpoint>, mode: ClassMode, execution?: ReportExecution) {
  const deps = { endpoint, execution };
  return mode === "open"
    ? openClassReportOf(deps, "class input", null, "zh", execution?.signal)
    : plannedClassReportOf(
        deps,
        { count: 1, teacher: [{ name: "axis", left: "left", right: "right" }] },
        ["Student1"],
        "class input",
        null,
        "zh",
        execution?.signal,
      );
}

describe("class report validation attempts", () => {
  it.each(["open", "planned"] as const)(
    "repairs an invalid %s payload with one field-path re-ask and accepts the corrected response",
    async (mode) => {
      const fixture = reportEndpointOf();
      fixture.endpoint.faux?.setResponses([classResponseOf(mode, {}), classResponseOf(mode, classPayloadOf(mode))]);
      const logs = vi.spyOn(console, "error").mockImplementation(() => {});
      try {
        expect(await classCallOf(fixture.endpoint, mode)).toMatchObject({ overview: ["valid class report"] });
        expect(fixture.calls()).toBe(1);
      } finally {
        logs.mockRestore();
      }
    },
  );

  it("repairs a valid-shaped planned report whose axis roster does not match", async () => {
    const fixture = reportEndpointOf();
    fixture.endpoint.faux?.setResponses([
      classResponseOf("planned", classPayloadOf("planned", "WrongStudent")),
      classResponseOf("planned", classPayloadOf("planned")),
    ]);
    const logs = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(await classCallOf(fixture.endpoint, "planned")).toMatchObject({
        axes: [{ positions: [{ id: "Student1" }] }],
      });
      expect(fixture.calls()).toBe(1);
    } finally {
      logs.mockRestore();
    }
  });

  it.each(["open", "planned"] as const)(
    "stops after two repair attempts on invalid %s payloads without paying for a third",
    async (mode) => {
      const fixture = reportEndpointOf();
      fixture.endpoint.faux?.setResponses([
        classResponseOf(mode, {}),
        classResponseOf(mode, {}),
        classResponseOf(mode, {}),
        classResponseOf(mode, {}),
      ]);
      const logs = vi.spyOn(console, "error").mockImplementation(() => {});
      try {
        await expect(classCallOf(fixture.endpoint, mode)).rejects.toThrow();
        expect(fixture.calls()).toBe(2);
      } finally {
        logs.mockRestore();
      }
    },
  );

  it.each([
    ["open", "error"],
    ["open", "aborted"],
    ["planned", "error"],
    ["planned", "aborted"],
  ] as const)("does not retry a %s class-report stream %s", async (mode, stopReason) => {
    const fixture = reportEndpointOf();
    fixture.endpoint.faux?.setResponses([
      fauxAssistantMessage([], { stopReason, errorMessage: "PRIVATE_PROVIDER_TEXT" }),
    ]);
    const logs = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await expect(classCallOf(fixture.endpoint, mode)).rejects.toThrow("report_model_request_failed");
      expect(fixture.calls()).toBe(1);
      expect(JSON.stringify(logs.mock.calls)).not.toContain("PRIVATE");
    } finally {
      logs.mockRestore();
    }
  });

  it.each(["open", "planned"] as const)("does not retry a %s class-report timeout", async (mode) => {
    vi.useFakeTimers();
    const fixture = reportEndpointOf(100);
    const logs = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const execution = new ReportExecution(Date.now() + 1_800_000, 20);
      const outcome = classCallOf(fixture.endpoint, mode, execution).catch((error: unknown) => error);
      await vi.advanceTimersByTimeAsync(100);
      expect(await outcome).toMatchObject({ code: "report_call_timeout" });
      expect(fixture.calls()).toBe(1);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      logs.mockRestore();
      vi.useRealTimers();
    }
  });
});

describe("report batch lifetime", () => {
  it.each([1, 2])(
    "logs the timed-out model attempt %i when the caller uses the shared execution signal",
    async (callAttempt) => {
      vi.useFakeTimers();
      const fixture = reportEndpointOf(100);
      if (callAttempt === 2) fixture.endpoint.faux?.setResponses([fauxAssistantMessage([])]);
      const logs = vi.spyOn(console, "error").mockImplementation(() => {});
      try {
        const execution = new ReportExecution(Date.now() + 1_800_000, 20);
        const outcome = studentAnalysisOf(
          { endpoint: fixture.endpoint, execution },
          { title: "topic", statement: "statement" },
          "PRIVATE_STUDENT_TEXT",
          1,
          null,
          "zh",
          execution.signal,
        ).catch((error: unknown) => error);
        await vi.advanceTimersByTimeAsync(100);
        expect(await outcome).toMatchObject({ code: "report_call_timeout" });
        expect(logs).toHaveBeenCalledWith("[report] model call failed", {
          stage: "student-report",
          callAttempt,
          code: "report_call_timeout",
          elapsedMs: expect.any(Number),
        });
        expect(fixture.calls()).toBe(callAttempt);
        expect(JSON.stringify(logs.mock.calls)).not.toContain("PRIVATE");
        expect(vi.getTimerCount()).toBe(0);
      } finally {
        logs.mockRestore();
        vi.useRealTimers();
      }
    },
  );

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
            upstream: { failureClass: "general" },
          },
        ],
      ]);
      expect(JSON.stringify(logs.mock.calls)).not.toContain("PRIVATE");
    } finally {
      logs.mockRestore();
    }
  });
});

describe("transcript collection failure injection (#737)", () => {
  it("a projection drain failure rejects the run before any stored transcript is read", async () => {
    const failure = new Error("projection_drain_failed");
    const launched: string[] = [];
    const { db, prepared } = cannedDbOf();
    const deps = transcriptDepsOf(db, drainProjectionOf({ s2: failure }, launched));
    await expect(collectTranscripts(deps, "act-737", [{ id: "s1" }, { id: "s2" }])).rejects.toThrow(failure);
    expect(launched).toEqual(["act-737:s1", "act-737:s2"]);
    expect(prepared).toHaveLength(0);
  });

  it("a stored transcript read failure rejects instead of nulling participants", async () => {
    const { db } = cannedDbOf({ allFailure: new Error("d1_unavailable") });
    const deps = transcriptDepsOf(db, drainProjectionOf());
    await expect(collectTranscripts(deps, "act-737", [{ id: "s1" }])).rejects.toThrow("d1_unavailable");
  });

  it("collects nothing and drains nobody for an empty roster", async () => {
    const launched: string[] = [];
    const { db, prepared } = cannedDbOf({ allFailure: new Error("d1_unavailable") });
    const deps = transcriptDepsOf(db, drainProjectionOf({}, launched));
    await expect(collectTranscripts(deps, "act-737", [])).resolves.toEqual({});
    expect(launched).toHaveLength(0);
    expect(prepared).toHaveLength(0);
  });

  it("builds a complete record: turns count user messages and duplicate violations collapse", () => {
    const record = transcriptRecordOf(
      [{ id: "s1" }, { id: "s2" }],
      new Map([
        [
          "s1",
          {
            messages: [
              { role: "user", turn: 1, text: "first turn" },
              { role: "assistant", turn: 1, text: "reply" },
              { role: "user", turn: 2, text: "second turn" },
            ],
            violations: [
              { turn: 1, type: "off_topic", excerpt: "print(1)" },
              { turn: 1, type: "off_topic", excerpt: "print(1)" },
            ],
          },
        ],
      ]),
    );
    expect(record.s1).toEqual({
      messages: [
        { role: "user", turn: 1, text: "first turn" },
        { role: "assistant", turn: 1, text: "reply" },
        { role: "user", turn: 2, text: "second turn" },
      ],
      turns: 2,
      violations: [{ turn: 1, type: "off_topic", excerpt: "print(1)" }],
    });
    expect(record.s2).toEqual({ messages: [], turns: 0, violations: [] });
    expect(Object.keys(record).sort(byCodeUnit)).toEqual(["s1", "s2"]);
  });

  it("keeps roster members without a transcript entry and drops only zero-turn participants", () => {
    const roster = rosterOf([{ id: "silent" }, { id: "spoken" }, { id: "unfetched" }], {
      silent: { messages: [], turns: 0, violations: [] },
      spoken: { messages: [], turns: 3, violations: [] },
    });
    expect(roster.map((participant) => participant.id)).toEqual(["spoken", "unfetched"]);
  });
});

describe("report batch concurrency (#1074)", () => {
  it("caps each report batch at the bounded concurrency and never exceeds the configured capacity", () => {
    expect(REPORT_BATCH_CONCURRENCY).toBe(4);
    expect(reportBatchSizeOf(16, 20)).toBe(4);
    expect(reportBatchSizeOf(6, 20)).toBe(4);
    expect(reportBatchSizeOf(2, 20)).toBe(2);
    expect(reportBatchSizeOf(0, 20)).toBe(4);
    expect(reportBatchSizeOf(16, 3)).toBe(3);
    expect(reportBatchSizeOf(16, 0)).toBe(0);
  });

  it("runs 20 student judgments through a bounded worker pool", async () => {
    const roster = Array.from({ length: 20 }, (_, index) => ({ id: `student-${index}` }));
    let active = 0;
    let maxActive = 0;
    const result = await judgeBatch(
      async (_transcript, _spokenLines, participantId) => {
        active += 1;
        maxActive = Math.max(maxActive, active);
        await new Promise((resolve) => setTimeout(resolve, 1));
        active -= 1;
        return { participantId };
      },
      roster,
      {},
      new Map(roster.map((participant) => [participant.id, { text: participant.id, violations: [] }])),
    );
    expect(maxActive).toBeLessThanOrEqual(REPORT_BATCH_CONCURRENCY);
    expect(maxActive).toBeGreaterThan(1);
    expect(Object.keys(result)).toHaveLength(20);
    expect(result["student-0"]).toEqual({ participantId: "student-0" });
    expect(result["student-19"]).toEqual({ participantId: "student-19" });
  });

  it("treats only transient model request failures as retryable student-step failures", () => {
    expect(isTransientReportModelError(new ReportModelRequestError())).toBe(true);
    expect(isTransientReportModelError(new Error("report_model_request_failed"))).toBe(true);
    expect(isTransientReportModelError(new Error("report_batch_aborted"))).toBe(false);
    expect(isTransientReportModelError(new Error("report_timeout"))).toBe(false);
    expect(isTransientReportModelError("report_model_request_failed")).toBe(false);
  });
});

describe("model failure observability (#1074)", () => {
  it("logs a sanitized upstream error code, classification, provider and model without private text", async () => {
    const fixture = reportEndpointOf();
    const message = {
      ...fauxAssistantMessage([], {
        stopReason: "error",
        errorMessage: "5026: Account concurrency exceeded PRIVATE_PROVIDER_TEXT",
      }),
      provider: "workers-ai",
      model: "@cf/zai-org/glm-5.3",
      diagnostics: [
        {
          type: "cloudflare-error",
          timestamp: 1,
          details: { code: "provider-error", model: "@cf/zai-org/glm-5.3", status: 500 },
        },
      ],
    };
    fixture.endpoint.faux?.setResponses([message]);
    const logs = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await expect(
        studentAnalysisOf(
          { endpoint: fixture.endpoint },
          { title: "topic", statement: "statement" },
          "PRIVATE_STUDENT_TRANSCRIPT",
          1,
          null,
          "zh",
        ),
      ).rejects.toThrow("report_model_request_failed");
      expect(logs).toHaveBeenCalledWith("[report] model call failed", {
        stage: "student-report",
        callAttempt: 1,
        elapsedMs: expect.any(Number),
        code: "stream_error",
        upstream: {
          provider: "faux",
          model: "@cf/zai-org/glm-5.3",
          errorCode: "5026",
          status: 500,
          failureClass: "general",
        },
      });
      expect(JSON.stringify(logs.mock.calls)).not.toContain("PRIVATE");
    } finally {
      logs.mockRestore();
    }
  });

  it("classifies a rate-limited upstream error and keeps only safe identifiers", async () => {
    const fixture = reportEndpointOf();
    fixture.endpoint.faux?.setResponses([
      fauxAssistantMessage([], {
        stopReason: "error",
        errorMessage: '(429): {"error":{"message":"Rate limit exceeded PRIVATE_PROVIDER_TEXT"}}',
      }),
    ]);
    const logs = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await expect(
        studentAnalysisOf(
          { endpoint: fixture.endpoint },
          { title: "topic", statement: "statement" },
          "PRIVATE_STUDENT_TRANSCRIPT",
          1,
          null,
          "zh",
        ),
      ).rejects.toThrow("report_model_request_failed");
      expect(logs).toHaveBeenCalledWith("[report] model call failed", {
        stage: "student-report",
        callAttempt: 1,
        elapsedMs: expect.any(Number),
        code: "stream_error",
        upstream: {
          provider: "faux",
          model: "faux-1",
          errorCode: "429",
          failureClass: "rate_limit",
        },
      });
      expect(JSON.stringify(logs.mock.calls)).not.toContain("PRIVATE");
    } finally {
      logs.mockRestore();
    }
  });
});
