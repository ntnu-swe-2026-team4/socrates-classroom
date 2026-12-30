import { z } from "zod";
import {
  ClassReportSchema,
  EngagementSchema,
  EngagementVisibilitySchema,
  LiveFlagSchema,
  LiveToneSchema,
  ReportPositionSchema,
  StudentAnalysisSchema,
  ThinkingIndicatorsSchema,
  VIOLATION_TYPES,
  ViolationSliceSchema,
  type ViolationType,
} from "./reports";
import { StudentReportEntryV1Schema } from "./stored";
import { AXES_MAX, AxisSchema, TopicDraftSchema } from "./topics";
import { withLifecycle } from "./lifecycle";
import { AvatarChoiceSchema, AvatarTokenSchema } from "./avatar";
export {
  AVATAR_COLORS,
  AVATAR_IMAGE_VERSION_PATTERN,
  AvatarChoiceSchema,
  AvatarTokenSchema,
  coerceAvatarOrNull,
  type AvatarChoice,
  type AvatarColor,
  type AvatarToken,
} from "./avatar";
export { AXES_MAX, AxisSchema, TopicDraftSchema } from "./topics";
export type { Axis, TopicDraft } from "./topics";

export const byCodeUnit = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

import { ERROR_CODES, LangSchema, UserSchema } from "./orpc/contract-base";
import type { ErrorCode } from "./orpc/contract-base";
export {
  coerceLang,
  coerceLangOrNull,
  ERROR_CODES,
  LANG_CODES,
  LANG_NAMES,
  LANGUAGES,
  LangSchema,
  LOCALES,
  LANG_OF_LOCALE,
  LOCALE_OF_LANG,
  UserSchema,
} from "./orpc/contract-base";
export type { ErrorCode, Lang, Locale, User } from "./orpc/contract-base";

export const EmailVerifyInfoSchema = z.object({
  name: z.string(),
  email: z.string(),
});
export type EmailVerifyInfo = z.infer<typeof EmailVerifyInfoSchema>;

export const EmailVerifyTargetSchema = z.object({
  email: z.string().nullable(),
});
export type EmailVerifyTarget = z.infer<typeof EmailVerifyTargetSchema>;

export const OAUTH_PROVIDERS = ["google", "facebook"] as const;
export const PASSWORD_RESET_TTL_MINUTES = 30;
export const EMAIL_VERIFY_TTL_HOURS = 24;
export type OAuthProvider = (typeof OAUTH_PROVIDERS)[number];
export const OAuthProvidersSchema = z.object({ providers: z.array(z.enum(OAUTH_PROVIDERS)) });
export type OAuthProviders = z.infer<typeof OAuthProvidersSchema>;

export const LOGIN_METHODS = ["email", ...OAUTH_PROVIDERS] as const;
export const LoginMethodSchema = z.enum(LOGIN_METHODS);
export type LoginMethod = z.infer<typeof LoginMethodSchema>;
export const REAUTH_TTL_SECONDS = 600;

export const TopicSchema = TopicDraftSchema.extend({
  classroomId: z.string().nullable(),
  axesSourceLang: LangSchema.nullable().optional(),
  sourceTitle: z.string().optional(),
  sourceStatement: z.string().optional(),
  sourceSummary: z.string().optional(),
  sourcePrompts: z.array(z.string()).optional(),
  sourceAxes: z.array(AxisSchema).optional(),
  translationStatus: z.enum(["pending", "ready", "failed"]).optional(),
});
export type Topic = z.infer<typeof TopicSchema>;

export const TRANSLATION_STATUSES = ["unqueued", "pending", "ready", "failed"] as const;
export type TranslationStatus = (typeof TRANSLATION_STATUSES)[number];
export const TranslationStatusSchema = z.enum(TRANSLATION_STATUSES);
export const AdminSystemTopicSchema = TopicSchema.extend({
  classroomId: z.null(),
  translationStatuses: z.record(LangSchema, TranslationStatusSchema),
});
export type AdminSystemTopic = z.infer<typeof AdminSystemTopicSchema>;

export const JoinActivitySchema = z.object({
  activityId: z.string(),
  topic: TopicSchema,
});
export type JoinActivity = z.infer<typeof JoinActivitySchema>;

export const JoinInfoSchema = z.discriminatedUnion("scope", [
  z.strictObject({
    scope: z.literal("activity"),
    code: z.string(),
    classroomName: z.string(),
    activity: JoinActivitySchema,
  }),
  z.strictObject({
    scope: z.literal("classroom"),
    code: z.string(),
    classroomName: z.string(),
    activities: z.array(JoinActivitySchema),
  }),
]);
export type JoinInfo = z.infer<typeof JoinInfoSchema>;

export const ACTIVITY_MODES = ["live", "test"] as const;
export const ActivityModeSchema = z.enum(ACTIVITY_MODES);
export type ActivityMode = z.infer<typeof ActivityModeSchema>;

export { withLifecycle } from "./lifecycle";

export const ACTIVITY_SLOT_MAX = 6;

export const ACTIVITY_IDLE_TIMEOUT_DEFAULT_MINUTES = 5;
export const ACTIVITY_IDLE_TIMEOUT_MIN_MINUTES = 1;
export const ACTIVITY_IDLE_TIMEOUT_MAX_MINUTES = 120;
export const ActivityIdleTimeoutMinutesSchema = z
  .number()
  .int()
  .min(ACTIVITY_IDLE_TIMEOUT_MIN_MINUTES)
  .max(ACTIVITY_IDLE_TIMEOUT_MAX_MINUTES);
export type ActivityIdleTimeoutMinutes = z.infer<typeof ActivityIdleTimeoutMinutesSchema>;

export const ClassroomCreatedSchema = z.object({
  classroomId: z.string(),
  code: z.string(),
  url: z.string(),
});
export type ClassroomCreated = z.infer<typeof ClassroomCreatedSchema>;

export const ClassroomJoinCodeSchema = z.discriminatedUnion("enabled", [
  z.strictObject({ enabled: z.literal(true), code: z.string(), url: z.string() }),
  z.strictObject({ enabled: z.literal(false), code: z.null(), url: z.null() }),
]);
export type ClassroomJoinCode = z.infer<typeof ClassroomJoinCodeSchema>;

export const ActivityStartedSchema = z.object({
  classroomId: z.string(),
  code: z.string(),
  url: z.string(),
  activityId: z.string(),
  mode: ActivityModeSchema,
  joinCode: z.string().nullable(),
  joinUrl: z.string().nullable(),
  idleTimeoutMinutes: ActivityIdleTimeoutMinutesSchema,
});
export type ActivityStarted = z.infer<typeof ActivityStartedSchema>;

export const ActivityInviteSchema = z.object({
  token: z.string(),
  activityId: z.string(),
  url: z.string(),
  createdAt: z.string(),
  expiresAt: z.string().nullable(),
});
export type ActivityInvite = z.infer<typeof ActivityInviteSchema>;

export const InviteInfoSchema = withLifecycle({
  token: z.string(),
  activityId: z.string(),
  classroomName: z.string(),
  topic: TopicSchema,
});
export type InviteInfo = z.infer<typeof InviteInfoSchema>;

export const InviteJoinInputSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  tosAccepted: z.boolean(),
});
export type InviteJoinInput = z.infer<typeof InviteJoinInputSchema>;

export const InviteJoinedSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.enum(["guest", "member"]),
    activityId: z.string(),
    participantId: z.string(),
    displayName: z.string(),
  }),
  z.object({
    kind: z.literal("teacher"),
    activityId: z.string(),
    classroomId: z.string(),
  }),
]);
export type InviteJoined = z.infer<typeof InviteJoinedSchema>;

export const PARTICIPANT_KINDS = ["member", "guest", "teacher"] as const;
export const ParticipantKindSchema = z.enum(PARTICIPANT_KINDS);
export type ParticipantKindValue = z.infer<typeof ParticipantKindSchema>;

