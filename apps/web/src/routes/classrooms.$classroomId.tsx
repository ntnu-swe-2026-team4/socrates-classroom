import { Activity, useCallback, useId, useState } from "react";
import type { ClassroomSummary, Lang, Topic } from "@socrates/contract";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  ChartNoAxesColumn,
  Copy,
  ChevronRight,
  Megaphone,
  MessageSquare,
  PenLine,
  QrCode,
  SquareActivity,
  Users,
} from "lucide-react";
import { client } from "@/api";
import { subscribeToClassroom } from "@/api/classroom-events";
import { meOf } from "@/api/me";
import {
  backgroundTasksScopeOptions,
  classroomActivitiesOptions,
  classroomsOptions,
  classroomsScopeOptions,
} from "@/api/queries";
import { ActivityIdleTimeoutSettings } from "@/components/ActivityIdleTimeout";
import { ClassroomCalendar } from "@/components/ClassroomCalendar";
import { ClassroomFeed, EmptyPanel, LoadMore, PanelState } from "@/components/ClassroomCommunity";
import { ClassroomPeople } from "@/components/ClassroomPeople";
import { JoinCodeModal } from "@/components/JoinCodeModal";
import {
  AddTopic,
  CopyTopic,
  CopyTopicPicker,
  StartActivity,
  TopicLanguageSelect,
  useClassroomTopics,
} from "@/components/ClassroomTopics";
import { TopicEditorDialog } from "@/components/TopicEditor";
import { TopicTranslationNotice } from "@/components/TopicTranslationNotice";
import {
  Button,
  Card,
  ConfirmDialog,
  PageShell,
  ProgressBar,
  SectionTitle,
  Spinner,
  buttonStyles,
  cn,
} from "@/components/ui";
import { apiLangOf, localeOfLang, useFormatDate, useI18n, useT } from "@/i18n";
import { takeClassroomInvite } from "@/lib/classroomInvite";

const channels = {
  activity: { label: "room_tab_activity", icon: SquareActivity },
  topics: { label: "room_tab_topics", icon: BookOpen },
  announcements: { label: "room_tab_announcements", icon: Megaphone },
  board: { label: "room_tab_board", icon: MessageSquare },
  calendar: { label: "room_tab_calendar", icon: CalendarDays },
  members: { label: "room_tab_members", icon: Users },
} as const;

type Tab = keyof typeof channels;

const TAB_KEYS = ["activity", "topics", "announcements", "board", "calendar", "members"] as const;

function isTab(value: string): value is Tab {
  return TAB_KEYS.some((key) => key === value);
}

const tabs = TAB_KEYS;

export const Route = createFileRoute("/classrooms/$classroomId")({
  validateSearch: (search: Record<string, unknown>): { tab?: Tab } => ({
    tab: typeof search.tab === "string" && isTab(search.tab) ? search.tab : undefined,
  }),
  beforeLoad: async ({ context, location, preload }) => {
    const me = await meOf(context.queryClient);
    if (!me) throw redirect({ to: "/login", search: { next: location.href }, replace: true });
    const invite = preload ? undefined : takeClassroomInvite();
    if (invite) throw redirect({ href: invite, replace: true });
    return { viewerId: me.id };
  },
  component: ClassroomPage,
});

function ClassroomPage() {
  const { t, locale } = useI18n();
  const { classroomId } = Route.useParams();
  const { viewerId } = Route.useRouteContext();
  const { tab = "activity" } = Route.useSearch();
  const classrooms = useQuery(classroomsOptions(apiLangOf(locale)));
  const room = classrooms.data?.find((entry) => entry.id === classroomId);

  if (classrooms.isPending || classrooms.isError) {
    return (
      <PageShell>
        <PanelState pending={classrooms.isPending} error={classrooms.isError} retry={() => void classrooms.refetch()} />
      </PageShell>
    );
  }
  if (!room) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-stack px-gutter text-center">
        <p className="text-[15px] text-ink-soft">{t("classroom_missing")}</p>
        <Link to="/classrooms" className={buttonStyles({ variant: "outline" })}>
          {t("classroom_back")}
        </Link>
      </div>
    );
  }
  return <ClassroomView key={room.id} room={room} rooms={classrooms.data} viewerId={viewerId} tab={tab} />;
}

