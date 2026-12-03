import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  StoredAdminJsonCodec,
  StoredLiveFlagsCodec,
  StoredStudentReportsCodec,
  StoredTeacherReportCodec,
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
  // zod codecs propagate exceptions thrown inside decode (e.g. unknown
  // envelope versions) instead of converting them to failed parses.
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

describe("StoredTeacherReportCodec", () => {
  it("round-trips decode(encode(x)) == x", () => {
    const report = { topicTitle: "電車難題", classReport: null };
    const stored = encode(StoredTeacherReportCodec, report);
    expect(stored).toEqual({ v: 1, data: report });
    expect(decode(StoredTeacherReportCodec, JSON.parse(JSON.stringify(stored)))).toEqual(report);
  });

  it("upcasts a legacy v0 bare-JSON row to the latest shape", () => {
    const legacy = { topicTitle: "電車難題", classReport: null };
    expect(decode(StoredTeacherReportCodec, legacy)).toEqual(legacy);
  });

  it("rejects unknown envelope versions and corrupted payloads", () => {
    expectReject(StoredTeacherReportCodec, { v: 999, data: { topicTitle: "t", classReport: null } });
    expectReject(StoredTeacherReportCodec, { v: 2, data: { topicTitle: "t", classReport: null } });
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

  it("rejects unknown envelope versions, corrupted entries, and non-object records", () => {
    expectReject(StoredStudentReportsCodec, { v: 999, data: { p_1: validEntry } });
    expectReject(StoredStudentReportsCodec, { v: 1, data: { p_1: { pseudonym: "學生1" } } });
    expectReject(StoredStudentReportsCodec, { p_1: { pseudonym: "學生1" } });
    expectReject(StoredStudentReportsCodec, [validEntry]);
    expectReject(StoredStudentReportsCodec, null);
  });
});

describe("StoredLiveFlagsCodec", () => {
  const flag = { id: "e_1", type: "math" as const };

  it("round-trips decode(encode(x)) == x", () => {
    const flags = [flag];
    expect(encode(StoredLiveFlagsCodec, flags)).toEqual({ v: 1, data: flags });
    expect(decode(StoredLiveFlagsCodec, JSON.parse(JSON.stringify(encode(StoredLiveFlagsCodec, flags))))).toEqual(
      flags,
    );
  });

  it("upcasts a legacy bare array and defaults invalid legacy entries to empty", () => {
    expect(decode(StoredLiveFlagsCodec, [flag])).toEqual([flag]);
    expect(decode(StoredLiveFlagsCodec, [{ id: "e_1", type: "nonsense" }])).toEqual([]);
  });

  it("rejects unknown envelope versions and corrupt envelopes", () => {
    expectReject(StoredLiveFlagsCodec, { v: 999, data: [] });
    expectReject(StoredLiveFlagsCodec, { v: 1, data: [{ id: "e_1", type: "nonsense" }] });
    expectReject(StoredLiveFlagsCodec, { v: 1, data: "[]" });
    expectReject(StoredLiveFlagsCodec, 42);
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
