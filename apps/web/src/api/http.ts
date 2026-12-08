import { hc, type InferRequestType } from "hono/client";
import type {
  ActivityInfo,
  ActivityInvite,
  ActivityLive,
  ActivityMode,
  ActivitySlots,
  ActivityStarted,
  AdminAction,
  AdminUsageBreakdownQuery,
  AdminUsageDetailQuery,
  AdminUsageSeriesQuery,
  AdminUsageTotalsQuery,
  AdminOverview,
  AdminProviderChain,
  AdminSystemTopic,
  AdminSystemTopicInput,
  AdminTeacherKeyStatus,
  AdminUser,
  AdminKeyStatus,
  AdminKeyModelEcho,
  BindEmailInput,
  BindEmailResult,
  EmailChangeCancelInput,
  EmailChangeInput,
  IdentitySummary,
  LoginMethod,
  Notification,
  PasswordChangeInput,
  Preferences,
  PreferencesPatch,
  Profile,
  ProfileUpdateInput,
  Axis,
  ClientConfig,
  ClassroomCreated,
  ClassroomInviteScope,
  ClassroomSummary,
  DevAccounts,
  EngagementVisibility,
  GuestSoloSession,
  GuestSoloStartInput,
  InviteInfo,
  InviteJoined,
  JoinInfo,
  JoinResult,
  Lang,
  NotificationFeed,
  OAuthProvider,
  OAuthProviders,
  OAuthStartResult,
  ReauthResult,
  ReportStatusResponse,
  ReportAxes,
  SoloThread,
  SoloThreadCreateInput,
  SoloThreadUpdateInput,
  UsageBreakdown,
  UsageBreakdownQuery,
  UsageDetailPage,
  UsageDetailQuery,
  UsageSeries,
  UsageSeriesQuery,
  UsageTotals,
  UsageTotalsQuery,
  TeacherKeyEcho,
  TeacherKeyModelEcho,
  TeacherKeyStatus,
  TermExplanation,
  Topic,
  TopicCreateInput,
  TopicDraft,
  User,
} from "@socrates/contract";
import {
  ActivityLiveSchema,
  ActivityStartInputSchema,
  AdminSystemTopicInputSchema,
  AdminUserCreateInputSchema,
  AdminUserUpdateInputSchema,
  BindEmailInputSchema,
  ClassroomCreateInputSchema,
  DevLoginInputSchema,
  EmailChangeCancelInputSchema,
  EmailChangeInputSchema,
  EmailVerifyInputSchema,
  EngagementVisibilitySchema,
  ERROR_CODES,
  GenerateTopicsInputSchema,
  GuestSoloSessionSchema,
  GuestSoloStartInputSchema,
  JoinInputSchema,
  LoginInputSchema,
  LookupInputSchema,
  OAuthStartInputSchema,
  ReauthPasswordInputSchema,
  AdminKeyCreateInputSchema,
  AdminKeyUpdateInputSchema,
  NotificationInputSchema,
  PasswordChangeInputSchema,
  PasswordForgotInputSchema,
  PreferencesPatchSchema,
  PasswordResetInputSchema,
  ProfileSchema,
  ProfileUpdateInputSchema,
  SignupInputSchema,
  SoloThreadCreateInputSchema,
  SoloThreadUpdateInputSchema,
  ReportStatusResponseSchema,
  SttResultSchema,
  TopicCopyInputSchema,
  TopicCreateInputSchema,
  TtsInputSchema,
  sanitizePreferences,
  type ErrorCode,
} from "@socrates/contract";
import type { RpcApi } from "@server/rpc";
import { disconnectPreferences } from "@/lib/preferences";
import { clearLocalUserState, persistActivityId, recordTerm } from "./local";

export class ApiError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
}

function toErrorCode(raw: string | undefined): ErrorCode {
  return ERROR_CODES.find((code) => code === raw) ?? "internal_error";
}

export interface AdminActionFilters {
  since?: string;
  until?: string;
  target?: string;
}

export interface KeyProviderInfo {
  id: string;
  name: string;
}

export interface KeyModelInfo {
  id: string;
  name: string;
}