export const ActivityInfoSchema = withLifecycle({
  id: z.string(),
  classroomId: z.string(),
  classroomName: z.string(),
  participantId: z.string().nullable(),
  participantKind: ParticipantKindSchema.nullable(),
  mode: ActivityModeSchema,
  joinCode: z.string().nullable(),
  joinUrl: z.string().nullable(),
  idleTimeoutMinutes: ActivityIdleTimeoutMinutesSchema,
  topic: TopicSchema,
});
export type ActivityInfo = z.infer<typeof ActivityInfoSchema>;

export const ActivitySlotSchema = z.object({
  id: z.string(),
  name: z.string(),
  rounds: z.number().int(),
  lastUtterance: z.string(),
  concludedAt: z.iso.datetime().nullable(),
});
export type ActivitySlot = z.infer<typeof ActivitySlotSchema>;

export const ActivitySlotsSchema = z.object({
  activityId: z.string(),
  mode: ActivityModeSchema,
  maxSlots: z.number().int(),
  slots: z.array(ActivitySlotSchema),
});
export type ActivitySlots = z.infer<typeof ActivitySlotsSchema>;

export const ActivitySlotCreateInputSchema = z.object({
  count: z.number().int().min(1).max(ACTIVITY_SLOT_MAX),
});

export const LIVE_HEALTH_SCOPES = ["teacher", "platform"] as const;
export type LiveHealthScope = (typeof LIVE_HEALTH_SCOPES)[number];

export const SystemHealthSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("healthy") }),
  z.object({
    kind: z.literal("degraded"),
    scope: z.enum(LIVE_HEALTH_SCOPES),
    providers: z.array(z.string()).min(1),
    retryableAt: z.iso.datetime().nullable(),
  }),
]);
export type SystemHealth = z.infer<typeof SystemHealthSchema>;

export const ByokQuotaStateSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("unused") }),
  z.object({ kind: z.literal("ok") }),
  z.object({ kind: z.literal("warning"), providers: z.array(z.string()).min(1) }),
  z.object({ kind: z.literal("exhausted"), providers: z.array(z.string()).min(1) }),
]);
export type ByokQuotaState = z.infer<typeof ByokQuotaStateSchema>;

export const SOCRATES_MODE_KIND = "app.socrates_mode";
export const SOCRATIC_MODES = ["probing", "challenging", "confirming", "thinking", "summarizing", "lookup"] as const;
export const SocraticModeSchema = z.enum(SOCRATIC_MODES);
export type SocraticMode = z.infer<typeof SocraticModeSchema>;
export const DEFAULT_INITIAL_MODE: SocraticMode = "probing";

export const StudentLiveSchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(["member", "guest"]),
  status: z.enum(["not_started", "active", "idle", "concluded", "unknown"]),
  rounds: z.number().int().nonnegative().nullable(),
  lastActiveAt: z.iso.datetime().nullable(),
  concludedAt: z.iso.datetime().nullable(),
  conclusionProposed: z.boolean(),
  flags: z.array(LiveFlagSchema).nullable(),
  tone: LiveToneSchema.nullable(),
  mode: SocraticModeSchema.nullable(),
});
export type StudentLive = z.infer<typeof StudentLiveSchema>;

export const ActivityLiveSchema = withLifecycle({
  activityId: z.string(),
  idleTimeoutMinutes: ActivityIdleTimeoutMinutesSchema,
  asOf: z.iso.datetime(),
  joinCode: z.string().nullable(),
  joinUrl: z.string().nullable(),
  systemHealth: SystemHealthSchema,
  byokQuota: ByokQuotaStateSchema,
  students: z.array(StudentLiveSchema),
});
export type ActivityLive = z.infer<typeof ActivityLiveSchema>;

export const EMOTIONS = ["happy", "angry", "confused", "neutral"] as const;
export type Emotion = (typeof EMOTIONS)[number];

export const CHAT_TURN_EVENT_VERSION = 1;
export const CHAT_PROJECTOR_VERSION = 2;
export const CHAT_PROJECTION_SCAN_INCOMPLETE = 0;
export const CHAT_TURN_EVENT_KINDS = [
  "message",
  "emotion",
  "violation",
  "conclusion_proposed",
  "concluded",
  "mode",
] as const;
export type ChatTurnEventKind = (typeof CHAT_TURN_EVENT_KINDS)[number];

interface ChatTurnEventBase {
  version: typeof CHAT_TURN_EVENT_VERSION;
  entryId: number;
  turn: number;
  occurredAt: number;
}

export type ChatTurnEvent =
  | (ChatTurnEventBase & { kind: "message"; role: "user" | "assistant"; text: string })
  | (ChatTurnEventBase & { kind: "emotion"; emotion: Emotion; confidence: number | null })
  | (ChatTurnEventBase & { kind: "violation"; violationType: ViolationType; excerpt: string })
  | (ChatTurnEventBase & { kind: "conclusion_proposed" })
  | (ChatTurnEventBase & { kind: "concluded" })
  | (ChatTurnEventBase & { kind: "mode"; mode: SocraticMode });

const ChatTurnEventBaseSchema = z.object({
  version: z.literal(CHAT_TURN_EVENT_VERSION),
  entryId: z.number().int().min(1),
  turn: z.number().int().min(0),
  occurredAt: z.number(),
});

export const ChatTurnEventSchema = z.discriminatedUnion("kind", [
  ChatTurnEventBaseSchema.extend({ kind: z.literal("message"), role: z.enum(["user", "assistant"]), text: z.string() }),
  ChatTurnEventBaseSchema.extend({
    kind: z.literal("emotion"),
    emotion: z.enum(EMOTIONS),
    confidence: z.number().min(0).max(1).nullable(),
  }),
  ChatTurnEventBaseSchema.extend({
    kind: z.literal("violation"),
    violationType: z.enum(VIOLATION_TYPES),
    excerpt: z.string(),
  }),
  ChatTurnEventBaseSchema.extend({ kind: z.literal("conclusion_proposed") }),
  ChatTurnEventBaseSchema.extend({ kind: z.literal("concluded") }),
  ChatTurnEventBaseSchema.extend({ kind: z.literal("mode"), mode: SocraticModeSchema }),
]);

export const StudentReportEntrySchema = StudentReportEntryV1Schema;

export { VIOLATION_TYPES, ViolationSliceSchema, ReportPositionSchema } from "./reports";
export type { ViolationType } from "./reports";

export const EngagementDisclosureSchema = z.discriminatedUnion("visibility", [
  z.strictObject({ visibility: z.literal("hidden") }),
  z.strictObject({ visibility: z.literal("shown"), value: EngagementSchema.nullable() }),
]);
export type EngagementDisclosure = z.infer<typeof EngagementDisclosureSchema>;

const ReportExcerptSchema = z.object({
  turn: z.number().int().positive(),
  assistant: z.string().nullable(),
  student: z.string(),
});
export type ReportExcerpt = z.infer<typeof ReportExcerptSchema>;

export const TeacherStudentEntrySchema = z.object({
  participantId: z.string(),
  participantName: z.string(),
  participantKind: ParticipantKindSchema,
  pseudonym: z.string(),
  analysis: StudentAnalysisSchema.nullable(),
  indicators: ThinkingIndicatorsSchema.nullable(),
  engagement: EngagementDisclosureSchema,
  excerpts: z.array(ReportExcerptSchema).optional(),
  violations: z.array(ViolationSliceSchema),
  positions: z.array(ReportPositionSchema),
});

export const TeacherReportSchema = z.object({
  role: z.literal("teacher"),
  topicTitle: z.string(),
  translationStatus: TopicSchema.shape.translationStatus,
  classReport: ClassReportSchema.nullable(),
  engagementVisibility: EngagementVisibilitySchema,
  students: z.array(TeacherStudentEntrySchema),
});

export const StudentReportSchema = z.object({
  role: z.literal("student"),
  topicTitle: z.string(),
  translationStatus: TopicSchema.shape.translationStatus,
  participantName: z.string(),
  pseudonym: z.string(),
  analysis: StudentAnalysisSchema.nullable(),
  indicators: ThinkingIndicatorsSchema.nullable(),
  engagement: EngagementDisclosureSchema,
  excerpts: z.array(ReportExcerptSchema).optional(),
  violations: z.array(ViolationSliceSchema),
  positions: z.array(ReportPositionSchema),
});

