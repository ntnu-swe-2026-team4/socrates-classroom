import * as fc from "fast-check";
import type { z } from "zod";
import {
  type ActivityLiveSchema,
  type AdminKeyStatusSchema,
  type ByokQuotaState,
  type CalendarEventSchema,
  type ClassReportSchema,
  type EngagementDisclosureSchema,
  type EngagementSchema,
  type EngagementVisibilitySchema,
  type IdentitySummarySchema,
  type IndicatorSchema,
  type JoinResultSchema,
  type LiveFlagSchema,
  LANG_CODES,
  OAUTH_PROVIDERS,
  REPORT_FAILURE_CODES,
  REPORT_MISSING_PARTS,
  type ReportPositionSchema,
  type ReportStatusResponseSchema,
  type StudentAnalysisSchema,
  type StudentReportSchema,
  type TeacherReportSchema,
  type ThinkingIndicatorsSchema,
  type UserSchema,
  type ViolationSliceSchema,
} from "../src/index";
import { FLAGGABLE_VIOLATION_TYPES, VIOLATION_TYPES, type ActivityInfoSchema } from "../src/index";
import type { SystemHealth } from "../src/index";

export const textArb = fc.string({ minLength: 1, maxLength: 40 });
export const turnsArb = fc.array(fc.integer({ min: 1, max: 50 }), { minLength: 1, maxLength: 5 });

export const trimmedTextArb = fc
  .string({ minLength: 1, maxLength: 60 })
  .map((value) => value.trim())
  .filter((value) => value.length >= 1);

export const isoArb = fc.integer({ min: 0, max: 4_102_444_799_999 }).map((ms) => new Date(ms).toISOString());

export const dateArb = isoArb.map((iso) => iso.slice(0, 10));

