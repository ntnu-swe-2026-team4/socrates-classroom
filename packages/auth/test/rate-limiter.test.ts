import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RateLimiter } from "../src/rate-limiter";

const MAX_KEYED_ENTRIES = 1024;

function makeLimiter(): RateLimiter {
  return Reflect.construct(RateLimiter, [undefined, undefined]);
}

describe("RateLimiter", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("allow", () => {
    it("allows up to the limit within one window and blocks beyond it", () => {
      const limiter = makeLimiter();
      expect([1, 2, 3].map(() => limiter.allow(3, 60_000))).toEqual([true, true, true]);
      expect(limiter.allow(3, 60_000)).toBe(false);
    });

    it("does not count blocked requests against the window", () => {
      const limiter = makeLimiter();
      for (let i = 0; i < 3; i += 1) limiter.allow(3, 60_000);
      expect(limiter.allow(3, 60_000)).toBe(false);
      expect(limiter.allow(3, 60_000)).toBe(false);
      vi.advanceTimersByTime(60_001);
      expect(limiter.allow(3, 60_000)).toBe(true);
    });

    it("frees capacity as hits slide out of the window", () => {
      const limiter = makeLimiter();
      expect(limiter.allow(2, 1_000)).toBe(true);
      vi.advanceTimersByTime(500);
      expect(limiter.allow(2, 1_000)).toBe(true);
      expect(limiter.allow(2, 1_000)).toBe(false);
      vi.advanceTimersByTime(501);
      expect(limiter.allow(2, 1_000)).toBe(true);
    });

    it("is independent of the keyed buckets", () => {
      const limiter = makeLimiter();
      expect(limiter.allowKey("k", 1, 60_000)).toBe(true);
      expect(limiter.allow(1, 60_000)).toBe(true);
      expect(limiter.allowKey("k", 1, 60_000)).toBe(false);
      expect(limiter.allow(1, 60_000)).toBe(false);
    });
  });

  describe("gate", () => {
    it("returns strictly increasing tokens for allowed requests", () => {
      const limiter = makeLimiter();
      const first = limiter.gate("k", 3, 60_000);
      const second = limiter.gate("k", 3, 60_000);
      const other = limiter.gate("other", 3, 60_000);
      expect(first).toEqual({ kind: "allowed", token: 1 });
      expect(second).toEqual({ kind: "allowed", token: 2 });
      expect(other).toEqual({ kind: "allowed", token: 3 });
    });

    it("blocks once the limit is reached and returns no token", () => {
      const limiter = makeLimiter();
      limiter.gate("k", 2, 60_000);
      limiter.gate("k", 2, 60_000);
      expect(limiter.gate("k", 2, 60_000)).toEqual({ kind: "blocked" });
    });

    it("does not count blocked requests against the window", () => {
      const limiter = makeLimiter();
      limiter.gate("k", 1, 60_000);
      expect(limiter.gate("k", 1, 60_000)).toEqual({ kind: "blocked" });
      vi.advanceTimersByTime(60_001);
      expect(limiter.gate("k", 1, 60_000)).toEqual({ kind: "allowed", token: 2 });
    });

    it("tracks keys independently", () => {
      const limiter = makeLimiter();
      expect(limiter.gate("a", 1, 60_000)).toEqual({ kind: "allowed", token: 1 });
      expect(limiter.gate("b", 1, 60_000)).toEqual({ kind: "allowed", token: 2 });
      expect(limiter.gate("a", 1, 60_000)).toEqual({ kind: "blocked" });
    });

    it("stops counting gated hits once the window has passed", () => {
      const limiter = makeLimiter();
      limiter.gate("k", 1, 1_000);
      vi.advanceTimersByTime(999);
      expect(limiter.gate("k", 1, 1_000)).toEqual({ kind: "blocked" });
      vi.advanceTimersByTime(1);
      expect(limiter.gate("k", 1, 1_000)).toEqual({ kind: "allowed", token: 2 });
    });
  });

  describe("release", () => {
    it("frees the gated slot for a new request", () => {
      const limiter = makeLimiter();
      const first = limiter.gate("k", 2, 60_000);
      limiter.gate("k", 2, 60_000);
      expect(first).toMatchObject({ kind: "allowed" });
      if (first.kind !== "allowed") return;
      limiter.release("k", first.token);
      expect(limiter.gate("k", 2, 60_000)).toMatchObject({ kind: "allowed" });
    });

    it("ignores unknown keys", () => {
      const limiter = makeLimiter();
      expect(() => limiter.release("missing", 1)).not.toThrow();
    });

    it("ignores unknown or already released tokens", () => {
      const limiter = makeLimiter();
      const gate = limiter.gate("k", 1, 60_000);
      if (gate.kind !== "allowed") return;
      limiter.release("k", gate.token);
      limiter.release("k", gate.token);
      limiter.release("k", 999);
      expect(limiter.gate("k", 1, 60_000)).toEqual({ kind: "allowed", token: 2 });
      expect(limiter.gate("k", 1, 60_000)).toEqual({ kind: "blocked" });
    });

    it("does not free slots of other keys", () => {
      const limiter = makeLimiter();
      const gate = limiter.gate("a", 1, 60_000);
      if (gate.kind !== "allowed") return;
      limiter.gate("b", 1, 60_000);
      limiter.release("b", gate.token);
      expect(limiter.gate("b", 1, 60_000)).toEqual({ kind: "blocked" });
      expect(limiter.gate("a", 1, 60_000)).toEqual({ kind: "blocked" });
    });

    it("drops the key entry once its last hit is released", () => {
      const limiter = makeLimiter();
      const gate = limiter.gate("k", 1, 60_000);
      if (gate.kind !== "allowed") return;
      limiter.release("k", gate.token);
      expect(limiter.gate("k", 1, 60_000)).toEqual({ kind: "allowed", token: 2 });
    });
  });

  describe("allowKey", () => {
    it("allows up to the limit and blocks beyond it", () => {
      const limiter = makeLimiter();
      expect(limiter.allowKey("k", 2, 60_000)).toBe(true);
      expect(limiter.allowKey("k", 2, 60_000)).toBe(true);
      expect(limiter.allowKey("k", 2, 60_000)).toBe(false);
    });

    it("shares one bucket per key with gate", () => {
      const limiter = makeLimiter();
      expect(limiter.gate("k", 2, 60_000)).toMatchObject({ kind: "allowed" });
      expect(limiter.allowKey("k", 2, 60_000)).toBe(true);
      expect(limiter.allowKey("k", 2, 60_000)).toBe(false);
      expect(limiter.gate("k", 2, 60_000)).toEqual({ kind: "blocked" });
    });

    it("regains capacity after the window has passed", () => {
      const limiter = makeLimiter();
      expect(limiter.allowKey("k", 1, 5_000)).toBe(true);
      vi.advanceTimersByTime(5_001);
      expect(limiter.allowKey("k", 1, 5_000)).toBe(true);
    });
  });

  describe("clear", () => {
    it("resets the key so new requests are allowed immediately", () => {
      const limiter = makeLimiter();
      limiter.allowKey("k", 1, 60_000);
      expect(limiter.allowKey("k", 1, 60_000)).toBe(false);
      limiter.clear("k");
      expect(limiter.allowKey("k", 1, 60_000)).toBe(true);
    });

    it("does not affect other keys", () => {
      const limiter = makeLimiter();
      limiter.allowKey("a", 1, 60_000);
      limiter.allowKey("b", 1, 60_000);
      limiter.clear("a");
      expect(limiter.allowKey("a", 1, 60_000)).toBe(true);
      expect(limiter.allowKey("b", 1, 60_000)).toBe(false);
    });
  });

  describe("eviction", () => {
    it("keeps every key below capacity", () => {
      const limiter = makeLimiter();
      for (let i = 0; i < 32; i += 1) limiter.allowKey(`k${i}`, 1, 3_600_000);
      expect(limiter.allowKey("k0", 1, 3_600_000)).toBe(false);
      expect(limiter.allowKey("k31", 1, 3_600_000)).toBe(false);
      expect(limiter.allowKey("k32", 1, 3_600_000)).toBe(true);
    });

    it("evicts the least recently stored key once capacity is exceeded", () => {
      const limiter = makeLimiter();
      for (let i = 0; i < MAX_KEYED_ENTRIES; i += 1) limiter.allowKey(`k${i}`, 1, 3_600_000);
      expect(limiter.allowKey("k0", 3, 3_600_000)).toBe(true);
      expect(limiter.allowKey("k0", 3, 3_600_000)).toBe(true);
      expect(limiter.allowKey("k0", 3, 3_600_000)).toBe(false);
      expect(limiter.allowKey("overflow", 1, 3_600_000)).toBe(true);
      expect(limiter.allowKey("k0", 3, 3_600_000)).toBe(false);
      expect(limiter.allowKey("overflow", 1, 3_600_000)).toBe(false);
      expect(limiter.allowKey("k1", 1, 3_600_000)).toBe(true);
    });

    it("eviction prunes expired entries first instead of dropping live keys", () => {
      const limiter = makeLimiter();
      for (let i = 0; i < MAX_KEYED_ENTRIES; i += 1) limiter.allowKey(`k${i}`, 1, 1_000);
      vi.advanceTimersByTime(2_000);
      expect(limiter.allowKey("fresh", 1, 1_000)).toBe(true);
      expect(limiter.allowKey("k0", 1, 1_000)).toBe(true);
      expect(limiter.allowKey("k1023", 1, 1_000)).toBe(true);
    });

    it("evicts only the oldest key during an eviction pass over live entries", () => {
      const limiter = makeLimiter();
      for (let i = 0; i < MAX_KEYED_ENTRIES; i += 1) limiter.allowKey(`k${i}`, 1, 3_600_000);
      vi.advanceTimersByTime(2_000);
      limiter.allowKey("overflow", 1, 3_600_000);
      expect(limiter.allowKey("k1", 1, 3_600_000)).toBe(false);
      expect(limiter.allowKey("k1023", 1, 3_600_000)).toBe(false);
      expect(limiter.allowKey("overflow", 1, 3_600_000)).toBe(false);
      expect(limiter.allowKey("k0", 1, 3_600_000)).toBe(true);
    });
  });
});