export type ReportPosition = z.infer<typeof ReportPositionSchema>;
export type ViolationSlice = z.infer<typeof ViolationSliceSchema>;
export type LiveFlag = z.infer<typeof LiveFlagSchema>;
export type LiveTone = z.infer<typeof LiveToneSchema>;
export type TeacherReport = z.infer<typeof TeacherReportSchema>;
export type StudentReport = z.infer<typeof StudentReportSchema>;
export type Report = TeacherReport | StudentReport;
export type StudentReportEntry = z.infer<typeof StudentReportEntrySchema>;

export const REPORT_FAILURE_CODES = ["generation_failed", "generation_timeout", "corrupted_report"] as const;
export const ReportFailureCodeSchema = z.enum(REPORT_FAILURE_CODES);
export type ReportFailureCode = (typeof REPORT_FAILURE_CODES)[number];

export const REPORT_MISSING_PARTS = ["class_report"] as const;
export const ReportMissingPartSchema = z.enum(REPORT_MISSING_PARTS);
export type ReportMissingPart = (typeof REPORT_MISSING_PARTS)[number];

export const REPORT_RETRY_RESULTS = ["started", "generating", "ready", "partial"] as const;
export const ReportRetryResultSchema = z.object({ status: z.enum(REPORT_RETRY_RESULTS) });
export type ReportRetryResult = z.infer<typeof ReportRetryResultSchema>;

export const FinishActivityResultSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("started") }),
  z.object({ status: z.literal("ready") }),
]);
export type FinishActivityResult = z.infer<typeof FinishActivityResultSchema>;

const ReportReadyTeacherSchema = TeacherReportSchema.extend({ classReport: ClassReportSchema });
const ReportPartialTeacherSchema = TeacherReportSchema.extend({ classReport: z.null() });

export const ReportProgressSchema = z.number().int().min(0).max(100);

export const ReportStatusResponseSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("pending") }),
  z.object({
    status: z.literal("generating"),
    startedAt: z.iso.datetime(),
    progress: ReportProgressSchema,
  }),
  z.object({ status: z.literal("failed"), error: z.object({ code: ReportFailureCodeSchema }) }),
  z.object({
    status: z.literal("ready"),
    report: z.discriminatedUnion("role", [ReportReadyTeacherSchema, StudentReportSchema]),
  }),
  z.object({
    status: z.literal("partial"),
    report: z.discriminatedUnion("role", [ReportPartialTeacherSchema, StudentReportSchema]),
    missing: z.array(ReportMissingPartSchema).min(1),
  }),
]);
export type ReportStatusResponse = z.infer<typeof ReportStatusResponseSchema>;

export const BACKGROUND_TASK_KINDS = ["report_generation", "topic_generation"] as const;
export const BackgroundTaskKindSchema = z.enum(BACKGROUND_TASK_KINDS);
export type BackgroundTaskKind = z.infer<typeof BackgroundTaskKindSchema>;

export const BACKGROUND_TASK_STATUSES = ["pending", "running", "ready", "failed"] as const;
export const BackgroundTaskStatusSchema = z.enum(BACKGROUND_TASK_STATUSES);
export type BackgroundTaskStatus = z.infer<typeof BackgroundTaskStatusSchema>;

export const BACKGROUND_TASK_ERROR_CODES = [
  "generation_failed",
  "generation_timeout",
  "corrupted_report",
  "llm_unavailable",
] as const;
export const BackgroundTaskErrorCodeSchema = z.enum(BACKGROUND_TASK_ERROR_CODES);
export type BackgroundTaskErrorCode = z.infer<typeof BackgroundTaskErrorCodeSchema>;

export const REPORT_BACKGROUND_TASK_STAGES = [
  "queued",
  "preparing",
  "analyzing",
  "synthesizing",
  "completed",
  "failed",
] as const;
export const ReportBackgroundTaskStageSchema = z.enum(REPORT_BACKGROUND_TASK_STAGES);
export type ReportBackgroundTaskStage = z.infer<typeof ReportBackgroundTaskStageSchema>;
export type ReportRunningStage = Exclude<ReportBackgroundTaskStage, "queued" | "completed" | "failed">;

export const TOPIC_GENERATION_BACKGROUND_TASK_STAGES = ["queued", "generating", "completed", "failed"] as const;
export const TopicGenerationBackgroundTaskStageSchema = z.enum(TOPIC_GENERATION_BACKGROUND_TASK_STAGES);
export type TopicGenerationBackgroundTaskStage = z.infer<typeof TopicGenerationBackgroundTaskStageSchema>;

const BackgroundTaskBaseSchema = z.object({
  id: z.string(),
  status: BackgroundTaskStatusSchema,
  progress: z.number().int().min(0).max(100),
  title: z.string(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  error: z.object({ code: BackgroundTaskErrorCodeSchema }).nullable(),
});

export const ReportBackgroundTaskSchema = BackgroundTaskBaseSchema.extend({
  kind: z.literal("report_generation"),
  stage: ReportBackgroundTaskStageSchema,
  classroomId: z.string(),
  activityId: z.string(),
});
export type ReportBackgroundTask = z.infer<typeof ReportBackgroundTaskSchema>;

export const TopicGenerationBackgroundTaskSchema = BackgroundTaskBaseSchema.extend({
  kind: z.literal("topic_generation"),
  stage: TopicGenerationBackgroundTaskStageSchema,
  classroomId: z.string().nullable(),
  direction: z.string(),
  drafts: z.array(TopicDraftSchema).nullable(),
});
export type TopicGenerationBackgroundTask = z.infer<typeof TopicGenerationBackgroundTaskSchema>;

export const BackgroundTaskSchema = z.discriminatedUnion("kind", [
  ReportBackgroundTaskSchema,
  TopicGenerationBackgroundTaskSchema,
]);
export type BackgroundTask = z.infer<typeof BackgroundTaskSchema>;

export const BackgroundTaskRetryInputSchema = z.object({
  kind: BackgroundTaskKindSchema,
  id: z.string().min(1),
});
export type BackgroundTaskRetryInput = z.infer<typeof BackgroundTaskRetryInputSchema>;

export {
  StoredAdminJsonCodec,
  StoredStudentReportsCodec,
  StoredTeacherReportCodec,
  StoredTopicGenerationPayloadCodec,
  StoredTopicGenerationResultCodec,
  upcastStudentReportEntryV0,
} from "./stored";
export type {
  StoredStudentReports,
  StoredTeacherReport,
  TopicGenerationPayload,
  TopicGenerationResult,
} from "./stored";

export const TermExplanationSchema = z.object({ term: z.string(), markdown: z.string() });
export type TermExplanation = z.infer<typeof TermExplanationSchema>;

const emailField = z.email().transform((value) => value.toLowerCase());
const EmailSchema = z.email().brand<"Email">();

export const PROFILE_NAME_MAX = 80;
export const DisplayNameSchema = z.string().trim().min(1).max(PROFILE_NAME_MAX);

export const PASSWORD_MIN = 15;
export const PASSWORD_MAX = 128;

export interface SchemaErrorParams {
  error: ErrorCode;
  vars?: Record<string, string | number>;
}

export const NewPasswordFieldSchema = z.string().check((ctx) => {
  const { length } = ctx.value;
  if (length >= PASSWORD_MIN && length <= PASSWORD_MAX) return;
  const error: "password_too_short" | "password_too_long" =
    length < PASSWORD_MIN ? "password_too_short" : "password_too_long";
  ctx.issues.push({
    code: "custom",
    input: ctx.value,
    message: `expected password length ${PASSWORD_MIN}-${PASSWORD_MAX}`,
    params: { error, vars: { min: PASSWORD_MIN, max: PASSWORD_MAX } } satisfies SchemaErrorParams,
  });
});

export const LoginInputSchema = z.object({ email: emailField, password: z.string().min(8).max(128) });
export const DevLoginInputSchema = z.object({ email: emailField });
export type DevLoginInput = z.infer<typeof DevLoginInputSchema>;
export const RegisterInputSchema = z.object({
  code: z.string().min(4).max(32),
  email: emailField,
  password: NewPasswordFieldSchema,
  name: DisplayNameSchema,
  tosAccepted: z.boolean(),
  activityId: z.string().min(1).optional(),
});
export const SignupInputSchema = z.object({
  email: emailField,
  password: NewPasswordFieldSchema,
  name: DisplayNameSchema,
  tosAccepted: z.boolean(),
});
export const SignupResultSchema = UserSchema.extend({ classroomId: z.string().nullable() });
export type SignupResult = z.infer<typeof SignupResultSchema>;
export const PasswordForgotInputSchema = z.object({ email: emailField });
export const PasswordResetInputSchema = z.object({
  token: z.string().max(2048),
  password: NewPasswordFieldSchema,
});
export const EmailVerifyInputSchema = z.object({ token: z.string().max(2048) });

export const EmailChangeInputSchema = z.object({ email: emailField });
export type EmailChangeInput = z.infer<typeof EmailChangeInputSchema>;
export const EmailChangeCancelInputSchema = z.object({ token: z.string().max(2048).optional() });
export type EmailChangeCancelInput = z.infer<typeof EmailChangeCancelInputSchema>;

export const EMAIL_CHANGE_TTL_MINUTES = 30;

export const IdentitySummarySchema = z
  .object({
    email: z.object({ email: EmailSchema, verified: z.boolean() }).nullable(),
    pendingEmail: EmailSchema.nullable(),
    oauth: z.partialRecord(z.enum(OAUTH_PROVIDERS), z.object({ email: z.string().nullable(), linkedAt: z.string() })),
    methods: z.array(LoginMethodSchema),
    reauthExpiresAt: z.iso.datetime().nullable(),
  })
  .refine(
    (identity) => {
      const derived = new Set([
        ...(identity.email !== null ? (["email"] as const) : []),
        ...Object.keys(identity.oauth),
      ]);
      return derived.size === identity.methods.length && identity.methods.every((method) => derived.has(method));
    },
    { message: "methods must match email/oauth" },
  )
  .refine(
    (identity) =>
      identity.pendingEmail === null || identity.email === null || identity.pendingEmail !== identity.email.email,
    { message: "pendingEmail must differ from the current email" },
  );
export type IdentitySummary = z.infer<typeof IdentitySummarySchema>;

export const PasswordChangeInputSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: NewPasswordFieldSchema,
});
export type PasswordChangeInput = z.infer<typeof PasswordChangeInputSchema>;

