import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { LEGACY_VIOLATION_TYPES, normalizeViolationType, VIOLATION_TYPES } from "../src/reports";
import {
  StoredAdminJsonCodec,
  StoredSoloReportCodec,
  StoredStudentReportsCodec,
  StoredTeacherReportCodec,
} from "../src/stored";
import type {
  ClassReportSchema,
  EngagementSchema,
  IndicatorSchema,
  ReportPositionSchema,
  StudentAnalysisSchema,
  ThinkingIndicatorsSchema,
  ViolationSliceSchema,
} from "../src/reports";

const textArb = fc.string({ minLength: 1, maxLength: 40 });
const turnsArb = fc.array(fc.integer({ min: 1, max: 50 }), { minLength: 1, maxLength: 5 });

const indicatorArb: fc.Arbitrary<z.infer<typeof IndicatorSchema>> = fc.record({
  level: fc.constantFrom(0, 1, 2, 3),
  turns: fc.array(fc.integer({ min: 1, max: 50 }), { maxLength: 5 }),
  evidence: fc.string({ maxLength: 40 }),
});

const thinkingIndicatorsArb: fc.Arbitrary<z.infer<typeof ThinkingIndicatorsSchema>> = fc.record({
  c1: indicatorArb,
  c2: indicatorArb,
  s1: indicatorArb,
  s2: indicatorArb,
  a1: indicatorArb,
  a2: indicatorArb,
});

const engagementArb: fc.Arbitrary<z.infer<typeof EngagementSchema>> = fc.record({
  substance: indicatorArb,
  uptake: indicatorArb,
  focus: indicatorArb,
});

const analysisArb: fc.Arbitrary<z.infer<typeof StudentAnalysisSchema>> = fc.oneof(
  fc.record({
    stated: fc.constant(true),
    claim: fc.record({ text: textArb, turns: turnsArb }),
    reasons: fc.record({ text: textArb, turns: turnsArb }),
    tension: fc.option(fc.record({ text: textArb, turns: turnsArb }), { nil: null }),
  }),
  fc.record({
    stated: fc.constant(false),
    doing: fc.record({ text: textArb, turns: turnsArb }),
  }),
);

const violationSliceArb: fc.Arbitrary<z.infer<typeof ViolationSliceSchema>> = fc.record({
  turn: fc.integer({ min: 1, max: 40 }),
  type: fc.constantFrom(...VIOLATION_TYPES),
  excerpt: fc.string({ maxLength: 80 }),
});

const legacyViolationSliceArb = fc.record({
  turn: fc.integer({ min: 1, max: 40 }),
  type: fc.constantFrom(...LEGACY_VIOLATION_TYPES),
  excerpt: fc.string({ maxLength: 80 }),
});

const reportPositionArb: fc.Arbitrary<z.infer<typeof ReportPositionSchema>> = fc.record({
  axis: textArb,
  view: textArb,
  end: fc.constantFrom("low", "middle", "high"),
  at: fc.integer({ min: 0, max: 100 }),
});

const classPositionArb = fc.record({
  id: fc.string({ minLength: 1, maxLength: 12 }),
  turns: turnsArb,
  view: textArb,
  end: fc.constantFrom("low", "middle", "high"),
  at: fc.integer({ min: 0, max: 100 }),
});

const classAxisArb = fc.record({
  name: textArb,
  low: textArb,
  high: textArb,
  positions: fc.array(classPositionArb, { minLength: 1, maxLength: 4 }),
  why: fc.string({ maxLength: 60 }),
});

const classReportArb: fc.Arbitrary<z.infer<typeof ClassReportSchema>> = fc.record({
  students: fc.array(
    fc.record({
      id: fc.string({ minLength: 1, maxLength: 12 }),
      summary: fc.array(fc.record({ step: textArb, turns: turnsArb }), { minLength: 1, maxLength: 4 }),
    }),
    { maxLength: 4 },
  ),
  unstated: fc.array(fc.string({ maxLength: 40 }), { maxLength: 4 }),
  axes: fc.array(classAxisArb, { maxLength: 3 }),
  emergentAxes: fc.array(classAxisArb, { maxLength: 3 }),
  overview: fc.array(textArb, { minLength: 1, maxLength: 4 }),
});

const teacherReportArb = fc.record({
  topicTitle: textArb,
  classReport: fc.option(classReportArb, { nil: null }),
});

