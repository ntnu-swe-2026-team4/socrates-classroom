import { describe, expect, test } from "vitest";
import { TtlCache } from "../src/ttl-cache";

function fakeClock() {
  let now = 1_000;
  return {
    now: () => now,
    advance: (ms: number) => {
      now += ms;
    },
  };
}

describe("TtlCache", () => {
  test("returns undefined for a missing key", () => {
    const cache = new TtlCache<string>(1_000, 10, fakeClock().now);
    expect(cache.get("missing")).toBeUndefined();
  });

  test("returns the value within the TTL", () => {
    const clock = fakeClock();
    const cache = new TtlCache<string>(1_000, 10, clock.now);
    cache.set("k", "v");
    clock.advance(999);
    expect(cache.get("k")).toBe("v");
  });

  test("expires an entry at exactly the TTL boundary", () => {
    const clock = fakeClock();
    const cache = new TtlCache<string>(1_000, 10, clock.now);
    cache.set("k", "v");
    clock.advance(1_000);
    expect(cache.get("k")).toBeUndefined();
  });

  test("re-setting a key refreshes its expiry and value", () => {
    const clock = fakeClock();
    const cache = new TtlCache<string>(1_000, 10, clock.now);
    cache.set("k", "old");
    clock.advance(800);
    cache.set("k", "new");
    clock.advance(800);
    expect(cache.get("k")).toBe("new");
  });

  test("a re-set entry survives past the original TTL", () => {
    const clock = fakeClock();
    const cache = new TtlCache<string>(1_000, 10, clock.now);
    cache.set("k", "old");
    clock.advance(1_200);
    cache.set("k", "new");
    clock.advance(900);
    expect(cache.get("k")).toBe("new");
  });

  test("capacity eviction drops the least-recently-set entry even when it has already expired", () => {
    const clock = fakeClock();
    const cache = new TtlCache<string>(1_000, 2, clock.now);
    cache.set("a", "1");
    clock.advance(2_000);
    cache.set("b", "2");
    clock.advance(500);
    cache.set("c", "3");
    expect(cache.get("a")).toBeUndefined();
    expect(cache.get("b")).toBe("2");
    expect(cache.get("c")).toBe("3");
  });

  test("set evicts the oldest live entry when at capacity with nothing expired", () => {
    const clock = fakeClock();
    const cache = new TtlCache<string>(1_000, 2, clock.now);
    cache.set("a", "1");
    cache.set("b", "2");
    cache.set("c", "3");
    expect(cache.get("a")).toBeUndefined();
    expect(cache.get("b")).toBe("2");
    expect(cache.get("c")).toBe("3");
  });

  test("a max-entries cache of one keeps only the latest key", () => {
    const clock = fakeClock();
    const cache = new TtlCache<number>(1_000, 1, clock.now);
    cache.set("a", 1);
    cache.set("b", 2);
    expect(cache.get("a")).toBeUndefined();
    expect(cache.get("b")).toBe(2);
    cache.set("a", 3);
    expect(cache.get("b")).toBeUndefined();
    expect(cache.get("a")).toBe(3);
  });

  test("stale reads do not resurrect evicted keys", () => {
    const clock = fakeClock();
    const cache = new TtlCache<string>(1_000, 1, clock.now);
    cache.set("a", "1");
    cache.set("b", "2");
    clock.advance(500);
    expect(cache.get("a")).toBeUndefined();
    cache.set("c", "3");
    clock.advance(400);
    expect(cache.get("a")).toBeUndefined();
    expect(cache.get("b")).toBeUndefined();
    expect(cache.get("c")).toBe("3");
  });

  test("stores distinct values per key and supports null values", () => {
    const clock = fakeClock();
    const cache = new TtlCache<string | null>(1_000, 10, clock.now);
    cache.set("a", null);
    cache.set("b", "x");
    expect(cache.get("a")).toBeNull();
    expect(cache.get("b")).toBe("x");
    expect(cache.get("c")).toBeUndefined();
  });

  test("delete removes the entry so the next read misses", () => {
    const clock = fakeClock();
    const cache = new TtlCache<string>(1_000, 10, clock.now);
    cache.set("k", "v");
    cache.delete("k");
    expect(cache.get("k")).toBeUndefined();
  });

  test("delete of a missing key is a harmless no-op", () => {
    const clock = fakeClock();
    const cache = new TtlCache<string>(1_000, 2, clock.now);
    cache.set("a", "1");
    cache.set("b", "2");
    cache.delete("missing");
    cache.set("c", "3");
    expect(cache.get("a")).toBeUndefined();
    expect(cache.get("b")).toBe("2");
    expect(cache.get("c")).toBe("3");
  });

  test("a re-set key after delete is fresh again", () => {
    const clock = fakeClock();
    const cache = new TtlCache<string>(1_000, 10, clock.now);
    cache.set("k", "old");
    clock.advance(900);
    cache.delete("k");
    cache.set("k", "new");
    clock.advance(900);
    expect(cache.get("k")).toBe("new");
  });
});
