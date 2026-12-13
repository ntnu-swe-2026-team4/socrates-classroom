import type {
  AdminUsageBreakdownQuery,
  AdminUsageDetailQuery,
  AdminUsageSeriesQuery,
  AdminUsageTotalsQuery,
  CalendarEvent,
  ClassroomSummary,
  Lang,
  ReportStatusResponse,
  Topic,
  UsageBreakdownQuery,
  UsageDetailQuery,
  UsageSeriesQuery,
  UsageTotalsQuery,
} from "@socrates/contract";
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import QRCode from "qrcode";
import { api, ApiError, type AdminActionFilters } from "@/api";
import { readTermHistory } from "./local";

export const clientConfigOptions = queryOptions({
  queryKey: ["config"],
  queryFn: () => api.config(),
});

export const classroomsScopeOptions = queryOptions({ queryKey: ["classrooms"] });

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
    queryFn: () => api.listClassrooms(lang),
    ...translationPolling((rooms: ClassroomSummary[]) => rooms.map((room) => room.current)),
  });
}

export const topicsScopeOptions = queryOptions({ queryKey: ["topics"] });

export function topicsOptions(lang: Lang) {
  return queryOptions({
    queryKey: [...topicsScopeOptions.queryKey, lang],
    queryFn: () => api.listTopics(lang),
    ...topicListPolling,
  });
}

export function classroomTopicsScopeOptions(classroomId: string | null) {
  return queryOptions({ queryKey: ["classroomTopics", classroomId] });
}

export function classroomTopicsOptions(classroomId: string | null, lang: Lang) {
  return queryOptions({
    queryKey: [...classroomTopicsScopeOptions(classroomId).queryKey, lang],
    queryFn: () => api.listClassroomTopics(classroomId ?? "", lang),
    enabled: classroomId !== null,
    ...topicListPolling,
  });
}

