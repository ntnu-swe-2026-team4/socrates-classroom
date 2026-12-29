import { useCallback, useId, useState, type ReactNode } from "react";
import type { ClassroomSummary } from "@socrates/contract";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import {
  Archive,
  ArrowLeft,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Link2,
  Megaphone,
  MessageSquare,
  Plus,
} from "lucide-react";
import { client } from "@/api";
import { apiErrorMessage } from "@/api/errors";
import { subscribeToClassroom } from "@/api/classroom-events";
import { meOf } from "@/api/me";
import { classroomActivitiesOptions, classroomsOptions, classroomsScopeOptions } from "@/api/queries";
import { ClassroomCalendar } from "@/components/ClassroomCalendar";
import { ClassroomFeed, EmptyPanel, LoadMore, PanelState } from "@/components/ClassroomCommunity";
import { ClassroomActivityInvites, ClassroomManageInvite, ClassroomPeople } from "@/components/ClassroomPeople";
import { AddTopic, CopyTopic, TopicManagementList } from "@/components/ClassroomTopics";
import { TopicTranslationNotice } from "@/components/TopicTranslationNotice";
import { Button, Card, ConfirmDialog, buttonStyles, cn } from "@/components/ui";
import { apiLangOf, type MessageKey, useFormatDate, useI18n, useT } from "@/i18n";
import { takeClassroomInvite } from "@/lib/classroomInvite";

type PrimaryTab = "general" | "members" | "manage";
type SubView = "announcements" | "board" | "calendar" | "activity-invites";
type Tab = PrimaryTab | SubView;
type ManageSection = "invite" | "topics";

const TAB_KEYS: readonly Tab[] = [
  "general",
  "members",
  "manage",
  "announcements",
  "board",
  "calendar",
  "activity-invites",
];

function isTab(value: string): value is Tab {
  return TAB_KEYS.some((key) => key === value);
}

function isSection(value: string): value is ManageSection {
  return value === "invite" || value === "topics";
}

function isSubView(tab: Tab): tab is SubView {
  return tab === "announcements" || tab === "board" || tab === "calendar" || tab === "activity-invites";
}

const SUB_VIEW_META: Record<SubView, { label: MessageKey; icon: typeof Megaphone }> = {
  announcements: { label: "room_tab_announcements", icon: Megaphone },
  board: { label: "room_tab_board", icon: MessageSquare },
  calendar: { label: "room_tab_calendar", icon: CalendarDays },
  "activity-invites": { label: "room_invite_to_activities", icon: Link2 },
};

const GENERAL_LINKS: readonly {
  tab: "announcements" | "board" | "calendar";
  label: MessageKey;
  icon: typeof Megaphone;
}[] = [
  { tab: "announcements", label: "room_tab_announcements", icon: Megaphone },
  { tab: "board", label: "room_tab_board", icon: MessageSquare },
  { tab: "calendar", label: "room_tab_calendar", icon: CalendarDays },
];

export const Route = createFileRoute("/classrooms/$classroomId")({
  validateSearch: (search: Record<string, unknown>): { tab?: Tab; section?: ManageSection } => {
    const rawTab = typeof search.tab === "string" ? search.tab : undefined;
    const rawSection = typeof search.section === "string" && isSection(search.section) ? search.section : undefined;
    if (rawTab === "activity") return { tab: "general" };
    if (rawTab === "topics") return { tab: "manage", section: rawSection ?? "topics" };
    return {
      tab: rawTab && isTab(rawTab) ? rawTab : undefined,
      section: rawSection,
    };
  },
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
  const { tab = "general", section } = Route.useSearch();
  const classrooms = useQuery(classroomsOptions(apiLangOf(locale)));
  const room = classrooms.data?.find((entry) => entry.id === classroomId);

  if (classrooms.isPending || classrooms.isError) {
    return (
      <div className="mx-auto max-w-4xl px-6 pt-20 md:pt-8">
        <PanelState pending={classrooms.isPending} error={classrooms.isError} retry={() => void classrooms.refetch()} />
      </div>
    );
  }
  if (!room) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-[15px] text-ink-soft">{t("classroom_missing")}</p>
        <Link to="/classrooms" className={buttonStyles({ variant: "outline" })}>
          {t("classroom_back")}
        </Link>
      </div>
    );
  }
  return (
    <ClassroomView key={room.id} room={room} rooms={classrooms.data} viewerId={viewerId} tab={tab} section={section} />
  );
}

