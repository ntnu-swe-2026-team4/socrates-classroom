import { describe, expect, it } from "vitest";
import { GatewayLedger, RPM_WINDOW_MS } from "../src/gateway/ledger";

const key = (over: Partial<{ provider: string; model: string; credential: string }> = {}) => ({
  provider: "openrouter",
  model: "glm-4.6",
  credential: "admin:ak_1",
  ...over,
});

const candidate = (
  over: Partial<{
    key: ReturnType<typeof key>;
    maxConcurrency: number;
    rpmLimit: number | null;
    estimatedCostUsd: number;
    keyHeadroomUsd: number | null;
    legHeadroomUsd: number | null;
  }> = {},
) => ({
  key: key(),
  maxConcurrency: 4,
  rpmLimit: null,
  estimatedCostUsd: 0,
  ...over,
});

describe("GatewayLedger per-leg RPM cap (#476)", () => {
  it("allows up to rpmLimit reserves inside the rolling minute and refuses the next one", () => {
    const ledger = new GatewayLedger();
    const k = key();
    const now = 1_000_000;
    for (let i = 0; i < 3; i += 1) {
      expect(ledger.hasRoom(candidate({ key: k, rpmLimit: 3 }), k, now)).toBe(true);
      ledger.begin(k, now);
    }
    expect(ledger.hasRoom(candidate({ key: k, rpmLimit: 3 }), k, now)).toBe(false);
  });

  it("is a rolling window: entries slide out after RPM_WINDOW_MS and room returns", () => {
    const ledger = new GatewayLedger();
    const k = key();
    const start = 1_000_000;
    for (let i = 0; i < 3; i += 1) ledger.begin(k, start + i);
    expect(ledger.hasRoom(candidate({ key: k, rpmLimit: 3 }), k, start + RPM_WINDOW_MS - 1)).toBe(false);
    expect(ledger.hasRoom(candidate({ key: k, rpmLimit: 3 }), k, start + RPM_WINDOW_MS)).toBe(true);
  });

  it("counts per leg, not per provider or per credential", () => {
    const ledger = new GatewayLedger();
    const now = 5_000_000;
    const legA = key({ model: "glm-4.6" });
    const legB = key({ model: "glm-5.3" });
    for (let i = 0; i < 2; i += 1) ledger.begin(legA, now);
    expect(ledger.hasRoom(candidate({ key: legA, rpmLimit: 2 }), legA, now)).toBe(false);
    expect(ledger.hasRoom(candidate({ key: legA, rpmLimit: 2 }), legB, now)).toBe(true);
    expect(
      ledger.hasRoom(candidate({ key: legA, rpmLimit: 2 }), key({ model: "glm-4.6", credential: "admin:ak_2" }), now),
    ).toBe(true);
  });

  it("headroom gates reserve admission on the live reserve, not on the new estimate", () => {
    const ledger = new GatewayLedger();
    const k = key();
    const cand = candidate({ key: k, estimatedCostUsd: 0.25 });
    expect(ledger.hasRoom({ ...cand, keyHeadroomUsd: 0.5 }, k)).toBe(true);
    ledger.reserveCost(k, 0.25);
    expect(ledger.hasRoom({ ...cand, keyHeadroomUsd: 0.5 }, k)).toBe(true);
    ledger.reserveCost(k, 0.25);
    expect(ledger.hasRoom({ ...cand, keyHeadroomUsd: 0.5 }, k)).toBe(false);
    expect(ledger.hasRoom({ ...cand, legHeadroomUsd: 0.5 }, k)).toBe(false);
    ledger.releaseCost(k, 0.25);
    expect(ledger.hasRoom({ ...cand, legHeadroomUsd: 0.25 }, k)).toBe(false);
    expect(ledger.hasRoom({ ...cand, legHeadroomUsd: 0.5 }, k)).toBe(true);
  });

  it("an estimate larger than the remaining headroom still admits once and recovers when the reserve returns", () => {
    const ledger = new GatewayLedger();
    const k = key();
    const cand = candidate({ key: k, estimatedCostUsd: 0.25 });
    expect(ledger.hasRoom({ ...cand, keyHeadroomUsd: 0.1, legHeadroomUsd: 0.1 }, k)).toBe(true);
    ledger.reserveCost(k, 0.25);
    expect(ledger.hasRoom({ ...cand, keyHeadroomUsd: 0.1, legHeadroomUsd: 0.1 }, k)).toBe(false);
    ledger.releaseCost(k, 0.25);
    expect(ledger.hasRoom({ ...cand, keyHeadroomUsd: 0.1, legHeadroomUsd: 0.1 }, k)).toBe(true);
    expect(ledger.hasRoom({ ...cand, keyHeadroomUsd: 0, legHeadroomUsd: 0 }, k)).toBe(false);
  });

  it("rpmLimit null keeps the pre-#476 unlimited behavior", () => {
    const ledger = new GatewayLedger();
    const k = key();
    for (let i = 0; i < 50; i += 1) {
      expect(ledger.hasRoom(candidate({ key: k, maxConcurrency: 100 }), k, 7_000_000)).toBe(true);
      ledger.begin(k, 7_000_000);
    }
  });

  it("settle keeps rpm accounting independent of the concurrency counters (end frees concurrency, not the minute)", () => {
    const ledger = new GatewayLedger();
    const k = key();
    const now = 9_000_000;
    ledger.begin(k, now);
    ledger.settle(k, "ok");
    expect(ledger.inFlight(k)).toBe(0);
    expect(ledger.hasRoom(candidate({ key: k, rpmLimit: 1 }), k, now)).toBe(false);
    expect(ledger.hasRoom(candidate({ key: k, rpmLimit: 1 }), k, now + RPM_WINDOW_MS)).toBe(true);
  });
});

