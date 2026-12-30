import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  StoredAdminJsonCodec,
  StoredSoloReportCodec,
  StoredStudentReportsCodec,
  StoredTeacherReportCodec,
  StoredTopicGenerationPayloadCodec,
  StoredTopicGenerationResultCodec,
} from "../src/stored";

function decode<T>(codec: z.ZodCodec<z.ZodType, z.ZodType<T>>, raw: unknown): T {
  const parsed = codec.safeParse(raw);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "decode failed");
  return parsed.data;
}

function encode<T>(codec: z.ZodCodec<z.ZodType, z.ZodType<T>>, value: T): unknown {
  return z.encode(codec, value);
}

function expectReject(codec: z.ZodCodec<z.ZodType, z.ZodType>, raw: unknown) {
  let rejected = false;
  try {
    rejected = !codec.safeParse(raw).success;
  } catch {
    rejected = true;
  }
  expect(rejected).toBe(true);
}

const validEntry = {
  participantName: "學生1",
  pseudonym: "學生1",
  analysis: null,
  indicators: null,
  engagement: null,
  violations: [],
  positions: [],
};

describe("StoredSoloReportCodec", () => {
  const draft = {
    sufficient: true as const,
    question: "該不該講",
    settledTurn: 1,
    framing: null,
    journey: [],
    reasons: [],
    openQuestions: [],
  };

  it("round-trips the first batch and the insufficient report", () => {
    for (const report of [draft, { sufficient: false as const }]) {
      const stored = encode(StoredSoloReportCodec, report);
      expect(stored).toEqual({ v: 1, data: report });
      expect(decode(StoredSoloReportCodec, JSON.parse(JSON.stringify(stored)))).toEqual(report);
    }
  });

  it("upcasts a legacy v0 bare-JSON row to the latest shape", () => {
    expect(decode(StoredSoloReportCodec, draft)).toEqual(draft);
  });

  it("rejects unknown envelope versions and corrupted payloads", () => {
    expectReject(StoredSoloReportCodec, { v: 2, data: draft });
    expectReject(StoredSoloReportCodec, { v: 1, data: { ...draft, question: 3 } });
    expectReject(StoredSoloReportCodec, { ...draft, question: 3 });
  });
});

describe("StoredTeacherReportCodec", () => {
  const axis = {
    name: "契約與人情",
    low: "契約至上",
    high: "人情優先",
    positions: [{ id: "學生1", turns: [1], view: "先守約", end: "low" as const, at: 30 }],
    why: "班級主要分歧",
  };

  it("round-trips decode(encode(x)) == x with emergent axes", () => {
    const report = {
      topicTitle: "電車難題",
      classReport: {
        students: [{ id: "學生1", summary: [{ step: "守約→會拉", turns: [1] }] }],
        unstated: [],
        axes: [axis],
        emergentAxes: [{ ...axis, name: "生命權重", low: "個人", high: "群體" }],
        overview: ["主要分歧在契約與人情"],
      },
    };
    const stored = encode(StoredTeacherReportCodec, report);
    expect(stored).toEqual({ v: 2, data: report });
    expect(decode(StoredTeacherReportCodec, JSON.parse(JSON.stringify(stored)))).toEqual(report);
  });

  it("upcasts a legacy v0 bare-JSON row to the latest shape", () => {
    const legacy = { topicTitle: "電車難題", classReport: null };
    expect(decode(StoredTeacherReportCodec, legacy)).toEqual(legacy);
  });

  it("upcasts a v1 envelope by preserving preset axes and adding an empty emergent axes list", () => {
    const v1 = {
      topicTitle: "電車難題",
      classReport: {
        students: [{ id: "學生1", summary: [{ step: "守約→會拉", turns: [1] }] }],
        unstated: [],
        axes: [axis],
        overview: ["主要分歧在契約與人情"],
      },
    };
    expect(decode(StoredTeacherReportCodec, { v: 1, data: v1 })).toEqual({
      ...v1,
      classReport: { ...v1.classReport, emergentAxes: [] },
    });
    expect(decode(StoredTeacherReportCodec, v1)).toEqual({
      ...v1,
      classReport: { ...v1.classReport, emergentAxes: [] },
    });
  });

  it("rejects unknown envelope versions and corrupted payloads", () => {
    expectReject(StoredTeacherReportCodec, { v: 999, data: { topicTitle: "t", classReport: null } });
    expectReject(StoredTeacherReportCodec, { v: 3, data: { topicTitle: "t", classReport: null } });
    expectReject(StoredTeacherReportCodec, { v: 1, data: { topicTitle: 3, classReport: null } });
    expectReject(StoredTeacherReportCodec, { topicTitle: 3, classReport: null });
    expectReject(StoredTeacherReportCodec, "not json at all");
    expectReject(StoredTeacherReportCodec, null);
  });
});

