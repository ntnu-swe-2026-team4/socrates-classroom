import {
  authContract,
  classroomContract,
  dialogueContract,
  metaContract,
  type RestClient,
} from "@socrates/contract/orpc";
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
  report(activityId: string, lang: Lang): Promise<ReportStatusResponse>;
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

export type OrpcContract = typeof authContract &
  typeof classroomContract &
  typeof dialogueContract &
  typeof metaContract;

interface OrpcCallContext {
  lang?: Lang;
}

const orpcLink = new OpenAPILink<OrpcCallContext>(
  {
    ...authContract,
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

function unwrap<T>(call: Promise<T>): Promise<T> {
  return call.catch((error: unknown) => {
    if (error instanceof ORPCError) {
      throw new ApiError(toErrorCode(error.code), error.message);
    }
    throw error;
  });
}

function unwrapBody<T>(call: Promise<{ status: number; body: T }>): Promise<T> {
  return unwrap(call).then((detailed) => detailed.body);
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
  async activities(id: string, lang: Lang, cursor?: string) {
    return unwrap(client.community.activities({ id, cursor }, { context: { lang } }));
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
  async myReports(lang: Lang, cursor?: string) {
    return unwrap(client.reports.mine({ cursor }, { context: { lang } }));
  },
};

export const httpApi: Api = {
  async config() {
    return unwrap(client.config.get());
  },
  classroom: classroomApi,
  async me() {
    return (await unwrap(client.me.get())) as User | null;
  },
  async login(email, password) {
    const user = (await unwrap(client.auth.login(LoginInputSchema.parse({ email, password })))) as User;
    announceSession();
    return user;
  },
  async signup(input) {
    const user = (await unwrap(client.auth.signup(SignupInputSchema.parse(input)))) as User;
    announceSession();
    return user;
  },
  async logout() {
    await disconnectPreferences();
    await unwrap(client.auth.logout());
    clearLocalUserState();
    announceSession();
  },
  async requestPasswordReset(email) {
    await unwrap(client.auth.passwordForgot(PasswordForgotInputSchema.parse({ email })));
  },
  async resetPassword(token, password) {
    await unwrap(client.auth.passwordReset(PasswordResetInputSchema.parse({ token, password })));
  },
  async verifyEmail(token) {
    await unwrap(client.auth.emailVerify(EmailVerifyInputSchema.parse({ token })));
  },
  async resendEmailVerification() {
    await unwrap(client.auth.emailVerifyResend());
  },
  async authProviders() {
    return unwrap(client.auth.providers());
  },
  async identities() {
    return unwrap(client.me.identities.get());
  },
  async meProfile() {
    return ProfileSchema.parse(await unwrap(client.me.profile()));
  },
  async preferences() {
    const { preferences } = sanitizePreferences(await unwrap(client.me.preferences.get()));
    return preferences;
  },
  async updatePreferences(patch) {
    const { preferences } = sanitizePreferences(
      await unwrap(client.me.preferences.update(PreferencesPatchSchema.parse(patch))),
    );
    return preferences;
  },
  async updateMe(input) {
    return ProfileSchema.parse(await unwrap(client.me.update(ProfileUpdateInputSchema.parse(input))));
  },
  async uploadAvatar(bytes) {
    return unwrap(client.me.avatar.upload(new File([bytes], "avatar.jpg", { type: "image/jpeg" })));
  },
  async deleteAvatar() {
    await unwrap(client.me.avatar.remove());
  },
  async changePassword(input) {
    await unwrap(client.me.password(PasswordChangeInputSchema.parse(input)));
  },
  async requestEmailChange(input) {
    await unwrap(client.me.emailChange(EmailChangeInputSchema.parse(input)));
  },
  async cancelEmailChange(input) {
    await unwrap(client.me.emailChangeCancel(EmailChangeCancelInputSchema.parse(input)));
  },
  async verifyEmailChange(token) {
    await unwrap(client.auth.emailChangeVerify(EmailVerifyInputSchema.parse({ token })));
  },
  async reauthWithPassword(password) {
    return unwrap(client.auth.reauthPassword(ReauthPasswordInputSchema.parse({ password })));
  },
  async startOAuthReauth(provider, returnTo) {
    const { returnTo: safeReturnTo } = OAuthStartInputSchema.parse(returnTo === undefined ? {} : { returnTo });
    return (await unwrap(
      client.auth.reauthOauthStart({ provider, ...(safeReturnTo ? { returnTo: safeReturnTo } : {}) }),
    )) as OAuthStartResult;
  },
  async startIdentityBind(provider, returnTo) {
    const { returnTo: safeReturnTo } = OAuthStartInputSchema.parse(returnTo === undefined ? {} : { returnTo });
    return (await unwrap(
      client.me.identities.oauthStart({ provider, ...(safeReturnTo ? { returnTo: safeReturnTo } : {}) }),
    )) as OAuthStartResult;
  },
  async bindEmail(input) {
    return unwrap(client.me.identities.bindEmail(BindEmailInputSchema.parse(input)));
  },
  async unbindIdentity(method) {
    await unwrap(client.me.identities.unbind({ method }));
  },
  async notifications() {
    return unwrap(client.notifications.list());
  },
  async markNotificationsSeen() {
    await unwrap(client.notifications.seen());
  },
  async adminOverview() {
    return unwrap(client.platform.overview());
  },
  async adminActions(filters, cursor) {
    return unwrap(
      client.platform.actions({
        cursor,
        since: filters?.since,
        until: filters?.until,
        target: filters?.target,
      }),
    );
  },
  async listAdminSystemTopics() {
    return unwrap(client.admin.topics.list());
  },
  async createAdminSystemTopic(input) {
    return unwrap(client.admin.topics.create(AdminSystemTopicInputSchema.parse(input)));
  },
  async updateAdminSystemTopic(id, input) {
    return unwrap(client.admin.topics.update({ id, ...AdminSystemTopicInputSchema.parse(input) }));
  },
  async deleteAdminSystemTopic(id) {
    await unwrap(client.admin.topics.remove({ id }));
  },
  async retryAdminSystemTopic(id) {
    return unwrap(client.admin.topics.retry({ id }));
  },
  async listAdminKeys() {
    return unwrap(client.platform.keys.list());
  },
  async createAdminKey(input) {
    return unwrap(client.platform.keys.create(AdminKeyCreateInputSchema.parse(input)));
  },
  async updateAdminKey(id, input) {
    return unwrap(client.platform.keys.update({ id, ...AdminKeyUpdateInputSchema.parse(input) }));
  },
  async deleteAdminKey(id) {
    await unwrap(client.platform.keys.remove({ id }));
  },
  async orderAdminKeys(keys) {
    await unwrap(client.platform.keys.order({ keys }));
  },
  async orderAdminKeyModels(id, models) {
    await unwrap(client.platform.keys.modelsOrder({ id, models }));
  },
  async adminKeyProviderModels(provider) {
    return unwrap(client.platform.keys.providerModels({ provider }));
  },
  async putAdminKeyModel(id, model, maxConcurrency) {
    return unwrap(
      client.platform.keys.modelUpsert({
        id,
        model,
        ...(maxConcurrency === undefined ? {} : { maxConcurrency }),
      }),
    );
  },
  async deleteAdminKeyModel(id, model) {
    await unwrap(client.platform.keys.modelRemove({ id, model }));
  },
  async approveAdminKeyZdr(id, input) {
    return unwrap(client.platform.keys.zdr({ id, ...input }));
  },
  async adminTeacherKeys() {
    return unwrap(client.platform.teacherKeys.list());
  },
  async setAdminTeacherKeyDisabled(userId, provider, disabled) {
    await unwrap(client.platform.teacherKeys.setDisabled({ userId, provider, disabled }));
  },
  async adminPlatformChain() {
    return unwrap(client.platform.teacherKeys.platformChain());
  },
  async usageSeries(query) {
    return unwrap(client.settings.usage.series(query));
  },
  async usageBreakdown(query) {
    return unwrap(client.settings.usage.breakdown(query));
  },
  async usageTotals(query) {
    return unwrap(client.settings.usage.totals(query));
  },
  async usageDetail(query) {
    return unwrap(client.settings.usage.detail(query));
  },
  async adminUsageSeries(query) {
    return unwrap(client.platform.usage.series(query));
  },
  async adminUsageBreakdown(query) {
    return unwrap(client.platform.usage.breakdown(query));
  },
  async adminUsageTotals(query) {
    return unwrap(client.platform.usage.totals(query));
  },
  async adminUsageDetail(query) {
    return unwrap(client.platform.usage.detail(query));
  },
  async postAdminNotification(input) {
    return unwrap(client.notifications.adminCreate(NotificationInputSchema.parse(input)));
  },
  async joinByCode(code, lang) {
    return unwrap(client.join.info({ code }, { context: { lang } }));
  },
  async joinAsGuest(code, input) {
    const data = await unwrap(
      client.join.join(JoinInputSchema.parse({ code, name: input.name, tosAccepted: input.tosAccepted })),
    );
    persistActivityId(data.activityId);
    return data;
  },
  async createActivityInvite(activityId) {
    return unwrap(client.invites.create({ id: activityId }));
  },
  async inviteInfo(token, lang) {
    return unwrap(client.invites.preview({ token }, { context: { lang } }));
  },
  async joinByInvite(token, input) {
    const data = await unwrap(client.invites.join({ token, ...input }));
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
    return unwrapBody(client.topics.create(TopicCreateInputSchema.parse(input)));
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
    return unwrapBody(client.classrooms.createTopic({ id: classroomId, ...TopicCreateInputSchema.parse(input) }));
  },
  async copyTopic(topicId, classroomId, override) {
    return unwrapBody(client.topics.copy({ id: topicId, ...TopicCopyInputSchema.parse({ classroomId, ...override }) }));
  },
  async startActivity(classroomId, topicId, mode = "live", reportAxes, topicAxes, calendarEventId, axesLang) {
    const input = ActivityStartInputSchema.parse({ topicId, mode, reportAxes, topicAxes, calendarEventId, axesLang });
    return unwrapBody(client.classrooms.startActivity({ id: classroomId, ...input }));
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
  async report(activityId, lang) {
    return ReportStatusResponseSchema.parse(
      await unwrap(client.activity.report({ id: activityId }, { context: { lang } })),
    );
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
    return unwrap(client.teacherKeys.list());
  },
  async listKeyProviders() {
    return unwrap(client.teacherKeys.providers());
  },
  async listKeyProviderModels(provider) {
    return unwrap(client.teacherKeys.providerModels({ provider }));
  },
  async putTeacherKey(provider, key, maxConcurrency) {
    return unwrap(
      client.teacherKeys.upsert({
        provider,
        key,
        ...(maxConcurrency === undefined ? {} : { maxConcurrency }),
      }),
    );
  },
  async putTeacherKeyProviderLimit(provider, maxConcurrency) {
    return unwrap(client.teacherKeys.upsert({ provider, maxConcurrency }));
  },
  async putTeacherKeyMonthlyQuota(provider, monthlyQuotaUsd) {
    return unwrap(client.teacherKeys.upsert({ provider, monthlyQuotaUsd }));
  },
  async putTeacherKeyModel(provider, model, maxConcurrency) {
    return unwrap(
      client.teacherKeys.modelUpsert({
        provider,
        model,
        ...(maxConcurrency === undefined ? {} : { maxConcurrency }),
      }),
    );
  },
  async deleteTeacherKeyModel(provider, model) {
    await unwrap(client.teacherKeys.modelRemove({ provider, model }));
  },
  async orderTeacherKeyModels(provider, models) {
    await unwrap(client.teacherKeys.providerModelsOrder({ provider, models }));
  },
  async deleteTeacherKey(provider) {
    await unwrap(client.teacherKeys.remove({ provider }));
  },
  async orderTeacherKeys(providers) {
    await unwrap(client.teacherKeys.order({ providers }));
  },
  async devAccounts() {
    return unwrap(client.dev.accounts());
  },
  async devLogin(email) {
    const user = (await unwrap(client.dev.login(DevLoginInputSchema.parse({ email })))) as User;
    announceSession();
    return user;
  },
  async listAdminUsers() {
    return unwrap(client.platform.users.list());
  },
  async createAdminUser(input) {
    return unwrap(client.platform.users.create(AdminUserCreateInputSchema.parse(input)));
  },
  async updateAdminUser(id, input) {
    return unwrap(client.platform.users.update({ id, ...AdminUserUpdateInputSchema.parse(input) }));
  },
};