export const ReauthPasswordInputSchema = z.object({ password: z.string().min(1).max(128) });
export const ReauthResultSchema = z.object({ expiresAt: z.iso.datetime() });
export type ReauthResult = z.infer<typeof ReauthResultSchema>;

export const OAuthStartInputSchema = z.object({ returnTo: z.string().max(512).optional() });
export type OAuthStartInput = z.infer<typeof OAuthStartInputSchema>;
export const OAuthStartResultSchema = z.object({ url: z.string() });
export type OAuthStartResult = z.infer<typeof OAuthStartResultSchema>;

export const BindEmailInputSchema = z.object({ email: emailField, password: NewPasswordFieldSchema });
export type BindEmailInput = z.infer<typeof BindEmailInputSchema>;
export const BindEmailResultSchema = z.object({ email: z.string(), verified: z.boolean() });
export type BindEmailResult = z.infer<typeof BindEmailResultSchema>;

export const ProfileSchema = z.object({
  name: z.string(),
  email: z.string().nullable(),
  lang: LangSchema,
  avatar: AvatarTokenSchema.nullable(),
});
export type Profile = z.infer<typeof ProfileSchema>;
export const ProfileUpdateInputSchema = z
  .object({
    name: DisplayNameSchema.optional(),
    lang: LangSchema.optional(),
    avatar: AvatarChoiceSchema.optional(),
  })
  .refine((input) => input.name !== undefined || input.lang !== undefined || input.avatar !== undefined);
export type ProfileUpdateInput = z.infer<typeof ProfileUpdateInputSchema>;
export const TERM_HISTORY_LIMIT = 30;
export const TermQuerySchema = z.object({
  term: z.string().trim().min(1).max(30),
  at: z.iso.datetime(),
});
export type TermQuery = z.infer<typeof TermQuerySchema>;
const TermQueryWriteSchema = TermQuerySchema.strict();
export const VOICE_STYLES = ["elder", "natural"] as const;
export type VoiceStyle = (typeof VOICE_STYLES)[number];
export const VoiceStyleSchema = z.enum(VOICE_STYLES);
export const DEFAULT_VOICE_STYLE: VoiceStyle = "elder";
export const ButtonColorSchema = z
  .string()
  .regex(/^#[0-9a-f]{6}$/)
  .brand<"ButtonColor">();
export type ButtonColor = z.infer<typeof ButtonColorSchema>;
export const DEFAULT_BUTTON_COLOR = ButtonColorSchema.parse("#c4ae7d");

const preferenceFields = {
  theme: z.enum(["light", "dark"]),
  buttonColor: ButtonColorSchema,
  companionVisible: z.boolean(),
  companionMuted: z.boolean(),
  voiceVolume: z.number().min(0).max(1),
  voiceStyle: VoiceStyleSchema,
  uxSound: z.boolean(),
  uxSoundVolume: z.number().min(0).max(1),
  chatSidebarOpen: z.boolean(),
  companionPanelOpen: z.boolean(),
  companionPanelY: z.number().min(0).max(1),
  termHistory: z.array(TermQuerySchema).max(TERM_HISTORY_LIMIT),
  changelogSeen: z.string().min(1).max(32),
  tourSeen: z.boolean(),
};
const PreferenceValuesSchema = z.object(preferenceFields);
export type PreferenceValues = z.infer<typeof PreferenceValuesSchema>;
export type PreferenceKey = keyof PreferenceValues;
export const PREFERENCE_KEYS = PreferenceValuesSchema.keyof().options;
export const PreferencesSchema = PreferenceValuesSchema.partial();
export type Preferences = z.infer<typeof PreferencesSchema>;

export interface BootstrapPayload {
  userId: string;
  preferences: Preferences;
}
export const PreferencesPatchSchema = PreferenceValuesSchema.extend({
  termHistory: z.array(TermQueryWriteSchema).max(TERM_HISTORY_LIMIT),
})
  .strict()
  .partial()
  .refine((patch) => Object.values(patch).some((value) => value !== undefined));
export type PreferencesPatch = z.infer<typeof PreferencesPatchSchema>;
const PREFERENCE_ENTRY_SCHEMAS: Partial<Record<PreferenceKey, z.ZodType>> = {
  termHistory: TermQuerySchema,
};
export function sanitizePreferences(stored: unknown): { preferences: Preferences; dirty: boolean } {
  if (stored === undefined) return { preferences: {}, dirty: false };
  if (typeof stored !== "object" || stored === null || Array.isArray(stored)) return { preferences: {}, dirty: true };
  const entries = new Map(Object.entries(stored));
  const preferences: Record<string, unknown> = {};
  const keySet = new Set<string>(PREFERENCE_KEYS);
  let dirty = [...entries.keys()].some((key) => !keySet.has(key));
  for (const key of PREFERENCE_KEYS) {
    const value: unknown = entries.get(key);
    if (value === undefined) continue;
    const entrySchema: z.ZodType | undefined = PREFERENCE_ENTRY_SCHEMAS[key];
    if (Array.isArray(value) && entrySchema) {
      const kept: unknown[] = value
        .map((entry) => entrySchema.safeParse(entry))
        .filter((parsed) => parsed.success)
        .map((parsed) => parsed.data)
        .slice(0, TERM_HISTORY_LIMIT);
      preferences[key] = kept;
      dirty ||= kept.length !== value.length || JSON.stringify(kept) !== JSON.stringify(value);
      continue;
    }
    const parsed = PreferenceValuesSchema.shape[key].safeParse(value);
    if (parsed.success) {
      preferences[key] = parsed.data;
      dirty ||= JSON.stringify(parsed.data) !== JSON.stringify(value);
    } else {
      dirty = true;
    }
  }
  return { preferences, dirty };
}
export const JoinInputSchema = z.object({
  code: z.string().min(4).max(32),
  name: z.string().trim().max(80).optional(),
  tosAccepted: z.boolean(),
  activityId: z.string().min(1).optional(),
});
const ActivityJoinResultSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("member"),
    user: UserSchema,
    activityId: z.string(),
    participantId: z.string(),
  }),
  z.strictObject({
    kind: z.literal("guest"),
    activityId: z.string(),
    participantId: z.string(),
  }),
  z.strictObject({
    kind: z.literal("classroom_only"),
    user: UserSchema,
    activityId: z.string(),
  }),
  z.strictObject({
    kind: z.literal("teacher"),
    user: UserSchema,
    activityId: z.string(),
    classroomId: z.string(),
  }),
]);
export const JoinResultSchema = z.union([
  ActivityJoinResultSchema,
  z.strictObject({
    kind: z.literal("classroom_only"),
    user: UserSchema,
    classroomId: z.string(),
    activityId: z.null(),
  }),
]);
export type JoinResult = z.infer<typeof JoinResultSchema>;
export const AdminUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string().nullable(),
  isAdmin: z.boolean(),
  disabled: z.boolean(),
  createdAt: z.string(),
});
export type AdminUser = z.infer<typeof AdminUserSchema>;
export const AdminUserCreateInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  email: emailField,
  password: NewPasswordFieldSchema,
});
export type AdminUserCreateInput = z.input<typeof AdminUserCreateInputSchema>;
export const ADMIN_USER_BULK_MAX = 200;
export const AdminUserBulkRowSchema = AdminUserCreateInputSchema.omit({ password: true }).extend({
  password: NewPasswordFieldSchema.optional(),
});
export type AdminUserBulkRow = z.input<typeof AdminUserBulkRowSchema>;
export const AdminUserBulkCreateInputSchema = z.object({
  rows: z.array(AdminUserBulkRowSchema).min(1).max(ADMIN_USER_BULK_MAX),
});
export type AdminUserBulkCreateInput = z.input<typeof AdminUserBulkCreateInputSchema>;
export const AdminUserBulkCreatedSchema = z.object({
  user: AdminUserSchema,
  temporaryPassword: z.string().nullable(),
});
export type AdminUserBulkCreated = z.infer<typeof AdminUserBulkCreatedSchema>;
export const AdminUserBulkFailedSchema = z.object({
  line: z.number().int().min(1),
  name: z.string(),
  email: z.string(),
  code: z.enum(["conflict", "error"]),
});
export type AdminUserBulkFailed = z.infer<typeof AdminUserBulkFailedSchema>;
export const AdminUserBulkCreateResultSchema = z.object({
  created: z.array(AdminUserBulkCreatedSchema),
  failed: z.array(AdminUserBulkFailedSchema),
});
export type AdminUserBulkCreateResult = z.infer<typeof AdminUserBulkCreateResultSchema>;
export const AdminUserUpdateInputSchema = z.object({ disabled: z.boolean() });
export const AdminUserSetAdminInputSchema = z.object({ isAdmin: z.boolean() });
export const AdminUserListQuerySchema = z.object({ search: z.string().trim().max(200).optional() });
export const ReportAxesSchema = z.enum(["teacher", "ai"]);
export type ReportAxes = z.infer<typeof ReportAxesSchema>;
export const ReportAxesPolicySchema = z.enum(["teacher", "ai", "both"]);
export type ReportAxesPolicy = z.infer<typeof ReportAxesPolicySchema>;
export const ClientConfigSchema = z.object({ reportAxes: ReportAxesPolicySchema });
export type ClientConfig = z.infer<typeof ClientConfigSchema>;
export const AdminSettingsSchema = z.object({ reportAxes: ReportAxesPolicySchema });
export type AdminSettings = z.infer<typeof AdminSettingsSchema>;

