import { describe, expect, it } from "vitest";
import { BYOK_WARNING_RATIO, byokQuotaOf, type ByokQuotaRow } from "../src/services/activity-live";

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
    expect(byokQuotaOf([row("glm", 100, 100 * (BYOK_WARNING_RATIO - 0.001))])).toEqual({ kind: "ok" });
  });

  it("warns at the warning ratio and names only the warned providers", () => {
    expect(byokQuotaOf([row("glm", 100, 100 * BYOK_WARNING_RATIO), row("openrouter", 100, 10)])).toEqual({
      kind: "warning",
      providers: ["glm"],
    });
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
