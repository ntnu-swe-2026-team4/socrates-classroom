import { describe, expect, it } from "vitest";
import {
  blindLabelOf,
  blindPacketOf,
  meanOf,
  percentileOf,
  seededShuffle,
  summarizeEvalSamples,
  type EvalSample,
} from "../src/evals";

describe("seededShuffle", () => {
  it("is deterministic for a seed and complete as a permutation", () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    const first = seededShuffle(items, 42);
    const second = seededShuffle(items, 42);
    expect(first).toEqual(second);
    expect([...first].sort((a, b) => a - b)).toEqual(items);
    expect(items).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("differs across seeds and handles empty and singleton inputs", () => {
    const items = Array.from({ length: 12 }, (_, at) => at);
    const orders = new Set(Array.from({ length: 8 }, (_, seed) => JSON.stringify(seededShuffle(items, seed))));
    expect(orders.size).toBeGreaterThan(1);
    expect(seededShuffle([], 1)).toEqual([]);
    expect(seededShuffle([7], 1)).toEqual([7]);
  });
});

describe("meanOf and percentileOf", () => {
  it("meanOf averages and rejects empty input with null", () => {
    expect(meanOf([1, 2, 3, 4])).toBe(2.5);
    expect(meanOf([])).toBeNull();
  });

  it("percentileOf interpolates linearly and is safe at the edges", () => {
    expect(percentileOf([10, 20, 30, 40], 0.5)).toBe(25);
    expect(percentileOf([10, 20, 30, 40], 0)).toBe(10);
    expect(percentileOf([10, 20, 30, 40], 1)).toBe(40);
    expect(percentileOf([5], 0.95)).toBe(5);
    expect(percentileOf([], 0.5)).toBeNull();
    const twenty = Array.from({ length: 20 }, (_, at) => at + 1);
    expect(percentileOf(twenty, 0.95)).toBeCloseTo(19.05, 5);
  });
});

describe("summarizeEvalSamples", () => {
  it("summarizes scores, unavailable rate and latency percentiles", () => {
    const samples: EvalSample[] = [
      { latencyMs: 100, score: 4 },
      { latencyMs: 200, score: 2 },
      { latencyMs: 300, score: null },
      { latencyMs: 400, score: 3 },
    ];
    expect(summarizeEvalSamples(samples)).toEqual({
      n: 4,
      unavailable: 1,
      meanScore: 3,
      p50Ms: 250,
      p95Ms: 385,
    });
  });

  it("reports null meanScore when every sample is unavailable", () => {
    expect(summarizeEvalSamples([{ latencyMs: 50, score: null }])).toEqual({
      n: 1,
      unavailable: 1,
      meanScore: null,
      p50Ms: 50,
      p95Ms: 50,
    });
  });
});

describe("blindPacketOf", () => {
  const sources = [
    { caseId: "c1", response: "r1", variant: "a@low" },
    { caseId: "c1", response: "r2", variant: "a@high" },
    { caseId: "c1", response: "r3", variant: "b@low" },
    { caseId: "c2", response: "r4", variant: "a@low" },
  ];

  it("labels entries per case without exposing variants in the packet", () => {
    const packet = blindPacketOf(sources, 7);
    expect(packet.entries.map((entry) => entry.caseId)).toEqual(["c1", "c1", "c1", "c2"]);
    expect(packet.entries.filter((entry) => entry.caseId === "c1").map((entry) => entry.label)).toEqual([
      "A",
      "B",
      "C",
    ]);
    expect(packet.entries[3]?.label).toBe("A");
    expect(JSON.stringify(packet.entries)).not.toContain("variant");
  });

  it("assignments keep a complete bijection between labels and variants per case", () => {
    const packet = blindPacketOf(sources, 7);
    const first = packet.assignments.filter((assignment) => assignment.caseId === "c1").map((a) => a.variant);
    expect([...first].sort((a, b) => a.localeCompare(b))).toEqual(["a@high", "a@low", "b@low"]);
    expect(packet.assignments.filter((assignment) => assignment.caseId === "c2")).toEqual([
      { caseId: "c2", label: "A", variant: "a@low" },
    ]);
  });

  it("is reproducible per seed and shuffles differently across seeds", () => {
    expect(blindPacketOf(sources, 7)).toEqual(blindPacketOf(sources, 7));
    const orders = new Set(
      Array.from({ length: 6 }, (_, seed) => JSON.stringify(blindPacketOf(sources, seed).assignments)),
    );
    expect(orders.size).toBeGreaterThan(1);
  });

  it("handles empty input", () => {
    expect(blindPacketOf([], 3)).toEqual({ entries: [], assignments: [] });
  });
});

describe("blindLabelOf", () => {
  it("labels 0-25 with single letters and continues spreadsheet-style past Z", () => {
    expect(blindLabelOf(0)).toBe("A");
    expect(blindLabelOf(25)).toBe("Z");
    expect(blindLabelOf(26)).toBe("AA");
    expect(blindLabelOf(27)).toBe("AB");
    expect(blindLabelOf(51)).toBe("AZ");
    expect(blindLabelOf(52)).toBe("BA");
    expect(blindLabelOf(701)).toBe("ZZ");
    expect(blindLabelOf(702)).toBe("AAA");
  });

  it("labels every packet entry uniquely even past 26 variants", () => {
    const sources = Array.from({ length: 30 }, (_, index) => ({
      caseId: "c1",
      response: `r${index}`,
      variant: `v${index}`,
    }));
    const packet = blindPacketOf(sources, 11);
    const labels = packet.entries.map((entry) => entry.label);
    expect(new Set(labels).size).toBe(30);
    expect(labels.at(26)).toBe("AA");
    expect(labels.at(29)).toBe("AD");
    expect(labels.every((label) => /^[A-Z]+$/.test(label))).toBe(true);
  });

  it("handles empty input", () => {
    expect(blindPacketOf([], 3)).toEqual({ entries: [], assignments: [] });
  });
});
