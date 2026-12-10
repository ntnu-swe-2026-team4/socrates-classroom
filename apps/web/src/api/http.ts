import { classroomContract, dialogueContract, metaContract, type RestClient } from "@socrates/contract/orpc";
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
  CalendarEventCreateInput,
  CalendarEventUpdateInput,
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
import { createORPCClient } from "@orpc/client";
import { OpenAPILink } from "@orpc/openapi-client/fetch";
import { ORPCError } from "@orpc/contract";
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

/** Merged contract the oRPC handler serves (classroom + dialogue domains;
 * auth-domain procedures join in #729). */
export type OrpcContract = typeof classroomContract & typeof dialogueContract & typeof metaContract;

/** Per-call client context: `lang` overrides the document-derived
 * Accept-Language header for one call (e.g. invite previews rendered in a
 * shared language). */
interface OrpcCallContext {
  lang?: Lang;
}

const orpcLink = new OpenAPILink<OrpcCallContext>(
  {
    ...classroomContract,
    ...dialogueContract,
    ...metaContract,
  } as OrpcContract,
  {
    url: `${window.location.origin}/api`,
    headers: (_options, _path, _input) => ({
      ...langHeaders(),
      ...(_options.context.lang ? { "Accept-Language": _options.context.lang } : {}),
    }),
    fetch: (request, init) => fetch(request, { ...init, credentials: "include" }),
    customErrorResponseBodyDecoder: (body, response) => {
      if (typeof body !== "object" || body === null) return undefined;
      const code = Reflect.get(body, "code");
      const message = Reflect.get(body, "message");
      if (typeof code !== "string") return undefined;
      return new ORPCError(toErrorCode(code), {
        status: response.status,
        message: typeof message === "string" ? message : `HTTP ${response.status}`,
        defined: true,
      });
    },
  },
);

const client = createORPCClient(orpcLink) as RestClient<OrpcContract>;

function langHeaders(): Record<string, string> {
  const tag = document.documentElement.lang || "zh-TW";
  const value = tag.startsWith("en") ? "en" : tag.startsWith("es") ? "es" : "zh";
  return { "Accept-Language": value };
}

function languageOptions(lang?: Lang) {
  return lang ? { headers: { "Accept-Language": lang } } : undefined;
}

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

/** Raw fetch for the auth-domain endpoints still served by the Hono shim
 * (migrates in #729). Mirrors raiseApiError over the same wire format. */
async function hono<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    credentials: "include",
    headers: { ...langHeaders(), ...init?.headers },
  });
  if (res.status === 204) return undefined as T;
  if (!res.ok) return raiseApiError(res);
  return (await res.json()) as T;
}

function honoVoid(path: string, init?: RequestInit): Promise<void> {
  return hono<void>(path, init);
}

function honoNoContent(path: string, init?: RequestInit): Promise<void> {
  return honoVoid(path, init);
}

