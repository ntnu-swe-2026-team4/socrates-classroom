import { describe, expect, it } from "vitest";
import { liveAggregateOf } from "../src/services/activity-live";

type EventRow = Parameters<typeof liveAggregateOf>[0][number];

function user(entryId: number, turn: number): EventRow {
  return {
    participant_id: "p1",
    entry_id: entryId,
    kind: "message",
    turn,
    role: "user",
    emotion: null,
    violation_type: null,
    occurred_at: entryId * 1_000,
  };
}

function violation(entryId: number, turn: number, type: string): EventRow {
  return { ...user(entryId, turn), kind: "violation", role: null, violation_type: type };
}

describe("live flag id (#622)", () => {
  it("a second record of the same category in the same turn keeps the flag id", () => {
    const classifierFirst = [user(1, 1), violation(3, 1, "coding")];
    const withAgentDuplicate = [...classifierFirst, violation(5, 1, "coding")];
    expect(liveAggregateOf(classifierFirst).flags).toEqual([{ id: "3", type: "coding" }]);
    expect(liveAggregateOf(withAgentDuplicate).flags).toEqual([{ id: "3", type: "coding" }]);
  });

  it("the same category in a later turn gets a new flag id", () => {
    const first = [user(1, 1), violation(3, 1, "coding"), violation(4, 1, "coding")];
    const again = [...first, user(6, 2), violation(8, 2, "coding"), violation(9, 2, "coding")];
    expect(liveAggregateOf(first).flags).toEqual([{ id: "3", type: "coding" }]);
    expect(liveAggregateOf(again).flags).toEqual([{ id: "8", type: "coding" }]);
  });

  it("each category follows its own latest turn, whatever the row order", () => {
    const events = [
      violation(9, 3, "math"),
      user(6, 2),
      violation(4, 1, "coding"),
      user(1, 1),
      violation(10, 3, "math"),
      violation(7, 2, "coding"),
      user(8, 3),
      violation(3, 1, "math"),
    ];
    expect(liveAggregateOf(events).flags).toEqual([
      { id: "9", type: "math" },
      { id: "7", type: "coding" },
    ]);
    expect(liveAggregateOf([...events].reverse()).flags).toEqual([
      { id: "9", type: "math" },
      { id: "7", type: "coding" },
    ]);
  });

  it("records outside the live categories are ignored", () => {
    expect(liveAggregateOf([user(1, 1), violation(2, 1, "on_topic"), violation(3, 1, "unknown")]).flags).toEqual([]);
  });
});
