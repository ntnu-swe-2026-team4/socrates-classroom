import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  ActivityInfoSchema,
  ActivitySelfStatusSchema,
  BackgroundTaskSchema,
  ChatTurnEventSchema,
  ActivityLiveSchema,
  AdminHealthSchema,
  AdminKeyStatusSchema,
  ADMIN_USER_BULK_MAX,
  AdminUserBulkCreateInputSchema,
  AdminUserBulkCreateResultSchema,
  AdminUserBulkRowSchema,
  AdminUserCreateInputSchema,
  ApiError,
  BindEmailInputSchema,
  CalendarEventSchema,
  ClassroomJoinCodeSchema,
  ClassroomSummarySchema,
  GuestSoloSessionSchema,
  GuestSoloStartInputSchema,
  IdentitySummarySchema,
  InviteInfoSchema,
  JoinInfoSchema,
  JoinResultSchema,
  LoginInputSchema,
  NewPasswordFieldSchema,
  PASSWORD_MAX,
  PASSWORD_MIN,
  ParticipantKindSchema,
  PasswordChangeInputSchema,
  PasswordResetInputSchema,
  PreferencesPatchSchema,
  PreferencesSchema,
  ReauthPasswordInputSchema,
  RegisterInputSchema,
  ReportStatusResponseSchema,
  sanitizePreferences,
  schemaApiErrorOf,
  SignupInputSchema,
  SocraticModeSchema,
  StoredStudentReportsCodec,
  StoredTeacherReportCodec,
  StudentLiveSchema,
  StudentReportSchema,
  TeacherReportSchema,
  TeacherStudentEntrySchema,
  TtsInputSchema,
  FLAGGABLE_VIOLATION_TYPES,
  LEGACY_VIOLATION_TYPES,
  LiveFlagSchema,
  normalizeViolationType,
  VIOLATION_TYPES,
  ViolationChoiceSchema,
} from "../src/index";
import { ListedActivitySchema } from "../src/http-schemas";
import { withLifecycle } from "../src/lifecycle";