export interface Api {
  classroom: typeof classroomApi;
  me(): Promise<User | null>;
  config(): Promise<ClientConfig>;
  login(email: string, password: string): Promise<User>;
  signup(input: { name: string; email: string; password: string; tosAccepted: boolean }): Promise<User>;
  logout(): Promise<void>;
  requestPasswordReset(email: string): Promise<void>;
  resetPassword(token: string, password: string): Promise<void>;
  verifyEmail(token: string): Promise<void>;
  resendEmailVerification(): Promise<void>;
  authProviders(): Promise<OAuthProviders>;
  identities(): Promise<IdentitySummary>;
  meProfile(): Promise<Profile>;
  preferences(): Promise<Preferences>;
  updatePreferences(patch: PreferencesPatch): Promise<Preferences>;
  updateMe(input: ProfileUpdateInput): Promise<Profile>;
  uploadAvatar(bytes: Blob): Promise<Profile>;
  deleteAvatar(): Promise<void>;
  changePassword(input: PasswordChangeInput): Promise<void>;
  requestEmailChange(input: EmailChangeInput): Promise<void>;
  cancelEmailChange(input: EmailChangeCancelInput): Promise<void>;
  verifyEmailChange(token: string): Promise<void>;
  reauthWithPassword(password: string): Promise<ReauthResult>;
  startOAuthReauth(provider: OAuthProvider, returnTo?: string): Promise<OAuthStartResult>;
  startIdentityBind(provider: OAuthProvider, returnTo?: string): Promise<OAuthStartResult>;
  bindEmail(input: BindEmailInput): Promise<BindEmailResult>;
  unbindIdentity(method: LoginMethod): Promise<void>;
  notifications(): Promise<NotificationFeed>;
  markNotificationsSeen(): Promise<void>;
  adminOverview(): Promise<AdminOverview>;
  adminActions(
    filters?: AdminActionFilters,
    cursor?: number,
  ): Promise<{ items: AdminAction[]; nextCursor: number | null }>;
  listAdminSystemTopics(): Promise<AdminSystemTopic[]>;
  createAdminSystemTopic(input: AdminSystemTopicInput): Promise<AdminSystemTopic>;
  updateAdminSystemTopic(id: string, input: AdminSystemTopicInput): Promise<AdminSystemTopic>;
  deleteAdminSystemTopic(id: string): Promise<void>;
  retryAdminSystemTopic(id: string): Promise<{ queued: number }>;
  listAdminKeys(): Promise<AdminKeyStatus[]>;
  createAdminKey(input: {
    provider: string;
    key: string;
    maxConcurrency?: number | null;
    monthlyQuotaUsd?: number | null;
  }): Promise<AdminKeyStatus>;
  updateAdminKey(
    id: string,
    input: { key?: string; maxConcurrency?: number | null; monthlyQuotaUsd?: number | null },
  ): Promise<AdminKeyStatus>;
  deleteAdminKey(id: string): Promise<void>;
  orderAdminKeys(keys: string[]): Promise<void>;
  orderAdminKeyModels(id: string, models: string[]): Promise<void>;
  adminKeyProviderModels(provider: string): Promise<KeyModelInfo[]>;
  putAdminKeyModel(id: string, model: string, maxConcurrency?: number | null): Promise<AdminKeyModelEcho>;
  deleteAdminKeyModel(id: string, model: string): Promise<void>;
  approveAdminKeyZdr(id: string, input: { retentionSource: string; verifiedAt: string }): Promise<AdminKeyStatus>;
  adminTeacherKeys(): Promise<AdminTeacherKeyStatus[]>;
  setAdminTeacherKeyDisabled(userId: string, provider: string, disabled: boolean): Promise<void>;
  adminPlatformChain(): Promise<AdminProviderChain>;
  usageSeries(query: UsageSeriesQuery): Promise<UsageSeries>;
  usageBreakdown(query: UsageBreakdownQuery): Promise<UsageBreakdown>;
  usageTotals(query: UsageTotalsQuery): Promise<UsageTotals>;
  usageDetail(query: UsageDetailQuery): Promise<UsageDetailPage>;
  adminUsageSeries(query: AdminUsageSeriesQuery): Promise<UsageSeries>;
  adminUsageBreakdown(query: AdminUsageBreakdownQuery): Promise<UsageBreakdown>;
  adminUsageTotals(query: AdminUsageTotalsQuery): Promise<UsageTotals>;
  adminUsageDetail(query: AdminUsageDetailQuery): Promise<UsageDetailPage>;
  postAdminNotification(input: { title: string; body: string }): Promise<Notification>;
  joinByCode(code: string, lang?: Lang): Promise<JoinInfo>;
  joinAsGuest(code: string, input: { name?: string; tosAccepted: boolean }): Promise<JoinResult>;
  createActivityInvite(activityId: string): Promise<ActivityInvite>;
  inviteInfo(token: string, lang?: Lang): Promise<InviteInfo>;
  joinByInvite(token: string, input: { name?: string; tosAccepted: boolean }): Promise<InviteJoined>;
  listTopics(lang?: Lang): Promise<Topic[]>;
  generateTopics(direction: string): Promise<TopicDraft[]>;
  createClassroom(name: string): Promise<ClassroomCreated>;
  listClassrooms(lang: Lang): Promise<ClassroomSummary[]>;
  listClassroomTopics(classroomId: string, lang?: Lang): Promise<Topic[]>;
  createClassroomTopic(classroomId: string, input: TopicCreateInput): Promise<Topic>;
  copyTopic(topicId: string, classroomId: string, override?: { axes: Axis[]; axesLang?: Lang }): Promise<Topic>;
  startActivity(
    classroomId: string,
    topicId: string,
    mode?: ActivityMode,
    reportAxes?: ReportAxes,
    topicAxes?: Axis[],
    calendarEventId?: string,
    axesLang?: Lang,
  ): Promise<ActivityStarted>;
  listActivitySlots(activityId: string): Promise<ActivitySlots>;
  createActivitySlots(activityId: string, count: number): Promise<ActivitySlots>;
  stt(audio: Blob): Promise<string>;
  tts(text: string, onAmplitude: (value: number) => void, signal?: AbortSignal, playback?: TtsPlayback): Promise<void>;
  createTopic(input: TopicCreateInput): Promise<Topic>;
  activityInfo(activityId: string, participantId?: string, lang?: Lang): Promise<ActivityInfo>;
  activityLive(activityId: string, signal?: AbortSignal): Promise<ActivityLive>;
  finishActivity(activityId: string): Promise<void>;
  report(activityId: string): Promise<ReportStatusResponse>;
  setEngagementVisibility(activityId: string, visibility: EngagementVisibility): Promise<EngagementVisibility>;
  guestSoloSession(): Promise<GuestSoloSession | null>;
  startGuestSolo(input?: GuestSoloStartInput): Promise<GuestSoloSession>;
  listSoloThreads(): Promise<SoloThread[]>;
  getSoloThread(id: string): Promise<SoloThread>;
  createSoloThread(input: SoloThreadCreateInput): Promise<SoloThread>;
  updateSoloThread(id: string, input: SoloThreadUpdateInput): Promise<SoloThread>;
  deleteSoloThread(id: string): Promise<void>;
  lookupTerm(term: string): Promise<TermExplanation>;
  listTeacherKeys(): Promise<TeacherKeyStatus[]>;
  listKeyProviders(): Promise<KeyProviderInfo[]>;
  listKeyProviderModels(provider: string): Promise<KeyModelInfo[]>;
  putTeacherKey(provider: string, key: string, maxConcurrency?: number | null): Promise<TeacherKeyEcho>;
  putTeacherKeyProviderLimit(provider: string, maxConcurrency: number | null): Promise<TeacherKeyEcho>;
  putTeacherKeyMonthlyQuota(provider: string, monthlyQuotaUsd: number | null): Promise<TeacherKeyEcho>;
  putTeacherKeyModel(provider: string, model: string, maxConcurrency?: number | null): Promise<TeacherKeyModelEcho>;
  deleteTeacherKeyModel(provider: string, model: string): Promise<void>;
  orderTeacherKeyModels(provider: string, models: string[]): Promise<void>;
  deleteTeacherKey(provider: string): Promise<void>;
  orderTeacherKeys(providers: string[]): Promise<void>;
  devAccounts(): Promise<DevAccounts>;
  devLogin(email: string): Promise<User>;
  listAdminUsers(): Promise<AdminUser[]>;
  createAdminUser(input: { name: string; email: string; password: string }): Promise<AdminUser>;
  updateAdminUser(id: string, input: { disabled?: boolean }): Promise<AdminUser>;
}