/** Unwraps an oRPC client call: rejects with ApiError on typed errors. */
function unwrap<T>(call: Promise<T>): Promise<T> {
  return call.catch((error: unknown) => {
    if (error instanceof ORPCError) {
      throw new ApiError(toErrorCode(error.code), error.message);
    }
    throw error;
  });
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
  const stream = await client.voice.tts(input, { signal });
  const bytes = await new Response(stream).arrayBuffer();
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

/** Per-call Accept-Language override for the oRPC client (mirrors the
 * former Hono `languageOptions`): the link's `headers` callback reads the
 * per-call options passed as the call's second argument... but options carry
 * no headers, so overrides travel through a reserved input field stripped
 * before serialization via the link `headers` callback. */

const classroomApi = {
  async calendar(id: string, query: { from: string; to: string; cursor?: string }, signal: AbortSignal) {
    return unwrap(client.calendar.list({ id, ...query }, { signal }));
  },
  async createCalendarEvent(id: string, json: CalendarEventCreateInput) {
    return unwrap(client.calendar.create({ id, ...json }));
  },
  async updateCalendarEvent(id: string, eventId: string, json: CalendarEventUpdateInput) {
    return unwrap(client.calendar.update({ id, eventId, ...json }));
  },
  async deleteCalendarEvent(id: string, eventId: string) {
    await unwrap(client.calendar.remove({ id, eventId }));
  },
  async announcements(id: string, cursor?: string) {
    return unwrap(client.community.announcements.list({ id, cursor }));
  },
  async publish(id: string, body: string, key: string) {
    return unwrap(client.community.announcements.create({ id, body, requestKey: key }));
  },
  async deleteAnnouncement(id: string, itemId: string) {
    await unwrap(client.community.announcements.remove({ id, itemId }));
  },
  async posts(id: string, cursor?: string) {
    return unwrap(client.community.posts.list({ id, cursor }));
  },
  async post(id: string, body: string, key: string) {
    return unwrap(client.community.posts.create({ id, body, requestKey: key }));
  },
  async replies(id: string, postId: string, cursor?: string) {
    return unwrap(client.community.posts.replies.list({ id, postId, cursor }));
  },
  async reply(id: string, postId: string, body: string, key: string) {
    return unwrap(client.community.posts.replies.create({ id, postId, body, requestKey: key }));
  },
  async deletePost(id: string, postId: string) {
    await unwrap(client.community.posts.remove({ id, postId }));
  },
  async members(id: string, cursor?: string) {
    return unwrap(client.community.members({ id, cursor }));
  },
  async removeMember(id: string, userId: string) {
    await unwrap(client.community.removeMember({ id, userId }));
  },
  async activities(id: string, cursor?: string) {
    return unwrap(client.community.activities({ id, cursor }));
  },
  async invites(id: string, cursor?: string) {
    return unwrap(client.classroomInvites.list({ id, cursor }));
  },
  async createInvite(id: string, input: ScopedInviteInput) {
    return unwrap(client.classroomInvites.create({ id, ...input }));
  },
  async revokeInvite(id: string, inviteId: string) {
    await unwrap(client.classroomInvites.revoke({ id, inviteId }));
  },
  async previewInvite(token: string, lang?: Lang) {
    return unwrap(client.classroomInvites.preview({ token }, { context: { lang } }));
  },
  async acceptInvite(token: string, input: { name?: string; tosAccepted: boolean }) {
    const joined = await unwrap(client.classroomInvites.join({ token, ...input }));
    if (joined.activityId) persistActivityId(joined.activityId);
    return joined;
  },
  async myReports(cursor?: string) {
    return unwrap(client.reports.mine({ cursor }));
  },
};

export const httpApi: Api = {
  async config() {
    return unwrap(client.config.get());
  },
  classroom: classroomApi,
  async me() {
    return hono<User>("/me");
  },
  async login(email, password) {
    const user = await hono<User>("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(LoginInputSchema.parse({ email, password })),
    });
    announceSession();
    return user;
  },
  async signup(input) {
    const user = await hono<User>("/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(SignupInputSchema.parse(input)),
    });
    announceSession();
    return user;
  },
  async logout() {
    await disconnectPreferences();
    await honoNoContent("/auth/logout", { method: "POST" });
    clearLocalUserState();
    announceSession();
  },
  async requestPasswordReset(email) {
    await honoNoContent("/auth/password/forgot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(PasswordForgotInputSchema.parse({ email })),
    });
  },
  async resetPassword(token, password) {
    await honoNoContent("/auth/password/reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(PasswordResetInputSchema.parse({ token, password })),
    });
  },
  async verifyEmail(token) {
    await honoNoContent("/auth/email/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(EmailVerifyInputSchema.parse({ token })),
    });
  },
  async resendEmailVerification() {
    await honoNoContent("/auth/email/verify/resend", { method: "POST" });
  },
  async authProviders() {
    return hono<OAuthProviders>("/auth/providers");
  },
  async identities() {
    return hono<IdentitySummary>("/me/identities");
  },
  async meProfile() {
    return ProfileSchema.parse(await hono<Profile>("/me/profile"));
  },
  async preferences() {
    const { preferences } = sanitizePreferences(await hono<Preferences>("/me/preferences"));
    return preferences;
  },
  async updatePreferences(patch) {
    const { preferences } = sanitizePreferences(
      await hono<Preferences>("/me/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", keepalive: "true" } as HeadersInit,
        body: JSON.stringify(PreferencesPatchSchema.parse(patch)),
      }),
    );
    return preferences;
  },
  async updateMe(input) {
    return ProfileSchema.parse(
      await hono<Profile>("/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(ProfileUpdateInputSchema.parse(input)),
      }),
    );
  },
  async uploadAvatar(bytes) {
    return hono<Profile>("/me/avatar", {
      method: "POST",
      headers: { "Content-Type": "image/jpeg" },
      body: bytes,
    });
  },
  async deleteAvatar() {
    await honoNoContent("/me/avatar", { method: "DELETE" });
  },
  async changePassword(input) {
    await honoNoContent("/me/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(PasswordChangeInputSchema.parse(input)),
    });
  },
  async requestEmailChange(input) {
    await honoNoContent("/me/email/change", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(EmailChangeInputSchema.parse(input)),
    });
  },
  async cancelEmailChange(input) {
    await honoNoContent("/me/email/change/cancel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(EmailChangeCancelInputSchema.parse(input)),
    });
  },
  async verifyEmailChange(token) {
    await honoNoContent("/auth/email/change/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(EmailVerifyInputSchema.parse({ token })),
    });
  },
  async reauthWithPassword(password) {
    return hono<ReauthResult>("/auth/reauth/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(ReauthPasswordInputSchema.parse({ password })),
    });
  },
  async startOAuthReauth(provider, returnTo) {
    return hono<OAuthStartResult>(`/auth/reauth/oauth/${provider}/start`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(OAuthStartInputSchema.parse(returnTo === undefined ? {} : { returnTo })),
    });
  },
  async startIdentityBind(provider, returnTo) {
    return hono<OAuthStartResult>(`/me/identities/oauth/${provider}/start`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(OAuthStartInputSchema.parse(returnTo === undefined ? {} : { returnTo })),
    });
  },
  async bindEmail(input) {
    return hono<BindEmailResult>("/me/identities/email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(BindEmailInputSchema.parse(input)),
    });
  },
  async unbindIdentity(method) {
    await honoNoContent(`/me/identities/${method}`, { method: "DELETE" });
  },
  async notifications() {
    return hono<NotificationFeed>("/notifications");
  },
  async markNotificationsSeen() {
    await honoNoContent("/notifications/seen", { method: "POST" });
  },
  async adminOverview() {
    return hono<AdminOverview>("/admin/overview");
  },
  async adminActions(filters, cursor) {
    const query: { cursor?: string; since?: string; until?: string; target?: string } = {};
    if (cursor !== undefined) query.cursor = String(cursor);
    if (filters?.since !== undefined) query.since = filters.since;
    if (filters?.until !== undefined) query.until = filters.until;
    if (filters?.target !== undefined) query.target = filters.target;
    const params = new URLSearchParams(query);
    const qs = params.toString();
    return hono<{ items: AdminAction[]; nextCursor: number | null }>(`/admin/actions${qs ? `?${qs}` : ""}`);
  },
  async listAdminSystemTopics() {
    return hono<AdminSystemTopic[]>("/admin/topics");
  },
  async createAdminSystemTopic(input) {
    return hono<AdminSystemTopic>("/admin/topics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(AdminSystemTopicInputSchema.parse(input)),
    });
  },
  async updateAdminSystemTopic(id, input) {
    return hono<AdminSystemTopic>(`/admin/topics/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(AdminSystemTopicInputSchema.parse(input)),
    });
  },
  async deleteAdminSystemTopic(id) {
    await honoNoContent(`/admin/topics/${id}`, { method: "DELETE" });
  },
  async retryAdminSystemTopic(id) {
    return hono<{ queued: number }>(`/admin/topics/${id}/retry`, { method: "POST" });
  },
  async listAdminKeys() {
    return hono<AdminKeyStatus[]>("/admin/keys");
  },
  async createAdminKey(input) {
    return hono<AdminKeyStatus>("/admin/keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(AdminKeyCreateInputSchema.parse(input)),
    });
  },
  async updateAdminKey(id, input) {
    return hono<AdminKeyStatus>(`/admin/keys/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(AdminKeyUpdateInputSchema.parse(input)),
    });
  },
  async deleteAdminKey(id) {
    await honoNoContent(`/admin/keys/${id}`, { method: "DELETE" });
  },
  async orderAdminKeys(keys) {
    await honoNoContent("/admin/keys/order", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ keys }),
    });
  },
  async orderAdminKeyModels(id, models) {
    await honoNoContent(`/admin/keys/${id}/models/order`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ models }),
    });
  },
  async adminKeyProviderModels(provider) {
    return hono<KeyModelInfo[]>(`/admin/keys/providers/${provider}/models`);
  },
  async putAdminKeyModel(id, model, maxConcurrency) {
    return hono<AdminKeyModelEcho>(`/admin/keys/${id}/models`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(maxConcurrency === undefined ? { model } : { model, maxConcurrency }),
    });
  },
  async deleteAdminKeyModel(id, model) {
    await honoNoContent(`/admin/keys/${id}/models/${encodeURIComponent(model)}`, { method: "DELETE" });
  },
  async approveAdminKeyZdr(id, input) {
    return hono<AdminKeyStatus>(`/admin/keys/${id}/zdr`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
  },
  async adminTeacherKeys() {
    return hono<AdminTeacherKeyStatus[]>("/admin/teacher-keys");
  },
  async setAdminTeacherKeyDisabled(userId, provider, disabled) {
    await honoNoContent(`/admin/teacher-keys/${userId}/${provider}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ disabled }),
    });
  },
  async adminPlatformChain() {
    return hono<AdminProviderChain>("/admin/platform-chain");
  },
  async usageSeries(query) {
    return hono<UsageSeries>(`/settings/usage/series?${new URLSearchParams(query as Record<string, string>)}`);
  },
  async usageBreakdown(query) {
    return hono<UsageBreakdown>(`/settings/usage/breakdown?${new URLSearchParams(query as Record<string, string>)}`);
  },
  async usageTotals(query) {
    return hono<UsageTotals>(`/settings/usage/totals?${new URLSearchParams(query as Record<string, string>)}`);
  },
  async usageDetail(query) {
    const { limit, ...rest } = query;
    const params = new URLSearchParams(rest as Record<string, string>);
    if (limit !== undefined) params.set("limit", String(limit));
    return hono<UsageDetailPage>(`/settings/usage/detail?${params}`);
  },
  async adminUsageSeries(query) {
    return hono<UsageSeries>(`/admin/usage/series?${new URLSearchParams(query as Record<string, string>)}`);
  },
  async adminUsageBreakdown(query) {
    return hono<UsageBreakdown>(`/admin/usage/breakdown?${new URLSearchParams(query as Record<string, string>)}`);
  },
  async adminUsageTotals(query) {
    return hono<UsageTotals>(`/admin/usage/totals?${new URLSearchParams(query as Record<string, string>)}`);
  },
  async adminUsageDetail(query) {
    const { limit, ...rest } = query;
    const params = new URLSearchParams(rest as Record<string, string>);
    if (limit !== undefined) params.set("limit", String(limit));
    return hono<UsageDetailPage>(`/admin/usage/detail?${params}`);
  },
  async postAdminNotification(input) {
    return hono<Notification>("/admin/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(NotificationInputSchema.parse(input)),
    });
  },
  async joinByCode(code, lang) {
    const params = new URLSearchParams({ code });
    return hono<JoinInfo>(`/join/${code}${lang ? `?${params}` : ""}`, languageOptions(lang) as RequestInit);
  },
  async joinAsGuest(code, input) {
    const data = await hono<JoinResult>("/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(JoinInputSchema.parse({ code, name: input.name, tosAccepted: input.tosAccepted })),
    });
    persistActivityId(data.activityId);
    return data;
  },
  async createActivityInvite(activityId) {
    return hono<ActivityInvite>(`/activities/${activityId}/invites`, { method: "POST" });
  },
  async inviteInfo(token, lang) {
    return hono<InviteInfo>(`/invites/${token}`, languageOptions(lang) as RequestInit);
  },
  async joinByInvite(token, input) {
    const data = await hono<InviteJoined>(`/invites/${token}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    persistActivityId(data.activityId);
    return data;
  },
  async listTopics(lang) {
    return unwrap(client.topics.list({}, { context: { lang } }));
  },
  async generateTopics(direction) {
    const input = GenerateTopicsInputSchema.parse({ direction });
    return unwrap(client.topics.generate(input));
  },
  async createTopic(input) {
    return unwrap(client.topics.create(TopicCreateInputSchema.parse(input)));
  },
  async createClassroom(name) {
    const input = ClassroomCreateInputSchema.parse({ name });
    return unwrap(client.classrooms.create(input));
  },
  async listClassrooms(lang) {
    return unwrap(client.classrooms.list({}, { context: { lang } }));
  },
  async listClassroomTopics(classroomId, lang) {
    return unwrap(client.classrooms.topics({ id: classroomId }, { context: { lang } }));
  },
  async createClassroomTopic(classroomId, input) {
    return unwrap(client.classrooms.createTopic({ id: classroomId, ...TopicCreateInputSchema.parse(input) }));
  },
  async copyTopic(topicId, classroomId, override) {
    return unwrap(client.topics.copy({ id: topicId, ...TopicCopyInputSchema.parse({ classroomId, ...override }) }));
  },
  async startActivity(classroomId, topicId, mode = "live", reportAxes, topicAxes, calendarEventId, axesLang) {
    const input = ActivityStartInputSchema.parse({ topicId, mode, reportAxes, topicAxes, calendarEventId, axesLang });
    return unwrap(client.classrooms.startActivity({ id: classroomId, ...input }));
  },
  async listActivitySlots(activityId) {
    return unwrap(client.activity.slots({ id: activityId }));
  },
  async createActivitySlots(activityId, count) {
    return unwrap(client.activity.createSlots({ id: activityId, count }));
  },
  async stt(audio) {
    const file = audio instanceof File ? audio : new File([audio], "speech.webm", { type: audio.type });
    const result = await unwrap(client.voice.stt({ audio: file }));
    return SttResultSchema.parse(result).text;
  },
  tts: playTts,
  async activityInfo(activityId, participantId, lang) {
    return unwrap(client.activity.info({ id: activityId, participantId }, { context: { lang } }));
  },
  async activityLive(activityId, signal) {
    return ActivityLiveSchema.parse(await unwrap(client.activity.live({ id: activityId }, { signal })));
  },
  async finishActivity(activityId) {
    await unwrap(client.activity.finish({ id: activityId }));
  },
  async report(activityId) {
    return ReportStatusResponseSchema.parse(await unwrap(client.activity.report({ id: activityId })));
  },
  async setEngagementVisibility(activityId, visibility) {
    return unwrap(
      client.activity.setEngagementVisibility({
        id: activityId,
        ...EngagementVisibilitySchema.parse(visibility),
      }),
    );
  },
  async guestSoloSession() {
    const data = await unwrap(client.solo.guest.get());
    return data === null ? null : GuestSoloSessionSchema.parse(data);
  },
  async startGuestSolo(input = {}) {
    return GuestSoloSessionSchema.parse(await unwrap(client.solo.guest.start(GuestSoloStartInputSchema.parse(input))));
  },
  async listSoloThreads() {
    return unwrap(client.solo.threads.list());
  },
  async getSoloThread(id) {
    return unwrap(client.solo.threads.find({ id }));
  },
  async createSoloThread(input) {
    return unwrap(client.solo.threads.create(SoloThreadCreateInputSchema.parse(input)));
  },
  async updateSoloThread(id, input) {
    return unwrap(client.solo.threads.rename({ id, ...SoloThreadUpdateInputSchema.parse(input) }));
  },
  async deleteSoloThread(id) {
    await unwrap(client.solo.threads.remove({ id }));
  },
  async lookupTerm(term) {
    const input = LookupInputSchema.parse({ term });
    const data = await unwrap(client.lookup.explain(input));
    recordTerm(data.term);
    return data;
  },
  async listTeacherKeys() {
    return hono<TeacherKeyStatus[]>("/settings/keys");
  },
  async listKeyProviders() {
    return hono<KeyProviderInfo[]>("/settings/keys/providers");
  },
  async listKeyProviderModels(provider) {
    return hono<KeyModelInfo[]>(`/settings/keys/providers/${provider}/models`);
  },
  async putTeacherKey(provider, key, maxConcurrency) {
    return hono<TeacherKeyEcho>(`/settings/keys/${provider}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(maxConcurrency === undefined ? { key } : { key, maxConcurrency }),
    });
  },
  async putTeacherKeyProviderLimit(provider, maxConcurrency) {
    return hono<TeacherKeyEcho>(`/settings/keys/${provider}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ maxConcurrency }),
    });
  },
  async putTeacherKeyMonthlyQuota(provider, monthlyQuotaUsd) {
    return hono<TeacherKeyEcho>(`/settings/keys/${provider}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ monthlyQuotaUsd }),
    });
  },
  async putTeacherKeyModel(provider, model, maxConcurrency) {
    return hono<TeacherKeyModelEcho>(`/settings/keys/${provider}/models`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(maxConcurrency === undefined ? { model } : { model, maxConcurrency }),
    });
  },
  async deleteTeacherKeyModel(provider, model) {
    await honoNoContent(`/settings/keys/${provider}/models/${encodeURIComponent(model)}`, { method: "DELETE" });
  },
  async orderTeacherKeyModels(provider, models) {
    await honoNoContent(`/settings/keys/${provider}/models/order`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ models }),
    });
  },
  async deleteTeacherKey(provider) {
    await honoNoContent(`/settings/keys/${provider}`, { method: "DELETE" });
  },
  async orderTeacherKeys(providers) {
    await honoNoContent("/settings/keys/order", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ providers }),
    });
  },
  async devAccounts() {
    return hono<DevAccounts>("/dev/accounts");
  },
  async devLogin(email) {
    const user = await hono<User>("/dev/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(DevLoginInputSchema.parse({ email })),
    });
    announceSession();
    return user;
  },
  async listAdminUsers() {
    return hono<AdminUser[]>("/admin/users");
  },
  async createAdminUser(input) {
    return hono<AdminUser>("/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(AdminUserCreateInputSchema.parse(input)),
    });
  },
  async updateAdminUser(id, input) {
    return hono<AdminUser>(`/admin/users/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(AdminUserUpdateInputSchema.parse(input)),
    });
  },
};
