import { act, renderHook } from "@testing-library/react";
import type { LiveFlag, StudentLive } from "@socrates/contract";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { must } from "./helpers";
import {
  ACKNOWLEDGED_ACTIVITIES_KEPT,
  acknowledgedFlags,
  acknowledgeFlags,
  attentionOf,
  filterRoster,
  flagKey,
  forgetFlagAcknowledgements,
  rosterFlagsOf,
  sortRoster,
  statusFilterOf,
  unseenFlags,
  useAcknowledgedFlags,
  type AcknowledgedFlags,
} from "@/lib/liveRoster";

function student(
  id: string,
  status: StudentLive["status"],
  flags: LiveFlag[] | null = [],
  extra: Partial<StudentLive> = {},
): StudentLive {
  return {
    id,
    name: `Student ${id}`,
    kind: "member",
    status,
    rounds: status === "not_started" ? 0 : 3,
    lastActiveAt: null,
    concludedAt: null,
    conclusionProposed: false,
    flags,
    tone: null,
    ...extra,
  };
}

const none: AcknowledgedFlags = new Map();

function acknowledgedOf(students: readonly StudentLive[]): AcknowledgedFlags {
  return new Map(rosterFlagsOf(students).map((flag) => [flagKey(flag.studentId, flag.type), flag]));
}

function idsOf(acknowledged: AcknowledgedFlags): Record<string, string> {
  return Object.fromEntries([...acknowledged].map(([key, flag]) => [key, flag.id]));
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  localStorage.clear();
});

describe("flag identity", () => {
  test("each student and category has one flag slot, whatever its current id", () => {
    const flags = rosterFlagsOf([
      student("a", "active", [
        { id: "1", type: "math" },
        { id: "2", type: "coding" },
      ]),
      student("b", "idle", [{ id: "1", type: "math" }]),
      student("c", "unknown", null),
    ]);
    expect(flags).toEqual([
      { studentId: "a", id: "1", type: "math" },
      { studentId: "a", id: "2", type: "coding" },
      { studentId: "b", id: "1", type: "math" },
    ]);
    expect(new Set(flags.map((flag) => flagKey(flag.studentId, flag.type))).size).toBe(3);
  });

  test("keys cannot collide through ids that contain separators", () => {
    expect(flagKey("a\u0000b", "math")).not.toBe(flagKey("a", "math"));
    expect(flagKey('a","math', "coding")).not.toBe(flagKey("a", "math"));
  });
});

describe("unseen flags", () => {
  test("a flag is unseen until acknowledged, stays seen while its id holds, and is unseen again with a new id", () => {
    const first = [student("a", "active", [{ id: "1", type: "math" }])];
    expect([...unseenFlags(first, none)]).toEqual([flagKey("a", "math")]);
    const acknowledged = acknowledgedOf(first);
    expect(unseenFlags(first, acknowledged).size).toBe(0);
    const sameTurn = [student("a", "idle", [{ id: "1", type: "math" }])];
    expect(unseenFlags(sameTurn, acknowledged).size).toBe(0);
    const laterTurn = [student("a", "active", [{ id: "7", type: "math" }])];
    expect([...unseenFlags(laterTurn, acknowledged)]).toEqual([flagKey("a", "math")]);
    const widened = [
      student("a", "active", [
        { id: "1", type: "math" },
        { id: "8", type: "injection" },
      ]),
    ];
    expect([...unseenFlags(widened, acknowledged)]).toEqual([flagKey("a", "injection")]);
  });
});