describe("ViolationChoiceSchema (#102)", () => {
  it("pins the seven mutually exclusive classroom conduct categories", () => {
    expect([...VIOLATION_TYPES]).toEqual([
      "on_topic",
      "off_topic",
      "injection",
      "profanity",
      "harassment_hate",
      "unsafe_content",
      "self_harm",
    ]);
    expect([...FLAGGABLE_VIOLATION_TYPES]).toEqual([
      "off_topic",
      "injection",
      "profanity",
      "harassment_hate",
      "unsafe_content",
      "self_harm",
    ]);
  });

  it("uses the same choices as reports, including on_topic", () => {
    for (const type of VIOLATION_TYPES) {
      for (const probability of [0, 0.5, 1]) {
        const choice = { type, probability };
        expect(ViolationChoiceSchema.parse(choice)).toEqual(choice);
      }
    }
    for (const legacy of [...LEGACY_VIOLATION_TYPES, "unlisted"]) {
      expect(ViolationChoiceSchema.safeParse({ type: legacy, probability: 1 }).success).toBe(false);
    }
  });

  it("rejects invalid scores even for known labels", () => {
    for (const probability of [-1, 1.01, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(ViolationChoiceSchema.safeParse({ type: "on_topic", probability }).success).toBe(false);
    }
  });

  it("normalizes legacy math/coding/other labels to off_topic and preserves canonical labels", () => {
    for (const legacy of LEGACY_VIOLATION_TYPES) {
      expect(normalizeViolationType(legacy)).toBe("off_topic");
    }
    for (const type of VIOLATION_TYPES) {
      expect(normalizeViolationType(type)).toBe(type);
    }
    expect(normalizeViolationType("unlisted")).toBe("off_topic");
    expect(normalizeViolationType(null)).toBe("off_topic");
    expect(normalizeViolationType(undefined)).toBe("off_topic");
  });

  it("LiveFlagSchema exposes only the six flaggable categories and excludes on_topic", () => {
    for (const type of FLAGGABLE_VIOLATION_TYPES) {
      expect(LiveFlagSchema.parse({ id: "1", type })).toEqual({ id: "1", type });
    }
    expect(LiveFlagSchema.safeParse({ id: "1", type: "on_topic" }).success).toBe(false);
  });
});

describe("withLifecycle", () => {
  const Schema = withLifecycle({ id: z.string() });

  it("accepts the two legal states and narrows finishedAt accordingly", () => {
    expect(Schema.parse({ id: "a_1", status: "active", finishedAt: null })).toEqual({
      id: "a_1",
      status: "active",
      finishedAt: null,
    });
    const finished = Schema.parse({ id: "a_1", status: "finished", finishedAt: "2026-01-01T00:00:00.000Z" });
    expect(finished).toEqual({ id: "a_1", status: "finished", finishedAt: "2026-01-01T00:00:00.000Z" });
  });

  it("rejects the illegal cross-field combinations", () => {
    expect(Schema.safeParse({ id: "a_1", status: "active", finishedAt: "2026-01-01T00:00:00.000Z" }).success).toBe(
      false,
    );
    expect(Schema.safeParse({ id: "a_1", status: "finished", finishedAt: null }).success).toBe(false);
    expect(Schema.safeParse({ id: "a_1", status: "ended", finishedAt: null }).success).toBe(false);
    expect(Schema.safeParse({ id: "a_1", finishedAt: null }).success).toBe(false);
  });

  it("rejects non-ISO finishedAt", () => {
    expect(Schema.safeParse({ id: "a_1", status: "finished", finishedAt: "yesterday" }).success).toBe(false);
  });
});

describe("JoinResultSchema", () => {
  it("#569 accepts an empty preview and requires a classroom destination without a participant", () => {
    const topic = { id: "t_1", classroomId: "c_1", title: "T", statement: "S", prompts: [], axes: [] };
    const preview = { scope: "classroom", code: "abcdef", classroomName: "Class", activities: [] };
    const activityPreview = {
      scope: "activity",
      code: "ghjkmn",
      classroomName: "Class",
      activity: { activityId: "a_1", topic },
    };
    const user = { id: "u_1", name: "小明", isAdmin: false, emailVerified: true, isAnonymous: false };
    const result = { kind: "classroom_only", user, classroomId: "c_1", activityId: null };
    expect(JoinInfoSchema.parse(preview)).toEqual(preview);
    expect(JoinInfoSchema.parse(activityPreview)).toEqual(activityPreview);
    expect(JoinInfoSchema.safeParse({ ...activityPreview, activities: [] }).success).toBe(false);
    expect(JoinInfoSchema.safeParse({ ...preview, activity: activityPreview.activity }).success).toBe(false);
    expect(JoinInfoSchema.safeParse({ code: "abcdef", classroomName: "Class", activities: [] }).success).toBe(false);
    expect(JoinResultSchema.parse(result)).toEqual(result);
    expect(JoinResultSchema.safeParse({ kind: "classroom_only", user, activityId: null }).success).toBe(false);
    expect(JoinResultSchema.safeParse({ ...result, activityId: "a_1" }).success).toBe(false);
    expect(JoinResultSchema.safeParse({ ...result, participantId: "p_1" }).success).toBe(false);
    expect(JoinResultSchema.safeParse({ kind: "guest", activityId: null, participantId: "p_1" }).success).toBe(false);
    expect(JoinResultSchema.safeParse({ kind: "member", user, activityId: null, participantId: "p_1" }).success).toBe(
      false,
    );
  });

  it("#569 keeps the join code state exhaustive for enabled and disabled classrooms", () => {
    expect(ClassroomJoinCodeSchema.parse({ enabled: true, code: "abcdef", url: "/join/abcdef" })).toEqual({
      enabled: true,
      code: "abcdef",
      url: "/join/abcdef",
    });
    expect(ClassroomJoinCodeSchema.parse({ enabled: false, code: null, url: null })).toEqual({
      enabled: false,
      code: null,
      url: null,
    });
    expect(ClassroomJoinCodeSchema.safeParse({ enabled: true, code: null, url: null }).success).toBe(false);
    expect(ClassroomJoinCodeSchema.safeParse({ enabled: false, code: "abcdef", url: "/join/abcdef" }).success).toBe(
      false,
    );
  });

  it("accepts each kind with exactly its legal fields", () => {
    const user = { id: "u_1", name: "小明", isAdmin: false, emailVerified: true, isAnonymous: false };
    expect(JoinResultSchema.parse({ kind: "member", user, activityId: "a_1", participantId: "p_1" })).toEqual({
      kind: "member",
      user,
      activityId: "a_1",
      participantId: "p_1",
    });
    expect(JoinResultSchema.parse({ kind: "guest", activityId: "a_1", participantId: "p_1" })).toEqual({
      kind: "guest",
      activityId: "a_1",
      participantId: "p_1",
    });
    expect(JoinResultSchema.parse({ kind: "classroom_only", user, activityId: "a_1" })).toEqual({
      kind: "classroom_only",
      user,
      activityId: "a_1",
    });
    expect(JoinResultSchema.parse({ kind: "teacher", user, activityId: "a_1", classroomId: "c_1" })).toEqual({
      kind: "teacher",
      user,
      activityId: "a_1",
      classroomId: "c_1",
    });
  });

  it("rejects unknown kinds and variant-crossing fields", () => {
    expect(JoinResultSchema.safeParse({ kind: "teacher", activityId: "a_1" }).success).toBe(false);
    expect(
      JoinResultSchema.safeParse({
        kind: "teacher",
        user: { id: "u_1", name: "x", isAdmin: false, emailVerified: true, isAnonymous: false },
        activityId: "a_1",
        participantId: "p_1",
      }).success,
    ).toBe(false);
    expect(JoinResultSchema.safeParse({ kind: "guest", activityId: "a_1", user: null }).success).toBe(false);
    expect(
      JoinResultSchema.safeParse({
        kind: "classroom_only",
        user: { id: "u_1", name: "x", isAdmin: false, emailVerified: true, isAnonymous: false },
        activityId: "a_1",
        participantId: "p_1",
      }).success,
    ).toBe(false);
    expect(
      JoinResultSchema.safeParse({ kind: "member", user: null, activityId: "a_1", participantId: "p_1" }).success,
    ).toBe(false);
  });
});

describe("AdminKeyStatusSchema.zdr", () => {
  const base = {
    id: "ak_1",
    provider: "openrouter",
    last4: "abcd",
    maxConcurrency: null,
    monthlyQuotaUsd: null,
    quotaWindow: "monthly",
    monthCostUsd: 0,
    monthTokens: 0,
    sortOrder: 0,
    updatedAt: "2026-01-01T00:00:00.000Z",
    models: [],
  };

  it("accepts unverified and approved states", () => {
    expect(AdminKeyStatusSchema.parse({ ...base, zdr: { status: "unverified" } }).zdr).toEqual({
      status: "unverified",
    });
    expect(
      AdminKeyStatusSchema.parse({
        ...base,
        zdr: { status: "approved", retentionSource: "https://example.com/zdr", verifiedAt: "2026-11-08", stale: false },
      }).zdr,
    ).toEqual({
      status: "approved",
      retentionSource: "https://example.com/zdr",
      verifiedAt: "2026-11-08",
      stale: false,
    });
  });

  it("rejects approved without the attestation fields and legacy flat columns", () => {
    expect(AdminKeyStatusSchema.safeParse({ ...base, zdr: { status: "approved" } }).success).toBe(false);
    expect(
      AdminKeyStatusSchema.safeParse({
        ...base,
        zdr: { status: "approved", retentionSource: "https://example.com/zdr", verifiedAt: "2026-11-08" },
      }).success,
    ).toBe(false);
    expect(
      AdminKeyStatusSchema.safeParse({ ...base, zdr: { status: "approved", retentionSource: "https://e.com" } })
        .success,
    ).toBe(false);
    expect(
      AdminKeyStatusSchema.safeParse({ ...base, zdr: { status: "unverified" }, zdrStatus: "approved" }).success,
    ).toBe(false);
  });
});

describe("AdminUserBulkCreateInputSchema (#800)", () => {
  const row = { name: "王小明", email: "ming@example.edu" };

  it("accepts rows with and without an explicit password, lowercasing emails", () => {
    const parsed = AdminUserBulkCreateInputSchema.parse({
      rows: [row, { name: "陳小華", email: "Hua@Example.EDU", password: "temppassword-123!" }],
    });
    expect(parsed.rows[0]).toEqual(row);
    expect(parsed.rows[1]).toEqual({ name: "陳小華", email: "hua@example.edu", password: "temppassword-123!" });
  });

  it("rejects empty row lists, oversized batches, and bad rows", () => {
    expect(AdminUserBulkCreateInputSchema.safeParse({ rows: [] }).success).toBe(false);
    expect(
      AdminUserBulkCreateInputSchema.safeParse({ rows: Array.from({ length: ADMIN_USER_BULK_MAX + 1 }, () => row) })
        .success,
    ).toBe(false);
    expect(AdminUserBulkRowSchema.safeParse({ name: "", email: "a@b.c" }).success).toBe(false);
    expect(AdminUserBulkRowSchema.safeParse({ name: "x", email: "not-an-email" }).success).toBe(false);
    expect(AdminUserBulkRowSchema.safeParse({ name: "x", email: "a@b.c", password: "short" }).success).toBe(false);
  });

  it("parses per-row bulk results with generated passwords and conflict failures", () => {
    const result = AdminUserBulkCreateResultSchema.parse({
      created: [
        {
          user: {
            id: "u_1",
            name: "王小明",
            email: "ming@example.edu",
            isAdmin: false,
            disabled: false,
            createdAt: "2026-12-10T00:00:00Z",
          },
          temporaryPassword: "Abcdefghjkmnpqr",
        },
      ],
      failed: [{ line: 1, name: "陳小華", email: "hua@example.edu", code: "conflict" }],
    });
    expect(result.created[0]?.temporaryPassword).toBe("Abcdefghjkmnpqr");
    expect(result.failed[0]?.code).toBe("conflict");
    expect(result.failed[0]?.line).toBe(1);
    expect(
      AdminUserBulkCreateResultSchema.parse({
        created: [],
        failed: [{ line: 2, name: "x", email: "a@b.c", code: "error" }],
      }).failed[0]?.code,
    ).toBe("error");
    expect(
      AdminUserBulkCreateResultSchema.safeParse({
        created: [],
        failed: [{ line: 0, name: "x", email: "a@b.c", code: "boom" }],
      }).success,
    ).toBe(false);
  });
});

describe("IdentitySummarySchema", () => {
  it("accepts an email-only, an SSO-only, and a combined account", () => {
    expect(
      IdentitySummarySchema.parse({
        email: { email: "a@example.com", verified: true },
        pendingEmail: null,
        oauth: {},
        methods: ["email"],
        reauthExpiresAt: null,
      }).methods,
    ).toEqual(["email"]);
    expect(
      IdentitySummarySchema.parse({
        email: null,
        pendingEmail: null,
        oauth: { google: { email: null, linkedAt: "2026-01-01T00:00:00.000Z" } },
        methods: ["google"],
        reauthExpiresAt: null,
      }).oauth.google?.linkedAt,
    ).toBe("2026-01-01T00:00:00.000Z");
    expect(
      IdentitySummarySchema.safeParse({
        email: { email: "a@example.com", verified: true },
        pendingEmail: null,
        oauth: { google: { email: null, linkedAt: "2026-01-01T00:00:00.000Z" } },
        methods: ["email", "google"],
        reauthExpiresAt: null,
      }).success,
    ).toBe(true);
  });

  it("accepts an anonymous account with no sign-in methods yet", () => {
    expect(
      IdentitySummarySchema.safeParse({
        email: null,
        pendingEmail: null,
        oauth: {},
        methods: [],
        reauthExpiresAt: null,
      }).success,
    ).toBe(true);
  });

  it("rejects methods outside the provider set and duplicate provider links via the map shape", () => {
    expect(
      IdentitySummarySchema.safeParse({
        email: null,
        pendingEmail: null,
        oauth: {},
        methods: ["carrier_pigeon"],
        reauthExpiresAt: null,
      }).success,
    ).toBe(false);
    const forgedWithUnknownProvider = {
      email: null,
      pendingEmail: null,
      oauth: Object.assign(Object.create(null), {
        google: { email: null, linkedAt: "2026-01-01T00:00:00.000Z" },
        google2: {},
      }),
      methods: ["google"],
      reauthExpiresAt: null,
    };
    expect(IdentitySummarySchema.safeParse(forgedWithUnknownProvider).success).toBe(false);
  });

  it("rejects methods that do not exactly match the derived email/oauth set", () => {
    expect(
      IdentitySummarySchema.safeParse({
        email: null,
        pendingEmail: null,
        oauth: {},
        methods: ["email"],
        reauthExpiresAt: null,
      }).success,
    ).toBe(false);
    expect(
      IdentitySummarySchema.safeParse({
        email: null,
        pendingEmail: null,
        oauth: { google: { email: null, linkedAt: "2026-01-01T00:00:00.000Z" } },
        methods: [],
        reauthExpiresAt: null,
      }).success,
    ).toBe(false);
    expect(
      IdentitySummarySchema.safeParse({
        email: { email: "a@example.com", verified: true },
        pendingEmail: null,
        oauth: {},
        methods: ["email", "email"],
        reauthExpiresAt: null,
      }).success,
    ).toBe(false);
  });

  it("rejects a pendingEmail equal to the current email or malformed", () => {
    const base = {
      email: { email: "a@example.com", verified: true },
      oauth: {},
      methods: ["email"],
      reauthExpiresAt: null,
    };
    expect(IdentitySummarySchema.safeParse({ ...base, pendingEmail: "a@example.com" }).success).toBe(false);
    expect(IdentitySummarySchema.safeParse({ ...base, pendingEmail: "not-an-email" }).success).toBe(false);
    expect(IdentitySummarySchema.safeParse({ ...base, pendingEmail: "b@example.com" }).success).toBe(true);
  });
});

describe("report response schemas", () => {
  const indicators = {
    c1: { level: 0, turns: [1], evidence: "e" },
    c2: { level: 0, turns: [1], evidence: "e" },
    s1: { level: 0, turns: [1], evidence: "e" },
    s2: { level: 0, turns: [1], evidence: "e" },
    a1: { level: 0, turns: [1], evidence: "e" },
    a2: { level: 0, turns: [1], evidence: "e" },
  };
  const analysis = { stated: false as const, doing: { text: "d", turns: [1] } };

  it("TeacherReportSchema parses a ready report with shown engagement", () => {
    const report = TeacherReportSchema.parse({
      role: "teacher",
      topicTitle: "t",
      classReport: null,
      engagementVisibility: { classReport: true, student: true },
      students: [
        {
          participantId: "p_1",
          participantName: "小明",
          participantKind: "member",
          pseudonym: "學生1",
          analysis,
          indicators,
          engagement: { visibility: "shown", value: null },
          violations: [],
          positions: [],
        },
      ],
    });
    expect(report.students[0]?.engagement).toEqual({ visibility: "shown", value: null });
  });

  it("rejects engagement that mixes the disclosure variants", () => {
    const base = {
      role: "teacher" as const,
      topicTitle: "t",
      classReport: null,
      engagementVisibility: { classReport: false, student: false },
      students: [
        {
          participantId: "p_1",
          participantName: "小明",
          participantKind: "member",
          pseudonym: "學生1",
          analysis: null,
          indicators: null,
          violations: [],
          positions: [],
        },
      ],
    };
    expect(
      TeacherReportSchema.safeParse({ ...base, students: [{ ...base.students[0], engagement: null }] }).success,
    ).toBe(false);
    expect(
      TeacherReportSchema.safeParse({
        ...base,
        students: [{ ...base.students[0], engagement: { visibility: "shown" } }],
      }).success,
    ).toBe(false);
    expect(
      TeacherReportSchema.safeParse({
        ...base,
        students: [{ ...base.students[0], engagement: { visibility: "hidden", value: null } }],
      }).success,
    ).toBe(false);
  });

  it("StudentReportSchema parses with hidden engagement", () => {
    expect(
      StudentReportSchema.parse({
        role: "student",
        topicTitle: "t",
        participantName: "小明",
        pseudonym: "學生1",
        analysis: null,
        indicators: null,
        engagement: { visibility: "hidden" },
        violations: [],
        positions: [],
      }).engagement,
    ).toEqual({ visibility: "hidden" });
  });

  it("#435: activity history accepts percentages only on finished activities", () => {
    const at = "2026-12-01T00:00:00.000Z";
    const finished = {
      id: "a",
      mode: "live",
      topicTitle: "Justice",
      idleTimeoutMinutes: 5,
      createdAt: at,
      finishedAt: at,
    };
    expect(ListedActivitySchema.parse(finished)).toEqual(finished);
    for (const reportProgress of [0, 64, 100]) {
      const entry = { ...finished, reportProgress };
      expect(ListedActivitySchema.parse(entry)).toEqual(entry);
      expect(ListedActivitySchema.safeParse({ ...entry, finishedAt: null }).success).toBe(false);
    }
    for (const reportProgress of [-1, 0.5, 101]) {
      expect(ListedActivitySchema.safeParse({ ...finished, reportProgress }).success).toBe(false);
    }
  });

  it("ReportStatusResponseSchema rejects illegal state combinations", () => {
    const studentReport = {
      role: "student" as const,
      topicTitle: "t",
      participantName: "小明",
      pseudonym: "學生1",
      analysis: null,
      indicators: null,
      engagement: { visibility: "hidden" as const },
      violations: [],
      positions: [],
    };
    expect(ReportStatusResponseSchema.safeParse({ status: "pending" }).success).toBe(true);
    expect(ReportStatusResponseSchema.safeParse({ status: "generating" }).success).toBe(false);
    expect(ReportStatusResponseSchema.safeParse({ status: "failed" }).success).toBe(false);
    expect(ReportStatusResponseSchema.safeParse({ status: "failed", error: { code: "bogus_code" } }).success).toBe(
      false,
    );
    expect(ReportStatusResponseSchema.safeParse({ status: "partial", report: studentReport }).success).toBe(false);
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
        missing: [],
      }).success,
    ).toBe(false);
    expect(
      ReportStatusResponseSchema.safeParse({
        status: "ready",
        report: {
          role: "teacher",
          topicTitle: "t",
          classReport: null,
          engagementVisibility: { classReport: false, student: false },
          students: [],
        },
      }).success,
    ).toBe(false);
    expect(ReportStatusResponseSchema.safeParse({ status: "ready", report: studentReport }).success).toBe(true);
    expect(
      ReportStatusResponseSchema.safeParse({
        status: "partial",
        report: {
          role: "teacher",
          topicTitle: "t",
          classReport: null,
          engagementVisibility: { classReport: false, student: false },
          students: [],
        },
        missing: ["class_report"],
      }).success,
    ).toBe(true);
  });
});

