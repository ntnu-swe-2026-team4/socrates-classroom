import { z } from "zod";
import {
  ActivityInfoSchema,
  ActivityInviteSchema,
  ActivityLiveSchema,
  ActivitySlotCreateInputSchema,
  ActivitySlotsSchema,
  ActivityStartedSchema,
  ActivityStartInputSchema,
  AdminKeyCreateInputSchema,
  AdminKeyModelEchoSchema,
  AdminKeyModelInputSchema,
  AdminKeyModelOrderInputSchema,
  AdminKeyOrderInputSchema,
  AdminKeyStatusSchema,
  AdminKeyUpdateInputSchema,
  AdminKeyZdrInputSchema,
  AdminOverviewSchema,
  AdminProviderChainSchema,
  AdminSettingsSchema,
  AdminTeacherKeyDisableInputSchema,
  AdminTeacherKeyStatusSchema,
  AdminUserCreateInputSchema,
  AdminUserSchema,
  AdminUserUpdateInputSchema,
  AvatarChoiceSchema,
  AdminUsageSeriesQuerySchema,
  AdminUsageBreakdownQuerySchema,
  AdminUsageTotalsQuerySchema,
  AdminUsageDetailQuerySchema,
  UsageSeriesSchema,
  UsageBreakdownSchema,
  UsageTotalsSchema,
  UsageDetailPageSchema,
  UsageSeriesQuerySchema,
  UsageBreakdownQuerySchema,
  UsageTotalsQuerySchema,
  UsageDetailQuerySchema,
  BindEmailInputSchema,
  BindEmailResultSchema,
  ClassroomCreatedSchema,
  ClassroomCreateInputSchema,
  ClassroomInviteCreateSchema,
  ClassroomPageQuerySchema,
  ClassroomSummarySchema,
  ClientConfigSchema,
  DevAccountsSchema,
  DevLoginInputSchema,
  EmailChangeCancelInputSchema,
  EmailChangeInputSchema,
  EmailVerifyInputSchema,
  EngagementVisibilitySchema,
  ERROR_CODES,
  FinishActivityResultSchema,
  GenerateTopicsInputSchema,
  IdentitySummarySchema,
  InviteInfoSchema,
  InviteJoinInputSchema,
  InviteJoinedSchema,
  JoinInfoSchema,
  JoinInputSchema,
  JoinResultSchema,
  LoginInputSchema,
  LookupInputSchema,
  NotificationFeedSchema,
  NotificationInputSchema,
  NotificationSchema,
  OAuthProvidersSchema,
  OAuthStartInputSchema,
  OAuthStartResultSchema,
  PasswordChangeInputSchema,
  PasswordForgotInputSchema,
  PasswordResetInputSchema,
  ProfileSchema,
  ProfileUpdateInputSchema,
  ReauthPasswordInputSchema,
  ReauthResultSchema,
  RegisterInputSchema,
  ReportStatusResponseSchema,
  SignupInputSchema,
  SoloThreadCreateInputSchema,
  SoloThreadSchema,
  SoloThreadUpdateInputSchema,
  SttResultSchema,
  TeacherKeyEchoSchema,
  TeacherKeyModelEchoSchema,
  TeacherKeyStatusSchema,
  TermExplanationSchema,
  TopicCopyInputSchema,
  TopicCreateInputSchema,
  TopicDraftSchema,
  TopicSchema,
  TtsInputSchema,
  UserSchema,
  ZdrVerificationSchema,
  withLifecycle,
} from "./index";
import {
  CalendarEventCreateInputSchema,
  CalendarEventPageQuerySchema,
  CalendarEventSchema,
  CalendarEventUpdateInputSchema,
  ClassroomContentInputSchema,
} from "./community";

export const HTTP_METHODS = ["get", "post", "put", "patch", "delete"] as const;
export type HttpMethod = (typeof HTTP_METHODS)[number];

/**
 * Auth level of one route, mirroring the authorization matrix in
 * `docs/reference/api-contract.md` §1.1. Documentation-only: the runtime gate
 * stays in `createApp` middleware plus each handler's guards.
 * - `public`: reachable without any cookie
 * - `session`: middleware runs, works for anonymous visitors too
 * - `user`: requires a session (some handlers additionally require classroom
 *   owner/member relationships — see the api-contract authorization matrix)
 * - `admin`: requires `isAdmin`
 * - `dev`: only available when the server runs in dev mode
 */
export type HttpAuth = "public" | "session" | "user" | "admin" | "dev";

export interface HttpRouteResponse {
  readonly status: number;
  readonly description: string;
  /** JSON body schema; omit for empty bodies (`204`, redirects, streams). */
  readonly schema?: z.ZodType;
  /** Non-JSON success content (binary audio/images, SSE). */
  readonly contentKind?: "binary" | "event-stream";
  readonly headers?: Readonly<Record<string, z.ZodType>>;
}

export interface HttpRouteRequest {
  readonly query?: z.ZodType;
  /** JSON request body schema. */
  readonly body?: z.ZodType;
  /** Body is not JSON: multipart form upload or raw binary upload. */
  readonly bodyKind?: "multipart" | "binary";
}

export interface HttpRoute {
  readonly method: HttpMethod;
  /** Full path as registered on the Hono app, e.g. `/api/activities/:id/report`. */
  readonly path: string;
  readonly tag: string;
  readonly summary: string;
  readonly auth: HttpAuth;
  readonly request?: HttpRouteRequest;
  readonly responses: readonly HttpRouteResponse[];
}

/** The one error envelope every route answers with on failure (`{ message, code }`). */
export const ApiErrorEnvelopeSchema = z.object({
  message: z.string().describe("Localized error message (Accept-Language aware)"),
  code: z.enum(ERROR_CODES),
});

export const HealthSchema = z.object({
  ok: z.literal(true),
  warnings: z.array(z.string()).optional(),
});
export const DevSeedResultSchema = z.object({ seeded: z.literal(true) });

const ProviderRefSchema = z.object({ id: z.string(), name: z.string() });
const ModelRefSchema = z.object({ id: z.string(), name: z.string() });

const page = (item: z.ZodType, cursor: z.ZodType = z.string().nullable()) =>
  z.object({ items: z.array(item), nextCursor: cursor });

const RosterMemberSchema = z.object({
  id: z.string(),
  name: z.string(),
  joinedAt: z.string(),
});
const MembersPageSchema = z.object({
  teacher: z.object({ id: z.string(), name: z.string() }),
  items: z.array(RosterMemberSchema),
  nextCursor: z.string().nullable(),
});

