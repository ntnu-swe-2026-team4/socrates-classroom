import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  ActivityInfoSchema,
  ActivityLiveSchema,
  AdminKeyStatusSchema,
  CalendarEventSchema,
  IdentitySummarySchema,
  JoinResultSchema,
  ReportStatusResponseSchema,
} from "../src/index";
import {
  activityInfoArb,
  activityLiveArb,
  adminKeyStatusArb,
  calendarEventArb,
  identitySummaryArb,
  joinResultArb,
  reportStatusResponseArb,
  throughJson,
} from "./arbitraries";

const RUNS = 200;

function expectJsonRoundTrip<T>(parse: (value: unknown) => T, value: T): void {
  const parsed = parse(value);
  expect(throughJson({ parse }, parsed)).toEqual(parsed);
}

describe("HTTP contract union properties", () => {
  it("ReportStatusResponseSchema: all five states round-trip through a JSON boundary", async () => {
    await fc.assert(
      fc.property(reportStatusResponseArb, (response) => {
        expectJsonRoundTrip(ReportStatusResponseSchema.parse, response);
      }),
      { numRuns: RUNS },
    );
  });

  it("ReportStatusResponseSchema: cross-variant shapes are rejected", () => {
    const illegal: unknown[] = [
      { status: "ready" },
      { status: "generating" },
      { status: "failed" },
      { status: "partial", missing: ["class_report"] },
      {
        status: "partial",
        report: {
          role: "teacher",
          topicTitle: "t",
          classReport: null,
          engagementVisibility: { classReport: false, student: false },
          students: [],
        },
        missing: [],
      },
      { status: "unknown-state" },
    ];
    for (const value of illegal) {
      expect(ReportStatusResponseSchema.safeParse(value).success).toBe(false);
    }
    expect(
      ReportStatusResponseSchema.safeParse({
        status: "partial",
        report: {
          role: "teacher",
          topicTitle: "t",
          classReport: { students: [], unstated: [], axes: [], emergentAxes: [], overview: ["o"] },
          engagementVisibility: { classReport: false, student: false },
          students: [],
        },
        missing: ["class_report"],
      }).success,
    ).toBe(false);
  });

  it("JoinResultSchema: all kinds round-trip and strictObject rejects extra keys", async () => {
    await fc.assert(
      fc.property(joinResultArb, (result) => {
        expectJsonRoundTrip(JoinResultSchema.parse, result);
      }),
      { numRuns: RUNS },
    );
    expect(
      JoinResultSchema.safeParse({ kind: "member", user: {}, activityId: "a", participantId: "p", extra: 1 }).success,
    ).toBe(false);
    expect(JoinResultSchema.safeParse({ kind: "guest", activityId: "a" }).success).toBe(false);
    expect(JoinResultSchema.safeParse({ kind: "classroom_only", user: {}, participantId: "p" }).success).toBe(false);
    expect(
      JoinResultSchema.safeParse({
        kind: "teacher",
        user: { id: "u_1", name: "x", isAdmin: false, emailVerified: true },
        activityId: "a",
        classroomId: "c",
        participantId: "p",
      }).success,
    ).toBe(false);
  });

  it("IdentitySummarySchema: valid identities round-trip; the pendingEmail/email refine holds", async () => {
    await fc.assert(
      fc.property(identitySummaryArb, (identity) => {
        expectJsonRoundTrip(IdentitySummarySchema.parse, identity);
      }),
      { numRuns: RUNS },
    );
    expect(
      IdentitySummarySchema.safeParse({
        email: { email: "a@example.com", verified: true },
        pendingEmail: "a@example.com",
        oauth: {},
        methods: ["email"],
        reauthExpiresAt: null,
      }).success,
    ).toBe(false);
  });

  it("AdminKeyStatusSchema: strictObject round-trips and rejects unknown keys and bad zdr states", async () => {
    await fc.assert(
      fc.property(adminKeyStatusArb, (status) => {
        expectJsonRoundTrip(AdminKeyStatusSchema.parse, status);
      }),
      { numRuns: RUNS },
    );
    const valid = AdminKeyStatusSchema.parse({
      id: "k_1",
      provider: "openai",
      last4: "1234",
      maxConcurrency: null,
      monthlyQuotaUsd: null,
      quotaWindow: "monthly",
      monthCostUsd: 0,
      monthTokens: 0,
      sortOrder: 0,
      updatedAt: "2026-01-01T00:00:00.000Z",
      zdr: { status: "unverified" },
      models: [],
    });
    expect(AdminKeyStatusSchema.safeParse({ ...valid, extra: true }).success).toBe(false);
    expect(AdminKeyStatusSchema.safeParse({ ...valid, zdr: { status: "approved" } }).success).toBe(false);
  });

  it("lifecycle schemas: active/finished round-trip; cross-state finishedAt shapes are illegal", async () => {
    await fc.assert(
      fc.property(activityLiveArb, (live) => {
        expectJsonRoundTrip(ActivityLiveSchema.parse, live);
      }),
      { numRuns: RUNS },
    );
    await fc.assert(
      fc.property(activityInfoArb, (info) => {
        expectJsonRoundTrip(ActivityInfoSchema.parse, info);
      }),
      { numRuns: RUNS },
    );
    await fc.assert(
      fc.property(fc.record({ activityId: fc.string(), asOf: fc.string() }), ({ activityId, asOf }) => {
        expect(
          ActivityLiveSchema.safeParse({
            activityId,
            idleTimeoutMinutes: 5,
            asOf,
            students: [],
            status: "active",
            finishedAt: asOf,
          }).success,
        ).toBe(false);
        expect(
          ActivityLiveSchema.safeParse({
            activityId,
            idleTimeoutMinutes: 5,
            asOf,
            students: [],
            status: "finished",
            finishedAt: null,
          }).success,
        ).toBe(false);
      }),
      { numRuns: 100 },
    );
  });

  it("CalendarEventSchema: events round-trip through a JSON boundary", async () => {
    await fc.assert(
      fc.property(calendarEventArb, (event) => {
        expectJsonRoundTrip(CalendarEventSchema.parse, event);
      }),
      { numRuns: RUNS },
    );
  });
});
