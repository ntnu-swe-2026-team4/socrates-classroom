import type {
  AdminUsageBreakdownQuery,
  AdminUsageDetailQuery,
  AdminUsageSeriesQuery,
  AdminUsageTotalsQuery,
  CalendarEvent,
  ClassroomSummary,
  JoinInfo,
  Lang,
  ReportStatusResponse,
  Topic,
  TopicListQuery,
  UsageBreakdownQuery,
  UsageDetailQuery,
  UsageSeriesQuery,
  UsageTotalsQuery,
} from "@socrates/contract";
import { infiniteQueryOptions, keepPreviousData, queryOptions } from "@tanstack/react-query";
import QRCode from "qrcode";
import { ApiError, client } from "@/api";
import {
  ActivityLiveSchema,
  ActivitySelfStatusSchema,
  BackgroundTaskSchema,
  GuestSoloSessionSchema,
  ReportStatusResponseSchema,
} from "@socrates/contract";
import { meQueryOptions } from "./me";
import { readTermHistory } from "./local";

export interface AdminActionFilters {
  since?: string;
  until?: string;
  target?: string;
}

export const clientConfigOptions = queryOptions({
  queryKey: ["config"],
  queryFn: () => client.config.get(),
});

export const classroomsScopeOptions = queryOptions({ queryKey: ["classrooms"] });

export const classroomScopeOptions = queryOptions({ queryKey: ["classroom"] });

const REPORT_REFRESH_MS = 4_000;
const TRANSLATION_REFRESH_MS = 15_000;
const FAILED_TRANSLATION_REFRESH_MS = 5 * 60_000;

type TranslationState = Pick<Topic, "translationStatus">;

function translationPolling<T>(topics: (data: T) => (TranslationState | null)[], readyTime = 30_000) {
  function interval(data: T | undefined) {
    if (!data) return false;
    const items = topics(data);
    if (items.some((item) => item?.translationStatus === "pending")) return TRANSLATION_REFRESH_MS;
    if (items.some((item) => item?.translationStatus === "failed")) return FAILED_TRANSLATION_REFRESH_MS;
    return false;
  }
  return {
    staleTime: ({ state }: { state: { data: T | undefined } }) => (interval(state.data) ? 0 : readyTime),
    refetchInterval: ({ state }: { state: { data: T | undefined; error: unknown } }) =>
      !liveActivityUnavailable(state.error) && interval(state.data),
  };
}

const topicListPolling = translationPolling((topics: Topic[]) => topics);
const topicPolling = translationPolling((data: { topic: Topic | null }) => [data.topic]);
const topicPagesPolling = translationPolling((data: { pages: { items: TranslationState[] }[] }) =>
  data.pages.flatMap((page) => page.items),
);

export function classroomsOptions(lang: Lang) {
  return queryOptions({
    queryKey: [...classroomsScopeOptions.queryKey, lang],
    queryFn: () => client.classrooms.list({}, { context: { lang } }),
    ...translationPolling((rooms: ClassroomSummary[]) => rooms.flatMap((room) => room.currentActivities)),
  });
}

export const topicsScopeOptions = queryOptions({ queryKey: ["topics"] });

export function topicsOptions(lang: Lang, scope?: TopicListQuery["scope"]) {
  return queryOptions({
    queryKey: [...topicsScopeOptions.queryKey, scope ?? "all", lang],
    queryFn: () => client.topics.list(scope ? { scope } : {}, { context: { lang } }),
    ...topicListPolling,
  });
}

export function classroomTopicsScopeOptions(classroomId: string | null) {
  return queryOptions({ queryKey: ["classroomTopics", classroomId] });
}

export function classroomTopicsOptions(classroomId: string | null, lang: Lang) {
  return queryOptions({
    queryKey: [...classroomTopicsScopeOptions(classroomId).queryKey, lang],
    queryFn: () => client.classrooms.topics({ id: classroomId ?? "" }, { context: { lang } }),
    enabled: classroomId !== null,
    ...topicListPolling,
  });
}

export function activityScopeOptions(activityId: string) {
  return queryOptions({ queryKey: ["activity", activityId] });
}