const client = hc<RpcApi>("/api", {
  headers: langHeaders,
  init: { credentials: "include" },
});

function langHeaders(): Record<string, string> {
  const tag = document.documentElement.lang || "zh-TW";
  const value = tag.startsWith("en") ? "en" : tag.startsWith("es") ? "es" : "zh";
  return { "Accept-Language": value };
}

function languageOptions(lang?: Lang) {
  return lang ? { headers: { "Accept-Language": lang } } : undefined;
}

type JsonLike = {
  ok: boolean;
  status: number;
  statusText: string;
  json(): Promise<unknown>;
};

async function raiseApiError(res: { statusText: string; json(): Promise<unknown> }): Promise<never> {
  const parsed: unknown = await res.json().catch(() => null);
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new ApiError("internal_error", res.statusText);
  }
  const code = Reflect.get(parsed, "code");
  const message = Reflect.get(parsed, "message");
  throw new ApiError(
    toErrorCode(typeof code === "string" ? code : undefined),
    typeof message === "string" ? message : res.statusText,
  );
}

async function unwrap<R extends JsonLike>(res: R): Promise<Awaited<ReturnType<R["json"]>>> {
  if (res.status === 204) return undefined as unknown as Awaited<ReturnType<R["json"]>>;
  if (!res.ok) return raiseApiError(res);
  // same-origin API — R is the Hono-typed response whose json() the generic carries
  return (await res.json()) as unknown as Awaited<ReturnType<R["json"]>>;
}

export interface TtsPlayback {
  volume?: number;
  onStart?: () => void;
}

const AUDIO_RESUME_TIMEOUT_MS = 1500;

function abortRace(signal?: AbortSignal): { promise: Promise<never>; dispose: () => void } {
  let onAbort = () => {};
  const promise = new Promise<never>((_, reject) => {
    if (!signal) return;
    onAbort = () => reject(new DOMException("aborted", "AbortError"));
    if (signal.aborted) onAbort();
    else signal.addEventListener("abort", onAbort, { once: true });
  });
  promise.catch(() => {});
  return { promise, dispose: () => signal?.removeEventListener("abort", onAbort) };
}