const studentReportEntryArb = fc.record({
  participantName: textArb,
  pseudonym: textArb,
  analysis: analysisArb,
  indicators: fc.option(thinkingIndicatorsArb, { nil: null }),
  engagement: fc.option(engagementArb, { nil: null }),
  violations: fc.array(violationSliceArb, { maxLength: 5 }),
  positions: fc.array(reportPositionArb, { maxLength: 5 }),
});

const recordKeyArb = fc
  .string({ minLength: 1, maxLength: 10 })
  .filter((key) => key !== "__proto__" && key !== "constructor" && key !== "hasOwnProperty");

function noNegZero(value: unknown): unknown {
  if (Object.is(value, -0)) return 0;
  if (Array.isArray(value)) return value.map(noNegZero);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, noNegZero(entry)]));
  }
  return value;
}

const studentReportsArb = fc
  .array(fc.tuple(recordKeyArb, studentReportEntryArb), { maxLength: 4 })
  .map((entries) => Object.fromEntries(entries));

const adminJsonArb: fc.Arbitrary<Record<string, unknown>> = fc
  .array(
    fc.tuple(
      recordKeyArb,
      fc
        .jsonValue()
        .filter((v) => v !== undefined)
        .map(noNegZero),
    ),
    { maxLength: 4 },
  )
  .map((entries) => Object.fromEntries(entries));

function decode<T>(codec: z.ZodCodec<z.ZodType, z.ZodType<T>>, raw: unknown): T {
  const parsed = codec.safeParse(raw);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "decode failed");
  return parsed.data;
}

function rejects(codec: z.ZodCodec<z.ZodType, z.ZodType>, raw: unknown): boolean {
  try {
    return !codec.safeParse(raw).success;
  } catch {
    return true;
  }
}

const ALL_CODECS = [
  StoredTeacherReportCodec,
  StoredStudentReportsCodec,
  StoredAdminJsonCodec,
  StoredSoloReportCodec,
] as const;

const RUNS = 200;