describe("StoredStudentReportsCodec", () => {
  it("round-trips decode(encode(x)) == x", () => {
    const reports = { p_1: validEntry, p_2: { ...validEntry, pseudonym: "學生2" } };
    const stored = encode(StoredStudentReportsCodec, reports);
    expect(stored).toEqual({ v: 1, data: reports });
    expect(decode(StoredStudentReportsCodec, JSON.parse(JSON.stringify(stored)))).toEqual(reports);
  });

  it("upcasts a legacy v0 entry missing participantName, indicators, engagement, and positions", () => {
    const legacy = { p_1: { pseudonym: "學生1", analysis: null, violations: [] } };
    expect(decode(StoredStudentReportsCodec, legacy)).toEqual({ p_1: validEntry });
  });

  it("keeps a legacy explicit participantName instead of falling back to the pseudonym", () => {
    const legacy = { p_1: { participantName: "陳同學", pseudonym: "學生1", analysis: null, violations: [] } };
    expect(decode(StoredStudentReportsCodec, legacy).p_1?.participantName).toBe("陳同學");
  });

  it("upcasts legacy math/coding/other violation slices to off_topic in v1 envelopes and bare v0 rows", () => {
    const v1Entry = {
      ...validEntry,
      violations: [
        { turn: 1, type: "math", excerpt: "2+2" },
        { turn: 2, type: "coding", excerpt: "print(1)" },
        { turn: 3, type: "other", excerpt: "chatter" },
        { turn: 4, type: "profanity", excerpt: "damn" },
      ],
    };
    const expected = [
      { turn: 1, type: "off_topic", excerpt: "2+2" },
      { turn: 2, type: "off_topic", excerpt: "print(1)" },
      { turn: 3, type: "off_topic", excerpt: "chatter" },
      { turn: 4, type: "profanity", excerpt: "damn" },
    ];
    expect(decode(StoredStudentReportsCodec, { v: 1, data: { p_1: v1Entry } }).p_1?.violations).toEqual(expected);
    expect(decode(StoredStudentReportsCodec, { p_1: v1Entry }).p_1?.violations).toEqual(expected);
    const legacyV0 = { p_1: { pseudonym: "學生1", analysis: null, violations: v1Entry.violations } };
    expect(decode(StoredStudentReportsCodec, legacyV0).p_1?.violations).toEqual(expected);
  });

  it("rejects unknown envelope versions, corrupted entries, and non-object records", () => {
    expectReject(StoredStudentReportsCodec, { v: 999, data: { p_1: validEntry } });
    expectReject(StoredStudentReportsCodec, { v: 1, data: { p_1: { pseudonym: "學生1" } } });
    expectReject(StoredStudentReportsCodec, { p_1: { pseudonym: "學生1" } });
    expectReject(StoredStudentReportsCodec, [validEntry]);
    expectReject(StoredStudentReportsCodec, null);
  });
});

describe("StoredAdminJsonCodec", () => {
  it("round-trips decode(encode(x)) == x", () => {
    const summary = { provider: "openrouter", last4: "v1-a" };
    expect(encode(StoredAdminJsonCodec, summary)).toEqual({ v: 1, data: summary });
    expect(decode(StoredAdminJsonCodec, { v: 1, data: summary })).toEqual(summary);
  });

  it("upcasts a legacy bare-JSON summary object", () => {
    expect(decode(StoredAdminJsonCodec, { provider: "openrouter" })).toEqual({ provider: "openrouter" });
  });

  it("rejects unknown versions, arrays, and scalars", () => {
    expectReject(StoredAdminJsonCodec, { v: 999, data: {} });
    expectReject(StoredAdminJsonCodec, { v: 1, data: [] });
    expectReject(StoredAdminJsonCodec, ["not", "an", "object"]);
    expectReject(StoredAdminJsonCodec, "scalar");
  });
});

describe("StoredTopicGenerationCodecs", () => {
  it("round-trips payload and result envelopes", () => {
    const payload = { direction: "誠實與善意" };
    const result = {
      drafts: [
        {
          id: "gen_1",
          title: "T",
          statement: "S",
          prompts: ["P"],
          axes: [],
          sourceLang: "zh" as const,
        },
      ],
    };
    expect(decode(StoredTopicGenerationPayloadCodec, encode(StoredTopicGenerationPayloadCodec, payload))).toEqual(
      payload,
    );
    expect(decode(StoredTopicGenerationResultCodec, encode(StoredTopicGenerationResultCodec, result))).toEqual(result);
  });

  it("rejects malformed envelopes and payloads", () => {
    expectReject(StoredTopicGenerationPayloadCodec, { v: 2, data: { direction: "x" } });
    expectReject(StoredTopicGenerationPayloadCodec, { direction: 1 });
    expectReject(StoredTopicGenerationResultCodec, { v: 999, data: { drafts: [] } });
    expectReject(StoredTopicGenerationResultCodec, { drafts: [{ id: "x" }] });
  });
});
