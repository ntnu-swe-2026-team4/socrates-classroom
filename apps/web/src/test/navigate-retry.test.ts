import { expect, test } from "vitest";
import { navigateWithRetry, retrySpacing } from "../../e2e/utils/navigate";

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

test("superseded navigation retries are spaced so an attempt can land after the engine settles", async () => {
  const settleMs = 300;
  const log = attemptLog();
  await navigateWithRetry(async () => {
    const elapsed = Date.now() - log.startedAt;
    log.calls.push(elapsed);
    if (elapsed < settleMs) throw new Error(NS_BINDING_ABORTED);
  });
  expect(log.calls).toHaveLength(3);
  expect(log.calls[1]).toBeGreaterThanOrEqual(250);
  expect(log.calls.at(-1)).toBeGreaterThanOrEqual(settleMs);
});

test("the retry budget stays bounded and rethrows the original superseded error", async () => {
  const log = attemptLog();
  await expect(
    navigateWithRetry(async () => {
      log.calls.push(Date.now() - log.startedAt);
      throw new Error(NS_BINDING_ABORTED);
    }),
  ).rejects.toThrow(NS_BINDING_ABORTED);
  expect(log.calls).toHaveLength(3);
});

test("non-superseded failures propagate immediately without spacing", async () => {
  const log = attemptLog();
  await expect(
    navigateWithRetry(async () => {
      log.calls.push(Date.now() - log.startedAt);
      throw new Error("page.reload: Target closed");
    }),
  ).rejects.toThrow("Target closed");
  expect(log.calls).toHaveLength(1);
});

test("a successful first navigation does not wait", async () => {
  const log = attemptLog();
  await navigateWithRetry(async () => {
    log.calls.push(Date.now() - log.startedAt);
  });
  expect(log.calls).toHaveLength(1);
  expect(log.calls[0]).toBeLessThan(200);
});

test("goto- and reload-shaped superseded errors share the same retry policy", async () => {
  for (const message of [
    NS_BINDING_ABORTED,
    GO_TO_ABORTED,
    "Frame load interrupted",
    "is interrupted by another navigation",
  ]) {
    let attempts = 0;
    await expect(
      navigateWithRetry(async () => {
        attempts += 1;
        throw new Error(message);
      }),
    ).rejects.toThrow(message);
    expect(attempts).toBe(3);
  }
});

test("retry spacing grows exponentially and is capped", () => {
  expect(retrySpacing(1)).toBe(250);
  expect(retrySpacing(2)).toBe(500);
  expect(retrySpacing(3)).toBe(1000);
  expect(retrySpacing(9)).toBe(1000);
});