export function activityOptions(activityId: string, lang: Lang, participantId?: string) {
  return queryOptions({
    queryKey: [...activityScopeOptions(activityId).queryKey, participantId ?? null, lang],
    queryFn: () => client.activity.info({ id: activityId, participantId }, { context: { lang } }),
    ...translationPolling((data: { topic: Topic }) => [data.topic], Infinity),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export function teacherActivityOptions(activityId: string, lang: Lang) {
  return queryOptions({
    queryKey: [...activityScopeOptions(activityId).queryKey, "teacher", lang],
    queryFn: () => client.activity.info({ id: activityId, participantId: undefined }, { context: { lang } }),
    ...topicPolling,
  });
}

export function liveActivityUnavailable(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.code === "unauthorized" ||
      error.code === "forbidden" ||
      error.code === "account_disabled" ||
      error.code === "not_found" ||
      error.code === "conflict")
  );
}

function selfStatusSettled(data: { finishedAt: string | null; status: string } | undefined): boolean {
  return data !== undefined && (data.finishedAt !== null || data.status === "concluded");
}

export function activitySelfStatusOptions(activityId: string) {
  return queryOptions({
    queryKey: ["activity-self-status", activityId],
    queryFn: async ({ signal }) =>
      ActivitySelfStatusSchema.parse(await client.activity.selfStatus({ id: activityId }, { signal })),
    gcTime: 0,
    retry: (count, error) => count < 1 && !liveActivityUnavailable(error),
    refetchInterval: ({ state }) => {
      if (selfStatusSettled(state.data) || liveActivityUnavailable(state.error)) return false;
      return state.error ? 15_000 : 5_000;
    },
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: ({ state }) =>
      selfStatusSettled(state.data) || liveActivityUnavailable(state.error) ? false : "always",
    refetchOnReconnect: ({ state }) =>
      selfStatusSettled(state.data) || liveActivityUnavailable(state.error) ? false : "always",
  });
}

export function activityLiveOptions(activityId: string) {
  return queryOptions({
    queryKey: ["activity-live", activityId],
    queryFn: async ({ signal }) => ActivityLiveSchema.parse(await client.activity.live({ id: activityId }, { signal })),
    gcTime: 0,
    retry: (count, error) => count < 1 && !liveActivityUnavailable(error),
    refetchInterval: ({ state }) => {
      if (state.data?.status === "finished" || liveActivityUnavailable(state.error)) return false;
      return state.error ? 15_000 : 5_000;
    },
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: ({ state }) =>
      state.data?.status === "finished" || liveActivityUnavailable(state.error) ? false : "always",
    refetchOnReconnect: ({ state }) =>
      state.data?.status === "finished" || liveActivityUnavailable(state.error) ? false : "always",
  });
}

export function activitySlotsOptions(activityId: string, poll = false) {
  return queryOptions({
    queryKey: ["activity-slots", activityId],
    queryFn: () => client.activity.slots({ id: activityId }),
    refetchInterval: ({ state }) => {
      if (!poll || liveActivityUnavailable(state.error)) return false;
      return state.error ? 15_000 : 5_000;
    },
    refetchIntervalInBackground: false,
  });
}

export const guestSoloOptions = queryOptions({
  queryKey: ["guestSolo"],
  queryFn: async ({ client: queryClient }) => {
    const data = await client.solo.guest.start({}).then((data) => GuestSoloSessionSchema.parse(data));
    await queryClient.invalidateQueries({ queryKey: meQueryOptions.queryKey });
    return data;
  },
  staleTime: Infinity,
  retry: 1,
});

export function soloThreadsOptions(userId: string) {
  return queryOptions({
    queryKey: ["soloThreads", userId],
    queryFn: () => client.solo.threads.list(),
  });
}

export function soloThreadOptions(userId: string, id: string) {
  return queryOptions({
    queryKey: [...soloThreadsOptions(userId).queryKey, id],
    queryFn: () => client.solo.threads.find({ id }),
    retry: (failureCount, error) => failureCount < 1 && !(error instanceof ApiError && error.code === "not_found"),
  });
}

export function reportScopeOptions(id: string) {
  return queryOptions({ queryKey: ["report", id] });
}

export const backgroundTasksScopeOptions = queryOptions({ queryKey: ["backgroundTasks"] });

export function backgroundTasksOptions() {
  return queryOptions({
    queryKey: backgroundTasksScopeOptions.queryKey,
    queryFn: () => client.backgroundTasks.list().then((data) => BackgroundTaskSchema.array().parse(data)),
    refetchInterval: ({ state }) =>
      state.data?.some((task) => task.status === "pending" || task.status === "running") ? 4_000 : false,
    refetchOnWindowFocus: true,
  });
}

export function reportOptions(id: string, lang: Lang) {
  const polling = translationPolling((data: ReportStatusResponse) =>
    data.status === "ready" || data.status === "partial" ? [data.report] : [],
  );
  return queryOptions({
    queryKey: [...reportScopeOptions(id).queryKey, lang],
    queryFn: () =>
      client.activity.report({ id }, { context: { lang } }).then((data) => ReportStatusResponseSchema.parse(data)),
    staleTime: (query) => (query.state.data?.status === "failed" ? 0 : polling.staleTime(query)),
    refetchInterval: (query) =>
      query.state.data?.status === "pending" || query.state.data?.status === "generating"
        ? REPORT_REFRESH_MS
        : polling.refetchInterval(query),
  });
}

export function joinOptions(code: string, lang: Lang) {
  return queryOptions({
    queryKey: ["join", code, lang],
    queryFn: () => client.join.info({ code }, { context: { lang } }),
    ...translationPolling((data: JoinInfo) =>
      data.scope === "activity" ? [data.activity.topic] : data.activities.map((activity) => activity.topic),
    ),
  });
}

export function inviteOptions(token: string, lang: Lang) {
  return queryOptions({
    queryKey: ["invite", token, lang],
    queryFn: () => client.invites.preview({ token }, { context: { lang } }),
    retry: false,
    ...topicPolling,
  });
}

export const teacherKeysOptions = queryOptions({
  queryKey: ["teacherKeys"],
  queryFn: () => client.teacherKeys.list(),
});

export const routingOptions = queryOptions({
  queryKey: ["routing"],
  queryFn: () => client.routing.settings(),
});

export const keyProvidersOptions = queryOptions({
  queryKey: ["keyProviders"],
  queryFn: () => client.teacherKeys.providers(),
  staleTime: Infinity,
});

export function keyProviderModelsOptions(provider: string) {
  return queryOptions({
    queryKey: ["keyProviderModels", provider],
    queryFn: () => client.teacherKeys.providerModels({ provider }),
    staleTime: Infinity,
  });
}

export function adminKeyProviderModelsOptions(provider: string) {
  return queryOptions({
    queryKey: ["adminKeyProviderModels", provider],
    queryFn: () => client.platform.keys.providerModels({ provider }),
    staleTime: Infinity,
  });
}

export function adminActionsOptions(filters: AdminActionFilters = {}) {
  return infiniteQueryOptions({
    queryKey: ["admin-actions", filters],
    queryFn: ({ pageParam }) =>
      client.platform.actions({
        cursor: pageParam === 0 ? undefined : pageParam,
        since: filters.since,
        until: filters.until,
        target: filters.target,
      }),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
}

export const adminUsersScopeOptions = queryOptions({ queryKey: ["admin-users"] });

export function adminUsersOptions(search = "") {
  const term = search.trim();
  return queryOptions({
    queryKey: [...adminUsersScopeOptions.queryKey, term],
    queryFn: () => client.platform.users.list({ search: term || undefined }),
    placeholderData: keepPreviousData,
  });
}

export const adminOverviewOptions = queryOptions({
  queryKey: ["admin-overview"],
  queryFn: () => client.platform.overview(),
});

export const adminHealthOptions = queryOptions({
  queryKey: ["admin-health"],
  queryFn: () => client.platform.systemHealth(),
  refetchInterval: 30_000,
});

export const adminSystemTopicsOptions = queryOptions({
  queryKey: ["admin-system-topics"],
  queryFn: () => client.admin.topics.list(),
  refetchInterval: ({ state }) =>
    !state.error && state.data?.some((topic) => Object.values(topic.translationStatuses).includes("pending"))
      ? TRANSLATION_REFRESH_MS
      : false,
});

export const adminKeysOptions = queryOptions({
  queryKey: ["admin-keys"],
  queryFn: () => client.platform.keys.list(),
});

export const adminTeacherKeysOptions = queryOptions({
  queryKey: ["admin-teacher-keys"],
  queryFn: () => client.platform.teacherKeys.list(),
});

export const adminPlatformChainOptions = queryOptions({
  queryKey: ["admin-platform-chain"],
  queryFn: () => client.platform.teacherKeys.platformChain(),
  staleTime: Infinity,
});

export const authProvidersOptions = queryOptions({
  queryKey: ["authProviders"],
  queryFn: () => client.auth.providers(),
  staleTime: Infinity,
});

export const identitiesOptions = queryOptions({
  queryKey: ["identities"],
  queryFn: () => client.me.identities.get(),
});

export const notificationsOptions = queryOptions({
  queryKey: ["notifications"],
  queryFn: () => client.notifications.list(),
});

export function accountNotificationsOptions(userId: string) {
  return queryOptions({
    ...notificationsOptions,
    queryKey: [...notificationsOptions.queryKey, userId],
    refetchInterval: 5 * 60 * 1000,
  });
}

export const devAccountsOptions = queryOptions({
  queryKey: ["dev-accounts"],
  queryFn: () => client.dev.accounts(),
  retry: false,
  staleTime: Infinity,
});

export const termHistoryOptions = queryOptions({
  queryKey: ["termHistory"],
  queryFn: () => readTermHistory(),
});

export function qrOptions(url: string, size: number) {
  return queryOptions({
    queryKey: ["qr", url, size],
    queryFn: () =>
      QRCode.toDataURL(url, {
        margin: 1,
        width: size,
        color: { dark: "#17181c", light: "#ffffff" },
      }),
    staleTime: Infinity,
  });
}

const classroomPage = {
  initialPageParam: "",
  getNextPageParam: (page: { nextCursor: string | null }) => page.nextCursor ?? undefined,
  retry: (attempt: number, error: Error) =>
    attempt < 2 && !(error instanceof ApiError && ["forbidden", "unauthorized", "not_found"].includes(error.code)),
};

export function classroomAnnouncementsOptions(id: string) {
  return infiniteQueryOptions({
    ...classroomPage,
    queryKey: ["classroom", id, "announcements"],
    queryFn: ({ pageParam }) => client.community.announcements.list({ id, cursor: pageParam || undefined }),
  });
}

export function classroomPostsOptions(id: string) {
  return infiniteQueryOptions({
    ...classroomPage,
    queryKey: ["classroom", id, "posts"],
    queryFn: ({ pageParam }) => client.community.posts.list({ id, cursor: pageParam || undefined }),
  });
}

export function classroomRepliesOptions(id: string, postId: string) {
  return infiniteQueryOptions({
    ...classroomPage,
    queryKey: [...classroomPostsOptions(id).queryKey, postId],
    queryFn: ({ pageParam }) => client.community.posts.replies.list({ id, postId, cursor: pageParam || undefined }),
  });
}

export function classroomMembersOptions(id: string) {
  return infiniteQueryOptions({
    ...classroomPage,
    queryKey: ["classroom", id, "members"],
    queryFn: ({ pageParam }) => client.community.members({ id, cursor: pageParam || undefined }),
  });
}

export function classroomActivitiesScopeOptions(id: string) {
  return queryOptions({ queryKey: ["classroom", id, "activities"] });
}

export function classroomActivitiesOptions(id: string, lang: Lang, { pollReports = true } = {}) {
  return infiniteQueryOptions({
    ...classroomPage,
    queryKey: [...classroomActivitiesScopeOptions(id).queryKey, lang],
    queryFn: ({ pageParam }: { pageParam: string }) =>
      client.community.activities({ id, cursor: pageParam || undefined }, { context: { lang } }),
    ...topicPagesPolling,
    refetchInterval: (query) => {
      if (liveActivityUnavailable(query.state.error)) return false;
      if (
        pollReports &&
        query.state.data?.pages.some((page) => page.items.some((item) => item.reportProgress !== undefined))
      ) {
        return REPORT_REFRESH_MS;
      }
      return topicPagesPolling.refetchInterval(query);
    },
  });
}

export function classroomCalendarScopeOptions(id: string) {
  return queryOptions({ queryKey: ["classroom", id, "calendar"] });
}

export function classroomCalendarOptions(id: string, rangeStart: Date, rangeEnd: Date) {
  const from = rangeStart.toISOString();
  const to = rangeEnd.toISOString();

  return queryOptions({
    queryKey: [...classroomCalendarScopeOptions(id).queryKey, from, to],
    retry: classroomPage.retry,
    queryFn: async ({ signal }) => {
      const events: CalendarEvent[] = [];
      let cursor: string | undefined;
      do {
        const page = await client.calendar.list({ id, from, to, cursor }, { signal });
        for (const event of page.items) events.push(event);
        cursor = page.nextCursor ?? undefined;
      } while (cursor);
      return events;
    },
  });
}

export function classroomInvitesOptions(id: string) {
  return infiniteQueryOptions({
    ...classroomPage,
    queryKey: ["classroom", id, "invites"],
    queryFn: ({ pageParam }) => client.classroomInvites.list({ id, cursor: pageParam || undefined }),
  });
}

export function scopedInviteOptions(token: string, lang: Lang) {
  return queryOptions({
    queryKey: ["scopedInvite", token, lang],
    queryFn: () => client.classroomInvites.preview({ token }, { context: { lang } }),
    retry: false,
    ...topicPolling,
  });
}

export function myReportsOptions(userId: string, lang: Lang) {
  return infiniteQueryOptions({
    ...classroomPage,
    queryKey: ["myReports", userId, lang],
    queryFn: ({ pageParam }: { pageParam: string }) =>
      client.reports.mine({ cursor: pageParam || undefined }, { context: { lang } }),
    ...topicPagesPolling,
  });
}

export function usageSeriesOptions(query: UsageSeriesQuery) {
  return queryOptions({
    queryKey: ["usage-series", query],
    queryFn: () => client.settings.usage.series(query),
  });
}

export function usageBreakdownOptions(query: UsageBreakdownQuery) {
  return queryOptions({
    queryKey: ["usage-breakdown", query],
    queryFn: () => client.settings.usage.breakdown(query),
  });
}

export function usageTotalsOptions(query: UsageTotalsQuery) {
  return queryOptions({
    queryKey: ["usage-totals", query],
    queryFn: () => client.settings.usage.totals(query),
  });
}

export function usageDetailOptions(query: UsageDetailQuery) {
  return infiniteQueryOptions({
    queryKey: ["usage-detail", query],
    queryFn: ({ pageParam }) => client.settings.usage.detail({ ...query, cursor: pageParam }),
    initialPageParam: "",
    getNextPageParam: (last) => last.nextCursor,
  });
}

export function adminUsageSeriesOptions(query: AdminUsageSeriesQuery) {
  return queryOptions({
    queryKey: ["admin-usage-series", query],
    queryFn: () => client.platform.usage.series(query),
  });
}

export function adminUsageBreakdownOptions(query: AdminUsageBreakdownQuery) {
  return queryOptions({
    queryKey: ["admin-usage-breakdown", query],
    queryFn: () => client.platform.usage.breakdown(query),
  });
}

export function adminUsageTotalsOptions(query: AdminUsageTotalsQuery) {
  return queryOptions({
    queryKey: ["admin-usage-totals", query],
    queryFn: () => client.platform.usage.totals(query),
  });
}

export function adminUsageDetailOptions(query: AdminUsageDetailQuery) {
  return infiniteQueryOptions({
    queryKey: ["admin-usage-detail", query],
    queryFn: ({ pageParam }) => client.platform.usage.detail({ ...query, cursor: pageParam }),
    initialPageParam: "",
    getNextPageParam: (last) => last.nextCursor,
  });
}