export const AdminOverviewSchema = z.object({
  users: z.number().int().min(0),
  classrooms: z.number().int().min(0),
  runningActivities: z.number().int().min(0),
});
export type AdminOverview = z.infer<typeof AdminOverviewSchema>;
export const TopicAxesInputSchema = z
  .array(AxisSchema)
  .max(AXES_MAX)
  .refine((axes) => new Set(axes.map((axis) => axis.name)).size === axes.length, "axis names must differ");
export const TopicCreateInputSchema = z.object({
  title: z.string().trim().min(1).max(120),
  statement: z.string().trim().min(1).max(2000),
  summary: z.string().trim().max(500).optional(),
  prompts: z.array(z.string().trim().min(1).max(160)).max(6),
  axes: TopicAxesInputSchema.default([]),
  sourceLang: LangSchema.optional(),
  axesLang: LangSchema.optional(),
});
export type TopicCreateInput = z.input<typeof TopicCreateInputSchema>;
export const TopicUpdateInputSchema = TopicCreateInputSchema.extend({
  summary: TopicCreateInputSchema.shape.summary.nullable(),
  sourceLang: LangSchema.nullable().optional(),
  axesLang: LangSchema.nullable().optional(),
});
export type TopicUpdateInput = z.input<typeof TopicUpdateInputSchema>;
export const AdminSystemTopicInputSchema = TopicCreateInputSchema.omit({ axesLang: true }).extend({
  summary: TopicCreateInputSchema.shape.summary.nullable(),
  axesSourceLang: LangSchema.optional(),
});
export type AdminSystemTopicInput = z.input<typeof AdminSystemTopicInputSchema>;

export const GenerateTopicsInputSchema = z.object({
  direction: z.string().trim().min(1).max(200),
  classroomId: z.string().min(1).optional(),
});
export const ClassroomCreateInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
});
export const TopicCopyInputSchema = z.object({
  classroomId: z.string().min(1),
  axes: TopicAxesInputSchema.optional(),
  axesLang: LangSchema.optional(),
});
export const TOPIC_BATCH_MAX = 100;
export const TopicListQuerySchema = z.object({
  scope: z.enum(["system", "personal"]).optional(),
});
export type TopicListQuery = z.input<typeof TopicListQuerySchema>;
export const TopicBatchCopyInputSchema = z.object({
  classroomId: z.string().min(1),
  topicIds: z.array(z.string().min(1)).min(1).max(TOPIC_BATCH_MAX),
});
export type TopicBatchCopyInput = z.input<typeof TopicBatchCopyInputSchema>;
export const TopicBatchCopyResultSchema = z.object({
  topics: z.array(TopicSchema),
  created: z.number().int().nonnegative(),
});
export type TopicBatchCopyResult = z.infer<typeof TopicBatchCopyResultSchema>;
export const ActivityStartInputSchema = z.object({
  topicId: z.string().min(1),
  mode: ActivityModeSchema.default("live"),
  calendarEventId: z.string().min(1).optional(),
  reportAxes: ReportAxesSchema.optional(),
  idleTimeoutMinutes: ActivityIdleTimeoutMinutesSchema.default(ACTIVITY_IDLE_TIMEOUT_DEFAULT_MINUTES),
});
export const DialogueInputSchema = z.object({ text: z.string().trim().min(1).max(2000) });

export const SoloThreadSchema = z.object({
  id: z.string(),
  title: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type SoloThread = z.infer<typeof SoloThreadSchema>;

export const SoloThreadCreateInputSchema = z.object({
  title: z.string().trim().max(120).optional(),
});
export type SoloThreadCreateInput = z.infer<typeof SoloThreadCreateInputSchema>;

export const SoloThreadUpdateInputSchema = z.object({
  title: z.string().trim().min(1).max(120),
});
export type SoloThreadUpdateInput = z.infer<typeof SoloThreadUpdateInputSchema>;

export const GuestSoloSessionSchema = z.object({
  guestId: z.string().min(1),
  threadId: z.string().min(1),
  expiresAt: z.iso.datetime(),
});
export type GuestSoloSession = z.infer<typeof GuestSoloSessionSchema>;

export const GuestSoloStartInputSchema = z.object({
  fresh: z.boolean().optional(),
});
export type GuestSoloStartInput = z.infer<typeof GuestSoloStartInputSchema>;
export const LookupInputSchema = z.object({ term: z.string().trim().min(1).max(30) });
export const TTS_MAX_CHARS = 4000;
export const TtsInputSchema = z.object({
  text: z.string().min(1).max(TTS_MAX_CHARS),
  lang: LangSchema,
  voiceStyle: VoiceStyleSchema.default(DEFAULT_VOICE_STYLE),
});
export const ClassroomActivitySchema = z.object({
  activityId: z.string(),
  topicId: z.string(),
  topicTitle: z.string(),
  topicStatement: z.string(),
  translationStatus: TopicSchema.shape.translationStatus,
  mode: ActivityModeSchema,
  idleTimeoutMinutes: ActivityIdleTimeoutMinutesSchema,
  createdAt: z.string(),
});
export type ClassroomActivity = z.infer<typeof ClassroomActivitySchema>;

export const ClassroomSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.enum(["teacher", "student"]),
  teacherName: z.string(),
  memberCount: z.number(),
  code: z.string().nullable(),
  url: z.string().nullable(),
  currentActivities: z.array(ClassroomActivitySchema),
  createdAt: z.string(),
});
export type ClassroomSummary = z.infer<typeof ClassroomSummarySchema>;

