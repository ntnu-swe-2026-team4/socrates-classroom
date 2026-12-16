import { afterEach, describe, expect, it, vi } from "vitest";
import { ReportExecution, reportFailureCode, reportTimeoutCode } from "../src/report-execution";

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function untilAborted(signal: AbortSignal): Promise<never> {
  return new Promise((_resolve, reject) => {
    signal.throwIfAborted();
    signal.addEventListener("abort", () => reject(signal.reason), { once: true });
  });
}

describe("report execution budget", () => {
  it("does not dispatch a call on the exact deadline boundary", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const execution = new ReportExecution(1, 600_000);
    vi.setSystemTime(1);
    let started = false;
    await expect(
      execution.call(async () => {
        started = true;
        return "charged";
      }),
    ).rejects.toThrow("report_deadline_exceeded");
    expect(started).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("bounds cleanup of a provider that ignores cancellation and reports it as unconfirmed", async () => {
    vi.useFakeTimers();
    const execution = new ReportExecution(Date.now() + 1_800_000, 20, 30);
    let release = () => {};
    const blocked = new Promise<string>((resolve) => {
      release = () => resolve("late response");
    });
    let settled = false;
    const outcome = execution
      .call(async () => blocked)
      .catch((error: unknown) => {
        settled = true;
        return error;
      });
    try {
      await vi.advanceTimersByTimeAsync(49);
      expect(settled).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      expect(settled).toBe(true);
      expect(await outcome).toMatchObject({ code: "report_cleanup_timeout" });
      expect(await execution.stop(new Error("finished"))).toEqual({ kind: "cleanup_timeout" });
      await expect(execution.call(async () => "another charge")).rejects.toThrow("report_cleanup_timeout");
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      release();
      await outcome;
    }
  });

  it.each(["Execution timed out after 0ms", "WorkflowTimeoutError: Execution timed out after 900000ms"])(
    "recognizes the native timeout across the RPC error boundary: %s",
    (message) => {
      expect(reportTimeoutCode(new Error(message))).toBe("report_step_timeout");
    },
  );

  it("does not classify an unrelated provider failure as a timeout", () => {
    expect(reportTimeoutCode(new Error("unrelated provider failure"))).toBeNull();
  });

  it("aborts a continuously active call at 600 seconds and refuses a second call", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const execution = new ReportExecution(1_800_000, 600_000);
    let progress = 0;
    let settled = false;
    const outcome = execution
      .call(async (signal) => {
        const interval = setInterval(() => {
          progress += 1;
        }, 1_000);
        try {
          return await untilAborted(signal);
        } finally {
          clearInterval(interval);
        }
      })
      .catch((error: unknown) => {
        settled = true;
        return error;
      });
    await vi.advanceTimersByTimeAsync(599_999);
    expect(progress).toBe(599);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(settled).toBe(true);
    expect(await outcome).toMatchObject({ code: "report_call_timeout" });
    await expect(execution.call(async () => "another charge")).rejects.toThrow("report_call_timeout");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("uses the remaining report budget instead of granting a fresh 600 seconds", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const execution = new ReportExecution(1_800_000, 600_000);
    await execution.call(async () => "first step");
    await vi.advanceTimersByTimeAsync(1_790_000);
    let settled = false;
    const outcome = execution.call(untilAborted).catch((error: unknown) => {
      settled = true;
      return error;
    });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(settled).toBe(true);
    expect(await outcome).toMatchObject({ code: "report_deadline_exceeded" });
    await expect(execution.call(async () => "another charge")).rejects.toThrow("report_deadline_exceeded");
  });

  it("clears the call timer when a model finishes within budget", async () => {
    vi.useFakeTimers();
    const execution = new ReportExecution(Date.now() + 1_800_000, 600_000);
    expect(await execution.call(async () => "report")).toBe("report");
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(600_000);
    expect(await execution.call(async () => "next report stage")).toBe("next report stage");
  });

  it("cancels every active call and waits for their cleanup before stopping", async () => {
    vi.useFakeTimers();
    const execution = new ReportExecution(Date.now() + 1_800_000, 600_000);
    let releaseCleanup = () => {};
    const cleanup = new Promise<void>((resolve) => {
      releaseCleanup = resolve;
    });
    let active = 0;
    const calls = [1, 2].map(() =>
      execution
        .call(async (signal) => {
          active += 1;
          try {
            return await untilAborted(signal);
          } finally {
            await cleanup;
            active -= 1;
          }
        })
        .catch((error: unknown) => error),
    );
    await vi.advanceTimersByTimeAsync(0);
    const reason = new Error("report_step_timeout");
    let stopped = false;
    const stopping = execution.stop(reason).then(() => {
      stopped = true;
    });
    await vi.advanceTimersByTimeAsync(0);
    expect(stopped).toBe(false);
    expect(active).toBe(2);
    releaseCleanup();
    await stopping;
    expect(await Promise.all(calls)).toEqual([reason, reason]);
    expect(active).toBe(0);
    await expect(execution.call(async () => "another charge")).rejects.toBe(reason);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("report failure classification (#672)", () => {
  it("maps every timeout code, wrapped or bare, to generation_timeout", () => {
    for (const code of [
      "report_call_timeout",
      "report_deadline_exceeded",
      "report_step_timeout",
      "report_provider_stall",
      "report_cleanup_timeout",
    ] as const) {
      expect(reportFailureCode(new Error(code))).toBe("generation_timeout");
      expect(reportFailureCode(new Error(`NonRetryableError: ${code}`))).toBe("generation_timeout");
    }
    expect(reportTimeoutCode(new Error("WorkflowTimeoutError: Execution timed out after 123ms"))).toBe(
      "report_step_timeout",
    );
    expect(reportFailureCode(new Error("WorkflowTimeoutError: Execution timed out after 123ms"))).toBe(
      "generation_timeout",
    );
  });

  it("maps non-timeout failures to generation_failed", () => {
    expect(reportFailureCode(new Error("report_model_request_failed"))).toBe("generation_failed");
    expect(reportFailureCode(new Error("faux_report_generate_failure"))).toBe("generation_failed");
    expect(reportFailureCode("not an error")).toBe("generation_failed");
  });
});