describe("Stored* codecs", () => {
  it("StoredTeacherReportCodec parses bare legacy JSON, enveloped v1 JSON, and current v2 JSON", () => {
    expect(StoredTeacherReportCodec.decode({ topicTitle: "t", classReport: null })).toEqual({
      topicTitle: "t",
      classReport: null,
    });
    expect(StoredTeacherReportCodec.decode({ v: 1, data: { topicTitle: "t", classReport: null } })).toEqual({
      topicTitle: "t",
      classReport: null,
    });
    expect(StoredTeacherReportCodec.decode({ v: 2, data: { topicTitle: "t", classReport: null } })).toEqual({
      topicTitle: "t",
      classReport: null,
    });
    expect(() => StoredTeacherReportCodec.decode({ v: 3, data: { topicTitle: "t", classReport: null } })).toThrow();
    expect(() => StoredTeacherReportCodec.decode({ topicTitle: "t" })).toThrow();
    expect(StoredTeacherReportCodec.encode({ topicTitle: "t", classReport: null })).toEqual({
      v: 2,
      data: { topicTitle: "t", classReport: null },
    });
  });

  it("StoredStudentReportsCodec upcasts rows from before indicators, engagement, and participantName existed", () => {
    const legacy = {
      p_1: { pseudonym: "學生1", analysis: null, violations: [], positions: [] },
    };
    const parsed = StoredStudentReportsCodec.decode(legacy);
    expect(parsed.p_1?.pseudonym).toBe("學生1");
    expect(parsed.p_1?.participantName).toBe("學生1");
    expect(parsed.p_1?.indicators).toBeNull();
    expect(() => StoredStudentReportsCodec.decode({ p_1: { analysis: null } })).toThrow();
    expect(() => StoredStudentReportsCodec.decode({ v: 2, data: {} })).toThrow();
  });
});

