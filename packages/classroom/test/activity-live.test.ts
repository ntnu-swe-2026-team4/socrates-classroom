import { DEFAULT_INITIAL_MODE, type SocraticMode, type StudentLive } from "@socrates/contract";
import type { LiveSnapshot } from "../src/services/activity-live";
import { describe, expect, it } from "vitest";
import {
  activitySelfStatusOf,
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

describe("liveAggregateOf flags", () => {
  const violation = (entryId: number, violation_type: string): EventRow => ({
    participant_id: "p1",
    entry_id: entryId,
    kind: "violation",
    role: null,
    emotion: null,
    violation_type,
    mode: null,
    occurred_at: entryId * 100,
  });

  it("keeps the latest flag per canonical category", () => {
    const aggregate = liveAggregateOf([
      violation(4, "profanity"),
      violation(5, "profanity"),
      violation(6, "harassment_hate"),
    ]);
    expect(aggregate.flags).toEqual([
      { id: "5", type: "profanity" },
      { id: "6", type: "harassment_hate" },
    ]);
  });

  it("upcasts legacy math/coding/other labels to off_topic", () => {
    const aggregate = liveAggregateOf([violation(4, "math"), violation(5, "coding"), violation(6, "other")]);
    expect(aggregate.flags).toEqual([{ id: "6", type: "off_topic" }]);
  });
});

describe("liveAggregateOf mode derivation", () => {
  it("returns null mode before any mode event or turn", () => {
    const aggregate = liveAggregateOf([]);
    expect(aggregate.mode).toBeNull();
    expect(DEFAULT_INITIAL_MODE).toBe("probing");
  });

  it("projects the default probing mode once a student has started a turn without declaring a mode", () => {
    expect(liveAggregateOf([userRow(1)]).mode).toBe("probing");
    expect(liveAggregateOf([userRow(1), modeEventRow(2, "challenging")]).mode).toBe("challenging");
  });

  it("keeps mode null for silent students who have no turns or declaration", () => {
    const emotionOnly: EventRow = {
      participant_id: "p1",
      entry_id: 1,
      kind: "emotion",
      role: null,
      emotion: "neutral",
      violation_type: null,
      mode: null,
      occurred_at: NOW,
    };
    expect(liveAggregateOf([emotionOnly]).mode).toBeNull();
    expect(liveAggregateOf([concludedRow(1)]).mode).toBeNull();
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
    expect(studentLiveStatusOf(0, null, null, NOW, 5)).toBe("not_started");
    const aggregate = liveAggregateOf([modeEventRow(2, "thinking")]);
    expect(aggregate.rounds).toBe(0);
    const status = studentLiveStatusOf(aggregate.rounds, aggregate.lastActiveAt, aggregate.concludedAt, NOW, 5);
    expect(status).toBe("not_started");
  });
});

describe("studentLiveStatusOf idle threshold", () => {
  it("classifies active and idle at the activity's configured minute boundary", () => {
    expect(studentLiveStatusOf(3, NOW - 299_999, null, NOW, 5)).toBe("active");
    expect(studentLiveStatusOf(3, NOW - 300_000, null, NOW, 5)).toBe("idle");
    expect(studentLiveStatusOf(3, NOW - 119_999, null, NOW, 2)).toBe("active");
    expect(studentLiveStatusOf(3, NOW - 120_000, null, NOW, 2)).toBe("idle");
    expect(studentLiveStatusOf(3, NOW - 7_199_999, null, NOW, 120)).toBe("active");
    expect(studentLiveStatusOf(3, NOW - 7_200_000, null, NOW, 120)).toBe("idle");
  });

  it("keeps concluded and unknown states ahead of the idle threshold", () => {
    expect(studentLiveStatusOf(3, NOW - 10_000_000, NOW - 1_000, NOW, 1)).toBe("concluded");
    expect(studentLiveStatusOf(3, null, null, NOW, 120)).toBe("unknown");
    expect(studentLiveStatusOf(null, NOW, null, NOW, 120)).toBe("unknown");
  });
});

function snapshotOf(
  student: Partial<StudentLive>,
  options: { idleTimeoutMinutes?: number; finishedAt?: string } = {},
): LiveSnapshot {
  const students: StudentLive[] = [
    {
      id: "p1",
      name: "王小明",
      kind: "member",
      status: "active",
      rounds: 1,
      lastActiveAt: new Date(NOW).toISOString(),
      concludedAt: null,
      conclusionProposed: false,
      flags: null,
      tone: null,
      mode: "probing",
      ...student,
    },
  ];
  const idleTimeoutMinutes = options.idleTimeoutMinutes ?? 5;
  const asOf = new Date(NOW).toISOString();
  return options.finishedAt === undefined
    ? {
        live: { activityId: "a1", idleTimeoutMinutes, asOf, status: "active", finishedAt: null, students },
        reproject: [],
      }
    : {
        live: {
          activityId: "a1",
          idleTimeoutMinutes,
          asOf,
          status: "finished",
          finishedAt: options.finishedAt,
          students,
        },
        reproject: [],
      };
}

describe("activitySelfStatusOf", () => {
  it("projects only the calling participant with the activity's idle threshold and finish time", () => {
    const snapshot = snapshotOf(
      {
        status: "idle",
        conclusionProposed: true,
        rounds: 3,
        lastActiveAt: "2026-01-01T00:00:00.000Z",
      },
      { idleTimeoutMinutes: 12, finishedAt: "2026-01-01T01:00:00.000Z" },
    );
    expect(activitySelfStatusOf(snapshot, "p1")).toEqual({
      participantId: "p1",
      status: "idle",
      conclusionProposed: true,
      rounds: 3,
      lastActiveAt: "2026-01-01T00:00:00.000Z",
      concludedAt: null,
      idleTimeoutMinutes: 12,
      finishedAt: "2026-01-01T01:00:00.000Z",
    });
    expect(activitySelfStatusOf(snapshot, "p_other")).toBeNull();
  });

  it("reports an active activity with a null finish time", () => {
    const snapshot = snapshotOf({ status: "not_started", rounds: 0, lastActiveAt: null, mode: null });
    expect(activitySelfStatusOf(snapshot, "p1")).toEqual({
      participantId: "p1",
      status: "not_started",
      conclusionProposed: false,
      rounds: 0,
      lastActiveAt: null,
      concludedAt: null,
      idleTimeoutMinutes: 5,
      finishedAt: null,
    });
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