describe("stored codec round-trip properties", () => {
  it("StoredTeacherReportCodec: decode(encode(x)) == x through a JSON boundary", async () => {
    await fc.assert(
      fc.property(teacherReportArb, (report) => {
        const stored = z.encode(StoredTeacherReportCodec, report);
        expect(stored).toEqual({ v: 2, data: report });
        expect(decode(StoredTeacherReportCodec, JSON.parse(JSON.stringify(stored)))).toEqual(report);
      }),
      { numRuns: RUNS },
    );
  });

  it("StoredStudentReportsCodec: decode(encode(x)) == x through a JSON boundary", async () => {
    await fc.assert(
      fc.property(studentReportsArb, (reports) => {
        const stored = z.encode(StoredStudentReportsCodec, reports);
        expect(stored).toEqual({ v: 1, data: reports });
        expect(decode(StoredStudentReportsCodec, JSON.parse(JSON.stringify(stored)))).toEqual(reports);
      }),
      { numRuns: RUNS },
    );
  });

  it("StoredAdminJsonCodec: decode(encode(x)) == x through a JSON boundary", async () => {
    await fc.assert(
      fc.property(adminJsonArb, (summary) => {
        const stored = z.encode(StoredAdminJsonCodec, summary);
        expect(stored).toEqual({ v: 1, data: summary });
        expect(decode(StoredAdminJsonCodec, JSON.parse(JSON.stringify(stored)))).toEqual(summary);
      }),
      { numRuns: RUNS },
    );
  });

  it("all codecs reject unknown envelope versions above their current version for arbitrary data", async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 20 }),
        fc
          .array(fc.tuple(recordKeyArb, fc.jsonValue()), { maxLength: 3 })
          .map((entries) => Object.fromEntries(entries)),
        (offset, data) => {
          const codecsWithVersions = [
            [StoredTeacherReportCodec, 2],
            [StoredStudentReportsCodec, 1],
            [StoredAdminJsonCodec, 1],
          ] as const;
          for (const [codec, current] of codecsWithVersions) {
            const version = current + 1 + offset;
            if (!rejects(codec, { v: version, data })) {
              throw new Error(`codec accepted unknown version ${version}`);
            }
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it("all codecs reject negative versions and malformed envelopes", async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: -1000, max: -1 }),
        fc.constantFrom("scalar", "null", "array", "string-data"),
        fc.string({ maxLength: 12 }),
        (version, shape, seed) => {
          const envelopes: unknown[] = [];
          switch (shape) {
            case "scalar":
              envelopes.push({ v: version, data: { whatever: seed } }, version);
              break;
            case "null":
              envelopes.push({ v: version, data: null });
              break;
            case "array":
              envelopes.push({ v: version, data: [seed] });
              break;
            case "string-data":
              envelopes.push({ v: version, data: seed });
              break;
          }
          for (const codec of ALL_CODECS) {
            for (const envelope of envelopes) {
              if (!rejects(codec, envelope)) {
                throw new Error(`codec accepted malformed envelope ${JSON.stringify(envelope)}`);
              }
            }
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it("StoredTeacherReportCodec upcasts legacy v1 class reports by preserving axes and filling emergentAxes", async () => {
    const v1Report = fc.record({
      topicTitle: textArb,
      classReport: fc.option(classReportArb, { nil: null }),
    });
    await fc.assert(
      fc.property(v1Report, (report) => {
        const v1Payload = report.classReport
          ? {
              topicTitle: report.topicTitle,
              classReport: {
                students: report.classReport.students,
                unstated: report.classReport.unstated,
                axes: report.classReport.axes,
                overview: report.classReport.overview,
              },
            }
          : report;
        const decoded = decode(StoredTeacherReportCodec, { v: 1, data: v1Payload });
        expect(decoded.topicTitle).toBe(report.topicTitle);
        if (report.classReport) {
          expect(decoded.classReport?.axes).toEqual(report.classReport.axes);
          expect(decoded.classReport?.emergentAxes).toEqual([]);
        } else {
          expect(decoded.classReport).toBeNull();
        }
      }),
      { numRuns: RUNS },
    );
  });

  it("StoredStudentReportsCodec upcasts legacy math/coding/other violations to off_topic", async () => {
    const legacyEntryArb = fc.record({
      pseudonym: textArb,
      analysis: analysisArb,
      violations: fc.array(legacyViolationSliceArb, { maxLength: 4 }),
    });
    await fc.assert(
      fc.property(
        fc
          .array(fc.tuple(recordKeyArb, legacyEntryArb), { maxLength: 3 })
          .map((entries) => Object.fromEntries(entries)),
        (legacy) => {
          const decoded = decode(StoredStudentReportsCodec, legacy);
          for (const [id, entry] of Object.entries(legacy)) {
            expect(decoded[id]?.violations).toEqual(
              entry.violations.map((slice) => ({ ...slice, type: normalizeViolationType(slice.type) })),
            );
          }
          for (const slice of Object.values(decoded).flatMap((entry) => entry.violations)) {
            expect(slice.type).toBe("off_topic");
          }
        },
      ),
      { numRuns: RUNS },
    );
  });

  it("legacy v0 student entries upcast deterministically (defaults filled from pseudonym/null/[])", async () => {
    const v0EntryArb = fc.record({
      participantName: fc.option(textArb, { nil: undefined }),
      pseudonym: textArb,
      analysis: analysisArb,
      indicators: fc.option(fc.option(thinkingIndicatorsArb, { nil: null }), { nil: undefined }),
      engagement: fc.option(fc.option(engagementArb, { nil: null }), { nil: undefined }),
      violations: fc.array(violationSliceArb, { maxLength: 4 }),
      positions: fc.option(fc.array(reportPositionArb, { maxLength: 4 }), { nil: undefined }),
    });
    await fc.assert(
      fc.property(
        fc.array(fc.tuple(recordKeyArb, v0EntryArb), { maxLength: 4 }).map((entries) => Object.fromEntries(entries)),
        (legacy) => {
          const decoded = decode(StoredStudentReportsCodec, legacy);
          for (const [id, entry] of Object.entries(legacy)) {
            const upcast = decoded[id];
            expect(upcast).toBeDefined();
            expect(upcast?.participantName).toBe(entry.participantName ?? entry.pseudonym);
            expect(upcast?.pseudonym).toBe(entry.pseudonym);
            expect(upcast?.indicators).toEqual(entry.indicators ?? null);
            expect(upcast?.engagement).toEqual(entry.engagement ?? null);
            expect(upcast?.positions).toEqual(entry.positions ?? []);
            expect(upcast?.violations).toEqual(entry.violations);
            expect(decode(StoredStudentReportsCodec, { v: 1, data: decoded })).toEqual(decoded);
          }
        },
      ),
      { numRuns: RUNS },
    );
  });
});