export const emailArb = fc
  .tuple(
    fc.stringMatching(/^[A-Za-z0-9_+-](?:[A-Za-z0-9_'+-]*[A-Za-z0-9_+-])?$/),
    fc.stringMatching(/^[a-z0-9]([a-z0-9-]{0,18}[a-z0-9])?$/),
    fc.stringMatching(/^[a-z]{2,6}$/),
  )
  .map(([local, domain, tld]) => `${local}@${domain}.${tld}`);
export const urlArb = fc.webUrl().filter((url) => url.length <= 500);
export const langArb = fc.constantFrom(...LANG_CODES);
export const idArb = fc.string({ minLength: 1, maxLength: 12 });

export const indicatorArb: fc.Arbitrary<z.infer<typeof IndicatorSchema>> = fc.record({
  level: fc.constantFrom(0, 1, 2, 3),
  turns: fc.array(fc.integer({ min: 1, max: 50 }), { maxLength: 5 }),
  evidence: fc.string({ maxLength: 40 }),
});

export const thinkingIndicatorsArb: fc.Arbitrary<z.infer<typeof ThinkingIndicatorsSchema>> = fc.record({
  c1: indicatorArb,
  c2: indicatorArb,
  s1: indicatorArb,
  s2: indicatorArb,
  a1: indicatorArb,
  a2: indicatorArb,
});

export const engagementArb: fc.Arbitrary<z.infer<typeof EngagementSchema>> = fc.record({
  substance: indicatorArb,
  uptake: indicatorArb,
  focus: indicatorArb,
});

export const engagementDisclosureArb: fc.Arbitrary<z.infer<typeof EngagementDisclosureSchema>> = fc.oneof(
  fc.record({ visibility: fc.constant("hidden") }),
  fc.record({ visibility: fc.constant("shown"), value: fc.option(engagementArb, { nil: null }) }),
);

export const analysisArb: fc.Arbitrary<z.infer<typeof StudentAnalysisSchema>> = fc.oneof(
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

export const violationSliceArb: fc.Arbitrary<z.infer<typeof ViolationSliceSchema>> = fc.record({
  turn: fc.integer({ min: 1, max: 40 }),
  type: fc.constantFrom(...VIOLATION_TYPES),
  excerpt: fc.string({ maxLength: 80 }),
});

export const reportPositionArb: fc.Arbitrary<z.infer<typeof ReportPositionSchema>> = fc.record({
  axis: textArb,
  view: textArb,
  end: fc.constantFrom("low", "middle", "high"),
  at: fc.integer({ min: 0, max: 100 }),
});

export const flagArb: fc.Arbitrary<z.infer<typeof LiveFlagSchema>> = fc.record({
  id: fc.string({ minLength: 1, maxLength: 12 }),
  type: fc.constantFrom(...FLAGGABLE_VIOLATION_TYPES),
});

export const classPositionArb = fc.record({
  id: idArb,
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

export const classReportArb: fc.Arbitrary<z.infer<typeof ClassReportSchema>> = fc.record({
  students: fc.array(
    fc.record({
      id: idArb,
      summary: fc.array(fc.record({ step: textArb, turns: turnsArb }), { minLength: 1, maxLength: 4 }),
    }),
    { maxLength: 4 },
  ),
  unstated: fc.array(fc.string({ maxLength: 40 }), { maxLength: 4 }),
  axes: fc.array(classAxisArb, { maxLength: 3 }),
  emergentAxes: fc.array(classAxisArb, { maxLength: 3 }),
  overview: fc.array(textArb, { minLength: 1, maxLength: 4 }),
});

export const engagementVisibilityArb: fc.Arbitrary<z.infer<typeof EngagementVisibilitySchema>> = fc.record({
  classReport: fc.boolean(),
  student: fc.boolean(),
});

export const userArb: fc.Arbitrary<z.infer<typeof UserSchema>> = fc.record({
  id: idArb,
  name: textArb,
  isAdmin: fc.boolean(),
  emailVerified: fc.boolean(),
});

const teacherStudentEntryArb = fc.record({
  participantId: idArb,
  participantName: textArb,
  participantKind: fc.constantFrom("member", "guest", "teacher"),
  pseudonym: textArb,
  analysis: fc.option(analysisArb, { nil: null }),
  indicators: fc.option(thinkingIndicatorsArb, { nil: null }),
  engagement: engagementDisclosureArb,
  violations: fc.array(violationSliceArb, { maxLength: 5 }),
  positions: fc.array(reportPositionArb, { maxLength: 5 }),
});

export const teacherReportArb: fc.Arbitrary<z.infer<typeof TeacherReportSchema>> = fc.record({
  role: fc.constant("teacher"),
  topicTitle: textArb,
  classReport: fc.option(classReportArb, { nil: null }),
  engagementVisibility: engagementVisibilityArb,
  students: fc.array(teacherStudentEntryArb, { maxLength: 4 }),
});

export const studentReportArb: fc.Arbitrary<z.infer<typeof StudentReportSchema>> = fc.record({
  role: fc.constant("student"),
  topicTitle: textArb,
  participantName: textArb,
  pseudonym: textArb,
  analysis: fc.option(analysisArb, { nil: null }),
  indicators: fc.option(thinkingIndicatorsArb, { nil: null }),
  engagement: engagementDisclosureArb,
  violations: fc.array(violationSliceArb, { maxLength: 5 }),
  positions: fc.array(reportPositionArb, { maxLength: 5 }),
});

export const reportStatusResponseArb: fc.Arbitrary<z.infer<typeof ReportStatusResponseSchema>> = fc.oneof(
  fc.record({ status: fc.constant("pending") }),
  fc.record({ status: fc.constant("generating"), startedAt: isoArb, progress: fc.integer({ min: 0, max: 100 }) }),
  fc.record({
    status: fc.constant("failed"),
    error: fc.record({ code: fc.constantFrom(...REPORT_FAILURE_CODES) }),
  }),
  fc.record({
    status: fc.constant("ready"),
    report: fc.oneof(
      fc.tuple(teacherReportArb, classReportArb).map(([report, classReport]) => ({ ...report, classReport })),
      studentReportArb,
    ),
  }),
  fc.record({
    status: fc.constant("partial"),
    report: fc.oneof(
      fc.tuple(teacherReportArb, fc.constant(null)).map(([report, classReport]) => ({ ...report, classReport })),
      studentReportArb,
    ),
    missing: fc.constantFrom(...REPORT_MISSING_PARTS).map((part) => [part]),
  }),
);

export const joinResultArb: fc.Arbitrary<z.infer<typeof JoinResultSchema>> = fc.oneof(
  fc.record({ kind: fc.constant("member"), user: userArb, activityId: idArb, participantId: idArb }),
  fc.record({ kind: fc.constant("guest"), activityId: idArb, participantId: idArb }),
  fc.record({ kind: fc.constant("classroom_only"), user: userArb, activityId: idArb }),
  fc.record({ kind: fc.constant("teacher"), user: userArb, activityId: idArb, classroomId: idArb }),
  fc.record({ kind: fc.constant("classroom_only"), user: userArb, classroomId: idArb, activityId: fc.constant(null) }),
);

const oauthEntryArb = fc.record({ email: fc.option(emailArb, { nil: null }), linkedAt: isoArb });

export const identitySummaryArb = fc
  .record({
    email: fc.option(fc.record({ email: emailArb, verified: fc.boolean() }), { nil: null }),
    pendingEmail: fc.option(emailArb, { nil: null }),
    oauth: fc
      .tuple(fc.option(oauthEntryArb, { nil: undefined }), fc.option(oauthEntryArb, { nil: undefined }))
      .map(([google, facebook]) => {
        const oauth: Record<string, unknown> = {};
        if (google !== undefined) oauth.google = google;
        if (facebook !== undefined) oauth.facebook = facebook;
        return oauth;
      }),
    reauthExpiresAt: fc.option(isoArb, { nil: null }),
  })
  .map(({ email, pendingEmail, oauth, reauthExpiresAt }) => {
    const methods = [...(email !== null ? ["email" as const] : []), ...Object.keys(oauth)];
    const conflicting = pendingEmail !== null && email !== null && pendingEmail === email.email;
    return { email, pendingEmail: conflicting ? null : pendingEmail, oauth, methods, reauthExpiresAt };
  })
  .filter((identity) => identity.methods.length >= 1) as fc.Arbitrary<z.infer<typeof IdentitySummarySchema>>;

const zdrVerificationArb = fc.oneof(
  fc.record({ status: fc.constant("unverified") }),
  fc.record({
    status: fc.constant("approved"),
    retentionSource: urlArb,
    verifiedAt: dateArb,
    stale: fc.boolean(),
  }),
);

export const adminKeyStatusArb: fc.Arbitrary<z.infer<typeof AdminKeyStatusSchema>> = fc.record({
  id: idArb,
  provider: textArb,
  last4: fc.string({ minLength: 4, maxLength: 4 }),
  maxConcurrency: fc.option(fc.integer({ min: 1, max: 100 }), { nil: null }),
  monthlyQuotaUsd: fc.option(fc.double({ min: 0.01, max: 1000, noNaN: true }), { nil: null }),
  monthCostUsd: fc
    .double({ min: -1000, max: 1000, noNaN: true, noDefaultInfinity: true })
    .map((value) => (Object.is(value, -0) ? 0 : value)),
  monthTokens: fc.integer({ min: 0, max: 1_000_000_000 }),
  sortOrder: fc.integer({ min: 0, max: 1000 }),
  updatedAt: isoArb,
  zdr: zdrVerificationArb,
  quotaWindow: fc.constantFrom("monthly", "weekly", "rolling7d"),
  models: fc.array(
    fc.record({
      model: textArb,
      maxConcurrency: fc.option(fc.integer({ min: 1, max: 100 }), { nil: null }),
      rpmLimit: fc.option(fc.integer({ min: 1, max: 10000 }), { nil: null }),
      spendCapMonthly: fc.option(fc.double({ min: 0.01, max: 100000, noNaN: true }), { nil: null }),
      sortOrder: fc.integer({ min: 0, max: 1000 }),
    }),
    { maxLength: 4 },
  ),
});

export const topicArb = fc
  .record({
    id: idArb,
    title: textArb,
    statement: textArb,
    prompts: fc.array(textArb, { maxLength: 3 }),
    axes: fc.array(fc.record({ name: trimmedTextArb, left: trimmedTextArb, right: trimmedTextArb }), { maxLength: 3 }),
  })
  .chain(({ id, title, statement, prompts, axes }) =>
    fc
      .record({
        id: fc.constant(id),
        title: fc.constant(title),
        statement: fc.constant(statement),
        prompts: fc.constant(prompts),
        axes: fc.constant(axes),
        summary: fc.option(textArb, { nil: undefined }),
        sourceLang: fc.option(langArb, { nil: undefined }),
        classroomId: fc.option(idArb, { nil: null }),
        axesSourceLang: fc.option(langArb, { nil: undefined }),
        translationStatus: fc.option(fc.constantFrom("pending", "ready", "failed"), { nil: undefined }),
      })
      .map((topic) => Object.fromEntries(Object.entries(topic).filter(([, value]) => value !== undefined))),
  );

export const activityInfoArb: fc.Arbitrary<z.infer<typeof ActivityInfoSchema>> = lifecycleOf(
  fc.record({
    id: idArb,
    classroomId: idArb,
    classroomName: textArb,
    participantId: fc.option(idArb, { nil: null }),
    participantKind: fc.option(fc.constantFrom("member", "guest", "teacher"), { nil: null }),
    mode: fc.constantFrom("live", "test"),
    joinCode: fc.option(idArb, { nil: null }),
    joinUrl: fc.option(idArb, { nil: null }),
    idleTimeoutMinutes: fc.integer({ min: 1, max: 120 }),
    topic: topicArb,
  }),
) as fc.Arbitrary<z.infer<typeof ActivityInfoSchema>>;

const studentLiveArb = fc.record({
  id: idArb,
  name: textArb,
  kind: fc.constantFrom("member", "guest"),
  status: fc.constantFrom("not_started", "active", "idle", "concluded", "unknown"),
  rounds: fc.option(fc.integer({ min: 0, max: 50 }), { nil: null }),
  lastActiveAt: fc.option(isoArb, { nil: null }),
  concludedAt: fc.option(isoArb, { nil: null }),
  conclusionProposed: fc.boolean(),
  flags: fc.option(fc.array(flagArb, { maxLength: 4 }), { nil: null }),
  tone: fc.option(fc.constantFrom("engaged", "neutral", "confused", "dismissive"), { nil: null }),
  mode: fc.option(fc.constantFrom("probing", "challenging", "confirming", "thinking", "summarizing", "lookup"), {
    nil: null,
  }),
});

export const systemHealthArb: fc.Arbitrary<SystemHealth> = fc.oneof(
  fc.constant({ kind: "healthy" } as SystemHealth),
  fc
    .record({
      scope: fc.constantFrom("teacher", "platform"),
      providers: fc.array(idArb, { minLength: 1, maxLength: 3 }),
      retryableAt: fc.option(isoArb, { nil: null }),
    })
    .map((shape) => ({ ...shape, kind: "degraded" }) as SystemHealth),
);

export const byokQuotaArb: fc.Arbitrary<ByokQuotaState> = fc.oneof(
  fc.constant({ kind: "unused" } as ByokQuotaState),
  fc.constant({ kind: "ok" } as ByokQuotaState),
  fc
    .record({ providers: fc.array(idArb, { minLength: 1, maxLength: 3 }) })
    .map(({ providers }) => ({ kind: "warning", providers }) as ByokQuotaState),
  fc
    .record({ providers: fc.array(idArb, { minLength: 1, maxLength: 3 }) })
    .map(({ providers }) => ({ kind: "exhausted", providers }) as ByokQuotaState),
);

function lifecycleOf<S>(shapeArb: fc.Arbitrary<S>) {
  return fc.oneof(
    shapeArb.map((shape) => ({ ...shape, status: "active", finishedAt: null })),
    fc.tuple(shapeArb, isoArb).map(([shape, finishedAt]) => ({ ...shape, status: "finished", finishedAt })),
  );
}

export const activityLiveArb: fc.Arbitrary<z.infer<typeof ActivityLiveSchema>> = lifecycleOf(
  fc.record({
    activityId: idArb,
    idleTimeoutMinutes: fc.integer({ min: 1, max: 120 }),
    asOf: isoArb,
    joinCode: fc.option(idArb, { nil: null }),
    joinUrl: fc.option(idArb, { nil: null }),
    systemHealth: systemHealthArb,
    byokQuota: byokQuotaArb,
    students: fc.array(studentLiveArb, { maxLength: 4 }),
  }),
) as fc.Arbitrary<z.infer<typeof ActivityLiveSchema>>;

export const calendarEventArb = fc
  .record({
    title: trimmedTextArb,
    startsAt: isoArb,
    note: fc.string({ maxLength: 60 }).map((value) => value.trim()),
  })
  .chain(({ title, startsAt, note }) =>
    fc
      .record({
        title: fc.constant(title),
        startsAt: fc.constant(startsAt),
        endsAt: fc.option(isoArb, { nil: null }),
        note: fc.constant(note),
        id: idArb,
        classroomId: idArb,
        topicId: fc.option(idArb, { nil: null }),
        activity: fc.option(
          fc.oneof(
            fc.record({ id: idArb, status: fc.constant("active"), finishedAt: fc.constant(null) }),
            fc.record({ id: idArb, status: fc.constant("finished"), finishedAt: isoArb }),
          ),
          { nil: null },
        ),
        createdAt: isoArb,
        updatedAt: isoArb,
      })
      .map((event) => Object.fromEntries(Object.entries(event).filter(([, value]) => value !== undefined))),
  ) as fc.Arbitrary<z.infer<typeof CalendarEventSchema>>;

export const recordKeyArb = fc
  .string({ minLength: 1, maxLength: 10 })
  .filter((key) => key !== "__proto__" && key !== "constructor" && key !== "hasOwnProperty");

export function noNegZero(value: unknown): unknown {
  if (Object.is(value, -0)) return 0;
  if (Array.isArray(value)) return value.map(noNegZero);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, noNegZero(entry)]));
  }
  return value;
}

export function throughJson<T>(schema: { parse(value: unknown): T }, value: T): T {
  return schema.parse(JSON.parse(JSON.stringify(value)));
}

export { OAUTH_PROVIDERS };