const ListedActivitySchema = z.object({
  id: z.string(),
  mode: z.enum(["live", "test"]),
  topicTitle: z.string(),
  createdAt: z.string(),
  finishedAt: z.string().nullable(),
});
const ListedActivityPageSchema = page(ListedActivitySchema);

const ContentItemSchema = z.object({
  id: z.string(),
  body: z.string(),
  authorId: z.string().nullable(),
  authorName: z.string().nullable(),
  createdAt: z.string(),
});
const ContentPageSchema = page(ContentItemSchema);

const ClassroomInviteMetadataSchema = z.object({
  id: z.string(),
  classroomId: z.string(),
  activityId: z.string().nullable(),
  scope: z.enum(["classroom", "activity_guest", "classroom_activity"]),
  createdAt: z.string(),
  expiresAt: z.string().nullable(),
  revokedAt: z.string().nullable(),
});
const ClassroomInviteCreatedSchema = ClassroomInviteMetadataSchema.extend({
  token: z.string(),
  url: z.string(),
});
const ClassroomInviteMetadataPageSchema = page(ClassroomInviteMetadataSchema);
const ClassroomInvitePreviewSchema = z.object({
  classroomId: z.string(),
  classroomName: z.string(),
  activityId: z.string().nullable(),
  scope: z.enum(["classroom", "activity_guest", "classroom_activity"]),
  expiresAt: z.string().nullable(),
  finishedAt: z.string().nullable(),
  topic: TopicSchema.nullable(),
});
const ClassroomInviteRedeemedSchema = z.object({
  classroomId: z.string(),
  activityId: z.string(),
  participantId: z.string(),
  displayName: z.string(),
  kind: z.enum(["guest", "member"]),
});

const ActivityQuerySchema = z.object({ participantId: z.string().optional() });

const StudentReportSummarySchema = z.object({
  activityId: z.string(),
  classroomId: z.string(),
  classroomName: z.string(),
  topicTitle: z.string(),
  finishedAt: z.string().nullable(),
});
const StudentReportListPageSchema = page(StudentReportSummarySchema);

const KeyOrderEchoSchema = z.object({ providers: z.array(z.string()) });
const ModelOrderEchoSchema = z.object({ models: z.array(z.string()) });
const AdminKeyOrderEchoSchema = z.object({ keys: z.array(z.string()) });

const AdminTeacherKeyToggleSchema = z.object({
  userId: z.string(),
  provider: z.string(),
  disabled: z.boolean(),
  disabledAt: z.string().nullable(),
});

const AdminActionSchema = z.object({
  id: z.number().int(),
  actorId: z.string().nullable(),
  action: z.string(),
  target: z.string(),
  before: z.unknown().nullable(),
  after: z.unknown().nullable(),
  createdAt: z.string(),
});
const AdminActionsPageSchema = page(AdminActionSchema, z.number().int().nullable());

const TopicTranslationBackfillResultSchema = z.object({
  scanned: z.number().int().nonnegative(),
  queued: z.number().int().nonnegative(),
  retried: z.number().int().nonnegative(),
  nextCursor: z.string().nullable(),
});
const TopicTranslationQueuedSchema = z.object({ queued: z.number().int().nonnegative() });
const TopicTranslationBackfillQuerySchema = z.object({
  after: z.string().optional(),
  retryFailed: z.string().optional(),
});
const TopicSourceLanguageInputSchema = z.object({
  sourceLang: z.enum(["zh", "en", "es"]),
  axesLang: z.enum(["zh", "en", "es"]).optional(),
});

/**
 * Named component schemas for the generated OpenAPI document. Order is
 * deterministic (the generator sorts by name); identity is what the generator
 * matches during traversal, so entries must be the exact schema objects the
 * route specs reference.
 */
export const SPEC_COMPONENT_SCHEMAS: Readonly<Record<string, z.ZodType>> = {
  ApiErrorEnvelope: ApiErrorEnvelopeSchema,
  ActivityInfo: ActivityInfoSchema,
  ActivityInvite: ActivityInviteSchema,
  ActivityLive: ActivityLiveSchema,
  ActivitySlots: ActivitySlotsSchema,
  ActivityStarted: ActivityStartedSchema,
  AdminAction: AdminActionSchema,
  AdminKeyModelEcho: AdminKeyModelEchoSchema,
  AdminKeyStatus: AdminKeyStatusSchema,
  AdminOverview: AdminOverviewSchema,
  AdminProviderChain: AdminProviderChainSchema,
  AdminSettings: AdminSettingsSchema,
  AdminTeacherKeyStatus: AdminTeacherKeyStatusSchema,
  AdminTeacherKeyToggle: AdminTeacherKeyToggleSchema,
  AdminUser: AdminUserSchema,
  AvatarChoice: AvatarChoiceSchema,
  BindEmailResult: BindEmailResultSchema,
  CalendarEvent: CalendarEventSchema,
  ClassroomCreated: ClassroomCreatedSchema,
  ClassroomInviteCreated: ClassroomInviteCreatedSchema,
  ClassroomInviteMetadata: ClassroomInviteMetadataSchema,
  ClassroomInvitePreview: ClassroomInvitePreviewSchema,
  ClassroomInviteRedeemed: ClassroomInviteRedeemedSchema,
  ClassroomSummary: ClassroomSummarySchema,
  ClientConfig: ClientConfigSchema,
  ContentItem: ContentItemSchema,
  ContentPage: ContentPageSchema,
  DevAccounts: DevAccountsSchema,
  DevSeedResult: DevSeedResultSchema,
  EngagementVisibility: EngagementVisibilitySchema,
  FinishActivityResult: FinishActivityResultSchema,
  Health: HealthSchema,
  IdentitySummary: IdentitySummarySchema,
  InviteInfo: InviteInfoSchema,
  InviteJoined: InviteJoinedSchema,
  JoinInfo: JoinInfoSchema,
  JoinResult: JoinResultSchema,
  ListedActivity: ListedActivitySchema,
  ListedActivityPage: ListedActivityPageSchema,
  MembersPage: MembersPageSchema,
  ModelRef: ModelRefSchema,
  Notification: NotificationSchema,
  NotificationFeed: NotificationFeedSchema,
  OAuthProviders: OAuthProvidersSchema,
  OAuthStartResult: OAuthStartResultSchema,
  Profile: ProfileSchema,
  ProviderRef: ProviderRefSchema,
  ReauthResult: ReauthResultSchema,
  ReportStatusResponse: ReportStatusResponseSchema,
  RosterMember: RosterMemberSchema,
  SoloThread: SoloThreadSchema,
  StudentReportListPage: StudentReportListPageSchema,
  StudentReportSummary: StudentReportSummarySchema,
  SttResult: SttResultSchema,
  TeacherKeyEcho: TeacherKeyEchoSchema,
  TeacherKeyModelEcho: TeacherKeyModelEchoSchema,
  TeacherKeyStatus: TeacherKeyStatusSchema,
  TermExplanation: TermExplanationSchema,
  Topic: TopicSchema,
  TopicDraft: TopicDraftSchema,
  TopicTranslationBackfillResult: TopicTranslationBackfillResultSchema,
  TopicTranslationQueued: TopicTranslationQueuedSchema,
  User: UserSchema,
  ZdrVerification: ZdrVerificationSchema,
};

