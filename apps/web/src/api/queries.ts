import type {
  AdminUsageBreakdownQuery,
  AdminUsageDetailQuery,
  AdminUsageSeriesQuery,
  AdminUsageTotalsQuery,
  CalendarEvent,
  Lang,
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

export function classroomsOptions(lang: Lang) {
  return queryOptions({
    queryKey: [...classroomsScopeOptions.queryKey, lang],
    queryFn: () => api.listClassrooms(lang),
  });
}

const TRANSLATION_REFRESH_MS = 15_000;

function translationRefresh(topic?: Topic | null) {
  return topic?.translationStatus === "pending" ? TRANSLATION_REFRESH_MS : false;
}

function topicListRefresh(topics?: Topic[]) {
  return topics?.some((topic) => topic.translationStatus === "pending") ? TRANSLATION_REFRESH_MS : false;
}

export const topicsScopeOptions = queryOptions({ queryKey: ["topics"] });

export function topicsOptions(lang: Lang) {
  return queryOptions({
    queryKey: [...topicsScopeOptions.queryKey, lang],
    queryFn: () => api.listTopics(lang),
    refetchInterval: ({ state }) => !state.error && topicListRefresh(state.data),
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
    refetchInterval: ({ state }) => !state.error && topicListRefresh(state.data),
  });
}

export function activityOptions(activityId: string, lang: Lang, participantId?: string) {
  return queryOptions({
    queryKey: ["activity", activityId, participantId ?? null, lang],
    queryFn: () => api.activityInfo(activityId, participantId, lang),
    staleTime: ({ state }) => (state.data?.topic.translationStatus === "ready" ? Infinity : 30_000),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export function teacherActivityOptions(activityId: string, lang: Lang) {
  return queryOptions({
    queryKey: ["activity", activityId, "teacher", lang],
    queryFn: () => api.activityInfo(activityId, undefined, lang),
    refetchInterval: ({ state }) => !state.error && translationRefresh(state.data?.topic),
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

export function reportOptions(id: string) {
  return queryOptions({
    queryKey: ["report", id],
    queryFn: () => api.report(id),
    refetchInterval: ({ state }) =>
      state.data?.status === "pending" || state.data?.status === "generating" ? 4000 : false,
  });
}

export function joinOptions(code: string, lang: Lang) {
  return queryOptions({
    queryKey: ["join", code, lang],
    queryFn: () => api.joinByCode(code, lang),
    refetchInterval: ({ state }) => !state.error && translationRefresh(state.data?.topic),
  });
}

export function inviteOptions(token: string, lang: Lang) {
  return queryOptions({
    queryKey: ["invite", token, lang],
    queryFn: () => api.inviteInfo(token, lang),
    retry: false,
    refetchInterval: ({ state }) => !state.error && translationRefresh(state.data?.topic),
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

export function classroomActivitiesOptions(id: string) {
  return infiniteQueryOptions({
    ...classroomPage,
    queryKey: ["classroom", id, "activities"],
    queryFn: ({ pageParam }) => api.classroom.activities(id, pageParam || undefined),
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
    refetchInterval: ({ state }) => !state.error && translationRefresh(state.data?.topic),
  });
}

export function myReportsOptions(userId: string) {
  return infiniteQueryOptions({
    ...classroomPage,
    queryKey: ["myReports", userId],
    queryFn: ({ pageParam }) => api.classroom.myReports(pageParam || undefined),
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

export function classroomMuteTargetsOptions(id: string) {
  return queryOptions({
    queryKey: ["classroom", id, "mute-targets"],
    queryFn: () => api.classroom.muteTargets(id),
    refetchInterval: 5_000,
  });
}

export function activityMuteOptions(id: string, userId: string | null) {
  return queryOptions({
    queryKey: ["activity", id, "self-mute", userId],
    queryFn: ({ signal }) => api.classroom.selfMute(id, signal),
    enabled: Boolean(id && userId),
    refetchInterval: ({ state }) => {
      const expiry = state.data?.expiresAt;
      const remaining = expiry ? Date.parse(expiry) - Date.now() : 0;
      return remaining > 0 ? Math.min(remaining, 5_000) : 5_000;
    },
  });
}
