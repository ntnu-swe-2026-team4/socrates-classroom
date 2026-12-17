import { expect, test } from "vitest";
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

test("a rate-limited alignment succeeds once a retry lands after the window admits it", async () => {
  const log = attemptLog();
  const aligned = await patchWith429Retry(
    scripted([{ status: 429 }, { status: 200 }], log),
    "PATCH /api/me/preferences {}",
  );
  expect(aligned.status()).toBe(200);
  expect(log.calls).toHaveLength(2);
  expect(log.calls[1]).toBeGreaterThanOrEqual(250);
});

test("an alignment that stays rate-limited exhausts its bounded budget and fails loudly", async () => {
  const log = attemptLog();
  await expect(patchWith429Retry(scripted([{ status: 429 }], log), "PATCH /api/me/preferences {}")).rejects.toThrow(
    /429 after 3 attempts/,
  );
  expect(log.calls).toHaveLength(3);
  expect(log.calls[1]).toBeGreaterThanOrEqual(250);
  expect(log.calls[2]).toBeGreaterThanOrEqual(750);
});

test("Retry-After from the 429 is honored above the ladder spacing", async () => {
  const log = attemptLog();
  const aligned = await patchWith429Retry(
    scripted([{ status: 429, retryAfter: "0.4" }, { status: 200 }], log),
    "PATCH /api/me/preferences {}",
  );
  expect(aligned.status()).toBe(200);
  expect(log.calls[1]).toBeGreaterThanOrEqual(400);
});

test("an unparseable Retry-After falls back to the spaced ladder", async () => {
  const log = attemptLog();
  const aligned = await patchWith429Retry(
    scripted([{ status: 429, retryAfter: "soon" }, { status: 200 }], log),
    "PATCH /api/me/preferences {}",
  );
  expect(aligned.status()).toBe(200);
  expect(log.calls[1]).toBeGreaterThanOrEqual(250);
  expect(log.calls[1]).toBeLessThan(400);
});

test("non-429 statuses pass through untouched without retrying", async () => {
  for (const status of [200, 201, 404, 500]) {
    const log = attemptLog();
    const aligned = await patchWith429Retry(scripted([{ status }], log), "PATCH /api/me/preferences {}");
    expect(aligned.status()).toBe(status);
    expect(log.calls).toHaveLength(1);
    expect(log.calls[0]).toBeLessThan(200);
  }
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