const json = (schema: z.ZodType, status: number, description: string, headers?: HttpRouteResponse["headers"]) =>
  ({ status, description, schema, headers }) satisfies HttpRouteResponse;
const empty = (status: number, description: string) => ({ status, description }) satisfies HttpRouteResponse;
const binary = (status: number, description: string, contentKind: "binary") =>
  ({ status, description, contentKind }) satisfies HttpRouteResponse;

export const HTTP_ROUTES: readonly HttpRoute[] = [
  // --- meta -------------------------------------------------------------
  {
    method: "get",
    path: "/api/config",
    tag: "meta",
    summary: "Client feature configuration (report axes policy)",
    auth: "public",
    responses: [json(ClientConfigSchema, 200, "Current client configuration")],
  },
  {
    method: "get",
    path: "/health",
    tag: "meta",
    summary: "Liveness probe",
    auth: "public",
    responses: [json(HealthSchema, 200, "Server is healthy")],
  },

  // --- dev ---------------------------------------------------------------
  {
    method: "get",
    path: "/api/dev/accounts",
    tag: "dev",
    summary: "Fixture accounts with their classrooms (dev only)",
    auth: "dev",
    responses: [json(DevAccountsSchema, 200, "Fixture accounts")],
  },
  {
    method: "post",
    path: "/api/dev/login",
    tag: "dev",
    summary: "Login as a fixture account (dev only)",
    auth: "dev",
    request: { body: DevLoginInputSchema },
    responses: [json(UserSchema, 200, "Session started")],
  },
  {
    method: "post",
    path: "/api/dev/seed",
    tag: "dev",
    summary: "Reset the dev database to the seed fixture (dev only)",
    auth: "dev",
    responses: [json(DevSeedResultSchema, 200, "Fixture seeded")],
  },

  // --- auth: email/password & OAuth -------------------------------------
  {
    method: "post",
    path: "/api/auth/login",
    tag: "auth",
    summary: "Login with email and password",
    auth: "public",
    request: { body: LoginInputSchema },
    responses: [json(UserSchema, 200, "Session cookie issued")],
  },
  {
    method: "post",
    path: "/api/auth/register",
    tag: "auth",
    summary: "Register into a classroom via invite code",
    auth: "public",
    request: { body: RegisterInputSchema },
    responses: [json(UserSchema, 200, "Account created, session issued")],
  },
  {
    method: "post",
    path: "/api/auth/signup",
    tag: "auth",
    summary: "Self-registration without a classroom",
    auth: "public",
    request: { body: SignupInputSchema },
    responses: [json(UserSchema, 200, "Account created, session issued")],
  },
  {
    method: "post",
    path: "/api/auth/logout",
    tag: "auth",
    summary: "Clear the session cookie",
    auth: "session",
    responses: [empty(204, "Logged out")],
  },
  {
    method: "get",
    path: "/api/auth/providers",
    tag: "auth",
    summary: "Enabled OAuth providers (capability probe)",
    auth: "public",
    responses: [json(OAuthProvidersSchema, 200, "Configured providers")],
  },
  {
    method: "post",
    path: "/api/auth/email/verify",
    tag: "auth",
    summary: "Verify the email address with the token from the verification mail",
    auth: "public",
    request: { body: EmailVerifyInputSchema },
    responses: [empty(204, "Email verified")],
  },
  {
    method: "post",
    path: "/api/auth/email/verify/resend",
    tag: "auth",
    summary: "Resend the verification mail",
    auth: "session",
    responses: [empty(204, "Verification mail queued")],
  },
  {
    method: "get",
    path: "/api/auth/oauth/:provider/start",
    tag: "auth",
    summary: "Begin the OAuth authorization-code flow",
    auth: "public",
    responses: [empty(302, "Redirect to the provider authorization page")],
  },
  {
    method: "get",
    path: "/api/auth/oauth/:provider/callback",
    tag: "auth",
    summary: "OAuth callback: exchange the code, create or resume a session",
    auth: "public",
    responses: [empty(302, "Redirect to the app (success or /login?error=…)")],
  },
  {
    method: "post",
    path: "/api/auth/password/forgot",
    tag: "auth",
    summary: "Request a password reset mail (always 204)",
    auth: "public",
    request: { body: PasswordForgotInputSchema },
    responses: [empty(204, "Reset mail sent when the account exists")],
  },
  {
    method: "post",
    path: "/api/auth/password/reset",
    tag: "auth",
    summary: "Set a new password with a reset token",
    auth: "public",
    request: { body: PasswordResetInputSchema },
    responses: [empty(204, "Password updated, all sessions invalidated")],
  },
  {
    method: "post",
    path: "/api/auth/email/change/verify",
    tag: "auth",
    summary: "Confirm an email change with the token from the change mail",
    auth: "public",
    request: { body: EmailVerifyInputSchema },
    responses: [empty(204, "Email promoted")],
  },

  // --- profile ------------------------------------------------------------
  {
    method: "get",
    path: "/api/me",
    tag: "profile",
    summary: "Current session user",
    auth: "session",
    responses: [json(UserSchema.nullable(), 200, "User or null when logged out")],
  },
  {
    method: "get",
    path: "/api/me/profile",
    tag: "profile",
    summary: "Display profile",
    auth: "user",
    responses: [json(ProfileSchema, 200, "Profile")],
  },
  {
    method: "patch",
    path: "/api/me",
    tag: "profile",
    summary: "Update display name, language, or avatar",
    auth: "user",
    request: { body: ProfileUpdateInputSchema },
    responses: [json(ProfileSchema, 200, "Updated profile")],
  },
  {
    method: "post",
    path: "/api/me/avatar",
    tag: "profile",
    summary: "Upload an avatar image (binary body)",
    auth: "user",
    request: { bodyKind: "binary" },
    responses: [json(ProfileSchema, 200, "Profile with new image avatar")],
  },
  {
    method: "delete",
    path: "/api/me/avatar",
    tag: "profile",
    summary: "Remove the avatar image",
    auth: "user",
    responses: [empty(204, "Avatar removed")],
  },
  {
    method: "get",
    path: "/api/avatars/:userId/:version",
    tag: "profile",
    summary: "Serve an avatar image version",
    auth: "user",
    responses: [binary(200, "Avatar image (image/jpeg)", "binary")],
  },
  {
    method: "post",
    path: "/api/me/password",
    tag: "profile",
    summary: "Change the password (reauth protected)",
    auth: "user",
    request: { body: PasswordChangeInputSchema },
    responses: [empty(204, "Password changed")],
  },
  {
    method: "post",
    path: "/api/me/email/change",
    tag: "auth",
    summary: "Start an email change (reauth protected)",
    auth: "user",
    request: { body: EmailChangeInputSchema },
    responses: [empty(204, "Change mail queued")],
  },
  {
    method: "post",
    path: "/api/me/email/change/cancel",
    tag: "auth",
    summary: "Cancel a pending email change (by session or cancel token)",
    auth: "session",
    request: { body: EmailChangeCancelInputSchema },
    responses: [empty(204, "Pending change cleared")],
  },

  // --- identity (login methods) ------------------------------------------
  {
    method: "get",
    path: "/api/me/identities",
    tag: "identity",
    summary: "Login methods, linked OAuth identities, and reauth state",
    auth: "user",
    responses: [json(IdentitySummarySchema, 200, "Identity summary")],
  },
  {
    method: "post",
    path: "/api/me/identities/oauth/:provider/start",
    tag: "identity",
    summary: "Begin linking an OAuth identity (reauth protected)",
    auth: "user",
    request: { body: OAuthStartInputSchema },
    responses: [json(OAuthStartResultSchema, 200, "Provider authorization URL")],
  },
  {
    method: "post",
    path: "/api/me/identities/email",
    tag: "identity",
    summary: "Bind an email+password method (reauth protected)",
    auth: "user",
    request: { body: BindEmailInputSchema },
    responses: [json(BindEmailResultSchema, 200, "Bound email (pending verification)")],
  },
  {
    method: "delete",
    path: "/api/me/identities/:method",
    tag: "identity",
    summary: "Unbind a login method (never the last one)",
    auth: "user",
    responses: [empty(204, "Identity unbound")],
  },
  {
    method: "post",
    path: "/api/auth/reauth/password",
    tag: "identity",
    summary: "Refresh the sudo window with the password",
    auth: "user",
    request: { body: ReauthPasswordInputSchema },
    responses: [json(ReauthResultSchema, 200, "Reauth expiry")],
  },
  {
    method: "post",
    path: "/api/auth/reauth/oauth/:provider/start",
    tag: "identity",
    summary: "Refresh the sudo window via an already-linked OAuth identity",
    auth: "user",
    request: { body: OAuthStartInputSchema },
    responses: [json(OAuthStartResultSchema, 200, "Provider authorization URL")],
  },

  // --- join & activity invites -------------------------------------------
  {
    method: "get",
    path: "/api/join/:code",
    tag: "join",
    summary: "Join preview for a classroom code",
    auth: "public",
    responses: [json(JoinInfoSchema, 200, "Classroom and current topic")],
  },
  {
    method: "post",
    path: "/api/join",
    tag: "join",
    summary: "Join the current activity (member, guest, or classroom-only)",
    auth: "public",
    request: { body: JoinInputSchema },
    responses: [
      json(JoinResultSchema, 200, "Already a participant (idempotent re-join)"),
      json(JoinResultSchema, 201, "Joined now"),
    ],
  },
  {
    method: "post",
    path: "/api/activities/:id/invites",
    tag: "join",
    summary: "Get or create the activity invite link (classroom owner)",
    auth: "user",
    responses: [json(ActivityInviteSchema, 200, "Active invite")],
  },
  {
    method: "get",
    path: "/api/invites/:token",
    tag: "join",
    summary: "Activity invite preview",
    auth: "public",
    responses: [json(InviteInfoSchema, 200, "Invite, activity, and topic")],
  },
  {
    method: "post",
    path: "/api/invites/:token/join",
    tag: "join",
    summary: "Join the activity via an invite link",
    auth: "public",
    request: { body: InviteJoinInputSchema },
    responses: [json(InviteJoinedSchema, 200, "Participant session started")],
  },

  // --- classroom invites ---------------------------------------------------
  {
    method: "post",
    path: "/api/classrooms/:id/invites",
    tag: "classroom-invites",
    summary: "Create a classroom or activity invite (classroom owner)",
    auth: "user",
    request: { body: ClassroomInviteCreateSchema },
    responses: [json(ClassroomInviteCreatedSchema, 201, "Invite created")],
  },
  {
    method: "get",
    path: "/api/classrooms/:id/invites",
    tag: "classroom-invites",
    summary: "List classroom invites (paginated)",
    auth: "user",
    request: { query: ClassroomPageQuerySchema },
    responses: [json(ClassroomInviteMetadataPageSchema, 200, "Invite page")],
  },
  {
    method: "delete",
    path: "/api/classrooms/:id/invites/:inviteId",
    tag: "classroom-invites",
    summary: "Revoke an invite",
    auth: "user",
    responses: [empty(204, "Invite revoked")],
  },
  {
    method: "get",
    path: "/api/classroom-invites/:token",
    tag: "classroom-invites",
    summary: "Classroom invite preview",
    auth: "public",
    responses: [json(ClassroomInvitePreviewSchema, 200, "Invite preview")],
  },
  {
    method: "post",
    path: "/api/classroom-invites/:token/join",
    tag: "classroom-invites",
    summary: "Redeem a classroom invite (join classroom and/or activity)",
    auth: "public",
    request: { body: InviteJoinInputSchema },
    responses: [json(ClassroomInviteRedeemedSchema, 200, "Redemption result")],
  },

  // --- classrooms -----------------------------------------------------------
  {
    method: "get",
    path: "/api/classrooms",
    tag: "classroom",
    summary: "Classrooms where the user teaches or studies",
    auth: "user",
    responses: [json(z.array(ClassroomSummarySchema), 200, "Classroom summaries")],
  },
  {
    method: "post",
    path: "/api/classrooms",
    tag: "classroom",
    summary: "Create a classroom (creator becomes its teacher)",
    auth: "user",
    request: { body: ClassroomCreateInputSchema },
    responses: [json(ClassroomCreatedSchema, 201, "Classroom created")],
  },
  {
    method: "get",
    path: "/api/classrooms/:id/topics",
    tag: "classroom",
    summary: "Topics visible in the classroom",
    auth: "user",
    responses: [json(z.array(TopicSchema), 200, "Topics")],
  },
  {
    method: "post",
    path: "/api/classrooms/:id/topics",
    tag: "classroom",
    summary: "Create a topic in the classroom",
    auth: "user",
    request: { body: TopicCreateInputSchema },
    responses: [json(TopicSchema, 200, "Existing identical topic"), json(TopicSchema, 201, "Topic created")],
  },
  {
    method: "delete",
    path: "/api/classrooms/:id/topics/:topicId",
    tag: "classroom",
    summary: "Delete a classroom topic",
    auth: "user",
    responses: [empty(204, "Topic deleted")],
  },
  {
    method: "post",
    path: "/api/classrooms/:id/activities",
    tag: "classroom",
    summary: "Start (or attach to a scheduled) activity",
    auth: "user",
    request: { body: ActivityStartInputSchema },
    responses: [
      json(ActivityStartedSchema, 200, "Activity already running for the calendar event"),
      json(ActivityStartedSchema, 201, "Activity started"),
    ],
  },

  // --- topics ---------------------------------------------------------------
  {
    method: "get",
    path: "/api/topics",
    tag: "topic",
    summary: "System and personal topics",
    auth: "user",
    responses: [json(z.array(TopicSchema), 200, "Topics")],
  },
  {
    method: "post",
    path: "/api/topics",
    tag: "topic",
    summary: "Create a personal topic",
    auth: "user",
    request: { body: TopicCreateInputSchema },
    responses: [json(TopicSchema, 200, "Existing identical topic"), json(TopicSchema, 201, "Topic created")],
  },
  {
    method: "post",
    path: "/api/topics/:id/copy",
    tag: "topic",
    summary: "Copy a topic into a classroom",
    auth: "user",
    request: { body: TopicCopyInputSchema },
    responses: [json(TopicSchema, 200, "Existing identical topic"), json(TopicSchema, 201, "Topic copied")],
  },
  {
    method: "post",
    path: "/api/topics/generate",
    tag: "topic",
    summary: "Generate debate topic drafts with the LLM",
    auth: "user",
    request: { body: GenerateTopicsInputSchema },
    responses: [json(z.array(TopicDraftSchema), 200, "Generated topic drafts")],
  },

  // --- community --------------------------------------------------------------
  {
    method: "get",
    path: "/api/classrooms/:id/members",
    tag: "community",
    summary: "Classroom roster (paginated)",
    auth: "user",
    request: { query: ClassroomPageQuerySchema },
    responses: [json(MembersPageSchema, 200, "Roster page")],
  },
  {
    method: "delete",
    path: "/api/classrooms/:id/members/:userId",
    tag: "community",
    summary: "Remove a member (self-removal or teacher)",
    auth: "user",
    responses: [empty(204, "Member removed")],
  },
  {
    method: "get",
    path: "/api/classrooms/:id/activities",
    tag: "community",
    summary: "Classroom activity history (paginated)",
    auth: "user",
    request: { query: ClassroomPageQuerySchema },
    responses: [json(ListedActivityPageSchema, 200, "Activity page")],
  },
  {
    method: "get",
    path: "/api/classrooms/:id/events",
    tag: "community",
    summary: "Server-sent classroom change events (SSE)",
    auth: "user",
    responses: [{ status: 200, description: "text/event-stream", contentKind: "event-stream" }],
  },
  {
    method: "get",
    path: "/api/classrooms/:id/announcements",
    tag: "community",
    summary: "Announcements (paginated)",
    auth: "user",
    request: { query: ClassroomPageQuerySchema },
    responses: [json(ContentPageSchema, 200, "Announcement page")],
  },
  {
    method: "post",
    path: "/api/classrooms/:id/announcements",
    tag: "community",
    summary: "Post an announcement",
    auth: "user",
    request: { body: ClassroomContentInputSchema },
    responses: [
      json(ContentItemSchema, 200, "Idempotent replay of an earlier post"),
      json(ContentItemSchema, 201, "Announcement created"),
    ],
  },
  {
    method: "delete",
    path: "/api/classrooms/:id/announcements/:itemId",
    tag: "community",
    summary: "Delete an announcement",
    auth: "user",
    responses: [empty(204, "Announcement deleted")],
  },
  {
    method: "get",
    path: "/api/classrooms/:id/posts",
    tag: "community",
    summary: "Discussion posts (paginated)",
    auth: "user",
    request: { query: ClassroomPageQuerySchema },
    responses: [json(ContentPageSchema, 200, "Post page")],
  },
  {
    method: "post",
    path: "/api/classrooms/:id/posts",
    tag: "community",
    summary: "Create a discussion post",
    auth: "user",
    request: { body: ClassroomContentInputSchema },
    responses: [
      json(ContentItemSchema, 200, "Idempotent replay of an earlier post"),
      json(ContentItemSchema, 201, "Post created"),
    ],
  },
  {
    method: "delete",
    path: "/api/classrooms/:id/posts/:postId",
    tag: "community",
    summary: "Delete a discussion post",
    auth: "user",
    responses: [empty(204, "Post deleted")],
  },
  {
    method: "get",
    path: "/api/classrooms/:id/posts/:postId/replies",
    tag: "community",
    summary: "Replies to a post (paginated)",
    auth: "user",
    request: { query: ClassroomPageQuerySchema },
    responses: [json(ContentPageSchema, 200, "Reply page")],
  },
  {
    method: "post",
    path: "/api/classrooms/:id/posts/:postId/replies",
    tag: "community",
    summary: "Reply to a post",
    auth: "user",
    request: { body: ClassroomContentInputSchema },
    responses: [
      json(ContentItemSchema, 200, "Idempotent replay of an earlier reply"),
      json(ContentItemSchema, 201, "Reply created"),
    ],
  },

  // --- calendar ------------------------------------------------------------------
  {
    method: "get",
    path: "/api/classrooms/:id/calendar-events",
    tag: "calendar",
    summary: "Calendar events in a time range (paginated)",
    auth: "user",
    request: { query: CalendarEventPageQuerySchema },
    responses: [json(page(CalendarEventSchema), 200, "Calendar event page")],
  },
  {
    method: "post",
    path: "/api/classrooms/:id/calendar-events",
    tag: "calendar",
    summary: "Create a scheduled class event",
    auth: "user",
    request: { body: CalendarEventCreateInputSchema },
    responses: [json(CalendarEventSchema, 201, "Event created")],
  },
  {
    method: "patch",
    path: "/api/classrooms/:id/calendar-events/:eventId",
    tag: "calendar",
    summary: "Update a scheduled class event",
    auth: "user",
    request: { body: CalendarEventUpdateInputSchema },
    responses: [json(CalendarEventSchema, 200, "Event updated")],
  },
  {
    method: "delete",
    path: "/api/classrooms/:id/calendar-events/:eventId",
    tag: "calendar",
    summary: "Delete a scheduled class event",
    auth: "user",
    responses: [empty(204, "Event deleted")],
  },

  // --- activity & report ------------------------------------------------------------
  {
    method: "get",
    path: "/api/activities/:id",
    tag: "activity",
    summary: "Activity info (auto-joins logged-in members while active)",
    auth: "session",
    request: { query: ActivityQuerySchema },
    responses: [json(ActivityInfoSchema, 200, "Activity info with lifecycle status")],
  },
  {
    method: "get",
    path: "/api/activities/:id/live",
    tag: "activity",
    summary: "Live engagement snapshot (live mode, classroom owner)",
    auth: "user",
    responses: [json(ActivityLiveSchema, 200, "Live snapshot")],
  },
  {
    method: "get",
    path: "/api/activities/:id/slots",
    tag: "activity",
    summary: "Test-mode slots (classroom owner)",
    auth: "user",
    responses: [json(ActivitySlotsSchema, 200, "Slots with per-slot stats")],
  },
  {
    method: "post",
    path: "/api/activities/:id/slots",
    tag: "activity",
    summary: "Create additional test-mode slots (classroom owner)",
    auth: "user",
    request: { body: ActivitySlotCreateInputSchema },
    responses: [json(ActivitySlotsSchema, 201, "Slots created")],
  },
  {
    method: "post",
    path: "/api/activities/:id/finish",
    tag: "report",
    summary: "Finish the activity and start async report generation",
    auth: "user",
    responses: [
      json(FinishActivityResultSchema, 202, "Report generation accepted", {
        Location: z.string().describe("`/api/activities/{id}/report` when status is `started`"),
        "Retry-After": z.string().describe("Seconds to wait before polling the report endpoint"),
      }),
    ],
  },
  {
    method: "put",
    path: "/api/activities/:id/engagement-visibility",
    tag: "activity",
    summary: "Toggle engagement disclosure visibility (classroom owner)",
    auth: "user",
    request: { body: EngagementVisibilitySchema },
    responses: [json(EngagementVisibilitySchema, 200, "Updated visibility")],
  },
  {
    method: "get",
    path: "/api/me/reports",
    tag: "report",
    summary: "Finished live activities with a published personal report (paginated)",
    auth: "user",
    request: { query: ClassroomPageQuerySchema },
    responses: [json(StudentReportListPageSchema, 200, "Report list page")],
  },
  {
    method: "get",
    path: "/api/activities/:id/report",
    tag: "report",
    summary: "Report status: 5-state discriminated union (async generation)",
    auth: "user",
    responses: [json(ReportStatusResponseSchema, 200, "pending | generating | failed | ready | partial")],
  },

  // --- dialogue -----------------------------------------------------------------
  {
    method: "post",
    path: "/api/lookup",
    tag: "dialogue",
    summary: "Look up a term (profile-generated markdown explanation)",
    auth: "user",
    request: { body: LookupInputSchema },
    responses: [json(TermExplanationSchema, 200, "Markdown explanation")],
  },

  // --- solo ----------------------------------------------------------------------
  {
    method: "get",
    path: "/api/solo/threads",
    tag: "solo",
    summary: "Solo chat threads of the current user",
    auth: "user",
    responses: [json(z.array(SoloThreadSchema), 200, "Threads")],
  },
  {
    method: "post",
    path: "/api/solo/threads",
    tag: "solo",
    summary: "Create a solo chat thread",
    auth: "user",
    request: { body: SoloThreadCreateInputSchema },
    responses: [json(SoloThreadSchema, 201, "Thread created")],
  },
  {
    method: "get",
    path: "/api/solo/threads/:id",
    tag: "solo",
    summary: "One solo chat thread",
    auth: "user",
    responses: [json(SoloThreadSchema, 200, "Thread")],
  },
  {
    method: "patch",
    path: "/api/solo/threads/:id",
    tag: "solo",
    summary: "Rename a solo chat thread",
    auth: "user",
    request: { body: SoloThreadUpdateInputSchema },
    responses: [json(SoloThreadSchema, 200, "Updated thread")],
  },
  {
    method: "delete",
    path: "/api/solo/threads/:id",
    tag: "solo",
    summary: "Delete a solo chat thread",
    auth: "user",
    responses: [empty(204, "Thread deleted")],
  },

  // --- voice --------------------------------------------------------------------
  {
    method: "post",
    path: "/api/stt",
    tag: "voice",
    summary: "Speech-to-text (multipart form `audio` file)",
    auth: "user",
    request: { bodyKind: "multipart" },
    responses: [json(SttResultSchema, 200, "Transcript")],
  },
  {
    method: "post",
    path: "/api/tts",
    tag: "voice",
    summary: "Text-to-speech (binary audio response)",
    auth: "user",
    request: { body: TtsInputSchema },
    responses: [binary(200, "Synthesized audio (audio/mpeg or audio/wav)", "binary")],
  },

  // --- teacher keys (BYOK) -------------------------------------------------------
  {
    method: "get",
    path: "/api/settings/keys",
    tag: "teacher-keys",
    summary: "Own BYOK provider keys with usage",
    auth: "user",
    responses: [json(z.array(TeacherKeyStatusSchema), 200, "Key statuses")],
  },
  {
    method: "get",
    path: "/api/settings/keys/providers",
    tag: "teacher-keys",
    summary: "Keyable providers",
    auth: "user",
    responses: [json(z.array(ProviderRefSchema), 200, "Providers")],
  },
  {
    method: "get",
    path: "/api/settings/keys/providers/:provider/models",
    tag: "teacher-keys",
    summary: "Models of a keyable provider",
    auth: "user",
    responses: [json(z.array(ModelRefSchema), 200, "Models")],
  },
  {
    method: "put",
    path: "/api/settings/keys/order",
    tag: "teacher-keys",
    summary: "Order own provider keys",
    auth: "user",
    request: { body: KeyOrderEchoSchema },
    responses: [json(KeyOrderEchoSchema, 200, "Applied order")],
  },
  {
    method: "put",
    path: "/api/settings/keys/:provider/models/order",
    tag: "teacher-keys",
    summary: "Order own models of one provider",
    auth: "user",
    request: { body: ModelOrderEchoSchema },
    responses: [json(ModelOrderEchoSchema, 200, "Applied order")],
  },
  {
    method: "put",
    path: "/api/settings/keys/:provider/models",
    tag: "teacher-keys",
    summary: "Add or update a model concurrency cap",
    auth: "user",
    request: { body: AdminKeyModelInputSchema },
    responses: [json(TeacherKeyModelEchoSchema, 200, "Model echo")],
  },
  {
    method: "delete",
    path: "/api/settings/keys/:provider/models/:model",
    tag: "teacher-keys",
    summary: "Remove a model leg",
    auth: "user",
    responses: [empty(204, "Model removed")],
  },
  {
    method: "put",
    path: "/api/settings/keys/:provider",
    tag: "teacher-keys",
    summary: "Add or update a provider key / quota",
    auth: "user",
    request: { body: AdminKeyUpdateInputSchema },
    responses: [json(TeacherKeyEchoSchema, 200, "Key echo")],
  },
  {
    method: "delete",
    path: "/api/settings/keys/:provider",
    tag: "teacher-keys",
    summary: "Remove a provider key",
    auth: "user",
    responses: [empty(204, "Key removed")],
  },

  // --- admin keys (platform BYOK & ZDR) --------------------------------------------
  {
    method: "get",
    path: "/api/admin/teacher-keys",
    tag: "admin-keys",
    summary: "All teacher BYOK keys with usage",
    auth: "admin",
    responses: [json(z.array(AdminTeacherKeyStatusSchema), 200, "Teacher key statuses")],
  },
  {
    method: "patch",
    path: "/api/admin/teacher-keys/:userId/:provider",
    tag: "admin-keys",
    summary: "Enable/disable a teacher key",
    auth: "admin",
    request: { body: AdminTeacherKeyDisableInputSchema },
    responses: [json(AdminTeacherKeyToggleSchema, 200, "Disable state")],
  },
  {
    method: "get",
    path: "/api/admin/platform-chain",
    tag: "admin-keys",
    summary: "Static platform provider chain",
    auth: "admin",
    responses: [json(AdminProviderChainSchema, 200, "Provider chain")],
  },
  {
    method: "get",
    path: "/api/admin/keys",
    tag: "admin-keys",
    summary: "All platform keys with usage and ZDR state",
    auth: "admin",
    responses: [json(z.array(AdminKeyStatusSchema), 200, "Key statuses")],
  },
  {
    method: "get",
    path: "/api/admin/keys/providers",
    tag: "admin-keys",
    summary: "Keyable providers",
    auth: "admin",
    responses: [json(z.array(ProviderRefSchema), 200, "Providers")],
  },
  {
    method: "get",
    path: "/api/admin/keys/providers/:provider/models",
    tag: "admin-keys",
    summary: "Models of a keyable provider",
    auth: "admin",
    responses: [json(z.array(ModelRefSchema), 200, "Models")],
  },
  {
    method: "post",
    path: "/api/admin/keys",
    tag: "admin-keys",
    summary: "Add a platform key",
    auth: "admin",
    request: { body: AdminKeyCreateInputSchema },
    responses: [json(AdminKeyStatusSchema, 201, "Key created")],
  },
  {
    method: "put",
    path: "/api/admin/keys/order",
    tag: "admin-keys",
    summary: "Order platform keys",
    auth: "admin",
    request: { body: AdminKeyOrderInputSchema },
    responses: [json(AdminKeyOrderEchoSchema, 200, "Applied order")],
  },
  {
    method: "put",
    path: "/api/admin/keys/:id",
    tag: "admin-keys",
    summary: "Update a platform key / quota",
    auth: "admin",
    request: { body: AdminKeyUpdateInputSchema },
    responses: [json(AdminKeyStatusSchema, 200, "Key updated")],
  },
  {
    method: "delete",
    path: "/api/admin/keys/:id",
    tag: "admin-keys",
    summary: "Delete a platform key",
    auth: "admin",
    responses: [empty(204, "Key deleted")],
  },
  {
    method: "put",
    path: "/api/admin/keys/:id/models/order",
    tag: "admin-keys",
    summary: "Order models of a platform key",
    auth: "admin",
    request: { body: AdminKeyModelOrderInputSchema },
    responses: [json(ModelOrderEchoSchema, 200, "Applied order")],
  },
  {
    method: "put",
    path: "/api/admin/keys/:id/models",
    tag: "admin-keys",
    summary: "Add or update a model leg of a platform key",
    auth: "admin",
    request: { body: AdminKeyModelInputSchema },
    responses: [json(AdminKeyModelEchoSchema, 200, "Model echo")],
  },
  {
    method: "post",
    path: "/api/admin/keys/:id/zdr",
    tag: "admin-keys",
    summary: "Approve ZDR (zero data retention) verification",
    auth: "admin",
    request: { body: AdminKeyZdrInputSchema },
    responses: [json(AdminKeyStatusSchema, 200, "Key with approved ZDR")],
  },
  {
    method: "delete",
    path: "/api/admin/keys/:id/models/:model",
    tag: "admin-keys",
    summary: "Remove a model leg of a platform key",
    auth: "admin",
    responses: [empty(204, "Model removed")],
  },

  // --- admin ------------------------------------------------------------
  {
    method: "get",
    path: "/api/admin/actions",
    tag: "admin",
    summary: "Admin action audit log (paginated)",
    auth: "admin",
    request: {
      query: z.object({
        limit: z.coerce.number().int().min(1).max(100).optional(),
        cursor: z.coerce.number().int().min(0).optional(),
      }),
    },
    responses: [json(AdminActionsPageSchema, 200, "Action page")],
  },
  {
    method: "get",
    path: "/api/admin/overview",
    tag: "admin",
    summary: "Platform counters",
    auth: "admin",
    responses: [json(AdminOverviewSchema, 200, "Overview")],
  },
  {
    method: "get",
    path: "/api/admin/users",
    tag: "admin",
    summary: "All users",
    auth: "admin",
    responses: [json(z.array(AdminUserSchema), 200, "Users")],
  },
  {
    method: "post",
    path: "/api/admin/users",
    tag: "admin",
    summary: "Create a user",
    auth: "admin",
    request: { body: AdminUserCreateInputSchema },
    responses: [json(AdminUserSchema, 201, "User created")],
  },
  {
    method: "patch",
    path: "/api/admin/users/:id",
    tag: "admin",
    summary: "Enable/disable a user",
    auth: "admin",
    request: { body: AdminUserUpdateInputSchema },
    responses: [json(AdminUserSchema, 200, "User updated")],
  },
  {
    method: "get",
    path: "/api/admin/settings",
    tag: "admin",
    summary: "Platform report-axes policy",
    auth: "admin",
    responses: [json(AdminSettingsSchema, 200, "Settings")],
  },
  {
    method: "put",
    path: "/api/admin/settings",
    tag: "admin",
    summary: "Set the platform report-axes policy",
    auth: "admin",
    request: { body: AdminSettingsSchema },
    responses: [json(AdminSettingsSchema, 200, "Settings updated")],
  },
  {
    method: "post",
    path: "/api/admin/notifications",
    tag: "admin",
    summary: "Broadcast a notification to all users",
    auth: "admin",
    request: { body: NotificationInputSchema },
    responses: [json(NotificationSchema, 201, "Notification created")],
  },

  // --- topic translation admin ----------------------------------------------
  {
    method: "post",
    path: "/api/admin/topics/backfill",
    tag: "admin",
    summary: "Backfill topic translations (bounded page per call)",
    auth: "admin",
    request: { query: TopicTranslationBackfillQuerySchema },
    responses: [json(TopicTranslationBackfillResultSchema, 202, "Backfill page accepted")],
  },
  {
    method: "post",
    path: "/api/admin/topics/:id/source-language",
    tag: "admin",
    summary: "Set a topic's source language and queue translations",
    auth: "admin",
    request: { body: TopicSourceLanguageInputSchema },
    responses: [json(TopicTranslationQueuedSchema, 202, "Translation jobs queued")],
  },

  // --- notifications ---------------------------------------------------------
  {
    method: "get",
    path: "/api/notifications",
    tag: "notification",
    summary: "Notification feed (unread null when logged out)",
    auth: "session",
    responses: [json(NotificationFeedSchema, 200, "Feed")],
  },
  {
    method: "post",
    path: "/api/notifications/seen",
    tag: "notification",
    summary: "Mark the feed as seen",
    auth: "user",
    responses: [empty(204, "Seen watermark updated")],
  },

  // --- usage observation (#656) ------------------------------------------
  {
    method: "get",
    path: "/api/settings/usage/series",
    tag: "usage",
    summary: "Own LLM usage time series (bucketed)",
    auth: "user",
    request: { query: UsageSeriesQuerySchema },
    responses: [json(UsageSeriesSchema, 200, "Usage series points")],
  },
  {
    method: "get",
    path: "/api/settings/usage/breakdown",
    tag: "usage",
    summary: "Own LLM usage breakdown by dimension",
    auth: "user",
    request: { query: UsageBreakdownQuerySchema },
    responses: [json(UsageBreakdownSchema, 200, "Usage breakdown items")],
  },
  {
    method: "get",
    path: "/api/settings/usage/totals",
    tag: "usage",
    summary: "Own LLM usage totals",
    auth: "user",
    request: { query: UsageTotalsQuerySchema },
    responses: [json(UsageTotalsSchema, 200, "Usage totals")],
  },
  {
    method: "get",
    path: "/api/settings/usage/detail",
    tag: "usage",
    summary: "Own LLM usage detail entries (paginated)",
    auth: "user",
    request: { query: UsageDetailQuerySchema },
    responses: [json(UsageDetailPageSchema, 200, "Usage detail page")],
  },
  {
    method: "get",
    path: "/api/admin/usage/series",
    tag: "admin-usage",
    summary: "Platform LLM usage time series (bucketed)",
    auth: "admin",
    request: { query: AdminUsageSeriesQuerySchema },
    responses: [json(UsageSeriesSchema, 200, "Usage series points")],
  },
  {
    method: "get",
    path: "/api/admin/usage/breakdown",
    tag: "admin-usage",
    summary: "Platform LLM usage breakdown by dimension",
    auth: "admin",
    request: { query: AdminUsageBreakdownQuerySchema },
    responses: [json(UsageBreakdownSchema, 200, "Usage breakdown items")],
  },
  {
    method: "get",
    path: "/api/admin/usage/totals",
    tag: "admin-usage",
    summary: "Platform LLM usage totals",
    auth: "admin",
    request: { query: AdminUsageTotalsQuerySchema },
    responses: [json(UsageTotalsSchema, 200, "Usage totals")],
  },
  {
    method: "get",
    path: "/api/admin/usage/detail",
    tag: "admin-usage",
    summary: "Platform LLM usage detail entries (paginated)",
    auth: "admin",
    request: { query: AdminUsageDetailQuerySchema },
    responses: [json(UsageDetailPageSchema, 200, "Usage detail page")],
  },
];

/** Lifecycle status union shared by activity-scoped info shapes. */
export const ActivityLifecycleSchema = withLifecycle({ id: z.string() });

export const HTTP_TAGS = [
  "meta",
  "dev",
  "auth",
  "profile",
  "identity",
  "join",
  "classroom-invites",
  "classroom",
  "topic",
  "community",
  "calendar",
  "activity",
  "report",
  "dialogue",
  "solo",
  "voice",
  "teacher-keys",
  "admin-keys",
  "usage",
  "admin-usage",
  "admin",
  "notification",
] as const;

export type HttpTag = (typeof HTTP_TAGS)[number];

export const HTTP_ERROR_CODES: readonly string[] = ERROR_CODES;
