import { activityOptions } from "@/api/queries";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { meQueryOptions } from "@/api/me";
import { meOf } from "@/api/me";
import { readActivityId } from "@/api/local";
import { ChatLayout } from "@/components/ChatLayout";
import { DialogueView, type DialogueNoticeAction } from "@/components/DialogueView";
import { TopicTranslationNotice } from "@/components/TopicTranslationNotice";
import { Card, buttonStyles, Pending } from "@/components/ui";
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
    if (!activityId) throw redirect({ to: me ? "/classrooms" : "/login" });
  },
  component: DialoguePage,
});

function DialoguePage() {
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const me = useQuery(meQueryOptions);
  const { activityId: activityParam, slot, q, term } = Route.useSearch();
  const activityId = activityParam ?? readActivityId() ?? "";
  const activityQuery = useQuery({
    ...activityOptions(activityId, apiLangOf(locale), slot),
    enabled: activityId !== "",
  });
  const activityRefetch = () => void activityQuery.refetch();
  const topic = activityQuery.data?.topic;

  if (me.isPending || activityQuery.isPending) return <Pending page label={t("common_loading")} />;
  const activity = activityQuery.data;
  if (activity?.status === "finished" && activity.participantId === null) {
    return (
      <ChatLayout>
        <div className="flex min-h-full items-center justify-center p-gutter">
          <Card className="flex w-full max-w-md flex-col items-start gap-stack">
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
  const showGuestClaim = isGuest && me.data?.isAnonymous === true;
  const reportLink: DialogueNoticeAction | undefined =
    activity?.status === "finished" && activityId !== "" && me.data != null
      ? { label: t("dlg_report_link"), to: "/report/$id", params: { id: activityId } }
      : undefined;

  return (
    <ChatLayout>
      {showGuestClaim && (
        <div
          role="status"
          className="flex shrink-0 flex-wrap items-center justify-between gap-inline border-b border-line bg-ember-wash pr-gutter py-2 pl-gutter text-[12.5px] wrap-anywhere text-ink"
        >
          <div className="flex min-w-0 items-center gap-inline">
            <span className="shrink-0 border border-line-strong bg-paper px-2 py-0.5 text-[11px] font-bold tracking-wider text-ink">
              {t("guest_mode_classroom_badge")}
            </span>
            <span className="min-w-0 text-ink-soft">{t("guest_mode_classroom_hint")}</span>
          </div>
          <Link
            to="/settings"
            search={{ section: "account" }}
            className="touch-target inline-flex max-w-full shrink-0 items-center gap-inline border border-line-strong bg-paper px-2.5 py-1 text-[12px] font-semibold text-ink transition-colors hover:bg-ink hover:text-paper"
          >
            {t("guest_trial_login")}
          </Link>
        </div>
      )}
      {topic && topic.translationStatus !== "ready" && (
        <div className="shrink-0 pr-gutter pb-1 pl-gutter">
          <TopicTranslationNotice status={topic.translationStatus} />
        </div>
      )}
      <DialogueView
        backTo="/classrooms"
        key={`${activityId}:${participantId}`}
        threadId={activityId}
        userId={participantId}
        title={topic?.title ?? t("dlg_title")}
        subtitle={isGuest ? t("guest_mode_classroom_badge") : topic?.title ? t("dlg_topic_eyebrow") : t("dlg_title")}
        intro={topic ? { kind: "topic", statement: topic.statement } : undefined}
        prompts={topic?.prompts}
        closedNotice={
          activityQuery.isError
            ? t("common_error")
            : activityQuery.data?.status === "finished"
              ? t("dlg_err_finished")
              : undefined
        }
        closedAction={reportLink}
        autoSend={q}
        onActivityFinished={activityRefetch}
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