async function playTts(
  text: string,
  onAmplitude: (value: number) => void,
  signal?: AbortSignal,
  playback: TtsPlayback = {},
): Promise<void> {
  const input = TtsInputSchema.parse({ text, lang: langHeaders()["Accept-Language"] });
  const res = await client.tts.$post({ json: input }, { init: { signal } });
  if (!res.ok) return raiseApiError(res);
  const bytes = await res.arrayBuffer();
  // Safari legacy prefix — same constructor shape under the vendor name
  const legacyCtor: unknown = Reflect.get(window, "webkitAudioContext");
  const AudioContextCtor =
    window.AudioContext ??
    (typeof legacyCtor === "function" ? (legacyCtor as unknown as typeof AudioContext) : undefined);
  const context = new AudioContextCtor();
  const source = context.createBufferSource();
  const aborted = abortRace(signal);
  let raf = 0;
  let resumeTimer: ReturnType<typeof setTimeout> | undefined;
  let started = false;
  try {
    if (context.state === "suspended") {
      await Promise.race([
        context.resume().catch(() => {}),
        new Promise<void>((resolve) => {
          resumeTimer = setTimeout(resolve, AUDIO_RESUME_TIMEOUT_MS);
        }),
        aborted.promise,
      ]);
    }
    if (context.state === "suspended") throw new Error("audio_blocked");
    source.buffer = await Promise.race([context.decodeAudioData(bytes), aborted.promise]);
    const analyser = context.createAnalyser();
    analyser.fftSize = 256;
    const gain = context.createGain();
    gain.gain.value = Math.min(1, Math.max(0, playback.volume ?? 1));
    source.connect(analyser);
    analyser.connect(gain);
    gain.connect(context.destination);
    const data = new Uint8Array(analyser.frequencyBinCount);
    const ended = new Promise<void>((resolve) => {
      source.onended = () => resolve();
    });
    const tick = () => {
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (const sample of data) sum += (sample - 128) ** 2;
      onAmplitude(Math.min(1, Math.sqrt(sum / data.length) / 42));
      raf = requestAnimationFrame(tick);
    };
    source.start();
    started = true;
    playback.onStart?.();
    raf = requestAnimationFrame(tick);
    await Promise.race([ended, aborted.promise]);
  } finally {
    clearTimeout(resumeTimer);
    cancelAnimationFrame(raf);
    aborted.dispose();
    source.onended = null;
    if (started) {
      try {
        source.stop();
      } catch {}
    }
    void context.close().catch(() => {});
  }
}

export const SESSION_SIGNAL_KEY = "socrates_session_changed";

function announceSession(): void {
  try {
    localStorage.setItem(SESSION_SIGNAL_KEY, String(Date.now()));
  } catch {
    return;
  }
}

type ScopedInviteInput =
  | { scope: "classroom" }
  | { scope: Exclude<ClassroomInviteScope, "classroom">; activityId: string };

const classroom = client.classrooms[":id"];
const calendarEvents = classroom["calendar-events"];
const scopedInvite = client["classroom-invites"][":token"];

function idempotencyHeaders(key: string) {
  return { headers: { ...langHeaders(), "Idempotency-Key": key } };
}