export const DEV_FIXTURE_ROLES = ["admin", "teacher", "student"] as const;
export const DevAccountClassroomSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.enum(["teacher", "student"]),
  code: z.string().nullable(),
  url: z.string().nullable(),
  activityId: z.string().nullable(),
});
export type DevAccountClassroom = z.infer<typeof DevAccountClassroomSchema>;

export const DevAccountSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  isAdmin: z.boolean(),
  fixtureRole: z.enum(DEV_FIXTURE_ROLES),
  classrooms: z.array(DevAccountClassroomSchema),
});
export type DevAccount = z.infer<typeof DevAccountSchema>;

export const DevAccountsSchema = z.object({ password: z.string(), accounts: z.array(DevAccountSchema) });
export type DevAccounts = z.infer<typeof DevAccountsSchema>;

export const NotificationSchema = z.object({
  id: z.string(),
  title: z.string(),
  body: z.string(),
  createdAt: z.string(),
});
export type Notification = z.infer<typeof NotificationSchema>;
export const NotificationFeedSchema = z.object({
  items: z.array(NotificationSchema),
  unread: z.number().int().nullable(),
});
export type NotificationFeed = z.infer<typeof NotificationFeedSchema>;
export const NotificationInputSchema = z.object({
  title: z.string().trim().min(1).max(120),
  body: z.string().trim().min(1).max(2000),
});

export const QUOTA_WINDOW_KINDS = ["monthly", "weekly", "rolling7d"] as const;
export type QuotaWindowKind = (typeof QUOTA_WINDOW_KINDS)[number];
export const QuotaWindowKindSchema = z.enum(QUOTA_WINDOW_KINDS);

export const TeacherKeyModelSchema = z.object({
  model: z.string(),
  maxConcurrency: z.number().int().min(1).max(100).nullable(),
  rpmLimit: z.number().int().min(1).max(10000).nullable(),
  spendCapMonthly: z.number().positive().nullable(),
  sortOrder: z.number(),
});
export type TeacherKeyModel = z.infer<typeof TeacherKeyModelSchema>;

export const TeacherKeyStatusSchema = z.object({
  provider: z.string(),
  last4: z.string(),
  maxConcurrency: z.number().int().min(1).max(100).nullable(),
  monthlyQuotaUsd: z.number().positive().nullable(),
  quotaWindow: QuotaWindowKindSchema,
  monthCostUsd: z.number(),
  monthTokens: z.number(),
  sortOrder: z.number(),
  updatedAt: z.string(),
  models: z.array(TeacherKeyModelSchema),
});
export type TeacherKeyStatus = z.infer<typeof TeacherKeyStatusSchema>;

export const AdminTeacherKeyStatusSchema = z.object({
  userId: z.string(),
  userName: z.string(),
  userEmail: z.string().nullable(),
  provider: z.string(),
  last4: z.string(),
  disabled: z.boolean(),
  disabledAt: z.string().nullable(),
  monthlyQuotaUsd: z.number().positive().nullable(),
  quotaWindow: QuotaWindowKindSchema,
  monthCostUsd: z.number(),
  monthTokens: z.number(),
  updatedAt: z.string(),
  models: z.array(z.object({ model: z.string(), sortOrder: z.number() })),
});
export type AdminTeacherKeyStatus = z.infer<typeof AdminTeacherKeyStatusSchema>;

export const ModelRefSchema = z.object({ id: z.string(), name: z.string() });
export type ModelRef = z.infer<typeof ModelRefSchema>;

export const AdminProviderChainSchema = z.object({
  mode: z.literal("static"),
  members: z.array(
    z.object({
      provider: z.string(),
      model: z.string(),
      credential: z.string(),
      maxConcurrency: z.number().int().min(0),
      priority: z.number().int(),
    }),
  ),
});
export type AdminProviderChain = z.infer<typeof AdminProviderChainSchema>;

export const LLM_FAILURE_CLASSES = ["rate_limit", "quota", "credit", "general"] as const;
export type LlmFailureClass = (typeof LLM_FAILURE_CLASSES)[number];

export const LedgerHealthEntrySchema = z.object({
  provider: z.string(),
  model: z.string(),
  credential: z.string(),
  inFlight: z.number().int().min(0),
  inFlightProvider: z.number().int().min(0),
  cooldown: z.boolean(),
  failureClass: z.enum(LLM_FAILURE_CLASSES).nullable(),
  failures: z.number().int().min(0),
  leases: z.number().int().min(0),
  tombstones: z.number().int().min(0),
});
export type LedgerHealthEntry = z.infer<typeof LedgerHealthEntrySchema>;

export const LedgerHealthSchema = z.object({
  degraded: z.boolean(),
  credentials: z.array(LedgerHealthEntrySchema),
});
export type LedgerHealth = z.infer<typeof LedgerHealthSchema>;

export const STORAGE_HEALTH_STATES = ["ok", "warning", "critical", "unknown"] as const;
export type StorageHealthState = (typeof STORAGE_HEALTH_STATES)[number];

export const StorageHealthSchema = z.object({
  bytes: z.number().int().min(0),
  limitBytes: z.number().int().positive(),
  state: z.enum(STORAGE_HEALTH_STATES),
});
export type StorageHealth = z.infer<typeof StorageHealthSchema>;

export const AdminHealthSchema = z.object({
  ledger: LedgerHealthSchema,
  storage: StorageHealthSchema,
});
export type AdminHealth = z.infer<typeof AdminHealthSchema>;

export const AdminTeacherKeyDisableInputSchema = z.object({ disabled: z.boolean() });

export const TeacherKeyEchoSchema = z.object({
  provider: z.string(),
  last4: z.string().optional(),
  maxConcurrency: z.number().int().min(1).max(100).nullable(),
  monthlyQuotaUsd: z.number().positive().nullable(),
  quotaWindow: QuotaWindowKindSchema.optional(),
});
export type TeacherKeyEcho = z.infer<typeof TeacherKeyEchoSchema>;

export const TeacherKeyModelEchoSchema = z.object({
  provider: z.string(),
  model: z.string(),
  maxConcurrency: z.number().int().min(1).max(100).nullable(),
  rpmLimit: z.number().int().min(1).max(10000).nullable(),
  spendCapMonthly: z.number().positive().nullable(),
});
export type TeacherKeyModelEcho = z.infer<typeof TeacherKeyModelEchoSchema>;

