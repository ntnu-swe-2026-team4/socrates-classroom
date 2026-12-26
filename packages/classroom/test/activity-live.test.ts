import { describe, expect, it } from "vitest";
import { BYOK_WARNING_RATIO, byokQuotaOf, byokQuotaRowOf, type ByokQuotaRow } from "../src/services/activity-live";

const row = (provider: string, monthlyQuotaUsd: number | null, monthSpend: number): ByokQuotaRow => ({
  provider,
  monthlyQuotaUsd,
  monthSpend,
});

describe("byokQuotaOf", () => {
  it("reports unused when the teacher has no enabled key", () => {
    expect(byokQuotaOf([])).toEqual({ kind: "unused" });
  });

  it("reports ok when keys exist without quota signals", () => {
    expect(byokQuotaOf([row("glm", null, 50), row("openrouter", 0, 100)])).toEqual({ kind: "ok" });
    expect(byokQuotaOf([row("glm", 100, 10)])).toEqual({ kind: "ok" });
    expect(byokQuotaOf([row("glm", 100, 79.99)])).toEqual({ kind: "ok" });
  });

  it("warns at 80% of the monthly quota and names only the warned providers", () => {
    expect(BYOK_WARNING_RATIO).toBe(0.8);
    expect(byokQuotaOf([row("glm", 100, 80), row("openrouter", 100, 10)])).toEqual({
      kind: "warning",
      providers: ["glm"],
    });
    expect(byokQuotaOf([row("glm", 100, 99.99)])).toEqual({ kind: "warning", providers: ["glm"] });
    expect(byokQuotaOf([row("glm", 100, 100)])).toEqual({ kind: "exhausted", providers: ["glm"] });
  });

  it("exhaustion wins over warning and lists every over-quota provider", () => {
    expect(byokQuotaOf([row("openrouter", 100, 100.5), row("glm", 100, 85), row("workers-ai", 100, 10)])).toEqual({
      kind: "exhausted",
      providers: ["openrouter"],
    });
    expect(byokQuotaOf([row("openrouter", 100, 100), row("glm", 100, 99)])).toEqual({
      kind: "exhausted",
      providers: ["openrouter"],
    });
  });

  it("sorts providers deterministically", () => {
    expect(byokQuotaOf([row("zai", 10, 9.5), row("anthropic", 10, 9.5), row("openrouter", 10, 9.5)])).toEqual({
      kind: "warning",
      providers: ["anthropic", "openrouter", "zai"],
    });
    expect(byokQuotaOf([row("anthropic", 10, 10), row("openrouter", 10, 9.5), row("zai", 10, 10)])).toEqual({
      kind: "exhausted",
      providers: ["anthropic", "zai"],
    });
  });
});

describe("byokQuotaRowOf", () => {
  const spend = {
    provider_id: "glm",
    monthly_quota_usd: 100,
    month_spend: 10,
    week_spend: 20,
    rolling_spend: 30,
  };

  it("selects spend from the key's configured quota window", () => {
    expect(byokQuotaRowOf({ ...spend, quota_window: "monthly" })).toEqual(row("glm", 100, 10));
    expect(byokQuotaRowOf({ ...spend, quota_window: "weekly" })).toEqual(row("glm", 100, 20));
    expect(byokQuotaRowOf({ ...spend, quota_window: "rolling7d" })).toEqual(row("glm", 100, 30));
    expect(byokQuotaRowOf({ ...spend, quota_window: "unknown" })).toEqual(row("glm", 100, 10));
  });
});