const classroomApi = {
  async muteTargets(id: string) {
    return unwrap(await classroom["mute-targets"].$get({ param: { id } }));
  },
  async createMute(id: string, json: InferRequestType<typeof classroom.mutes.$post>["json"]) {
    return unwrap(await classroom.mutes.$post({ param: { id }, json }));
  },
  async revokeMute(id: string, muteId: string) {
    return unwrap(await classroom.mutes[":muteId"].revoke.$post({ param: { id, muteId } }));
  },
  async selfMute(id: string, signal: AbortSignal) {
    return unwrap(await client.activities[":id"]["self-mute"].$get({ param: { id } }, { init: { signal } }));
  },
  async calendar(id: string, query: { from: string; to: string; cursor?: string }, signal: AbortSignal) {
    return unwrap(await calendarEvents.$get({ param: { id }, query }, { init: { signal } }));
  },
  async createCalendarEvent(id: string, json: InferRequestType<typeof calendarEvents.$post>["json"]) {
    return unwrap(await calendarEvents.$post({ param: { id }, json }));
  },
  async updateCalendarEvent(
    id: string,
    eventId: string,
    json: InferRequestType<(typeof calendarEvents)[":eventId"]["$patch"]>["json"],
  ) {
    return unwrap(await calendarEvents[":eventId"].$patch({ param: { id, eventId }, json }));
  },
  async deleteCalendarEvent(id: string, eventId: string) {
    await unwrap(await calendarEvents[":eventId"].$delete({ param: { id, eventId } }));
  },
  async announcements(id: string, cursor?: string) {
    return unwrap(await classroom.announcements.$get({ param: { id }, query: { cursor } }));
  },
  async publish(id: string, body: string, key: string) {
    return unwrap(await classroom.announcements.$post({ param: { id }, json: { body } }, idempotencyHeaders(key)));
  },
  async deleteAnnouncement(id: string, itemId: string) {
    await unwrap(await classroom.announcements[":itemId"].$delete({ param: { id, itemId } }));
  },
  async posts(id: string, cursor?: string) {
    return unwrap(await classroom.posts.$get({ param: { id }, query: { cursor } }));
  },
  async post(id: string, body: string, key: string) {
    return unwrap(await classroom.posts.$post({ param: { id }, json: { body } }, idempotencyHeaders(key)));
  },
  async replies(id: string, postId: string, cursor?: string) {
    return unwrap(await classroom.posts[":postId"].replies.$get({ param: { id, postId }, query: { cursor } }));
  },
  async reply(id: string, postId: string, body: string, key: string) {
    return unwrap(
      await classroom.posts[":postId"].replies.$post(
        { param: { id, postId }, json: { body } },
        idempotencyHeaders(key),
      ),
    );
  },
  async deletePost(id: string, postId: string) {
    await unwrap(await classroom.posts[":postId"].$delete({ param: { id, postId } }));
  },
  async members(id: string, cursor?: string) {
    return unwrap(await classroom.members.$get({ param: { id }, query: { cursor } }));
  },
  async removeMember(id: string, userId: string) {
    await unwrap(await classroom.members[":userId"].$delete({ param: { id, userId } }));
  },
  async activities(id: string, cursor?: string) {
    return unwrap(await classroom.activities.$get({ param: { id }, query: { cursor } }));
  },
  async invites(id: string, cursor?: string) {
    return unwrap(await classroom.invites.$get({ param: { id }, query: { cursor } }));
  },
  async createInvite(id: string, input: ScopedInviteInput) {
    return unwrap(await classroom.invites.$post({ param: { id }, json: input }));
  },
  async revokeInvite(id: string, inviteId: string) {
    await unwrap(await classroom.invites[":inviteId"].$delete({ param: { id, inviteId } }));
  },
  async previewInvite(token: string, lang?: Lang) {
    return unwrap(await scopedInvite.$get({ param: { token } }, languageOptions(lang)));
  },
  async acceptInvite(token: string, input: { name?: string; tosAccepted: boolean }) {
    const joined = await unwrap(await scopedInvite.join.$post({ param: { token }, json: input }));
    if (joined.activityId) persistActivityId(joined.activityId);
    return joined;
  },
  async myReports(cursor?: string) {
    return unwrap(await client.me.reports.$get({ query: { cursor } }));
  },
};