export function activityOptions(activityId: string, lang: Lang, participantId?: string) {
  return queryOptions({
    queryKey: ["activity", activityId, participantId ?? null, lang],
    queryFn: () => api.activityInfo(activityId, participantId, lang),
    ...translationPolling((data: { topic: Topic }) => [data.topic], Infinity),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export function teacherActivityOptions(activityId: string, lang: Lang) {
  return queryOptions({
    queryKey: ["activity", activityId, "teacher", lang],
    queryFn: () => api.activityInfo(activityId, undefined, lang),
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

export function activityLiveOptions(activityId: string) {
  return queryOptions({
    queryKey: ["activity-live", activityId],
    queryFn: ({ signal }) => api.activityLive(activityId, signal),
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

export function activitySlotsOptions(activityId: string) {
  return queryOptions({
    queryKey: ["activity-slots", activityId],
    queryFn: () => api.listActivitySlots(activityId),
  });
}

export const guestSoloOptions = queryOptions({
  queryKey: ["guestSolo"],
  queryFn: () => api.startGuestSolo(),
  staleTime: Infinity,
  retry: 1,
});

export function soloThreadsOptions(userId: string) {
  return queryOptions({
    queryKey: ["soloThreads", userId],
    queryFn: () => api.listSoloThreads(),
  });
}

export function soloThreadOptions(userId: string, id: string) {
  return queryOptions({
    queryKey: [...soloThreadsOptions(userId).queryKey, id],
    queryFn: () => api.getSoloThread(id),
    retry: (failureCount, error) => failureCount < 1 && !(error instanceof ApiError && error.code === "not_found"),
  });
}

export function reportScopeOptions(id: string) {
  return queryOptions({ queryKey: ["report", id] });
}

export function reportOptions(id: string, lang: Lang) {
  const polling = translationPolling((data: ReportStatusResponse) =>
    data.status === "ready" || data.status === "partial" ? [data.report] : [],
  );
  return queryOptions({
    queryKey: [...reportScopeOptions(id).queryKey, lang],
    queryFn: () => api.report(id, lang),
    staleTime: polling.staleTime,
    refetchInterval: (query) =>
      query.state.data?.status === "pending" || query.state.data?.status === "generating"
        ? 4000
        : polling.refetchInterval(query),
  });
}

export function joinOptions(code: string, lang: Lang) {
  return queryOptions({
    queryKey: ["join", code, lang],
    queryFn: () => api.joinByCode(code, lang),
    ...topicPolling,
  });
}

export function inviteOptions(token: string, lang: Lang) {
  return queryOptions({
    queryKey: ["invite", token, lang],
    queryFn: () => api.inviteInfo(token, lang),
    retry: false,
    ...topicPolling,
  });
}

export const teacherKeysOptions = queryOptions({
  queryKey: ["teacherKeys"],
  queryFn: () => api.listTeacherKeys(),
});

export const keyProvidersOptions = queryOptions({
  queryKey: ["keyProviders"],
  queryFn: () => api.listKeyProviders(),
  staleTime: Infinity,
});

export function keyProviderModelsOptions(provider: string) {
  return queryOptions({
    queryKey: ["keyProviderModels", provider],
    queryFn: () => api.listKeyProviderModels(provider),
    staleTime: Infinity,
  });
}

export function adminKeyProviderModelsOptions(provider: string) {
  return queryOptions({
    queryKey: ["adminKeyProviderModels", provider],
    queryFn: () => api.adminKeyProviderModels(provider),
    staleTime: Infinity,
  });
}

export function adminActionsOptions(filters: AdminActionFilters = {}) {
  return infiniteQueryOptions({
    queryKey: ["admin-actions", filters],
    queryFn: ({ pageParam }) => api.adminActions(filters, pageParam === 0 ? undefined : pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
}

export const adminUsersOptions = queryOptions({
  queryKey: ["admin-users"],
  queryFn: () => api.listAdminUsers(),
});

export const adminOverviewOptions = queryOptions({
  queryKey: ["admin-overview"],
  queryFn: () => api.adminOverview(),
});

export const adminFeedbackOptions = infiniteQueryOptions({
  queryKey: ["admin-feedback"],
  queryFn: ({ pageParam }) => api.adminFeedback(pageParam || undefined),
  initialPageParam: "",
  getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
});

export const adminSystemTopicsOptions = queryOptions({
  queryKey: ["admin-system-topics"],
  queryFn: () => api.listAdminSystemTopics(),
  refetchInterval: ({ state }) =>
    !state.error && state.data?.some((topic) => Object.values(topic.translationStatuses).includes("pending"))
      ? TRANSLATION_REFRESH_MS
      : false,
});

export const adminKeysOptions = queryOptions({
  queryKey: ["admin-keys"],
  queryFn: () => api.listAdminKeys(),
});

export const adminTeacherKeysOptions = queryOptions({
  queryKey: ["admin-teacher-keys"],
  queryFn: () => api.adminTeacherKeys(),
});

export const adminPlatformChainOptions = queryOptions({
  queryKey: ["admin-platform-chain"],
  queryFn: () => api.adminPlatformChain(),
  staleTime: Infinity,
});

export const authProvidersOptions = queryOptions({
  queryKey: ["authProviders"],
  queryFn: () => api.authProviders(),
  staleTime: Infinity,
});

export const identitiesOptions = queryOptions({
  queryKey: ["identities"],
  queryFn: () => api.identities(),
});

export const notificationsOptions = queryOptions({
  queryKey: ["notifications"],
  queryFn: () => api.notifications(),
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
  queryFn: () => api.devAccounts(),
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
    queryFn: ({ pageParam }) => api.classroom.announcements(id, pageParam || undefined),
  });
}

export function classroomPostsOptions(id: string) {
  return infiniteQueryOptions({
    ...classroomPage,
    queryKey: ["classroom", id, "posts"],
    queryFn: ({ pageParam }) => api.classroom.posts(id, pageParam || undefined),
  });
}

export function classroomRepliesOptions(id: string, postId: string) {
  return infiniteQueryOptions({
    ...classroomPage,
    queryKey: [...classroomPostsOptions(id).queryKey, postId],
    queryFn: ({ pageParam }) => api.classroom.replies(id, postId, pageParam || undefined),
  });
}

export function classroomMembersOptions(id: string) {
  return infiniteQueryOptions({
    ...classroomPage,
    queryKey: ["classroom", id, "members"],
    queryFn: ({ pageParam }) => api.classroom.members(id, pageParam || undefined),
  });
}

export function classroomActivitiesScopeOptions(id: string) {
  return queryOptions({ queryKey: ["classroom", id, "activities"] });
}

export function classroomActivitiesOptions(id: string, lang: Lang) {
  return infiniteQueryOptions({
    ...classroomPage,
    queryKey: [...classroomActivitiesScopeOptions(id).queryKey, lang],
    queryFn: ({ pageParam }: { pageParam: string }) => api.classroom.activities(id, lang, pageParam || undefined),
    ...topicPagesPolling,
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
        const page = await api.classroom.calendar(id, { from, to, cursor }, signal);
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
    queryFn: ({ pageParam }) => api.classroom.invites(id, pageParam || undefined),
  });
}

export function scopedInviteOptions(token: string, lang: Lang) {
  return queryOptions({
    queryKey: ["scopedInvite", token, lang],
    queryFn: () => api.classroom.previewInvite(token, lang),
    retry: false,
    ...topicPolling,
  });
}

export function myReportsOptions(userId: string, lang: Lang) {
  return infiniteQueryOptions({
    ...classroomPage,
    queryKey: ["myReports", userId, lang],
    queryFn: ({ pageParam }: { pageParam: string }) => api.classroom.myReports(lang, pageParam || undefined),
    ...topicPagesPolling,
  });
}

export function usageSeriesOptions(query: UsageSeriesQuery) {
  return queryOptions({
    queryKey: ["usage-series", query],
    queryFn: () => api.usageSeries(query),
  });
}

export function usageBreakdownOptions(query: UsageBreakdownQuery) {
  return queryOptions({
    queryKey: ["usage-breakdown", query],
    queryFn: () => api.usageBreakdown(query),
  });
}

export function usageTotalsOptions(query: UsageTotalsQuery) {
  return queryOptions({
    queryKey: ["usage-totals", query],
    queryFn: () => api.usageTotals(query),
  });
}

export function usageDetailOptions(query: UsageDetailQuery) {
  return infiniteQueryOptions({
    queryKey: ["usage-detail", query],
    queryFn: ({ pageParam }) => api.usageDetail({ ...query, cursor: pageParam }),
    initialPageParam: "",
    getNextPageParam: (last) => last.nextCursor,
  });
}

export function adminUsageSeriesOptions(query: AdminUsageSeriesQuery) {
  return queryOptions({
    queryKey: ["admin-usage-series", query],
    queryFn: () => api.adminUsageSeries(query),
  });
}

export function adminUsageBreakdownOptions(query: AdminUsageBreakdownQuery) {
  return queryOptions({
    queryKey: ["admin-usage-breakdown", query],
    queryFn: () => api.adminUsageBreakdown(query),
  });
}

export function adminUsageTotalsOptions(query: AdminUsageTotalsQuery) {
  return queryOptions({
    queryKey: ["admin-usage-totals", query],
    queryFn: () => api.adminUsageTotals(query),
  });
}

export function adminUsageDetailOptions(query: AdminUsageDetailQuery) {
  return infiniteQueryOptions({
    queryKey: ["admin-usage-detail", query],
    queryFn: ({ pageParam }) => api.adminUsageDetail({ ...query, cursor: pageParam }),
    initialPageParam: "",
    getNextPageParam: (last) => last.nextCursor,
  });
}