function ClassroomView({
  room,
  rooms,
  viewerId,
  tab,
  section,
}: {
  room: ClassroomSummary;
  rooms: ClassroomSummary[];
  viewerId: string;
  tab: Tab;
  section?: ManageSection;
}) {
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const client = useQueryClient();
  const teacher = room.role === "teacher";
  const connect = useCallback(
    (node: HTMLDivElement | null) => {
      if (node) return subscribeToClassroom(client, room.id);
    },
    [client, room.id],
  );
  const effectiveTab: Tab = !teacher && (tab === "manage" || tab === "activity-invites") ? "general" : tab;

  const scrollToInvite = useCallback(
    (node: HTMLElement | null) => {
      if (node && section === "invite" && typeof node.scrollIntoView === "function") {
        node.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    },
    [section],
  );

  const scrollToTopics = useCallback(
    (node: HTMLElement | null) => {
      if (node && section === "topics" && typeof node.scrollIntoView === "function") {
        node.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    },
    [section],
  );

  if (isSubView(effectiveTab)) {
    const meta = SUB_VIEW_META[effectiveTab];
    const SubIcon = meta.icon;
    const isActivityInvites = effectiveTab === "activity-invites";
    return (
      <div ref={connect} className="mx-auto min-h-full w-full max-w-4xl px-4 pt-18 pb-12 sm:px-6 md:pt-8">
        <Link
          to="/classrooms/$classroomId"
          params={{ classroomId: room.id }}
          search={isActivityInvites ? { tab: "manage", section: "invite" } : {}}
          className="inline-flex items-center gap-1.5 rounded-sm text-sm text-ink-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-ember"
        >
          <ArrowLeft className="size-4" aria-hidden />
          {t(isActivityInvites ? "room_back_to_manage" : "classroom_back_to_room")}
        </Link>
        <h1 className="mt-4 mb-6 flex items-center gap-2.5 border-b border-line pb-4 font-serif text-2xl text-ink sm:text-3xl">
          <SubIcon className="size-5 shrink-0 text-ember" aria-hidden />
          {t(meta.label)}
        </h1>
        {effectiveTab === "announcements" && (
          <ClassroomFeed key={effectiveTab} id={room.id} viewerId={viewerId} teacher={teacher} kind="announcements" />
        )}
        {effectiveTab === "board" && (
          <ClassroomFeed key={effectiveTab} id={room.id} viewerId={viewerId} teacher={teacher} kind="posts" />
        )}
        {effectiveTab === "calendar" && <ClassroomCalendar id={room.id} teacher={teacher} />}
        {effectiveTab === "activity-invites" && teacher && <ClassroomActivityInvites id={room.id} />}
      </div>
    );
  }

  const primaryTabs: readonly { key: PrimaryTab; label: MessageKey }[] = teacher
    ? [
        { key: "general", label: "room_tab_general" },
        { key: "members", label: "room_tab_members" },
        { key: "manage", label: "room_tab_manage" },
      ]
    : [
        { key: "general", label: "room_tab_general" },
        { key: "members", label: "room_tab_members" },
      ];

  return (
    <div ref={connect} className="mx-auto min-h-full w-full max-w-4xl px-4 pt-18 pb-12 sm:px-6 md:pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/classrooms"
          activeOptions={{ exact: true }}
          className="inline-flex items-center gap-1.5 rounded-sm text-sm text-ink-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-ember"
        >
          <ArrowLeft className="size-4" aria-hidden />
          {t("nav_classrooms")}
        </Link>
        {rooms.length > 1 && (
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
            className="h-9 max-w-56 truncate rounded-lg border border-line-strong bg-paper px-3 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-ember/60"
          >
            {rooms.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name}
              </option>
            ))}
          </select>
        )}
      </div>

      <header className="mt-4 min-w-0 border-b border-line pb-4">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="break-words font-serif text-3xl leading-tight text-ink sm:text-4xl">{room.name}</h1>
          <p className="text-sm text-ink-soft">
            {teacher ? t("classroom_you_teach") : t("classroom_teacher_is", { name: room.teacherName })}
          </p>
        </div>

        <nav aria-label={t("room_tabs")} className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {primaryTabs.map((entry) => {
            const active = effectiveTab === entry.key;
            return (
              <Link
                key={entry.key}
                to="/classrooms/$classroomId"
                params={{ classroomId: room.id }}
                search={entry.key === "general" ? {} : { tab: entry.key }}
                activeOptions={{ exact: true, includeSearch: true }}
                className={cn(
                  "flex min-w-28 items-center justify-center rounded-lg border px-4 py-2 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ember/60",
                  active
                    ? "border-ember bg-ember/5 font-semibold text-ember"
                    : "border-line bg-paper text-ink-soft hover:border-line-strong hover:text-ink",
                )}
              >
                {t(entry.label)}
              </Link>
            );
          })}
        </nav>
      </header>

      <div className="mt-6 min-w-0">
        {effectiveTab === "general" && (
          <div className="space-y-6">
            <section className="space-y-3">
              <h2 className="font-serif text-lg font-medium text-ink">{t("room_bulletin")}</h2>
              <nav className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-paper">
                {GENERAL_LINKS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.tab}
                      to="/classrooms/$classroomId"
                      params={{ classroomId: room.id }}
                      search={{ tab: item.tab }}
                      className="flex items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-ink transition-colors hover:bg-paper-deep focus-visible:outline-2 focus-visible:outline-ember"
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="size-4 text-ink-soft" aria-hidden />
                        {t(item.label)}
                      </span>
                      <ChevronRight className="size-4 text-ink-soft" aria-hidden />
                    </Link>
                  );
                })}
              </nav>
            </section>

            <CurrentActivities room={room} />

            <ActivityHistory room={room} />
          </div>
        )}

        {effectiveTab === "members" && (
          <ClassroomPeople
            id={room.id}
            viewerId={viewerId}
            teacher={teacher}
            onLeave={() => void navigate({ to: "/classrooms" })}
          />
        )}

        {effectiveTab === "manage" && teacher && (
          <div className="space-y-8">
            <section ref={scrollToInvite} className="scroll-mt-6">
              <CollapsibleSection title={t("room_manage_invite")} defaultOpen>
                <ClassroomManageInvite
                  id={room.id}
                  code={room.code}
                  url={room.url}
                  hasCurrentActivity={room.currentActivities.length > 0}
                />
              </CollapsibleSection>
            </section>

            <section ref={scrollToTopics} className="scroll-mt-6 space-y-5 border-t border-line pt-6">
              <h2 className="font-serif text-xl font-medium text-ink">{t("room_topic_management")}</h2>
              <Card className="space-y-4 p-5">
                <h3 className="font-serif text-lg font-medium text-ink">{t("room_create_topic")}</h3>
                <AddTopic classroomId={room.id} />
                <CopyTopic classroomId={room.id} />
              </Card>
              <Card className="p-5">
                <TopicManagementList key={locale} classroomId={room.id} />
              </Card>
            </section>

            <ArchiveClassroom classroomId={room.id} />
          </div>
        )}
      </div>
    </div>
  );
}