export const ROUTING_STRATEGIES = ["order"] as const;
export const RoutingStrategySchema = z.enum(ROUTING_STRATEGIES);
export type RoutingStrategy = z.infer<typeof RoutingStrategySchema>;
export const RoutingTrafficClassSchema = z.enum(["interactive", "judgment", "batch"]);
export type RoutingTrafficClass = z.infer<typeof RoutingTrafficClassSchema>;
export const RoutingGroupMemberSchema = z.object({
  provider: z.string(),
  model: z.string(),
  sortOrder: z.number(),
});
export type RoutingGroupMember = z.infer<typeof RoutingGroupMemberSchema>;
export const RoutingGroupSchema = z.object({
  id: z.string(),
  name: z.string(),
  strategy: RoutingStrategySchema,
  sortOrder: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
  members: z.array(RoutingGroupMemberSchema),
});
export type RoutingGroup = z.infer<typeof RoutingGroupSchema>;
export const RoutingBindingsSchema = z.object({
  interactive: z.string().nullable(),
  judgment: z.string().nullable(),
  batch: z.string().nullable(),
});
export type RoutingBindings = z.infer<typeof RoutingBindingsSchema>;
export const RoutingSettingsSchema = z.object({
  groups: z.array(RoutingGroupSchema),
  bindings: RoutingBindingsSchema,
});
export type RoutingSettings = z.infer<typeof RoutingSettingsSchema>;
export const RoutingGroupInputSchema = z.object({ name: z.string().trim().min(1).max(80) });
export type RoutingGroupInput = z.infer<typeof RoutingGroupInputSchema>;
export const RoutingGroupUpdateInputSchema = z.object({ name: z.string().trim().min(1).max(80).optional() });
export type RoutingGroupUpdateInput = z.infer<typeof RoutingGroupUpdateInputSchema>;
export const RoutingMemberInputSchema = z.object({
  provider: z.string().min(1).max(100),
  model: z.string().min(1).max(200),
});
export const RoutingMembersInputSchema = z
  .object({ members: z.array(RoutingMemberInputSchema).max(200) })
  .refine(
    (input) =>
      new Set(input.members.map((member) => `${member.provider}\u0000${member.model}`)).size === input.members.length,
    { message: "duplicate member" },
  );
export type RoutingMembersInput = z.infer<typeof RoutingMembersInputSchema>;
export const RoutingBindingsInputSchema = z.object({
  interactive: z.string().nullable().optional(),
  judgment: z.string().nullable().optional(),
  batch: z.string().nullable().optional(),
});
export type RoutingBindingsInput = z.infer<typeof RoutingBindingsInputSchema>;

export const ZdrVerificationSchema = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("unverified") }),
  z.strictObject({
    status: z.literal("approved"),
    retentionSource: z.url().max(500),
    verifiedAt: z.string().date(),
    stale: z.boolean(),
  }),
]);
export type ZdrVerification = z.infer<typeof ZdrVerificationSchema>;

export const AdminKeyStatusSchema = z.strictObject({
  id: z.string(),
  provider: z.string(),
  last4: z.string(),
  maxConcurrency: z.number().int().min(1).max(100).nullable(),
  monthlyQuotaUsd: z.number().positive().nullable(),
  quotaWindow: QuotaWindowKindSchema,
  monthCostUsd: z.number(),
  monthTokens: z.number(),
  sortOrder: z.number(),
  updatedAt: z.string(),
  zdr: ZdrVerificationSchema,
  models: z.array(
    z.object({
      model: z.string(),
      maxConcurrency: z.number().int().min(1).max(100).nullable(),
      rpmLimit: z.number().int().min(1).max(10000).nullable(),
      spendCapMonthly: z.number().positive().nullable(),
      sortOrder: z.number(),
    }),
  ),
});
export type AdminKeyStatus = z.infer<typeof AdminKeyStatusSchema>;

export const AdminKeyCreateInputSchema = z.object({
  provider: z.string().min(1).max(100),
  key: z.string().min(8).max(256),
  maxConcurrency: z.number().int().min(1).max(100).nullable().optional(),
  monthlyQuotaUsd: z.number().positive().max(100000).nullable().optional(),
  quotaWindow: QuotaWindowKindSchema.optional(),
});

export const AdminKeyUpdateInputSchema = z
  .object({
    key: z.string().min(8).max(256).optional(),
    maxConcurrency: z.number().int().min(1).max(100).nullable().optional(),
    monthlyQuotaUsd: z.number().positive().max(100000).nullable().optional(),
    quotaWindow: QuotaWindowKindSchema.optional(),
  })
  .refine(
    (input) =>
      input.key !== undefined ||
      input.maxConcurrency !== undefined ||
      input.monthlyQuotaUsd !== undefined ||
      input.quotaWindow !== undefined,
    {
      message: "key, maxConcurrency, monthlyQuotaUsd or quotaWindow required",
    },
  );

export const AdminKeyModelEchoSchema = z.object({
  id: z.string(),
  provider: z.string(),
  model: z.string(),
  maxConcurrency: z.number().int().min(1).max(100).nullable(),
  rpmLimit: z.number().int().min(1).max(10000).nullable(),
  spendCapMonthly: z.number().positive().nullable(),
});
export type AdminKeyModelEcho = z.infer<typeof AdminKeyModelEchoSchema>;

export const AdminKeyModelInputSchema = z.object({
  model: z.string().min(1).max(200),
  maxConcurrency: z.number().int().min(1).max(100).nullable().optional(),
  rpmLimit: z.number().int().min(1).max(10000).nullable().optional(),
  spendCapMonthly: z.number().positive().max(100000).nullable().optional(),
});

export const AdminKeyModelOrderInputSchema = z.object({ models: z.array(z.string().min(1).max(200)).max(200) });

export const AdminKeyOrderInputSchema = z.object({ keys: z.array(z.string()).max(50) });

export const AdminKeyZdrInputSchema = z.object({
  retentionSource: z.url().max(500),
  verifiedAt: z
    .string()
    .date()
    .refine((value) => value <= new Date().toISOString().slice(0, 10), {
      message: "verifiedAt must not be in the future",
    }),
});

export const USAGE_BUCKETS = ["hour", "day", "week"] as const;
export type UsageBucket = (typeof USAGE_BUCKETS)[number];
export const UsageBucketSchema = z.enum(USAGE_BUCKETS);

export const USAGE_DIMENSIONS = ["provider", "model"] as const;
export type UsageDimension = (typeof USAGE_DIMENSIONS)[number];

export const ADMIN_USAGE_DIMENSIONS = [...USAGE_DIMENSIONS, "credential"] as const;
export type AdminUsageDimension = (typeof ADMIN_USAGE_DIMENSIONS)[number];

export const USAGE_SOURCES = ["all", "platform", "teacher"] as const;
export type UsageSource = (typeof USAGE_SOURCES)[number];
export const UsageSourceSchema = z.enum(USAGE_SOURCES);

const UsageRangeFields = {
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
};

export const UsageSeriesQuerySchema = z.object({
  bucket: UsageBucketSchema.default("day"),
  ...UsageRangeFields,
});
export type UsageSeriesQuery = z.infer<typeof UsageSeriesQuerySchema>;

export const UsageBreakdownQuerySchema = z.object({
  dimension: z.enum(USAGE_DIMENSIONS).default("provider"),
  ...UsageRangeFields,
});
export type UsageBreakdownQuery = z.infer<typeof UsageBreakdownQuerySchema>;

export const UsageTotalsQuerySchema = z.object(UsageRangeFields);
export type UsageTotalsQuery = z.infer<typeof UsageTotalsQuerySchema>;

