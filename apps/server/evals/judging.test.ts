import { blindPacketOf } from "@socrates/lib";
import { describe, expect, it } from "vitest";
import { runKeyOf, scoresOf, verdictPayloadOf, type JudgeVerdict } from "./judging";

interface FixtureRecord {
  readonly caseId: string;
  readonly variant: string;
  readonly repeat: number;
  readonly failure: string | null;
}

function recordOf(caseId: string, variant: string, repeat: number, failure: string | null = null): FixtureRecord {
  return { caseId, variant, repeat, failure };
}

describe("verdictPayloadOf", () => {
  it("accepts an integer 1-5 with a boolean unavailable flag", () => {
    expect(verdictPayloadOf({ score: 3, unavailable: false, notes: "ok" })).toEqual({
      score: 3,
      unavailable: false,
      notes: "ok",
    });
    expect(verdictPayloadOf({ score: 1, unavailable: true })).toEqual({ score: 1, unavailable: true, notes: "" });
  });

  it.each([
    { score: 0, unavailable: false },
    { score: 6, unavailable: false },
    { score: 2.5, unavailable: false },
    { score: "3", unavailable: false },
    { score: Number.NaN, unavailable: false },
    { unavailable: false },
    { score: 3, unavailable: "yes" },
    { score: 3 },
  ])("rejects %j", (payload) => {
    expect(verdictPayloadOf(payload)).toBeNull();
  });

  it("rejects non-object input and keeps a non-string notes out", () => {
    expect(verdictPayloadOf(null)).toBeNull();
    expect(verdictPayloadOf("3")).toBeNull();
    expect(verdictPayloadOf(42)).toBeNull();
    expect(verdictPayloadOf({ score: 4, unavailable: false, notes: 7 })).toEqual({
      score: 4,
      unavailable: false,
      notes: "",
    });
  });
});

describe("scoresOf", () => {
  const verdicts: JudgeVerdict[] = [
    { caseId: "c1", label: "A", score: 4, unavailable: false, notes: "" },
    { caseId: "c1", label: "B", score: 2, unavailable: false, notes: "" },
    { caseId: "c1", label: "C", score: 1, unavailable: true, notes: "fabricated" },
    { caseId: "c2", label: "A", score: 5, unavailable: false, notes: "" },
  ];

  it("attaches each judged score to the exact run behind the blind label", () => {
    const records = [
      recordOf("c1", "glm@low", 1),
      recordOf("c1", "glm@high", 1),
      recordOf("c1", "glm@low", 2),
      recordOf("c2", "glm@low", 1),
    ];
    const sources = records.map((record) => ({
      caseId: record.caseId,
      response: `out-${record.variant}-${record.repeat}`,
      variant: { variant: record.variant, repeat: record.repeat },
    }));
    const packet = blindPacketOf(sources, 5);
    const assignments = new Map(
      packet.assignments.map((assignment) => [
        runKeyOf(assignment.caseId, assignment.variant.variant, assignment.variant.repeat),
        assignment.label,
      ]),
    );
    const labelByResponse = new Map(packet.entries.map((entry) => [entry.response, entry.label]));
    const expected = records.map((record) => {
      const label = must(labelByResponse.get(`out-${record.variant}-${record.repeat}`));
      const verdict = must(
        verdicts.find((candidate) => candidate.caseId === record.caseId && candidate.label === label),
      );
      return verdict.unavailable ? null : verdict.score;
    });
    const scored = scoresOf(records, assignments, verdicts);
    expect(scored.map((row) => row.score)).toEqual(expected);
  });

  it("scores failed runs null even when a verdict exists for their label", () => {
    const records = [recordOf("c1", "glm@low", 1, "stream_error")];
    const packet = blindPacketOf(
      [{ caseId: "c1", response: "ignored", variant: { variant: "glm@low", repeat: 1 } }],
      9,
    );
    const assignments = new Map(
      packet.assignments.map((a) => [runKeyOf(a.caseId, a.variant.variant, a.variant.repeat), a.label]),
    );
    const label = must(packet.entries.at(0)?.label);
    const scored = scoresOf(records, assignments, [{ caseId: "c1", label, score: 5, unavailable: false, notes: "" }]);
    expect(scored[0]?.score).toBeNull();
  });

  it("scores runs without a verdict or with an unavailable verdict null", () => {
    const records = [recordOf("c1", "glm@low", 1), recordOf("c1", "glm@high", 1)];
    const packet = blindPacketOf(
      [
        { caseId: "c1", response: "r1", variant: { variant: "glm@low", repeat: 1 } },
        { caseId: "c1", response: "r2", variant: { variant: "glm@high", repeat: 1 } },
      ],
      3,
    );
    const assignments = new Map(
      packet.assignments.map((a) => [runKeyOf(a.caseId, a.variant.variant, a.variant.repeat), a.label]),
    );
    const scored = scoresOf(records, assignments, []);
    for (const row of scored) {
      expect(row.score).toBeNull();
    }
  });
});

function must<T>(value: T | undefined | null): T {
  if (value === undefined || value === null) throw new Error("fixture missing");
  return value;
}