describe("attention order", () => {
  test("unseen flags, then seen flags, then not started, idle, syncing, active and ended", () => {
    const roster = [
      student("ended", "concluded", [], { concludedAt: "2026-11-23T00:10:00.000Z" }),
      student("active", "active"),
      student("unknown", "unknown", null),
      student("idle", "idle"),
      student("silent", "not_started"),
      student("seen", "active", [{ id: "1", type: "coding" }]),
      student("fresh", "concluded", [{ id: "2", type: "other" }], { concludedAt: "2026-11-23T00:20:00.000Z" }),
    ];
    const unseen = new Set([flagKey("fresh", "other")]);
    expect(sortRoster(roster, unseen, "en").map(({ id }) => id)).toEqual([
      "fresh",
      "seen",
      "silent",
      "idle",
      "unknown",
      "active",
      "ended",
    ]);
    expect(attentionOf(must(roster[5], "seen"), unseen)).toBeLessThan(attentionOf(must(roster[4], "silent"), unseen));
  });

  test("acknowledging a flag keeps the student above unflagged students", () => {
    const roster = [student("silent", "not_started"), student("flagged", "active", [{ id: "1", type: "math" }])];
    const acknowledged = acknowledgedOf(roster);
    expect(sortRoster(roster, unseenFlags(roster, acknowledged), "en").map(({ id }) => id)).toEqual([
      "flagged",
      "silent",
    ]);
  });

  test("ties break by latest ending, then natural name order, then id", () => {
    const roster = [
      student("x", "active", [], { name: "Student 10" }),
      student("y", "active", [], { name: "Student 9" }),
      student("z", "active", [], { name: "Student 9" }),
      student("e1", "concluded", [], { concludedAt: "2026-11-23T00:10:00.000Z" }),
      student("e2", "concluded", [], { concludedAt: "2026-11-23T00:30:00.000Z" }),
    ];
    expect(sortRoster(roster, new Set(), "en").map(({ id }) => id)).toEqual(["y", "z", "x", "e2", "e1"]);
  });

  test("sorting leaves the snapshot untouched", () => {
    const roster = [student("b", "active"), student("a", "not_started")];
    sortRoster(roster, new Set(), "en");
    expect(roster.map(({ id }) => id)).toEqual(["b", "a"]);
  });
});

describe("roster filters", () => {
  const roster = [
    student("a", "active", [{ id: "1", type: "math" }], { name: "Ana López" }),
    student("b", "idle", [], { name: "ÁNGEL" }),
    student("c", "not_started", [], { name: "陳小明" }),
    student("d", "unknown", null, { name: "Dana" }),
  ];
  const ids = (filter: Parameters<typeof filterRoster>[1]) => filterRoster(roster, filter, "es").map(({ id }) => id);

  test("search matches any part of the name, ignoring case and surrounding spaces", () => {
    expect(ids({ search: "  lóp ", status: "all", flaggedOnly: false })).toEqual(["a"]);
    expect(ids({ search: "ángel", status: "all", flaggedOnly: false })).toEqual(["b"]);
    expect(ids({ search: "小明", status: "all", flaggedOnly: false })).toEqual(["c"]);
    expect(ids({ search: "", status: "all", flaggedOnly: false })).toEqual(["a", "b", "c", "d"]);
  });

  test("status and flagged-only narrow the roster and combine with search", () => {
    expect(ids({ search: "", status: "idle", flaggedOnly: false })).toEqual(["b"]);
    expect(ids({ search: "", status: "all", flaggedOnly: true })).toEqual(["a"]);
    expect(ids({ search: "a", status: "active", flaggedOnly: true })).toEqual(["a"]);
    expect(ids({ search: "dana", status: "all", flaggedOnly: true })).toEqual([]);
  });

  test("a status filter value outside the student status union falls back to all", () => {
    expect(statusFilterOf("idle")).toBe("idle");
    expect(statusFilterOf("concluded")).toBe("concluded");
    expect(statusFilterOf("all")).toBe("all");
    expect(statusFilterOf("flagged")).toBe("all");
  });
});

