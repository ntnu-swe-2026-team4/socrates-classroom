import { afterEach, beforeEach, expect, test, vi } from "vitest";
import * as navigation from "../../e2e/utils/navigate";

const NS_BINDING_ABORTED = "page.reload: NS_BINDING_ABORTED; maybe frame was detached?";
const GO_TO_ABORTED = "page.goto: NS_BINDING_ABORTED; maybe frame was detached?";

interface AttemptLog {
  calls: number[];
  startedAt: number;
}

function attemptLog(): AttemptLog {
  const startedAt = Date.now();
  return { calls: [], startedAt };
}

async function settleTimers<T>(promise: Promise<T>): Promise<T> {
  const settled = promise.then(
    (value) => ({ ok: true as const, value }),
    (error: unknown) => ({ ok: false as const, error }),
  );
  await vi.runAllTimersAsync();
  const outcome = await settled;
  if (!outcome.ok) throw outcome.error;
  return outcome.value;
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

test("superseded navigation retries are spaced so an attempt can land after the engine settles", async () => {
  const settleMs = 300;
  const log = attemptLog();
  const timer = vi.spyOn(globalThis, "setTimeout");
  await settleTimers(
    navigation.navigateWithRetry(async () => {
      const elapsed = Date.now() - log.startedAt;
      log.calls.push(elapsed);
      if (elapsed < settleMs) throw new Error(NS_BINDING_ABORTED);
    }),
  );
  expect(log.calls).toEqual([0, 250, 750]);
  expect(timer.mock.calls.map((call) => call[1])).toEqual([250, 500]);
});

test("the retry budget stays bounded and rethrows the original superseded error", async () => {
  const log = attemptLog();
  const timer = vi.spyOn(globalThis, "setTimeout");
  await expect(
    settleTimers(
      navigation.navigateWithRetry(async () => {
        log.calls.push(Date.now() - log.startedAt);
        throw new Error(NS_BINDING_ABORTED);
      }),
    ),
  ).rejects.toThrow(NS_BINDING_ABORTED);
  expect(log.calls).toEqual([0, 250, 750]);
  expect(timer.mock.calls.map((call) => call[1])).toEqual([250, 500]);
});

test("non-superseded failures propagate immediately without spacing", async () => {
  const log = attemptLog();
  const timer = vi.spyOn(globalThis, "setTimeout");
  await expect(
    settleTimers(
      navigation.navigateWithRetry(async () => {
        log.calls.push(Date.now() - log.startedAt);
        throw new Error("page.reload: Target closed");
      }),
    ),
  ).rejects.toThrow("Target closed");
  expect(log.calls).toEqual([0]);
  expect(timer).not.toHaveBeenCalled();
});

test("a successful first navigation does not wait", async () => {
  const log = attemptLog();
  const timer = vi.spyOn(globalThis, "setTimeout");
  await settleTimers(
    navigation.navigateWithRetry(async () => {
      log.calls.push(Date.now() - log.startedAt);
    }),
  );
  expect(log.calls).toEqual([0]);
  expect(timer).not.toHaveBeenCalled();
});

test("goto- and reload-shaped superseded errors share the same retry policy", async () => {
  for (const message of [
    NS_BINDING_ABORTED,
    GO_TO_ABORTED,
    "Frame load interrupted",
    "is interrupted by another navigation",
    "page.goto: NS_ERROR_FAILURE",
    "page.goto: <unknown error>",
  ]) {
    const timer = vi.spyOn(globalThis, "setTimeout");
    let attempts = 0;
    await expect(
      settleTimers(
        navigation.navigateWithRetry(async () => {
          attempts += 1;
          throw new Error(message);
        }),
      ),
    ).rejects.toThrow(message);
    expect(attempts).toBe(3);
    expect(timer.mock.calls.map((call) => call[1])).toEqual([250, 500]);
    timer.mockRestore();
  }
});

test("retry spacing grows exponentially and is capped", () => {
  expect(navigation.retrySpacing(1)).toBe(250);
  expect(navigation.retrySpacing(2)).toBe(500);
  expect(navigation.retrySpacing(3)).toBe(1000);
  expect(navigation.retrySpacing(9)).toBe(1000);
});
