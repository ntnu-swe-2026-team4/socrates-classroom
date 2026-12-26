import type { SocraticMode, StudentLive } from "@socrates/contract";
import { describe, expect, it } from "vitest";
import { liveAggregateOf, studentLiveStatusOf, type EventRow } from "../src/services/activity-live";

const NOW = 1_800_000_000_000;

function modeEventRow(entryId: number, mode: SocraticMode): EventRow {
  return {
    participant_id: "p1",
    entry_id: entryId,
    turn: 1,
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
    turn: 1,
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
    turn: 1,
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

  it("ignores malformed declarations and chooses the latest valid id despite clock skew", () => {
    const events: EventRow[] = [
      modeEventRow(4, "lookup"),
      { ...modeEventRow(2, "thinking"), occurred_at: NOW + 1_000 },
      { ...modeEventRow(5, "probing"), mode: "unknown" },
      { ...modeEventRow(6, "thinking"), mode: null },
      { ...userRow(7), mode: "confirming" },
    ];
    expect(liveAggregateOf(events)).toMatchObject({ mode: "lookup", rounds: 1, lastActiveAt: NOW });
    expect(liveAggregateOf(events.slice(2)).mode).toBeNull();
  });

  it("clears the previous turn's mode until the new user turn has a declaration, regardless of row order", () => {
    const previous = [userRow(1), modeEventRow(2, "probing")];
    const next = { ...userRow(3), turn: 2 };
    const invalid = { ...modeEventRow(4, "thinking"), turn: 2, mode: "invalid" };
    const current = { ...modeEventRow(5, "lookup"), turn: 2 };
    expect(liveAggregateOf([...previous, next, invalid]).mode).toBeNull();
    expect(liveAggregateOf([next, ...previous]).mode).toBeNull();
    expect(liveAggregateOf([current, next, ...previous]).mode).toBe("lookup");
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
