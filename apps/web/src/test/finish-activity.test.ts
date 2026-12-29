import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { finishActivity } from "../../e2e/utils/api";

const limited = { status: () => 429, json: async () => ({ code: "rate_limited" }) };
const accepted = { status: () => 202, json: async () => ({ status: "generating" }) };

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

test("finish waits for a shared IP window and stops at the first accepted report", async () => {
  const start = Date.now();
  const post = vi.fn(async (_path: string) => (Date.now() - start < 60_000 ? limited : accepted));
  const done = finishActivity({ post }, "activity-a");
  const result = done.then(
    () => true,
    (error: unknown) => error,
  );
  await vi.runAllTimersAsync();
  expect(await result).toBe(true);
  expect(post.mock.calls.length).toBeGreaterThan(1);
  expect(post.mock.calls.length).toBeLessThanOrEqual(9);
  expect(Date.now() - start).toBe(60_000);
  expect(post.mock.calls.every(([path]) => path === "/api/activities/activity-a/finish")).toBe(true);
});

test("finish still fails when throttling persists beyond the shared window", async () => {
  const post = vi.fn(async () => limited);
  const result = finishActivity({ post }, "activity-b").then(
    () => null,
    (error: unknown) => error,
  );
  await vi.runAllTimersAsync();
  expect(await result).toEqual(expect.objectContaining({ message: expect.stringContaining("429") }));
  expect(post.mock.calls.length).toBeGreaterThan(1);
  expect(post.mock.calls.length).toBeLessThanOrEqual(9);
  expect(vi.getTimerCount()).toBe(0);
});

test.each([
  [403, { code: "forbidden" }],
  [429, { code: "quota_exceeded" }],
  [500, { code: "internal_error" }],
  [200, { status: "ready" }],
  [202, { status: null }],
] as const)("finish never replays an unrelated or malformed response (%i)", async (status, body) => {
  const post = vi.fn(async () => ({ status: () => status, json: async () => body }));
  await expect(finishActivity({ post }, "activity-c")).rejects.toThrow();
  expect(post).toHaveBeenCalledTimes(1);
});

test("finish does not replay a request whose transport failed after sending", async () => {
  const post = vi.fn(async () => {
    throw new Error("connection closed");
  });
  await expect(finishActivity({ post }, "activity-d")).rejects.toThrow("connection closed");
  expect(post).toHaveBeenCalledTimes(1);
});
