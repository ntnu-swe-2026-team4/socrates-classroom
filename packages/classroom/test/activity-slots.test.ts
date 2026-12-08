import { describe, expect, it } from "vitest";
import { prepare } from "@socrates/lib";
import { slotInsertStatement, slotNames } from "../src/services/activity-slots";

describe("slotNames", () => {
  it("numbers new slots after the ones already taken", () => {
    expect(slotNames("測試", 2, new Set(["測試 1", "測試 2"]), 3)).toEqual(["測試 3", "測試 4", "測試 5"]);
  });

  it("skips display names already used in the activity", () => {
    expect(slotNames("Test", 0, new Set(["Test 2", "Test 3"]), 3)).toEqual(["Test 1", "Test 4", "Test 5"]);
  });

  it("returns no names when none are requested", () => {
    expect(slotNames("Test", 0, new Set(), 0)).toEqual([]);
  });
});

describe("slotInsertStatement", () => {
  const input = {
    activityId: "a_1",
    userId: "u_1",
    ids: ["p_a", "p_b"],
    names: ["Test 1", "Test 2"],
    taken: 4,
    at: "2026-12-08T00:00:00.000Z",
  };

  it("inserts every slot in one statement guarded by the exact snapshot count", () => {
    const { sql, params } = slotInsertStatement(input);
    expect(sql.match(/INSERT INTO/g)).toHaveLength(1);
    expect(sql).toMatch(/kind = 'teacher'\) = \$taken$/);
    expect(params).toMatchObject({ aid: "a_1", uid: "u_1", taken: 4, pid0: "p_a", name0: "Test 1", pid1: "p_b" });
    expect(prepare(sql, params).values).toEqual([
      "a_1",
      "u_1",
      "2026-12-08T00:00:00.000Z",
      "2026-12-08T00:00:00.000Z",
      "p_a",
      "Test 1",
      "p_b",
      "Test 2",
      "a_1",
      4,
    ]);
  });

  it("rejects mismatched or empty id and name lists", () => {
    expect(() => slotInsertStatement({ ...input, names: ["Test 1"] })).toThrow();
    expect(() => slotInsertStatement({ ...input, ids: [], names: [] })).toThrow();
  });
});