function CollapsibleSection({
  title,
  defaultOpen,
  children,
}: {
  title: string;
  defaultOpen: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  return (
    <div className="space-y-3">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full cursor-pointer items-center gap-2 rounded-lg py-1 text-left font-serif text-lg font-medium text-ink transition-colors hover:text-ember focus-visible:outline-2 focus-visible:outline-ember"
      >
        {open ? (
          <ChevronDown className="size-4 shrink-0 text-ink-soft" aria-hidden />
        ) : (
          <ChevronRight className="size-4 shrink-0 text-ink-soft" aria-hidden />
        )}
        <span>{title}</span>
      </button>
      {open && <div id={panelId}>{children}</div>}
    </div>
  );
}

function CurrentActivities({ room }: { room: ClassroomSummary }) {
  const t = useT();
  const teacher = room.role === "teacher";
  const activities = room.currentActivities;

  return (
    <section className="space-y-3">
      <CollapsibleSection title={t("classroom_current_activities")} defaultOpen>
        <div className="space-y-3">
          {activities.length === 0 ? (
            <Card className="p-5">
              <p className="text-sm text-ink-faint">{t("classroom_no_topic")}</p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {activities.map((activity) => {
                const content = (
                  <>
                    {activity.mode === "test" && (
                      <p className="mb-1 text-xs font-medium text-ember">{t("live_test_badge")}</p>
                    )}
                    <h3 className="break-words font-serif text-lg leading-snug text-ink">{activity.topicTitle}</h3>
                    <p className="mt-2 line-clamp-3 border-l-2 border-ember-deep pl-3 font-serif text-sm leading-relaxed text-ink-soft">
                      {activity.topicStatement}
                    </p>
                    <TopicTranslationNotice status={activity.translationStatus} />
                  </>
                );
                const cardClass =
                  "block h-full rounded-2xl border border-line bg-card p-5 transition-colors hover:border-ember-deep hover:bg-paper-deep focus-visible:outline-2 focus-visible:outline-ember";

                return teacher ? (
                  <Link
                    key={activity.activityId}
                    to="/t/live/$id"
                    params={{ id: activity.activityId }}
                    className={cardClass}
                  >
                    {content}
                  </Link>
                ) : (
                  <Link
                    key={activity.activityId}
                    to="/dialogue"
                    search={{ activityId: activity.activityId }}
                    className={cardClass}
                  >
                    {content}
                  </Link>
                );
              })}
            </div>
          )}
          {teacher && (
            <div>
              <Link
                to="/classrooms/$classroomId"
                params={{ classroomId: room.id }}
                search={{ tab: "manage", section: "topics" }}
                className={buttonStyles({ variant: "outline", size: "sm" })}
              >
                <Plus className="size-3.5" aria-hidden />
                {t("room_start_activity_link")}
              </Link>
            </div>
          )}
        </div>
      </CollapsibleSection>
    </section>
  );
}

function ActivityHistory({ room }: { room: ClassroomSummary }) {
  const { t, locale } = useI18n();
  const formatDate = useFormatDate();
  const options = classroomActivitiesOptions(room.id, apiLangOf(locale));
  const history = useInfiniteQuery(options);
  const teacher = room.role === "teacher";
  const activeIds = new Set(room.currentActivities.map((activity) => activity.activityId));
  const activities =
    history.data?.pages
      .flatMap((page) => page.items)
      .filter((activity) => (teacher || activity.mode === "live") && !activeIds.has(activity.id)) ?? [];

  return (
    <section>
      <CollapsibleSection title={t("room_activity_history")} defaultOpen>
        <div className="space-y-3">
          <PanelState pending={history.isPending} error={history.isError} retry={() => void history.refetch()} />
          {history.isSuccess && !activities.length && <EmptyPanel>{t("room_activity_empty")}</EmptyPanel>}
          {activities.length > 0 && (
            <ul className="space-y-2.5">
              {activities.map((activity) => {
                const body = (
                  <>
                    <div className="min-w-0 flex-1">
                      <p className="break-words font-serif text-base text-ink">{activity.topicTitle}</p>
                      <TopicTranslationNotice status={activity.translationStatus} />
                      <div className="mt-1 flex flex-wrap gap-x-2 text-xs text-ink-soft">
                        <time dateTime={activity.createdAt}>{formatDate(activity.createdAt)}</time>
                        {activity.mode === "test" && <span>{t("room_activity_test")}</span>}
                        <span>{t(activity.finishedAt ? "classroom_finished" : "classroom_running")}</span>
                      </div>
                    </div>
                    <ChevronRight className="size-4 shrink-0 text-ink-soft" aria-hidden />
                  </>
                );
                const rowClass =
                  "flex min-w-0 items-center justify-between gap-3 rounded-xl border border-line bg-paper p-4 transition-colors hover:border-ember-deep hover:bg-paper-deep focus-visible:outline-2 focus-visible:outline-ember";

                return (
                  <li key={activity.id}>
                    {activity.finishedAt ? (
                      <Link
                        to="/report/$id"
                        params={{ id: activity.id }}
                        search={{ classroomId: room.id }}
                        className={rowClass}
                      >
                        {body}
                      </Link>
                    ) : teacher ? (
                      <Link to="/t/live/$id" params={{ id: activity.id }} className={rowClass}>
                        {body}
                      </Link>
                    ) : (
                      <Link to="/dialogue" search={{ activityId: activity.id }} className={rowClass}>
                        {body}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {history.hasNextPage && (
            <LoadMore pending={history.isFetchingNextPage} onClick={() => void history.fetchNextPage()} />
          )}
        </div>
      </CollapsibleSection>
    </section>
  );
}

function ArchiveClassroom({ classroomId }: { classroomId: string }) {
  const t = useT();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const archive = useMutation({
    mutationFn: () => client.classrooms.archive({ id: classroomId }),
    onSuccess: async () => {
      setConfirmOpen(false);
      await queryClient.invalidateQueries({ queryKey: classroomsScopeOptions.queryKey });
      await navigate({ to: "/classrooms" });
    },
  });

  return (
    <section className="space-y-3 border-t border-line pt-6">
      <Card className="flex flex-wrap items-center justify-between gap-4 border-flag/30 p-5">
        <div className="min-w-0 flex-1 space-y-1">
          <h2 className="font-serif text-lg font-medium text-ink">{t("classroom_archive_action")}</h2>
          <p className="text-sm text-ink-soft">{t("classroom_archive_hint")}</p>
        </div>
        <Button
          variant="danger"
          size="sm"
          disabled={archive.isPending}
          onClick={() => {
            archive.reset();
            setConfirmOpen(true);
          }}
        >
          <Archive className="size-3.5" aria-hidden />
          {t("classroom_archive_action")}
        </Button>
      </Card>
      <ConfirmDialog
        open={confirmOpen}
        title={t("classroom_archive_title")}
        body={archive.isError ? apiErrorMessage(t, archive.error) : t("classroom_archive_message")}
        confirmLabel={t("classroom_archive_confirm")}
        cancelLabel={t("common_cancel")}
        danger
        busy={archive.isPending}
        onConfirm={() => archive.mutate()}
        onCancel={() => {
          if (!archive.isPending) {
            setConfirmOpen(false);
            archive.reset();
          }
        }}
      />
    </section>
  );
}