describe("GatewayLedger in-flight cost reserves (#476)", () => {
  it("reserveCost accumulates per leg and reserveReport groups by leg under the credential", () => {
    const ledger = new GatewayLedger();
    const legA = key({ model: "glm-4.6" });
    const legB = key({ model: "glm-5.3" });
    ledger.reserveCost(legA, 0.1);
    ledger.reserveCost(legA, 0.05);
    ledger.reserveCost(legB, 0.2);
    ledger.reserveCost(key({ model: "glm-4.6", credential: "teacher:u1" }), 0.5);
    expect(ledger.reserveReport("admin:ak_1")["openrouter|glm-4.6"]).toBeCloseTo(0.15);
    expect(ledger.reserveReport("admin:ak_1")["openrouter|glm-5.3"]).toBeCloseTo(0.2);
    expect(ledger.reserveOf(legA)).toBeCloseTo(0.15);
  });

  it("releaseCost subtracts and clamps at zero; a fully released leg disappears from the report", () => {
    const ledger = new GatewayLedger();
    const k = key();
    ledger.reserveCost(k, 0.3);
    ledger.releaseCost(k, 0.2);
    expect(ledger.reserveReport("admin:ak_1")["openrouter|glm-4.6"]).toBeCloseTo(0.1);
    ledger.releaseCost(k, 0.5);
    expect(ledger.reserveReport("admin:ak_1")).toEqual({});
    ledger.releaseCost(k, 0.5);
    expect(ledger.reserveOf(k)).toBe(0);
  });

  it("releasing reserves in a different order leaves no floating-point phantom reserve", () => {
    const ledger = new GatewayLedger();
    const k = key();
    ledger.reserveCost(k, 0.1);
    ledger.reserveCost(k, 0.2);
    ledger.releaseCost(k, 0.2);
    ledger.releaseCost(k, 0.1);
    expect(ledger.reserveReport("admin:ak_1")).toEqual({});
    expect(ledger.reserveOf(k)).toBe(0);
  });

  it("zero and negative estimates are ignored entirely", () => {
    const ledger = new GatewayLedger();
    const k = key();
    ledger.reserveCost(k, 0);
    ledger.reserveCost(k, -1);
    expect(ledger.reserveReport("admin:ak_1")).toEqual({});
  });

  it("reserves are keyed per credential: one credential's spend never masks another's", () => {
    const ledger = new GatewayLedger();
    ledger.reserveCost(key({ credential: "admin:ak_1" }), 0.4);
    ledger.reserveCost(key({ credential: "admin:ak_2" }), 9);
    expect(ledger.reserveReport("admin:ak_1")["openrouter|glm-4.6"]).toBeCloseTo(0.4);
    expect(ledger.reserveReport("admin:ak_2")["openrouter|glm-4.6"]).toBe(9);
    expect(ledger.reserveReport("teacher:u1")).toEqual({});
  });

  it("pipe-bearing model ids round-trip consistently between reserveCost and reserveReport", () => {
    const ledger = new GatewayLedger();
    const k = key({ model: "m|with-pipe" });
    ledger.reserveCost(k, 0.25);
    expect(ledger.reserveOf(k)).toBeCloseTo(0.25);
    expect(ledger.reserveReport("admin:ak_1")[`${k.provider}|${k.model}`]).toBeCloseTo(0.25);
    ledger.releaseCost(k, 0.25);
    expect(ledger.reserveReport("admin:ak_1")).toEqual({});
  });
});
