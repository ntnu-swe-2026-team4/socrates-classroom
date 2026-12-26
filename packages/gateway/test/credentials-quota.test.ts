import { describe, expect, it } from "vitest";
import { adminSpendOf, keyWithinQuota, legWithinSpendCap } from "../src/credentials";

describe("quota and spend-cap headroom predicates (#476)", () => {
  it("legWithinSpendCap refuses a leg once spend plus live reserve reaches the cap", () => {
    expect(legWithinSpendCap({ monthSpend: 0.03, reserve: 0.01, spendCapMonthly: 0.05 })).toBe(true);
    expect(legWithinSpendCap({ monthSpend: 0.05, reserve: 0, spendCapMonthly: 0.05 })).toBe(false);
    expect(legWithinSpendCap({ monthSpend: 0.04, reserve: 0.01, spendCapMonthly: 0.05 })).toBe(false);
    expect(legWithinSpendCap({ monthSpend: 9, reserve: 9, spendCapMonthly: null })).toBe(true);
  });

  it("keyWithinQuota refuses a key once spend plus live reserve reaches the quota", () => {
    expect(keyWithinQuota(0.4, 0.05, 0.5)).toBe(true);
    expect(keyWithinQuota(0.5, 0, 0.5)).toBe(false);
    expect(keyWithinQuota(0.45, 0.05, 0.5)).toBe(false);
    expect(keyWithinQuota(0.6, 0, 0.5)).toBe(false);
  });

  it("keyWithinQuota treats a missing, zero or negative quota as unlimited", () => {
    expect(keyWithinQuota(10, 0, null)).toBe(true);
    expect(keyWithinQuota(10, 0, 0)).toBe(true);
    expect(keyWithinQuota(10, 0, -1)).toBe(true);
  });

  it("adminSpendOf picks the settled spend bucket of the configured window", () => {
    const row = { admin_key_id: "ak_1", month_spend: 3, week_spend: 2, rolling_spend: 1 };
    expect(adminSpendOf(row, "monthly")).toBe(3);
    expect(adminSpendOf(row, "weekly")).toBe(2);
    expect(adminSpendOf(row, "rolling7d")).toBe(1);
    expect(adminSpendOf(undefined, "weekly")).toBe(0);
  });
});
