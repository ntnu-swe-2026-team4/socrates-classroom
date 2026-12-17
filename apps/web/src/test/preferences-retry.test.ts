import { afterEach, beforeEach, expect, test, vi } from "vitest";
import * as navigate from "../../e2e/utils/navigate";
import { patchWith429Retry, preferenceRetryDelayMs } from "../../e2e/utils/server";

interface FakeResponse {
  status(): number;
  headers(): Record<string, string>;
}

interface AttemptLog {
  calls: number[];
  startedAt: number;
}

function attemptLog(): AttemptLog {
  return { calls: [], startedAt: Date.now() };
}

function scripted(script: Array<{ status: number; retryAfter?: string }>, log: AttemptLog) {
  let next = 0;
  return async (): Promise<FakeResponse> => {
    log.calls.push(Date.now() - log.startedAt);
    const step = script[Math.min(next, script.length - 1)] ?? { status: 429 };
    next += 1;
    const retryAfter = step.retryAfter;
    const headers: Record<string, string> = retryAfter === undefined ? {} : { "retry-after": retryAfter };
    return {
      status: () => step.status,
      headers: () => headers,
    };
  };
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

test("a rate-limited alignment succeeds once a retry lands after the window admits it", async () => {
  const log = attemptLog();
  const sleep = vi.spyOn(navigate, "sleep");
  const aligned = await settleTimers(
    patchWith429Retry(scripted([{ status: 429 }, { status: 200 }], log), "PATCH /api/me/preferences {}"),
  );
  expect(aligned.status()).toBe(200);
  expect(log.calls).toEqual([0, 250]);
  expect(sleep.mock.calls).toEqual([[250]]);
});

test("an alignment that stays rate-limited exhausts its bounded budget and fails loudly", async () => {
  const log = attemptLog();
  const sleep = vi.spyOn(navigate, "sleep");
  await expect(
    settleTimers(patchWith429Retry(scripted([{ status: 429 }], log), "PATCH /api/me/preferences {}")),
  ).rejects.toThrow(/429 after 3 attempts/);
  expect(log.calls).toEqual([0, 250, 750]);
  expect(sleep.mock.calls).toEqual([[250], [500]]);
});

test("Retry-After from the 429 is honored above the ladder spacing", async () => {
  const log = attemptLog();
  const sleep = vi.spyOn(navigate, "sleep");
  const aligned = await settleTimers(
    patchWith429Retry(
      scripted([{ status: 429, retryAfter: "0.4" }, { status: 200 }], log),
      "PATCH /api/me/preferences {}",
    ),
  );
  expect(aligned.status()).toBe(200);
  expect(log.calls).toEqual([0, 400]);
  expect(sleep.mock.calls).toEqual([[400]]);
});

test("an unparseable Retry-After falls back to the spaced ladder", async () => {
  const log = attemptLog();
  const sleep = vi.spyOn(navigate, "sleep");
  const aligned = await settleTimers(
    patchWith429Retry(
      scripted([{ status: 429, retryAfter: "soon" }, { status: 200 }], log),
      "PATCH /api/me/preferences {}",
    ),
  );
  expect(aligned.status()).toBe(200);
  expect(log.calls).toEqual([0, 250]);
  expect(sleep.mock.calls).toEqual([[250]]);
});

test("non-429 statuses pass through untouched without retrying", async () => {
  const sleep = vi.spyOn(navigate, "sleep");
  for (const status of [200, 201, 404, 500]) {
    const log = attemptLog();
    const aligned = await settleTimers(patchWith429Retry(scripted([{ status }], log), "PATCH /api/me/preferences {}"));
    expect(aligned.status()).toBe(status);
    expect(log.calls).toEqual([0]);
  }
  expect(sleep).not.toHaveBeenCalled();
});

test("retry spacing grows exponentially, honors Retry-After, and is capped", () => {
  expect(preferenceRetryDelayMs(1, null)).toBe(250);
  expect(preferenceRetryDelayMs(2, null)).toBe(500);
  expect(preferenceRetryDelayMs(3, null)).toBe(1000);
  expect(preferenceRetryDelayMs(9, null)).toBe(1000);
  expect(preferenceRetryDelayMs(1, 0.4)).toBe(400);
  expect(preferenceRetryDelayMs(1, 2)).toBe(2000);
  expect(preferenceRetryDelayMs(2, 0.1)).toBe(500);
  expect(preferenceRetryDelayMs(1, 0)).toBe(250);
  expect(preferenceRetryDelayMs(1, Number.NaN)).toBe(250);
});