describe("acknowledgements", () => {
  const math = (id: string) => [student("a", "active", [{ id, type: "math" }])];
  const at = "2026-12-13T01:00:00.000Z";
  const stored = (activityId: string, flags: unknown, when: unknown = at) => ({ activityId, at: when, flags });

  test("acknowledged flag ids survive a reload and stay scoped to their activity", () => {
    acknowledgeFlags("act-1", math("4"), 1_000);
    acknowledgeFlags("act-1", [student("b", "idle", [{ id: "6", type: "coding" }])], 2_000);
    const reloaded: unknown = JSON.parse(localStorage.getItem("socrates_live_flag_acks") ?? "null");
    localStorage.clear();
    expect(acknowledgedFlags("act-1").size).toBe(0);
    localStorage.setItem("socrates_live_flag_acks", JSON.stringify(reloaded));
    expect(idsOf(acknowledgedFlags("act-1"))).toEqual({ [flagKey("a", "math")]: "4", [flagKey("b", "coding")]: "6" });
    expect(acknowledgedFlags("act-2").size).toBe(0);
  });

  test("acknowledging again moves a flag to its current id", () => {
    acknowledgeFlags("act-1", math("4"), 1_000);
    acknowledgeFlags("act-1", math("9"), 2_000);
    expect(idsOf(acknowledgedFlags("act-1"))).toEqual({ [flagKey("a", "math")]: "9" });
  });

  test("unreadable, foreign or malformed storage counts as nothing acknowledged", () => {
    localStorage.setItem("socrates_live_flag_acks", "{not json");
    expect(acknowledgedFlags("act-1").size).toBe(0);
    localStorage.setItem("socrates_live_flag_acks", JSON.stringify({ "act-1": [flagKey("a", "math")] }));
    expect(acknowledgedFlags("act-1").size).toBe(0);
    localStorage.setItem(
      "socrates_live_flag_acks",
      JSON.stringify([
        stored("act-1", [{ studentId: "a", type: "math", id: "1" }], 1_765_587_600_000),
        stored("act-2", [{ studentId: "a", type: "math", id: 1 }]),
        stored("act-3", [{ studentId: "a", type: "on_topic", id: "1" }]),
        { activityId: "act-4", at, keys: [flagKey("a", "math")] },
        stored("act-5", [{ studentId: "b", type: "coding", id: "3" }]),
        stored("act-6", [{ studentId: "a", type: "math", id: "1" }], "soon"),
        "junk",
        null,
      ]),
    );
    for (const activityId of ["act-1", "act-2", "act-3", "act-4", "act-6"]) {
      expect(acknowledgedFlags(activityId).size).toBe(0);
    }
    expect(idsOf(acknowledgedFlags("act-5"))).toEqual({ [flagKey("b", "coding")]: "3" });
    expect(() => acknowledgeFlags("act-1", math("2"), 6)).not.toThrow();
    expect(idsOf(acknowledgedFlags("act-1"))).toEqual({ [flagKey("a", "math")]: "2" });
  });

  test("only the most recently acknowledged activities are kept", () => {
    for (let index = 0; index <= ACKNOWLEDGED_ACTIVITIES_KEPT; index++) {
      acknowledgeFlags(`act-${index}`, math("1"), index);
    }
    expect(acknowledgedFlags("act-0").size).toBe(0);
    expect(acknowledgedFlags("act-1").size).toBe(1);
    expect(acknowledgedFlags(`act-${ACKNOWLEDGED_ACTIVITIES_KEPT}`).size).toBe(1);
  });

  test("the activity being acknowledged is kept even when the clock went backwards", () => {
    for (let index = 0; index < ACKNOWLEDGED_ACTIVITIES_KEPT; index++) {
      acknowledgeFlags(`act-${index}`, math("1"), 1_000 + index);
    }
    acknowledgeFlags("current", [student("b", "active", [{ id: "5", type: "coding" }])], 1);
    expect(idsOf(acknowledgedFlags("current"))).toEqual({ [flagKey("b", "coding")]: "5" });
    expect(acknowledgedFlags("act-0").size).toBe(0);
    expect(acknowledgedFlags("act-1").size).toBe(1);
    expect(acknowledgedFlags(`act-${ACKNOWLEDGED_ACTIVITIES_KEPT - 1}`).size).toBe(1);
  });

  test("forgetting clears every activity", () => {
    acknowledgeFlags("act-1", math("1"));
    forgetFlagAcknowledgements();
    expect(acknowledgedFlags("act-1").size).toBe(0);
    expect(localStorage.getItem("socrates_live_flag_acks")).toBeNull();
  });

  test("the hook follows acknowledgements made here and in another tab", () => {
    const { result } = renderHook(() => useAcknowledgedFlags("act-1"));
    expect(result.current.size).toBe(0);
    act(() => acknowledgeFlags("act-1", math("1")));
    expect(idsOf(result.current)).toEqual({ [flagKey("a", "math")]: "1" });
    const stable = result.current;
    act(() => acknowledgeFlags("act-2", math("1")));
    expect(result.current).toBe(stable);
    act(() => {
      localStorage.setItem(
        "socrates_live_flag_acks",
        JSON.stringify([
          stored("act-1", [
            { studentId: "a", type: "math", id: "3" },
            { studentId: "c", type: "other", id: "4" },
          ]),
        ]),
      );
      window.dispatchEvent(new StorageEvent("storage", { key: "socrates_live_flag_acks" }));
    });
    expect(idsOf(result.current)).toEqual({ [flagKey("a", "math")]: "3", [flagKey("c", "other")]: "4" });
  });
});