function ClassroomView({
  room,
  rooms,
  viewerId,
  tab,
}: {
  room: ClassroomSummary;
  rooms: ClassroomSummary[];
  viewerId: string;
  tab: Tab;
}) {
  const t = useT();
  const navigate = useNavigate();
  const client = useQueryClient();
  const teacher = room.role === "teacher";
  const [scheduledTopic, setScheduledTopic] = useState<Topic | null>(null);
  const [skippedSetup, setSkippedSetup] = useState(false);
  const history = useHistoryForRoom(room, tab === "activity");
  const checkEmpty = tab === "activity" && teacher && room.currentActivities.length === 0 && !skippedSetup;
  const topics = useClassroomTopics(checkEmpty ? room.id : null);
  const connect = useCallback(
    (node: HTMLDivElement | null) => {
      if (node) return subscribeToClassroom(client, room.id);
    },
    [client, room.id],
  );
  const ChannelIcon = channels[tab].icon;

  const back = (
    <Link
      to="/classrooms"
      activeOptions={{ exact: true }}
      className="touch-target inline-flex w-fit items-center gap-inline rounded-sm text-sm text-ink-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-ember"
    >
      <ArrowLeft className="size-4" aria-hidden />
      {t("nav_classrooms")}
    </Link>
  );
  if (
    checkEmpty &&
    topics.isSuccess &&
    history.isSuccess &&
    topics.data.length === 0 &&
    history.data.pages.every((page) => page.items.length === 0)
  ) {
    return (
      <PageShell ref={connect} className="max-w-2xl">
        {back}
        <h1 className="break-words font-serif text-xl text-ink-soft">{room.name}</h1>
        <FirstTopic classroomId={room.id} onSkip={() => setSkippedSetup(true)} />
        <div className="flex flex-wrap items-center justify-between gap-inline border-t border-line pt-stack">
          <Link
            to="/classrooms/$classroomId"
            params={{ classroomId: room.id }}
            search={{ tab: "members" }}
            className={buttonStyles({ variant: "ghost", size: "sm" })}
          >
            <Users className="size-4" aria-hidden />
            {t("room_tab_members")}
          </Link>
          {room.code && room.url && <HeaderInviteCode code={room.code} url={room.url} />}
        </div>
      </PageShell>
    );
  }
  return (
    <PageShell ref={connect}>
      {back}
      <header className="min-w-0 border-y border-line py-card">
        <div className="flex flex-wrap items-start justify-between gap-stack">
          <div className="min-w-0 flex-[1_1_18rem]">
            <h1
              ref={skippedSetup ? focusStep : undefined}
              tabIndex={skippedSetup ? -1 : undefined}
              className="break-words font-serif text-3xl leading-tight text-ink sm:text-4xl"
            >
              {room.name}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-soft">
              <p>{teacher ? t("classroom_you_teach") : t("classroom_teacher_is", { name: room.teacherName })}</p>
              <p className="flex items-center gap-1.5">
                <Users className="size-4" aria-hidden />
                {t("classroom_members", { n: room.memberCount })}
              </p>
            </div>
          </div>
          {teacher && room.code && room.url && <HeaderInviteCode code={room.code} url={room.url} />}
        </div>
      </header>
      <div className="grid min-w-0 grid-cols-1 items-start gap-section md:grid-cols-[12rem_minmax(0,1fr)]">
        <aside className="min-w-0 rounded-xl border border-line bg-card p-2 md:sticky md:top-6">
          {rooms.length > 1 && (
            <div className="-mx-2 -mt-2 mb-2 rounded-t-xl border-b border-line bg-ht-accent">
              <select
                aria-label={t("classroom_pick_class")}
                value={room.id}
                onChange={(event) =>
                  void navigate({
                    to: "/classrooms/$classroomId",
                    params: { classroomId: event.target.value },
                    search: {},
                  })
                }
                className="h-12 w-full truncate rounded-t-xl bg-transparent px-3.5 text-sm font-medium text-ht-on-accent outline-none [color-scheme:light] hover:bg-black/10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ember/60"
              >
                {rooms.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <nav aria-label={t("room_tabs")} className="grid grid-cols-2 gap-1 sm:grid-cols-3 md:grid-cols-1">
            {tabs.map((entry) => {
              const channel = channels[entry];
              const Icon = channel.icon;
              return (
                <Link
                  key={entry}
                  to="/classrooms/$classroomId"
                  params={{ classroomId: room.id }}
                  search={entry === "activity" ? {} : { tab: entry }}
                  activeOptions={{ exact: true, includeSearch: true }}
                  className={cn(
                    "touch-target flex min-w-0 items-center gap-inline rounded-lg border-l-2 px-2.5 py-2.5 text-sm leading-tight outline-none focus-visible:ring-2 focus-visible:ring-ember/60",
                    tab === entry
                      ? "border-ember bg-paper-deep font-semibold text-ink"
                      : "border-transparent text-ink-soft hover:bg-paper-deep hover:text-ink",
                  )}
                >
                  <Icon className="size-4 shrink-0" aria-hidden />
                  <span className="min-w-0 break-words">
                    {t(channel.label)}{" "}
                    {entry === "announcements" && room.unreadAnnouncementId && (
                      <span className="ms-1.5 inline-block rounded-full bg-paper-deep px-1.5 py-0.5 text-xs font-semibold text-ember-deep">
                        {t("room_announce_badge")}
                      </span>
                    )}
                  </span>
                </Link>
              );
            })}
          </nav>
        </aside>
        <div className="min-w-0">
          <h2 className="mb-stack flex items-center gap-inline border-b border-line pb-3 font-serif text-xl text-ink">
            <ChannelIcon className="size-5 shrink-0 text-ember" aria-hidden />
            {t(channels[tab].label)}
          </h2>
          {tab === "activity" && (
            <div className="space-y-section">
              <CurrentTopic room={room} />
              <ActivityHistory room={room} history={history} />
              {teacher && <NewActivity room={room} />}
            </div>
          )}
          {tab === "topics" && (
            <Topics
              room={room}
              teacher={teacher}
              onSchedule={(topic) => {
                setScheduledTopic(topic);
                void navigate({
                  to: "/classrooms/$classroomId",
                  params: { classroomId: room.id },
                  search: { tab: "calendar" },
                });
              }}
            />
          )}
          {tab === "announcements" && (
            <ClassroomFeed
              key={tab}
              id={room.id}
              viewerId={viewerId}
              teacher={teacher}
              kind="announcements"
              unreadId={room.unreadAnnouncementId}
            />
          )}
          {tab === "board" && (
            <ClassroomFeed key={tab} id={room.id} viewerId={viewerId} teacher={teacher} kind="posts" />
          )}
          {tab === "calendar" && (
            <ClassroomCalendar
              id={room.id}
              teacher={teacher}
              scheduledTopic={teacher ? scheduledTopic : null}
              onScheduleClosed={() => setScheduledTopic(null)}
            />
          )}
          {tab === "members" && (
            <ClassroomPeople
              id={room.id}
              viewerId={viewerId}
              teacher={teacher}
              code={room.code}
              url={room.url}
              hasLiveActivity={room.currentActivities.some((activity) => activity.mode === "live")}
              onLeave={() => void navigate({ to: "/classrooms" })}
            />
          )}
        </div>
      </div>
    </PageShell>
  );
}

function HeaderInviteCode({ code, url }: { code: string; url: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [projecting, setProjecting] = useState(false);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setCopyFailed(false);
    } catch {
      setCopied(false);
      setCopyFailed(true);
    }
  }

  return (
    <>
      <div className="flex max-w-full flex-wrap items-center gap-inline rounded-xl border border-line bg-card px-3 py-2">
        <div className="flex items-baseline gap-inline pr-1">
          <span className="text-xs text-ink-soft">{t("classroom_code_label")}</span>
          <button
            type="button"
            onClick={() => setProjecting(true)}
            aria-haspopup="dialog"
            className="cursor-pointer font-mono text-base font-semibold tracking-[0.2em] text-ink underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
          >
            {code}
          </button>
        </div>
        <Button variant="outline" size="sm" onClick={() => void copyCode()}>
          <Copy className="size-3.5" aria-hidden />
          {copied ? t("setup_copied") : t("classroom_code_copy")}
        </Button>
        <Button variant="outline" size="sm" aria-haspopup="dialog" onClick={() => setProjecting(true)}>
          <QrCode className="size-3.5" aria-hidden />
          {t("classroom_code_project")}
        </Button>
        {copyFailed && (
          <p role="alert" className="w-full text-xs text-flag">
            {t("classroom_code_copy_failed")}
          </p>
        )}
      </div>
      {projecting && (
        <JoinCodeModal
          onClose={() => setProjecting(false)}
          label={t("classroom_code_title")}
          title={t("classroom_code_title")}
          code={code}
          url={url}
          hint={t("classroom_code_hint")}
        />
      )}
    </>
  );
}

function useHistoryForRoom(room: ClassroomSummary, enabled: boolean) {
  const { locale } = useI18n();
  return useInfiniteQuery({ ...classroomActivitiesOptions(room.id, apiLangOf(locale)), enabled });
}

function ActivityHistory({ room, history }: { room: ClassroomSummary; history: ReturnType<typeof useHistoryForRoom> }) {
  const t = useT();
  const formatDate = useFormatDate();
  const teacher = room.role === "teacher";
  const activeIds = new Set(room.currentActivities.map((activity) => activity.activityId));
  const activities =
    history.data?.pages
      .flatMap((page) => page.items)
      .filter((activity) => (teacher || activity.mode === "live") && !activeIds.has(activity.id)) ?? [];
  return (
    <section className="space-y-stack">
      <SectionTitle>{t("room_activity_history")}</SectionTitle>
      <PanelState pending={history.isPending} error={history.isError} retry={() => void history.refetch()} />
      {history.isSuccess && !activities.length && <EmptyPanel>{t("room_activity_empty")}</EmptyPanel>}
      {activities.length > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-paper">
          {activities.map((activity) => (
            <li key={activity.id} className="flex min-w-0 flex-wrap items-center justify-between gap-stack p-card">
              <div className="min-w-0 flex-1 basis-48">
                <p className="break-words font-serif text-base text-ink">{activity.topicTitle}</p>
                <TopicTranslationNotice status={activity.translationStatus} />
                <div className="mt-1 flex flex-wrap gap-x-2 text-xs text-ink-soft">
                  <time dateTime={activity.createdAt}>{formatDate(activity.createdAt)}</time>
                  {activity.mode === "test" && <span>{t("room_activity_test")}</span>}
                  <span>{t(activity.finishedAt ? "classroom_finished" : "classroom_running")}</span>
                </div>
                {!history.isError && activity.finishedAt && activity.reportProgress !== undefined && (
                  <div className="mt-3 space-y-2">
                    <p role="status" className="text-sm text-ink-soft">
                      {t("report_generating")}
                    </p>
                    <ProgressBar
                      value={activity.reportProgress}
                      label={t("report_progress", { n: activity.reportProgress })}
                    />
                  </div>
                )}
              </div>
              {activity.finishedAt ? (
                <div className="flex flex-wrap gap-inline">
                  {!teacher && (
                    <Link
                      to="/dialogue"
                      search={{ activityId: activity.id }}
                      className={buttonStyles({ variant: "outline", size: "sm" })}
                    >
                      {t("classroom_review_dialogue")}
                    </Link>
                  )}
                  <Link
                    to="/report/$id"
                    params={{ id: activity.id }}
                    className={buttonStyles({ variant: "outline", size: "sm" })}
                  >
                    {t("classroom_view_report")}
                  </Link>
                </div>
              ) : teacher ? (
                <Link
                  to="/t/live/$id"
                  params={{ id: activity.id }}
                  className={buttonStyles({ variant: "outline", size: "sm" })}
                >
                  {t("nav_live")}
                </Link>
              ) : (
                <Link
                  to="/dialogue"
                  search={{ activityId: activity.id }}
                  className={buttonStyles({ variant: "outline", size: "sm" })}
                >
                  {t("classroom_enter")}
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
      {history.hasNextPage && (
        <LoadMore pending={history.isFetchingNextPage} onClick={() => void history.fetchNextPage()} />
      )}
    </section>
  );
}

function CurrentTopic({ room }: { room: ClassroomSummary }) {
  const t = useT();
  const navigate = useNavigate();
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const teacher = room.role === "teacher";
  const activities = room.currentActivities;
  const finish = useMutation({
    mutationFn: (id: string) => client.activity.finish({ id }),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: classroomsScopeOptions.queryKey }),
        queryClient.invalidateQueries({ queryKey: backgroundTasksScopeOptions.queryKey }),
      ]),
  });

  async function finishAndReport(id: string) {
    if (finish.isPending) return;
    setConfirmingId(null);
    try {
      await finish.mutateAsync(id);
    } catch {
      return;
    }
    await navigate({ to: "/report/$id", params: { id } });
  }

  return (
    <section>
      <SectionTitle>{t("classroom_current")}</SectionTitle>
      {activities.length === 0 ? (
        <Card>
          <p className="text-sm text-ink-faint">{t("classroom_no_topic")}</p>
        </Card>
      ) : (
        <div className="space-y-stack">
          {activities.map((activity) => (
            <Card key={activity.activityId}>
              {activity.mode === "test" && (
                <p className="mb-1 text-[12.5px] font-medium text-ember">{t("live_test_badge")}</p>
              )}
              <h3 className="font-serif text-2xl leading-snug">{activity.topicTitle}</h3>
              <p className="mt-stack border-l-2 border-ember-deep pl-4 font-serif text-[15px] leading-8 text-ink-soft">
                {activity.topicStatement}
              </p>
              <TopicTranslationNotice status={activity.translationStatus} />
              {teacher && (
                <div className="mt-card border-t border-line pt-card">
                  <p className="text-xs text-ink-soft">
                    {t("activity_idle_timeout_current", { minutes: activity.idleTimeoutMinutes })}
                  </p>
                  <div className="mt-stack">
                    <ActivityIdleTimeoutSettings
                      activityId={activity.activityId}
                      current={activity.idleTimeoutMinutes}
                    />
                  </div>
                </div>
              )}
              <div className="mt-stack flex flex-wrap gap-inline">
                {teacher ? (
                  <>
                    <Button onClick={() => void navigate({ to: "/t/live/$id", params: { id: activity.activityId } })}>
                      <SquareActivity className="size-4" />
                      {t("nav_live")}
                    </Button>
                    <Button
                      variant="danger"
                      onClick={() => setConfirmingId(activity.activityId)}
                      disabled={finish.isPending}
                    >
                      {finish.isPending ? <Spinner /> : <ChartNoAxesColumn className="size-4" />}
                      {t("live_finish")}
                    </Button>
                  </>
                ) : (
                  <Button
                    onClick={() =>
                      void navigate({
                        to: "/dialogue",
                        search: { activityId: activity.activityId },
                      })
                    }
                  >
                    <MessageSquare className="size-4" />
                    {t("classroom_enter")}
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
      {finish.isError && (
        <p role="alert" className="mt-stack text-[13px] text-flag">
          {t("common_error")}
        </p>
      )}
      <ConfirmDialog
        open={confirmingId !== null}
        title={t("live_finish_title")}
        body={t("live_finish_body")}
        confirmLabel={t("live_finish")}
        cancelLabel={t("common_cancel")}
        danger
        onConfirm={() => {
          if (confirmingId) void finishAndReport(confirmingId);
        }}
        onCancel={() => setConfirmingId(null)}
      />
    </section>
  );
}

type TopicsProps = {
  room: ClassroomSummary;
  onSchedule: (topic: Topic) => void;
  teacher: boolean;
};

const firstTopicOptions = [
  { action: "add", icon: PenLine, label: "classroom_add_topic", hint: "first_topic_add" },
  { action: "copy", icon: Copy, label: "classroom_copy_from", hint: "first_topic_copy" },
] as const;

type FirstTopicAction = (typeof firstTopicOptions)[number]["action"];

function focusStep(node: HTMLElement | null) {
  node?.focus();
}

function FirstTopic({ classroomId, onSkip }: { classroomId: string; onSkip: () => void }) {
  const t = useT();
  const stepId = useId();
  const [step, setStep] = useState<
    { kind: "choose"; previous?: FirstTopicAction } | { kind: "edit"; action: FirstTopicAction }
  >({ kind: "choose" });
  return (
    <section className="py-stack">
      <p id={stepId} className="mb-inline text-sm font-medium text-ember">
        {t("first_topic_step", { n: step.kind === "choose" ? 1 : 2 })}
      </p>
      {step.kind === "choose" ? (
        <>
          <h2 aria-describedby={stepId} className="mb-section font-serif text-2xl text-ink">
            {t("first_topic_title")}
          </h2>
          <div className="grid gap-stack">
            {firstTopicOptions.map(({ action, icon: Icon, label, hint }) => (
              <button
                key={action}
                type="button"
                ref={step.previous === action ? focusStep : undefined}
                aria-describedby={stepId}
                onClick={() => setStep({ kind: "edit", action })}
                className="flex cursor-pointer items-center gap-stack rounded-xl border border-line bg-card p-card text-left hover:border-ember focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
              >
                <Icon className="size-5 shrink-0 text-ember" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-ink">{t(label)}</span>
                  <span className="mt-1 block text-sm leading-relaxed text-ink-soft">{t(hint)}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-ink-soft" aria-hidden />
              </button>
            ))}
          </div>
          <Button variant="ghost" className="mt-stack whitespace-normal" onClick={onSkip}>
            {t("first_topic_skip")}
          </Button>
        </>
      ) : (
        <>
          <div className="mb-stack flex flex-wrap items-center justify-between gap-inline">
            <h2 tabIndex={-1} ref={focusStep} aria-describedby={stepId} className="font-serif text-2xl text-ink">
              {t(step.action === "add" ? "classroom_add_topic" : "classroom_copy_from")}
            </h2>
            <Button variant="ghost" onClick={() => setStep({ kind: "choose", previous: step.action })}>
              <ArrowLeft className="size-4" aria-hidden />
              {t("common_back")}
            </Button>
          </div>
          {step.action === "copy" && (
            <Card className="p-card">
              <CopyTopicPicker classroomId={classroomId} />
            </Card>
          )}
        </>
      )}
      <Activity mode={step.kind === "edit" && step.action === "add" ? "visible" : "hidden"}>
        <Card className="p-card">
          <AddTopic classroomId={classroomId} />
        </Card>
      </Activity>
    </section>
  );
}

function TopicPreview({ room, onSchedule, teacher }: TopicsProps) {
  const { t, locale } = useI18n();
  const [lang, setLang] = useState<Lang>(apiLangOf(locale));
  const [editing, setEditing] = useState<Topic | null>(null);
  const [saved, setSaved] = useState(false);
  const topics = useClassroomTopics(room.id, lang);
  return (
    <div className="space-y-stack">
      <div className="max-w-48">
        <TopicLanguageSelect label={t("classroom_preview_language")} lang={lang} onChange={setLang} />
      </div>
      <p role="status" className={saved ? "text-[13px] text-moss" : "sr-only"}>
        {saved ? t("topic_edit_saved") : ""}
      </p>
      <PanelState pending={topics.isPending} error={topics.isError} retry={() => void topics.refetch()} />
      {topics.data?.length === 0 && <p className="text-[13px] text-ink-faint">{t("classroom_no_topics")}</p>}
      <ul className="flex flex-col gap-1">
        {topics.data?.map((topic) => (
          <li key={topic.id} className="rounded-xl bg-paper-deep p-3">
            <div
              className="break-words"
              lang={localeOfLang(topic.translationStatus === "ready" ? lang : (topic.sourceLang ?? lang))}
            >
              <b className="block font-serif text-[15px] font-medium text-ink">{topic.title}</b>
              <span className="mt-0.5 block text-[13px] leading-relaxed text-ink-soft">{topic.statement}</span>
            </div>
            {topic.translationStatus === "ready" ? (
              <span className="mt-1 block text-xs text-moss">
                {t(topic.sourceLang === lang ? "topic_translation_original" : "topic_translation_ready")}
              </span>
            ) : (
              <TopicTranslationNotice status={topic.translationStatus} />
            )}
            {teacher && (
              <div className="mt-2 flex flex-wrap gap-inline">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSaved(false);
                    onSchedule(topic);
                  }}
                >
                  {t("calendar_schedule_discussion")}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  aria-label={t("topic_edit_label", { title: topic.title })}
                  onClick={() => {
                    setSaved(false);
                    setEditing(topic);
                  }}
                >
                  {t("topic_edit_action")}
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {editing && (
        <TopicEditorDialog
          topic={editing}
          classroomId={room.id}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            setSaved(true);
          }}
        />
      )}
    </div>
  );
}

function Topics({ room, onSchedule, teacher }: TopicsProps) {
  const { t, locale } = useI18n();
  return (
    <section>
      <SectionTitle>{t("classroom_topics")}</SectionTitle>
      <Card>
        <TopicPreview key={locale} room={room} onSchedule={onSchedule} teacher={teacher} />
        {teacher && (
          <>
            <div className="mt-section border-t border-line pt-5">
              <p className="mb-3 text-[13px] text-ink-soft">{t("classroom_add_topic")}</p>
              <AddTopic classroomId={room.id} />
            </div>
            <CopyTopic classroomId={room.id} />
          </>
        )}
      </Card>
    </section>
  );
}

function NewActivity({ room }: { room: ClassroomSummary }) {
  const t = useT();
  return (
    <section>
      <SectionTitle>{t("classroom_new_topic")}</SectionTitle>
      <StartActivity classroomId={room.id} allowTest />
    </section>
  );
}
