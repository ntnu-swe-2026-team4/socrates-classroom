import type { ActivityRestriction } from "@socrates/contract";
import { ApiError } from "@/api";
import { activityMuteOptions, activityOptions } from "@/api/queries";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { meOf, meQueryOptions } from "@/api/me";
import { readActivityId } from "@/api/local";
import { ChatLayout } from "@/components/ChatLayout";
import { DialogueView } from "@/components/DialogueView";
import { TopicTranslationNotice } from "@/components/TopicTranslationNotice";
import { Button, Card, buttonStyles } from "@/components/ui";
import { apiLangOf, useI18n } from "@/i18n";

export const Route = createFileRoute("/dialogue")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { activityId?: string; slot?: string; q?: string; term?: string } => ({
    activityId: typeof search.activityId === "string" ? search.activityId : undefined,
    slot: typeof search.slot === "string" ? search.slot : undefined,
    q: typeof search.q === "string" ? search.q : undefined,
    term: typeof search.term === "string" ? search.term : undefined,
  }),
  beforeLoad: async ({ search, context }) => {
    const me = await meOf(context.queryClient);
    const activityId = search.activityId ?? readActivityId();
    if (!activityId) throw redirect({ to: me ? "/home" : "/login" });
  },
  component: DialoguePage,
});

function DialoguePage() {
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const me = useQuery(meQueryOptions);
  const { activityId: activityParam, slot, q, term } = Route.useSearch();
  const activityId = activityParam ?? readActivityId() ?? "";
  const activityQuery = useQuery({
    ...activityOptions(activityId, apiLangOf(locale), slot),
    enabled: activityId !== "",
  });
  const activityRefetch = () => void activityQuery.refetch();
  const topic = activityQuery.data?.topic;
  const userId = me.data?.id ?? null;
  const restriction = useQuery(activityMuteOptions(activityId, userId));
  const expiresAt = restriction.data?.expiresAt;
  const restrictionNotice = restriction.data?.banned
    ? t("classroom_banned")
    : expiresAt
      ? t("mute_notice", { time: new Date(expiresAt).toLocaleString(locale) })
      : undefined;
  function onRestricted(value: ActivityRestriction) {
    if (userId && (value.banned || (value.expiresAt && Date.parse(value.expiresAt) > Date.now()))) {
      queryClient.setQueryData(activityMuteOptions(activityId, userId).queryKey, value);
    }
    void restriction.refetch();
  }

  if (me.isPending) return <div className="h-dvh" aria-busy="true" />;
  if (activityQuery.isPending) return <div className="h-dvh" aria-busy="true" />;
  const activity = activityQuery.data;
  if (!activity && activityQuery.error instanceof ApiError && activityQuery.error.code === "classroom_banned") {
    return (
      <ChatLayout>
        <div className="flex min-h-dvh items-center justify-center p-6">
          <Card className="flex w-full max-w-md flex-col items-start gap-4 p-6">
            <p role="status" className="text-sm leading-relaxed text-ink">
              {t("classroom_banned")}
            </p>
            <Button variant="outline" disabled={activityQuery.isFetching} onClick={activityRefetch}>
              {t("dlg_retry")}
            </Button>
          </Card>
        </div>
      </ChatLayout>
    );
  }
  if (activity?.status === "finished" && activity.participantId === null) {
    return (
      <ChatLayout>
        <div className="flex h-full min-h-dvh items-center justify-center p-6">
          <Card className="flex w-full max-w-md flex-col items-start gap-4 p-6">
            <h1 className="font-serif text-xl break-words text-ink">{activity.topic.title}</h1>
            <TopicTranslationNotice status={activity.topic.translationStatus} />
            <p className="text-[14px] leading-relaxed text-ink-soft">{t("dlg_not_participated")}</p>
            <Link
              to="/classrooms/$classroomId"
              params={{ classroomId: activity.classroomId }}
              className={buttonStyles({ variant: "outline", size: "sm" })}
            >
              {t("classroom_back_to_room")}
            </Link>
          </Card>
        </div>
      </ChatLayout>
    );
  }
  const participantId = activity?.participantId ?? "";
  const isGuest = activity?.participantKind === "guest";

  return (
    <ChatLayout>
      {isGuest && (
        <div
          role="status"
          className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-line bg-ember-wash px-4 py-2 pl-14 text-[12.5px] text-ink md:pl-4"
        >
          <div className="flex min-w-0 items-center gap-2">
            <span className="shrink-0 border border-line-strong bg-paper px-2 py-0.5 text-[11px] font-bold tracking-wider text-ink">
              {t("guest_mode_classroom_badge")}
            </span>
            <span className="min-w-0 text-ink-soft">{t("guest_mode_classroom_hint")}</span>
          </div>
        </div>
      )}
      {topic && topic.translationStatus !== "ready" && (
        <div className="shrink-0 px-4 pb-1 pl-14 md:pl-4">
          <TopicTranslationNotice status={topic.translationStatus} />
        </div>
      )}
      <DialogueView
        key={`${activityId}:${participantId}`}
        threadId={activityId}
        userId={participantId}
        title={topic?.title ?? t("dlg_title")}
        subtitle={isGuest ? t("guest_mode_classroom_badge") : topic?.title ? t("dlg_topic_eyebrow") : t("dlg_title")}
        statement={topic?.statement}
        prompts={topic?.prompts}
        closedNotice={
          activityQuery.isError
            ? t("common_error")
            : activityQuery.data?.status === "finished"
              ? t("dlg_err_finished")
              : undefined
        }
        autoSend={q}
        onActivityFinished={activityRefetch}
        restrictionNotice={restrictionNotice}
        onRestricted={onRestricted}
        onAutoSent={() =>
          void navigate({ to: "/dialogue", search: (prev) => ({ ...prev, q: undefined }), replace: true })
        }
        openTerm={term}
        onTermOpened={() =>
          void navigate({ to: "/dialogue", search: (prev) => ({ ...prev, term: undefined }), replace: true })
        }
      />
    </ChatLayout>
  );
}
