import type { SocraticMode, StudentLive } from "@socrates/contract";
import { describe, expect, it } from "vitest";
import {
  BYOK_WARNING_RATIO,
  byokQuotaOf,
  byokQuotaRowOf,
  type ByokQuotaRow,
  liveAggregateOf,
  studentLiveStatusOf,
  type EventRow,
} from "../src/services/activity-live";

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

const NOW = 1_800_000_000_000;

function modeEventRow(entryId: number, mode: SocraticMode): EventRow {
  return {
    participant_id: "p1",
    entry_id: entryId,
    kind: "mode",
    role: null,
    emotion: null,
    violation_type: null,
    mode,
    occurred_at: NOW,
  };
}

function userRow(entryId: number): EventRow {
  return {
    participant_id: "p1",
    entry_id: entryId,
    kind: "message",
    role: "user",
    emotion: null,
    violation_type: null,
    mode: null,
    occurred_at: NOW,
  };
}

function concludedRow(entryId: number): EventRow {
  return {
    participant_id: "p1",
    entry_id: entryId,
    kind: "concluded",
    role: null,
    emotion: null,
    violation_type: null,
    mode: null,
    occurred_at: NOW,
  };
}

describe("liveAggregateOf mode derivation", () => {
  it("returns null mode before any mode event", () => {
    const aggregate = liveAggregateOf([]);
    expect(aggregate.mode).toBeNull();
  });

  it("derives the mode from the latest mode event by entry id", () => {
    const events = [
      modeEventRow(2, "probing"),
      userRow(3),
      modeEventRow(5, "challenging"),
      modeEventRow(9, "summarizing"),
    ];
    expect(liveAggregateOf(events).mode).toBe("summarizing");
  });

  it("keeps the earlier mode when later events carry no mode", () => {
    const events = [modeEventRow(2, "confirming"), concludedRow(8)];
    expect(liveAggregateOf(events).mode).toBe("confirming");
  });

  it("status stays derived from the same aggregates the roster uses", () => {
    expect(studentLiveStatusOf(0, null, null, NOW)).toBe("not_started");
    const aggregate = liveAggregateOf([modeEventRow(2, "thinking")]);
    expect(aggregate.rounds).toBe(0);
    const status = studentLiveStatusOf(aggregate.rounds, aggregate.lastActiveAt, aggregate.concludedAt, NOW);
    expect(status).toBe("not_started");
  });
});

describe("StudentLive shape", () => {
  it("carries mode alongside the existing fields", () => {
    const student: StudentLive = {
      id: "p1",
      name: "王小明",
      kind: "member",
      status: "active",
      rounds: 2,
      lastActiveAt: new Date(NOW).toISOString(),
      concludedAt: null,
      conclusionProposed: false,
      flags: null,
      tone: null,
      mode: "thinking",
    };
    expect(student.mode).toBe("thinking");
  });
});

describe("studentLiveStatusOf threshold configuration", () => {
  it("defaults to a five-minute idle threshold", () => {
    expect(studentLiveStatusOf(3, NOW - 4 * 60_000 - 59_999, null, NOW)).toBe("active");
    expect(studentLiveStatusOf(3, NOW - 5 * 60_000, null, NOW)).toBe("idle");
  });

  it("uses the activity's configured threshold in whole minutes", () => {
    expect(studentLiveStatusOf(3, NOW - 59_999, null, NOW, 1)).toBe("active");
    expect(studentLiveStatusOf(3, NOW - 60_000, null, NOW, 1)).toBe("idle");
    expect(studentLiveStatusOf(3, NOW - 30 * 60_000, null, NOW, 45)).toBe("active");
    expect(studentLiveStatusOf(3, NOW - 45 * 60_000, null, NOW, 45)).toBe("idle");
  });

  it("keeps concluded and unknown states ahead of the idle threshold", () => {
    expect(studentLiveStatusOf(3, NOW - 120 * 60_000, NOW - 60_000, NOW, 1)).toBe("concluded");
    expect(studentLiveStatusOf(0, null, null, NOW, 1)).toBe("not_started");
    expect(studentLiveStatusOf(3, null, null, NOW, 1)).toBe("unknown");
    expect(studentLiveStatusOf(null, null, null, NOW, 1)).toBe("unknown");
  });
});