export const UsageDetailQuerySchema = z.object({
  bucket: UsageBucketSchema,
  at: z.iso.datetime(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
  cursor: z.string().max(256).optional(),
});
export type UsageDetailQuery = z.infer<typeof UsageDetailQuerySchema>;

export const AdminUsageSeriesQuerySchema = z.object({
  source: UsageSourceSchema.default("all"),
  bucket: UsageBucketSchema.default("day"),
  ...UsageRangeFields,
});
export type AdminUsageSeriesQuery = z.infer<typeof AdminUsageSeriesQuerySchema>;

export const AdminUsageBreakdownQuerySchema = z.object({
  source: UsageSourceSchema.default("all"),
  dimension: z.enum(ADMIN_USAGE_DIMENSIONS).default("provider"),
  ...UsageRangeFields,
});
export type AdminUsageBreakdownQuery = z.infer<typeof AdminUsageBreakdownQuerySchema>;

export const AdminUsageTotalsQuerySchema = z.object({
  source: UsageSourceSchema.default("all"),
  ...UsageRangeFields,
});
export type AdminUsageTotalsQuery = z.infer<typeof AdminUsageTotalsQuerySchema>;

export const AdminUsageDetailQuerySchema = UsageDetailQuerySchema.extend({
  source: UsageSourceSchema.default("all"),
});
export type AdminUsageDetailQuery = z.infer<typeof AdminUsageDetailQuerySchema>;

export const UsageTotalsSchema = z.object({
  requests: z.number().int().nonnegative(),
  inputTokens: z.number().int().nonnegative(),
  outputTokens: z.number().int().nonnegative(),
  totalTokens: z.number().int().nonnegative(),
  costUsd: z.number(),
});
export type UsageTotals = z.infer<typeof UsageTotalsSchema>;

export const UsagePointSchema = z.object({
  bucketStart: z.iso.datetime(),
  requests: z.number().int().nonnegative(),
  inputTokens: z.number().int().nonnegative(),
  outputTokens: z.number().int().nonnegative(),
  totalTokens: z.number().int().nonnegative(),
  costUsd: z.number(),
});
export type UsagePoint = z.infer<typeof UsagePointSchema>;

export const UsageSeriesSchema = z.object({
  bucket: UsageBucketSchema,
  from: z.iso.datetime(),
  to: z.iso.datetime(),
  points: z.array(UsagePointSchema),
});
export type UsageSeries = z.infer<typeof UsageSeriesSchema>;

export const UsageBreakdownItemSchema = z.object({
  key: z.string(),
  ownerName: z.string().optional(),
  requests: z.number().int().nonnegative(),
  inputTokens: z.number().int().nonnegative(),
  outputTokens: z.number().int().nonnegative(),
  totalTokens: z.number().int().nonnegative(),
  costUsd: z.number(),
});
export type UsageBreakdownItem = z.infer<typeof UsageBreakdownItemSchema>;

export const USAGE_BREAKDOWN_LIMIT = 200;

export const UsageBreakdownSchema = z.object({
  dimension: z.string(),
  items: z.array(UsageBreakdownItemSchema).max(USAGE_BREAKDOWN_LIMIT),
});
export type UsageBreakdown = z.infer<typeof UsageBreakdownSchema>;

export const UsageDetailItemSchema = z.object({
  id: z.number().int(),
  createdAt: z.iso.datetime(),
  source: z.enum(["teacher", "admin"]),
  ownerName: z.string().optional(),
  provider: z.string(),
  model: z.string(),
  inputTokens: z.number().int().nonnegative(),
  outputTokens: z.number().int().nonnegative(),
  totalTokens: z.number().int().nonnegative(),
  costUsd: z.number(),
  cacheReadTokens: z.number().int().nonnegative().optional(),
  cacheWriteTokens: z.number().int().nonnegative().optional(),
  reasoningTokens: z.number().int().nonnegative().optional(),
  unpriced: z.boolean().optional(),
});
export type UsageDetailItem = z.infer<typeof UsageDetailItemSchema>;

export const UsageDetailPageSchema = z.object({
  items: z.array(UsageDetailItemSchema),
  nextCursor: z.string().nullable(),
});
export type UsageDetailPage = z.infer<typeof UsageDetailPageSchema>;

export const AdminActionSchema = z.object({
  id: z.number().int(),
  actorId: z.string().nullable(),
  action: z.string(),
  target: z.string(),
  before: z.unknown().nullable(),
  after: z.unknown().nullable(),
  createdAt: z.string(),
});
export type AdminAction = z.infer<typeof AdminActionSchema>;

export const AdminActionPageSchema = z.object({
  items: z.array(AdminActionSchema),
  nextCursor: z.number().int().nullable(),
});

export const AdminActionsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(30),
  cursor: z.coerce.number().int().min(0).optional(),
  since: z.iso.datetime({ precision: 3 }).optional(),
  until: z.iso.datetime({ precision: 3 }).optional(),
  target: z.string().trim().min(1).max(200).optional(),
});

export const ViolationChoiceSchema = z.object({
  type: z.enum(VIOLATION_TYPES),
  probability: z.number().min(0).max(1),
});
export type ViolationChoice = z.infer<typeof ViolationChoiceSchema>;

export const SttResultSchema = z.object({ text: z.string() });
export type SttResult = z.infer<typeof SttResultSchema>;

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    public readonly vars: Record<string, string | number> = {},
  ) {
    super(code);
  }
}

const SCHEMA_ERROR_CODES: ReadonlySet<string> = new Set<string>(ERROR_CODES);

function isErrorCode(value: unknown): value is ErrorCode {
  return typeof value === "string" && SCHEMA_ERROR_CODES.has(value);
}

function schemaErrorOf(issue: unknown): SchemaErrorParams | null {
  if (typeof issue !== "object" || issue === null) return null;
  if (Reflect.get(issue, "code") !== "custom") return null;
  const params: unknown = Reflect.get(issue, "params");
  if (typeof params !== "object" || params === null || Array.isArray(params)) return null;
  if (!("error" in params) || !isErrorCode(params.error)) return null;
  if (!("vars" in params) || params.vars === undefined) return { error: params.error };
  const vars = params.vars;
  if (typeof vars !== "object" || vars === null || Array.isArray(vars)) return null;
  const declared: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(vars)) {
    if (typeof value !== "string" && typeof value !== "number") return null;
    declared[key] = value;
  }
  return { error: params.error, vars: declared };
}

export function schemaApiErrorOf(issues: readonly unknown[]): ApiError | null {
  const [head] = issues;
  const first = head === undefined ? null : schemaErrorOf(head);
  if (!first) return null;
  const unanimous = issues.every((issue) => {
    const entry = schemaErrorOf(issue);
    return (
      entry !== null &&
      entry.error === first.error &&
      JSON.stringify(entry.vars ?? {}) === JSON.stringify(first.vars ?? {})
    );
  });
  return unanimous ? new ApiError(422, first.error, first.vars ?? {}) : null;
}

export * from "./reports";
export * from "./conclusion";
export * from "./judgment";
export type { RateLimitPolicy } from "./orpc/contract-base";
export { noLimit, perCaller, perIp, perUser } from "./orpc/contract-base";
export * from "./diagram";
export {
  SOCRATES_WS_PROTOCOL,
  WS_PROTOCOL_MISMATCH_CLOSE,
  WS_PROTOCOL_MISMATCH_REASON,
  WS_SHARED_ERROR_CODES,
  WS_ERROR_CODES,
  WsEntryIdSchema,
  WsMethods,
  WsRequestFrameSchema,
  WsServerMessageSchema,
  WsSettledOutcomeSchema,
  parseServerMessage,
  parseWsRequest,
  requestedProtocols,
  wsRequest,
  WsCallError,
  WsPendingCalls,
  type ServerMessage,
  type WsErrorCode,
  type WsErrorResponse,
  type WsHandlerOf,
  type WsMethod,
  type WsMethodErrorCode,
  type WsMethodHandlers,
  type WsOkResponse,
  type WsParams,
  type WsRequestFrame,
  type WsRequestIssue,
  type WsRequestParseResult,
  type WsResult,
  type WsServerEvent,
  type WsSettledOutcome,
  type WsSharedErrorCode,
  type WsValue,
} from "./ws";

export {
  initialWsClientState,
  mergeWindowView,
  transition as transitionWsClient,
  wsCloseReasonOf,
  wsCursorOf,
  type WsClientCommand,
  type WsClientEvent,
  type WsClientState,
  type WsClientTransition,
  type WsCloseReason,
  type WsOpsApplier,
  type WsToolInfo,
} from "./ws-client-fsm";

export {
  CalendarEventCreateInputSchema,
  CalendarEventPageQuerySchema,
  CalendarEventSchema,
  CalendarEventUpdateInputSchema,
  ClassroomContentInputSchema,
  ClassroomInviteCreateSchema,
  ClassroomPageQuerySchema,
  type ClassroomEvent,
  type ClassroomEventResource,
  type ClassroomInviteScope,
  type CalendarEvent,
  type CalendarEventCreateInput,
  type CalendarEventUpdateInput,
} from "./community";
export {
  ClassroomInviteCreatedSchema,
  ClassroomInviteMetadataPageSchema,
  ClassroomInviteMetadataSchema,
  MembersPageSchema,
  RosterMemberSchema,
  stringCursorPage,
} from "./community";

export { LOCAL_DEV_SECURITY_HEADERS, SECURITY_HEADERS } from "./security-headers";