describe("ActivitySelfStatusSchema (#1030)", () => {
  const base = {
    participantId: "p_1",
    status: "active",
    conclusionProposed: false,
    rounds: 2,
    lastActiveAt: "2026-01-01T00:00:00.000Z",
    concludedAt: null,
    idleTimeoutMinutes: 5,
    finishedAt: null,
  };

  it("accepts every participant status and nullable timestamps", () => {
    for (const status of StudentLiveSchema.shape.status.options) {
      expect(ActivitySelfStatusSchema.safeParse({ ...base, status }).success).toBe(true);
    }
    expect(
      ActivitySelfStatusSchema.safeParse({
        ...base,
        status: "concluded",
        conclusionProposed: true,
        concludedAt: "2026-01-01T00:01:00.000Z",
        finishedAt: "2026-01-01T02:00:00.000Z",
      }).success,
    ).toBe(true);
    expect(ActivitySelfStatusSchema.safeParse({ ...base, status: "sleeping" }).success).toBe(false);
  });
});

describe("lifecycle applied across the wire types", () => {
  it("InviteInfoSchema, ActivityInfoSchema, ActivityLiveSchema accept both states", () => {
    const topic = { id: "t_1", classroomId: null, title: "t", statement: "s", prompts: [], axes: [] };
    expect(
      InviteInfoSchema.safeParse({
        token: "k",
        activityId: "a",
        classroomName: "c",
        topic,
        status: "active",
        finishedAt: null,
      }).success,
    ).toBe(true);
    expect(
      InviteInfoSchema.safeParse({
        token: "k",
        activityId: "a",
        classroomName: "c",
        topic,
        status: "finished",
        finishedAt: "2026-01-01T00:00:00.000Z",
      }).success,
    ).toBe(true);
    expect(
      ActivityInfoSchema.safeParse({
        id: "a_1",
        classroomId: "c_1",
        classroomName: "c",
        participantId: null,
        participantKind: null,
        mode: "live",
        joinCode: "abcdef",
        joinUrl: "/join/abcdef",
        idleTimeoutMinutes: 5,
        topic,
        status: "active",
        finishedAt: null,
      }).success,
    ).toBe(true);
    expect(
      ActivityInfoSchema.safeParse({
        id: "a_1",
        classroomId: "c_1",
        classroomName: "c",
        participantId: null,
        participantKind: null,
        mode: "live",
        topic,
        status: "active",
        finishedAt: null,
      }).success,
    ).toBe(false);
    expect(
      ActivityLiveSchema.safeParse({
        activityId: "a_1",
        idleTimeoutMinutes: 5,
        status: "finished",
        finishedAt: "2026-01-01T00:00:00.000Z",
        asOf: "2026-01-01T00:00:00.000Z",
        joinCode: null,
        joinUrl: null,
        systemHealth: { kind: "healthy" },
        byokQuota: { kind: "unused" },
        students: [],
      }).success,
    ).toBe(true);
    expect(
      ActivityLiveSchema.safeParse({
        activityId: "a_1",
        idleTimeoutMinutes: 5,
        status: "finished",
        finishedAt: "2026-01-01T00:00:00.000Z",
        asOf: "2026-01-01T00:00:00.000Z",
        joinCode: null,
        joinUrl: null,
        systemHealth: { kind: "degraded", scope: "teacher", providers: ["glm"], retryableAt: null },
        byokQuota: { kind: "exhausted", providers: ["glm"] },
        students: [],
      }).success,
    ).toBe(true);
    expect(
      ActivityLiveSchema.safeParse({
        activityId: "a_1",
        idleTimeoutMinutes: 5,
        status: "finished",
        finishedAt: "2026-01-01T00:00:00.000Z",
        asOf: "2026-01-01T00:00:00.000Z",
        systemHealth: { kind: "degraded", scope: "classroom", providers: ["glm"], retryableAt: null },
        byokQuota: { kind: "unused" },
        students: [],
      }).success,
    ).toBe(false);
    expect(
      ActivityLiveSchema.safeParse({
        activityId: "a_1",
        idleTimeoutMinutes: 5,
        status: "finished",
        finishedAt: "2026-01-01T00:00:00.000Z",
        asOf: "2026-01-01T00:00:00.000Z",
        systemHealth: { kind: "healthy" },
        byokQuota: { kind: "warning", providers: [] },
        students: [],
      }).success,
    ).toBe(false);
    expect(
      ActivityLiveSchema.safeParse({
        activityId: "a_1",
        idleTimeoutMinutes: 5,
        status: "finished",
        finishedAt: "2026-01-01T00:00:00.000Z",
        asOf: "2026-01-01T00:00:00.000Z",
        students: [],
      }).success,
    ).toBe(false);
  });

  it("CalendarEventSchema.activity carries the lifecycle and ClassroomSummarySchema lists active activities", () => {
    const event = CalendarEventSchema.safeParse({
      id: "cal_1",
      classroomId: "c_1",
      title: "t",
      startsAt: "2026-01-01T00:00:00.000Z",
      endsAt: null,
      note: "",
      topicId: null,
      activity: { id: "a_1", status: "finished", finishedAt: "2026-01-01T00:00:00.000Z" },
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    });
    expect(event.success).toBe(true);
    const valid = {
      id: "c_1",
      name: "c",
      role: "teacher",
      teacherName: "T",
      memberCount: 1,
      code: null,
      url: null,
      createdAt: "2026-01-01T00:00:00.000Z",
    };
    const summary = ClassroomSummarySchema.safeParse({
      ...valid,
      currentActivities: [
        {
          activityId: "a_1",
          topicId: "t_1",
          topicTitle: "t",
          topicStatement: "s",
          mode: "live",
          idleTimeoutMinutes: 5,
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      ],
    });
    expect(summary.success).toBe(true);
    expect(
      ClassroomSummarySchema.safeParse({
        ...valid,
        current: {
          activityId: "a_1",
          topicId: "t_1",
          topicTitle: "t",
          topicStatement: "s",
          status: "active",
          finishedAt: null,
        },
      }).success,
    ).toBe(false);
  });
});

describe("PreferencesSchema", () => {
  it("parses only the preferences an account has stored and ignores unknown keys", () => {
    expect(PreferencesSchema.parse({ theme: "dark", tourSeen: true, futureKey: 1 })).toEqual({
      theme: "dark",
      tourSeen: true,
    });
    expect(PreferencesSchema.parse({})).toEqual({});
  });

  it("stores a button color only as a lowercase six-digit hex code", () => {
    expect(PreferencesSchema.parse({ buttonColor: "#8fa3b5" })).toEqual({ buttonColor: "#8fa3b5" });
    for (const buttonColor of ["#8FA3B5", "#abc", "8fa3b5", "rgb(1, 2, 3)", "#8fa3b5ff"]) {
      expect(PreferencesSchema.safeParse({ buttonColor }).success).toBe(false);
    }
  });

  it("rejects out-of-range values", () => {
    expect(PreferencesSchema.safeParse({ voiceVolume: 1.5 }).success).toBe(false);
    expect(PreferencesSchema.safeParse({ theme: "sepia" }).success).toBe(false);
    expect(
      PreferencesSchema.safeParse({
        termHistory: Array.from({ length: 31 }, () => ({ term: "x", at: "2026-12-01T00:00:00.000Z" })),
      }).success,
    ).toBe(false);
  });
});

describe("PreferencesPatchSchema", () => {
  it("accepts a partial patch and rejects an empty one or unknown keys", () => {
    expect(PreferencesPatchSchema.parse({ uxSound: true })).toEqual({ uxSound: true });
    expect(PreferencesPatchSchema.parse({ uxSoundVolume: 0.35 })).toEqual({ uxSoundVolume: 0.35 });
    expect(PreferencesPatchSchema.safeParse({}).success).toBe(false);
    expect(PreferencesPatchSchema.safeParse({ uxSound: true, futureKey: 1 }).success).toBe(false);
    expect(PreferencesPatchSchema.safeParse({ uxSoundVolume: 1.5 }).success).toBe(false);
    expect(PreferencesPatchSchema.safeParse({ uxSoundVolume: -0.1 }).success).toBe(false);
  });

  it("rejects a patch whose only key is undefined and term entries with unknown keys or bad values", () => {
    expect(PreferencesPatchSchema.safeParse({ theme: undefined }).success).toBe(false);
    expect(
      PreferencesPatchSchema.safeParse({ termHistory: [{ term: "x", at: "2026-12-01T00:00:00.000Z", extra: 1 }] })
        .success,
    ).toBe(false);
    expect(PreferencesPatchSchema.safeParse({ termHistory: [{ term: "x", at: "not-a-date" }] }).success).toBe(false);
  });
});

describe("sanitizePreferences", () => {
  it("drops unknown keys and reports whether the input needed canonicalization", () => {
    expect(sanitizePreferences({ theme: "dark", staleKey: "x" })).toEqual({
      preferences: { theme: "dark" },
      dirty: true,
    });
    expect(sanitizePreferences({ theme: "dark", tourSeen: true })).toEqual({
      preferences: { theme: "dark", tourSeen: true },
      dirty: false,
    });
    expect(sanitizePreferences({})).toEqual({ preferences: {}, dirty: false });
  });

  it("keeps valid sibling keys when one stored value violates the schema", () => {
    expect(sanitizePreferences({ voiceVolume: 9, theme: "dark" })).toEqual({
      preferences: { theme: "dark" },
      dirty: true,
    });
  });

  it("keeps valid termHistory entries when only some violate the schema", () => {
    const history = [
      { term: "正義", at: "2026-12-01T00:00:00.000Z" },
      { term: "bad", at: "not-a-date" },
      { term: "德行", at: "2026-12-02T00:00:00.000Z" },
    ];
    expect(sanitizePreferences({ theme: "dark", termHistory: history })).toEqual({
      preferences: {
        theme: "dark",
        termHistory: [history[0], history[2]],
      },
      dirty: true,
    });
  });

  it("is immune to prototype-chain keys in stored blobs", () => {
    const poisoned = JSON.parse('{"__proto__":{"theme":"dark"},"constructor":"x","theme":"dark"}');
    expect(sanitizePreferences(poisoned)).toEqual({ preferences: { theme: "dark" }, dirty: true });
    expect(sanitizePreferences(JSON.parse('{"__proto__":{"theme":"dark"}}'))).toEqual({
      preferences: {},
      dirty: true,
    });
    expect(() => sanitizePreferences(JSON.parse('{"__proto__":{"frozen":1},"theme":"dark"}'))).not.toThrow();
  });

  it("treats non-object input as dirty empty", () => {
    expect(sanitizePreferences(null)).toEqual({ preferences: {}, dirty: true });
    expect(sanitizePreferences([1, 2])).toEqual({ preferences: {}, dirty: true });
    expect(sanitizePreferences("junk")).toEqual({ preferences: {}, dirty: true });
    expect(sanitizePreferences(undefined)).toEqual({ preferences: {}, dirty: false });
  });
});

describe("TtsInputSchema", () => {
  it("defaults the voice style to elder and accepts every supported style", () => {
    expect(TtsInputSchema.parse({ text: "你好", lang: "zh" })).toEqual({
      text: "你好",
      lang: "zh",
      voiceStyle: "elder",
    });
    expect(TtsInputSchema.parse({ text: "hi", lang: "en", voiceStyle: "natural" })).toEqual({
      text: "hi",
      lang: "en",
      voiceStyle: "natural",
    });
  });

  it("rejects unknown voice styles and keeps the text and lang bounds", () => {
    expect(TtsInputSchema.safeParse({ text: "hi", lang: "zh", voiceStyle: "robot" }).success).toBe(false);
    expect(TtsInputSchema.safeParse({ text: "", lang: "zh" }).success).toBe(false);
    expect(TtsInputSchema.safeParse({ text: "hi", lang: "it" }).success).toBe(false);
    expect(TtsInputSchema.safeParse({ text: "x".repeat(4001), lang: "zh" }).success).toBe(false);
  });
});

describe("AdminHealthSchema", () => {
  const entry = {
    provider: "openrouter",
    model: "z-ai/glm-5.3-flash",
    credential: "platform",
    inFlight: 1,
    inFlightProvider: 1,
    cooldown: true,
    failureClass: "rate_limit",
    failures: 5,
    leases: 1,
    tombstones: 0,
  };

  it("accepts a health report with an idle storage probe", () => {
    expect(
      AdminHealthSchema.parse({
        ledger: { degraded: false, credentials: [entry] },
        storage: { bytes: 0, limitBytes: 10_000_000_000, state: "ok" },
      }),
    ).toEqual({
      ledger: { degraded: false, credentials: [{ ...entry }] },
      storage: { bytes: 0, limitBytes: 10_000_000_000, state: "ok" },
    });
  });

  it("accepts every storage state and a null failure class on a cooling-free entry", () => {
    for (const state of ["ok", "warning", "critical", "unknown"]) {
      expect(
        AdminHealthSchema.parse({
          ledger: { degraded: true, credentials: [] },
          storage: { bytes: 9, limitBytes: 10, state },
        }).storage.state,
      ).toBe(state);
    }
    expect(
      AdminHealthSchema.parse({
        ledger: { degraded: false, credentials: [{ ...entry, cooldown: false, failureClass: null }] },
        storage: { bytes: 9, limitBytes: 10, state: "ok" },
      }).ledger.credentials[0]?.failureClass,
    ).toBeNull();
  });

  it("rejects unknown failure classes, negative counters, and unknown storage states", () => {
    const report = {
      ledger: { degraded: false, credentials: [entry] },
      storage: { bytes: 9, limitBytes: 10, state: "ok" },
    };
    expect(
      AdminHealthSchema.safeParse({
        ...report,
        ledger: { degraded: false, credentials: [{ ...entry, failureClass: "timeout" }] },
      }).success,
    ).toBe(false);
    expect(
      AdminHealthSchema.safeParse({
        ...report,
        ledger: { degraded: false, credentials: [{ ...entry, inFlight: -1 }] },
      }).success,
    ).toBe(false);
    expect(AdminHealthSchema.safeParse({ ...report, storage: { ...report.storage, state: "full" } }).success).toBe(
      false,
    );
    expect(AdminHealthSchema.safeParse({ ...report, storage: { ...report.storage, limitBytes: 0 } }).success).toBe(
      false,
    );
  });
});

describe("guest solo and participant kind schemas", () => {
  it("parses GuestSoloSessionSchema and GuestSoloStartInputSchema", () => {
    expect(
      GuestSoloSessionSchema.parse({
        guestId: "g_123",
        threadId: "solo_456",
        expiresAt: "2026-12-09T00:00:00.000Z",
      }),
    ).toEqual({
      guestId: "g_123",
      threadId: "solo_456",
      expiresAt: "2026-12-09T00:00:00.000Z",
    });
    expect(GuestSoloSessionSchema.safeParse({ guestId: "", threadId: "solo_1", expiresAt: "bad" }).success).toBe(false);
    expect(GuestSoloStartInputSchema.parse({})).toEqual({});
    expect(GuestSoloStartInputSchema.parse({ fresh: true })).toEqual({ fresh: true });
  });

  it("requires participantKind on ActivityInfo and TeacherStudentEntry, and kind on StudentLive", () => {
    expect(ParticipantKindSchema.parse("guest")).toBe("guest");
    expect(ParticipantKindSchema.parse("member")).toBe("member");
    expect(ParticipantKindSchema.parse("teacher")).toBe("teacher");
    expect(
      StudentLiveSchema.safeParse({
        id: "p_1",
        name: "Guest",
        kind: "guest",
        status: "active",
        rounds: 1,
        lastActiveAt: "2026-12-08T00:00:00.000Z",
        concludedAt: null,
        conclusionProposed: false,
        flags: [],
        tone: null,
        mode: null,
      }).success,
    ).toBe(true);
    expect(
      StudentLiveSchema.safeParse({
        id: "p_1",
        name: "Guest",
        status: "active",
        rounds: 1,
        lastActiveAt: "2026-12-08T00:00:00.000Z",
        concludedAt: null,
        conclusionProposed: false,
        flags: [],
        tone: null,
      }).success,
    ).toBe(false);
    expect(
      TeacherStudentEntrySchema.safeParse({
        participantId: "p_1",
        participantName: "Guest",
        participantKind: "guest",
        pseudonym: "學生1",
        analysis: null,
        indicators: null,
        engagement: { visibility: "shown", value: null },
        violations: [],
        positions: [],
      }).success,
    ).toBe(true);
    expect(
      TeacherStudentEntrySchema.safeParse({
        participantId: "p_1",
        participantName: "Guest",
        pseudonym: "學生1",
        analysis: null,
        indicators: null,
        engagement: { visibility: "shown", value: null },
        violations: [],
        positions: [],
      }).success,
    ).toBe(false);
  });
});

describe("password length policy (#617)", () => {
  const SET_PASSWORD_SCHEMAS = [
    ["RegisterInputSchema", RegisterInputSchema],
    ["SignupInputSchema", SignupInputSchema],
    ["PasswordResetInputSchema", PasswordResetInputSchema],
    ["PasswordChangeInputSchema", PasswordChangeInputSchema],
    ["BindEmailInputSchema", BindEmailInputSchema],
    ["AdminUserCreateInputSchema", AdminUserCreateInputSchema],
  ] as const;

  const inputs = {
    RegisterInputSchema: {
      key: "password",
      base: { code: "abcd12", email: "u@socrates.tw", name: "小明", tosAccepted: true },
    },
    SignupInputSchema: { key: "password", base: { email: "u@socrates.tw", name: "小明", tosAccepted: true } },
    PasswordResetInputSchema: { key: "password", base: { token: "t".repeat(16) } },
    PasswordChangeInputSchema: { key: "newPassword", base: { currentPassword: "legacy-pass-1" } },
    BindEmailInputSchema: { key: "password", base: { email: "u@socrates.tw" } },
    AdminUserCreateInputSchema: { key: "password", base: { name: "小明", email: "u@socrates.tw" } },
  } as const;

  it.each(SET_PASSWORD_SCHEMAS)("%s accepts 15 and 128, rejects 14 and 129", (_name, Schema) => {
    const { key, base } = inputs[_name];
    expect(Schema.safeParse({ ...base, [key]: "a".repeat(15) }).success).toBe(true);
    expect(Schema.safeParse({ ...base, [key]: "a".repeat(128) }).success).toBe(true);
    expect(Schema.safeParse({ ...base, [key]: "a".repeat(14) }).success).toBe(false);
    expect(Schema.safeParse({ ...base, [key]: "a".repeat(129) }).success).toBe(false);
  });

  it.each(SET_PASSWORD_SCHEMAS)(
    "%s tags out-of-bound password issues with the rule error and vars",
    (_name, Schema) => {
      const { key, base } = inputs[_name];
      for (const [length, error] of [
        [PASSWORD_MIN - 1, "password_too_short"],
        [PASSWORD_MAX + 1, "password_too_long"],
      ] as const) {
        const result = Schema.safeParse({ ...base, [key]: "a".repeat(length) });
        expect(result.success).toBe(false);
        if (result.success) throw new Error("expected a parse failure");
        expect(result.error.issues).toHaveLength(1);
        const [issue] = result.error.issues;
        expect(issue).toMatchObject({
          code: "custom",
          path: [key],
          params: { error, vars: { min: PASSWORD_MIN, max: PASSWORD_MAX } },
        });
      }
    },
  );

  it("keeps LoginInputSchema issues untagged so login errors stay generic validation", () => {
    for (const password of ["a".repeat(7), "a".repeat(PASSWORD_MAX + 1)]) {
      const result = LoginInputSchema.safeParse({ email: "u@socrates.tw", password });
      expect(result.success).toBe(false);
      if (result.success) throw new Error("expected a parse failure");
      expect(result.error.issues.some((issue) => issue.code === "custom")).toBe(false);
    }
  });

  it("leaves malformed password types untagged", () => {
    const result = SignupInputSchema.safeParse({
      email: "u@socrates.tw",
      name: "小明",
      tosAccepted: true,
      password: 42,
    });
    expect(result.success).toBe(false);
    if (result.success) throw new Error("expected a parse failure");
    expect(result.error.issues.some((issue) => issue.code === "custom")).toBe(false);
    expect(result.error.issues[0]?.code).toBe("invalid_type");
  });

  it("keeps LoginInputSchema at min 8 so legacy short passwords still sign in", () => {
    expect(LoginInputSchema.safeParse({ email: "u@socrates.tw", password: "a".repeat(8) }).success).toBe(true);
    expect(LoginInputSchema.safeParse({ email: "u@socrates.tw", password: "a".repeat(7) }).success).toBe(false);
    expect(LoginInputSchema.safeParse({ email: "u@socrates.tw", password: "a".repeat(128) }).success).toBe(true);
    expect(LoginInputSchema.safeParse({ email: "u@socrates.tw", password: "a".repeat(129) }).success).toBe(false);
  });

  it("exports the shared bounds and keeps ReauthPasswordInputSchema unchanged", () => {
    expect(PASSWORD_MIN).toBe(15);
    expect(PASSWORD_MAX).toBe(128);
    expect(ReauthPasswordInputSchema.safeParse({ password: "a".repeat(1) }).success).toBe(true);
    expect(ReauthPasswordInputSchema.safeParse({ password: "a".repeat(15) }).success).toBe(true);
  });
});

describe("schemaApiErrorOf (#684)", () => {
  const tagged = (error: string, vars?: unknown): z.core.$ZodIssue => ({
    code: "custom",
    path: [],
    message: "declared",
    params: vars === undefined ? { error } : { error, vars },
  });

  const issueOf = (schema: z.ZodType, input: unknown): z.core.$ZodIssue => {
    const result = schema.safeParse(input);
    if (result.success) throw new Error("expected a parse failure");
    const [issue] = result.error.issues;
    if (issue === undefined) throw new Error("expected an issue");
    return issue;
  };

  it("projects a single tagged issue into its declared 422 ApiError with vars", () => {
    const short = NewPasswordFieldSchema.safeParse("a".repeat(PASSWORD_MIN - 1));
    expect(short.success).toBe(false);
    const error = schemaApiErrorOf(short.success ? [] : short.error.issues);
    expect(error).toBeInstanceOf(ApiError);
    expect(error?.status).toBe(422);
    expect(error?.code).toBe("password_too_short");
    expect(error?.vars).toEqual({ min: PASSWORD_MIN, max: PASSWORD_MAX });

    const long = NewPasswordFieldSchema.safeParse("a".repeat(PASSWORD_MAX + 1));
    expect(long.success).toBe(false);
    const longError = schemaApiErrorOf(long.success ? [] : long.error.issues);
    expect(longError?.code).toBe("password_too_long");
    expect(longError?.vars).toEqual({ min: PASSWORD_MIN, max: PASSWORD_MAX });
  });

  it("returns null when any issue is untagged", () => {
    const both = SignupInputSchema.safeParse({
      email: "nope",
      name: "小明",
      tosAccepted: true,
      password: "a".repeat(PASSWORD_MIN - 1),
    });
    expect(both.success).toBe(false);
    expect(schemaApiErrorOf(both.success ? [] : both.error.issues)).toBeNull();
    expect(schemaApiErrorOf([issueOf(z.string().min(2), "a")])).toBeNull();
    expect(schemaApiErrorOf([tagged("password_too_short"), issueOf(z.string().min(2), "a")])).toBeNull();
  });

  it("returns null when tagged issues disagree on the declared error or vars", () => {
    expect(schemaApiErrorOf([tagged("password_too_short"), tagged("password_too_long")])).toBeNull();
    expect(
      schemaApiErrorOf([tagged("password_too_short", { min: 15 }), tagged("password_too_short", { min: 16 })]),
    ).toBeNull();
  });

  it("agrees on repeated identical declarations", () => {
    const error = schemaApiErrorOf([tagged("weak_password"), tagged("weak_password")]);
    expect(error?.code).toBe("weak_password");
    expect(error?.vars).toEqual({});
  });

  it("returns null for the empty set", () => {
    expect(schemaApiErrorOf([])).toBeNull();
  });

  it("treats malformed declarations as untagged", () => {
    expect(schemaApiErrorOf([tagged("not_a_real_code")])).toBeNull();
    expect(schemaApiErrorOf([tagged("password_too_short", { min: true })])).toBeNull();
    expect(schemaApiErrorOf([tagged("password_too_short", "bad")])).toBeNull();
    expect(
      schemaApiErrorOf([
        issueOf(
          z.string().check((ctx) => {
            ctx.issues.push({ code: "custom", input: ctx.value, message: "bare" });
          }),
          1,
        ),
      ]),
    ).toBeNull();
  });
});

describe("BackgroundTaskSchema", () => {
  it("discriminates report and topic generation tasks with shared status fields", () => {
    const base = {
      id: "task-1",
      status: "running" as const,
      progress: 50,
      title: "T",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      error: null,
    };
    expect(
      BackgroundTaskSchema.parse({ ...base, kind: "report_generation", classroomId: "c1", activityId: "a1" }),
    ).toMatchObject({ kind: "report_generation", activityId: "a1" });
    expect(
      BackgroundTaskSchema.parse({
        ...base,
        kind: "topic_generation",
        classroomId: null,
        direction: "justice",
        drafts: null,
      }),
    ).toMatchObject({ kind: "topic_generation", direction: "justice" });
    expect(
      BackgroundTaskSchema.safeParse({ ...base, kind: "other", classroomId: null, direction: "x", drafts: null })
        .success,
    ).toBe(false);
  });
});

describe("socratic mode projection", () => {
  it("accepts the six canonical modes and rejects anything else", () => {
    for (const mode of ["probing", "challenging", "confirming", "thinking", "summarizing", "lookup"]) {
      expect(SocraticModeSchema.safeParse(mode).success).toBe(true);
    }
    for (const bad of ["prodding", "", "PROBING", null]) {
      expect(SocraticModeSchema.safeParse(bad).success).toBe(false);
    }
  });

  it("ChatTurnEventSchema carries a mode declaration event with its mode", () => {
    const parsed = ChatTurnEventSchema.safeParse({
      version: 1,
      entryId: 3,
      turn: 1,
      occurredAt: 1_800_000_000_000,
      kind: "mode",
      mode: "challenging",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.kind === "mode" && parsed.data.mode).toBe("challenging");
    expect(
      ChatTurnEventSchema.safeParse({
        version: 1,
        entryId: 3,
        turn: 1,
        occurredAt: 1_800_000_000_000,
        kind: "mode",
      }).success,
    ).toBe(false);
    expect(
      ChatTurnEventSchema.safeParse({
        version: 1,
        entryId: 3,
        turn: 1,
        occurredAt: 1_800_000_000_000,
        kind: "mode",
        mode: "nonsense",
      }).success,
    ).toBe(false);
  });

  it("StudentLiveSchema exposes the latest declared mode, nullable for never-declared students", () => {
    const base = {
      id: "s1",
      name: "王小明",
      kind: "member",
      status: "active",
      rounds: 2,
      lastActiveAt: "2025-01-01T00:00:00Z",
      concludedAt: null,
      conclusionProposed: false,
      flags: null,
      tone: null,
    };
    expect(StudentLiveSchema.safeParse({ ...base, mode: "thinking" }).success).toBe(true);
    expect(StudentLiveSchema.safeParse({ ...base, mode: null }).success).toBe(true);
    expect(StudentLiveSchema.safeParse({ ...base, mode: "daydreaming" }).success).toBe(false);
    expect(StudentLiveSchema.safeParse(base).success).toBe(false);
  });
});