export const httpApi: Api = {
  async config() {
    return unwrap(await client.config.$get());
  },
  classroom: classroomApi,
  async me() {
    return unwrap(await client.me.$get());
  },
  async login(email, password) {
    const user = unwrap(await client.auth.login.$post({ json: LoginInputSchema.parse({ email, password }) }));
    announceSession();
    return user;
  },
  async signup(input) {
    const user = unwrap(await client.auth.signup.$post({ json: SignupInputSchema.parse(input) }));
    announceSession();
    return user;
  },
  async logout() {
    await disconnectPreferences();
    await unwrap(await client.auth.logout.$post());
    clearLocalUserState();
    announceSession();
  },
  async requestPasswordReset(email) {
    await unwrap(await client.auth.password.forgot.$post({ json: PasswordForgotInputSchema.parse({ email }) }));
  },
  async resetPassword(token, password) {
    await unwrap(await client.auth.password.reset.$post({ json: PasswordResetInputSchema.parse({ token, password }) }));
  },
  async verifyEmail(token) {
    await unwrap(await client.auth.email.verify.$post({ json: EmailVerifyInputSchema.parse({ token }) }));
  },
  async resendEmailVerification() {
    await unwrap(await client.auth.email.verify.resend.$post({}));
  },
  async authProviders() {
    return unwrap(await client.auth.providers.$get());
  },
  async identities() {
    return unwrap(await client.me.identities.$get());
  },
  async meProfile() {
    return ProfileSchema.parse(await unwrap(await client.me.profile.$get()));
  },
  async preferences() {
    const { preferences } = sanitizePreferences(await unwrap(await client.me.preferences.$get()));
    return preferences;
  },
  async updatePreferences(patch) {
    const { preferences } = sanitizePreferences(
      await unwrap(
        await client.me.preferences.$patch(
          { json: PreferencesPatchSchema.parse(patch) },
          { init: { keepalive: true } },
        ),
      ),
    );
    return preferences;
  },
  async updateMe(input) {
    return ProfileSchema.parse(await unwrap(await client.me.$patch({ json: ProfileUpdateInputSchema.parse(input) })));
  },
  async uploadAvatar(bytes) {
    return unwrap(
      await client.me.avatar.$post({}, { headers: { "Content-Type": "image/jpeg" }, init: { body: bytes } }),
    );
  },
  async deleteAvatar() {
    await unwrap(await client.me.avatar.$delete());
  },
  async changePassword(input) {
    await unwrap(await client.me.password.$post({ json: PasswordChangeInputSchema.parse(input) }));
  },
  async requestEmailChange(input) {
    await unwrap(await client.me.email.change.$post({ json: EmailChangeInputSchema.parse(input) }));
  },
  async cancelEmailChange(input) {
    await unwrap(await client.me.email.change.cancel.$post({ json: EmailChangeCancelInputSchema.parse(input) }));
  },
  async verifyEmailChange(token) {
    await unwrap(await client.auth.email.change.verify.$post({ json: EmailVerifyInputSchema.parse({ token }) }));
  },
  async reauthWithPassword(password) {
    return unwrap(await client.auth.reauth.password.$post({ json: ReauthPasswordInputSchema.parse({ password }) }));
  },
  async startOAuthReauth(provider, returnTo) {
    return unwrap(
      await client.auth.reauth.oauth[":provider"].start.$post({
        param: { provider },
        json: OAuthStartInputSchema.parse(returnTo === undefined ? {} : { returnTo }),
      }),
    );
  },
  async startIdentityBind(provider, returnTo) {
    return unwrap(
      await client.me.identities.oauth[":provider"].start.$post({
        param: { provider },
        json: OAuthStartInputSchema.parse(returnTo === undefined ? {} : { returnTo }),
      }),
    );
  },
  async bindEmail(input) {
    return unwrap(await client.me.identities.email.$post({ json: BindEmailInputSchema.parse(input) }));
  },
  async unbindIdentity(method) {
    await unwrap(await client.me.identities[":method"].$delete({ param: { method } }));
  },
  async notifications() {
    return unwrap(await client.notifications.$get());
  },
  async markNotificationsSeen() {
    await unwrap(await client.notifications.seen.$post());
  },
  async adminOverview() {
    return unwrap(await client.admin.overview.$get());
  },
  async adminActions(filters, cursor) {
    const query: { cursor?: string; since?: string; until?: string; target?: string } = {};
    if (cursor !== undefined) query.cursor = String(cursor);
    if (filters?.since !== undefined) query.since = filters.since;
    if (filters?.until !== undefined) query.until = filters.until;
    if (filters?.target !== undefined) query.target = filters.target;
    return unwrap(await client.admin.actions.$get({ query }));
  },
  async listAdminSystemTopics() {
    return unwrap(await client.admin.topics.$get());
  },
  async createAdminSystemTopic(input) {
    return unwrap(await client.admin.topics.$post({ json: AdminSystemTopicInputSchema.parse(input) }));
  },
  async updateAdminSystemTopic(id, input) {
    return unwrap(
      await client.admin.topics[":id"].$patch({ param: { id }, json: AdminSystemTopicInputSchema.parse(input) }),
    );
  },
  async deleteAdminSystemTopic(id) {
    await unwrap(await client.admin.topics[":id"].$delete({ param: { id } }));
  },
  async retryAdminSystemTopic(id) {
    return unwrap(await client.admin.topics[":id"].retry.$post({ param: { id } }));
  },
  async listAdminKeys() {
    return unwrap(await client.admin.keys.$get());
  },
  async createAdminKey(input) {
    return unwrap(await client.admin.keys.$post({ json: AdminKeyCreateInputSchema.parse(input) }));
  },
  async updateAdminKey(id, input) {
    return unwrap(await client.admin.keys[":id"].$put({ param: { id }, json: AdminKeyUpdateInputSchema.parse(input) }));
  },
  async deleteAdminKey(id) {
    await unwrap(await client.admin.keys[":id"].$delete({ param: { id } }));
  },
  async orderAdminKeys(keys) {
    await unwrap(await client.admin.keys.order.$put({ json: { keys } }));
  },
  async orderAdminKeyModels(id, models) {
    await unwrap(await client.admin.keys[":id"].models.order.$put({ param: { id }, json: { models } }));
  },
  async adminKeyProviderModels(provider) {
    return unwrap(await client.admin.keys.providers[":provider"].models.$get({ param: { provider } }));
  },
  async putAdminKeyModel(id, model, maxConcurrency) {
    return unwrap(
      await client.admin.keys[":id"].models.$put({
        param: { id },
        json: maxConcurrency === undefined ? { model } : { model, maxConcurrency },
      }),
    );
  },
  async deleteAdminKeyModel(id, model) {
    await unwrap(
      await client.admin.keys[":id"].models[":model"].$delete({
        param: { id, model: encodeURIComponent(model) },
      }),
    );
  },
  async approveAdminKeyZdr(id, input) {
    return unwrap(await client.admin.keys[":id"].zdr.$post({ param: { id }, json: input }));
  },
  async adminTeacherKeys() {
    return unwrap(await client.admin["teacher-keys"].$get());
  },
  async setAdminTeacherKeyDisabled(userId, provider, disabled) {
    await unwrap(
      await client.admin["teacher-keys"][":userId"][":provider"].$patch({
        param: { userId, provider },
        json: { disabled },
      }),
    );
  },
  async adminPlatformChain() {
    return unwrap(await client.admin["platform-chain"].$get());
  },
  async usageSeries(query) {
    return unwrap(await client.settings.usage.series.$get({ query: { ...query } }));
  },
  async usageBreakdown(query) {
    return unwrap(await client.settings.usage.breakdown.$get({ query: { ...query } }));
  },
  async usageTotals(query) {
    return unwrap(await client.settings.usage.totals.$get({ query: { ...query } }));
  },
  async usageDetail(query) {
    const { limit, ...rest } = query;
    return unwrap(
      await client.settings.usage.detail.$get({
        query: { ...rest, ...(limit === undefined ? {} : { limit: String(limit) }) },
      }),
    );
  },
  async adminUsageSeries(query) {
    return unwrap(await client.admin.usage.series.$get({ query: { ...query } }));
  },
  async adminUsageBreakdown(query) {
    return unwrap(await client.admin.usage.breakdown.$get({ query: { ...query } }));
  },
  async adminUsageTotals(query) {
    return unwrap(await client.admin.usage.totals.$get({ query: { ...query } }));
  },
  async adminUsageDetail(query) {
    const { limit, ...rest } = query;
    return unwrap(
      await client.admin.usage.detail.$get({
        query: { ...rest, ...(limit === undefined ? {} : { limit: String(limit) }) },
      }),
    );
  },
  async postAdminNotification(input) {
    return unwrap(await client.admin.notifications.$post({ json: NotificationInputSchema.parse(input) }));
  },
  async joinByCode(code, lang) {
    return unwrap(await client.join[":code"].$get({ param: { code } }, languageOptions(lang)));
  },
  async joinAsGuest(code, input) {
    const data = await unwrap(
      await client.join.$post({
        json: JoinInputSchema.parse({ code, name: input.name, tosAccepted: input.tosAccepted }),
      }),
    );
    persistActivityId(data.activityId);
    return data;
  },
  async createActivityInvite(activityId) {
    return unwrap(await client.activities[":id"].invites.$post({ param: { id: activityId } }));
  },
  async inviteInfo(token, lang) {
    return unwrap(await client.invites[":token"].$get({ param: { token } }, languageOptions(lang)));
  },
  async joinByInvite(token, input) {
    const data = await unwrap(await client.invites[":token"].join.$post({ param: { token }, json: input }));
    persistActivityId(data.activityId);
    return data;
  },
  async listTopics(lang) {
    return unwrap(await client.topics.$get(undefined, languageOptions(lang)));
  },
  async generateTopics(direction) {
    const input = GenerateTopicsInputSchema.parse({ direction });
    return unwrap(await client.topics.generate.$post({ json: input }));
  },
  async createTopic(input) {
    return unwrap(await client.topics.$post({ json: TopicCreateInputSchema.parse(input) }));
  },
  async createClassroom(name) {
    const input = ClassroomCreateInputSchema.parse({ name });
    return unwrap(await client.classrooms.$post({ json: input }));
  },
  async listClassrooms(lang) {
    return unwrap(await client.classrooms.$get(undefined, languageOptions(lang)));
  },
  async listClassroomTopics(classroomId, lang) {
    return unwrap(await client.classrooms[":id"].topics.$get({ param: { id: classroomId } }, languageOptions(lang)));
  },
  async createClassroomTopic(classroomId, input) {
    return unwrap(
      await client.classrooms[":id"].topics.$post({
        param: { id: classroomId },
        json: TopicCreateInputSchema.parse(input),
      }),
    );
  },
  async copyTopic(topicId, classroomId, override) {
    return unwrap(
      await client.topics[":id"].copy.$post({
        param: { id: topicId },
        json: TopicCopyInputSchema.parse({ classroomId, ...override }),
      }),
    );
  },
  async startActivity(classroomId, topicId, mode = "live", reportAxes, topicAxes, calendarEventId, axesLang) {
    const input = ActivityStartInputSchema.parse({ topicId, mode, reportAxes, topicAxes, calendarEventId, axesLang });
    return unwrap(await client.classrooms[":id"].activities.$post({ param: { id: classroomId }, json: input }));
  },
  async listActivitySlots(activityId) {
    return unwrap(await client.activities[":id"].slots.$get({ param: { id: activityId } }));
  },
  async createActivitySlots(activityId, count) {
    return unwrap(
      await client.activities[":id"].slots.$post({
        param: { id: activityId },
        json: { count },
      }),
    );
  },
  async stt(audio) {
    const file = audio instanceof File ? audio : new File([audio], "speech.webm", { type: audio.type });
    const res = await client.stt.$post({ form: { audio: file } });
    if (!res.ok) return raiseApiError(res);
    return SttResultSchema.parse(await res.json()).text;
  },
  tts: playTts,
  async activityInfo(activityId, participantId, lang) {
    return unwrap(
      await client.activities[":id"].$get(
        { param: { id: activityId }, query: { participantId } },
        languageOptions(lang),
      ),
    );
  },
  async activityLive(activityId, signal) {
    const response = await client.activities[":id"].live.$get({ param: { id: activityId } }, { init: { signal } });
    return ActivityLiveSchema.parse(await unwrap(response));
  },
  async finishActivity(activityId) {
    await unwrap(await client.activities[":id"].finish.$post({ param: { id: activityId } }));
  },
  async report(activityId) {
    return ReportStatusResponseSchema.parse(
      await unwrap(await client.activities[":id"].report.$get({ param: { id: activityId } })),
    );
  },
  async setEngagementVisibility(activityId, visibility) {
    return unwrap(
      await client.activities[":id"]["engagement-visibility"].$put({
        param: { id: activityId },
        json: EngagementVisibilitySchema.parse(visibility),
      }),
    );
  },
  async guestSoloSession() {
    const data = await unwrap(await client.solo.guest.$get());
    return data === null ? null : GuestSoloSessionSchema.parse(data);
  },
  async startGuestSolo(input = {}) {
    return GuestSoloSessionSchema.parse(
      await unwrap(await client.solo.guest.$post({ json: GuestSoloStartInputSchema.parse(input) })),
    );
  },
  async listSoloThreads() {
    return unwrap(await client.solo.threads.$get());
  },
  async getSoloThread(id) {
    return unwrap(await client.solo.threads[":id"].$get({ param: { id } }));
  },
  async createSoloThread(input) {
    return unwrap(await client.solo.threads.$post({ json: SoloThreadCreateInputSchema.parse(input) }));
  },
  async updateSoloThread(id, input) {
    return unwrap(
      await client.solo.threads[":id"].$patch({ param: { id }, json: SoloThreadUpdateInputSchema.parse(input) }),
    );
  },
  async deleteSoloThread(id) {
    await unwrap(await client.solo.threads[":id"].$delete({ param: { id } }));
  },
  async lookupTerm(term) {
    const input = LookupInputSchema.parse({ term });
    const data = await unwrap(await client.lookup.$post({ json: input }));
    recordTerm(data.term);
    return data;
  },
  async listTeacherKeys() {
    return unwrap(await client.settings.keys.$get());
  },
  async listKeyProviders() {
    return unwrap(await client.settings.keys.providers.$get());
  },
  async listKeyProviderModels(provider) {
    return unwrap(await client.settings.keys.providers[":provider"].models.$get({ param: { provider } }));
  },
  async putTeacherKey(provider, key, maxConcurrency) {
    return unwrap(
      await client.settings.keys[":provider"].$put({
        param: { provider },
        json: maxConcurrency === undefined ? { key } : { key, maxConcurrency },
      }),
    );
  },
  async putTeacherKeyProviderLimit(provider, maxConcurrency) {
    return unwrap(await client.settings.keys[":provider"].$put({ param: { provider }, json: { maxConcurrency } }));
  },
  async putTeacherKeyMonthlyQuota(provider, monthlyQuotaUsd) {
    return unwrap(await client.settings.keys[":provider"].$put({ param: { provider }, json: { monthlyQuotaUsd } }));
  },
  async putTeacherKeyModel(provider, model, maxConcurrency) {
    return unwrap(
      await client.settings.keys[":provider"].models.$put({
        param: { provider },
        json: maxConcurrency === undefined ? { model } : { model, maxConcurrency },
      }),
    );
  },
  async deleteTeacherKeyModel(provider, model) {
    await unwrap(
      await client.settings.keys[":provider"].models[":model"].$delete({
        param: { provider, model: encodeURIComponent(model) },
      }),
    );
  },
  async orderTeacherKeyModels(provider, models) {
    await unwrap(await client.settings.keys[":provider"].models.order.$put({ param: { provider }, json: { models } }));
  },
  async deleteTeacherKey(provider) {
    await unwrap(await client.settings.keys[":provider"].$delete({ param: { provider } }));
  },
  async orderTeacherKeys(providers) {
    await unwrap(await client.settings.keys.order.$put({ json: { providers } }));
  },
  async devAccounts() {
    return unwrap(await client.dev.accounts.$get());
  },
  async devLogin(email) {
    const user = await unwrap(await client.dev.login.$post({ json: DevLoginInputSchema.parse({ email }) }));
    announceSession();
    return user;
  },
  async listAdminUsers() {
    return unwrap(await client.admin.users.$get());
  },
  async createAdminUser(input) {
    return unwrap(await client.admin.users.$post({ json: AdminUserCreateInputSchema.parse(input) }));
  },
  async updateAdminUser(id, input) {
    return unwrap(
      await client.admin.users[":id"].$patch({ param: { id }, json: AdminUserUpdateInputSchema.parse(input) }),
    );
  },
};
