import { useId, useState } from "react";
import { classroomsOptions, classroomsScopeOptions, myReportsOptions } from "@/api/queries";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChartNoAxesColumn, ChevronDown, Plus, Users } from "lucide-react";
import type { ClassroomSummary } from "@socrates/contract";

import { meQueryOptions } from "@/api/me";
import { meOf } from "@/api/me";
import { client } from "@/api";
import { apiErrorMessage } from "@/api/errors";
import { EmptyPanel, LoadMore, PanelState } from "@/components/ClassroomCommunity";
import { TopicTranslationNotice } from "@/components/TopicTranslationNotice";
import { Button, Field, FormDialog, Input, PageHeader, cn, Truncate } from "@/components/ui";
import { apiLangOf, localeSnapshot, useFormatDate, useI18n, useT } from "@/i18n";
import { parseJoinTarget } from "@/lib/joinCode";
import {
  defaultViewpoint,
  isClassroomsViewpoint,
  readViewpoint,
  type ClassroomsViewpoint as View,
} from "@/lib/viewpoint";

export const Route = createFileRoute("/classrooms/")({
  validateSearch: (search: Record<string, unknown>): { view?: View } => ({
    view: isClassroomsViewpoint(search.view) ? search.view : undefined,
  }),
  beforeLoad: async ({ context, location, search }) => {
    const me = await meOf(context.queryClient);
    if (!me) throw redirect({ to: "/login", search: { next: location.href }, replace: true });
    if (!search.view) {
      const rooms = await context.queryClient
        .fetchQuery(classroomsOptions(apiLangOf(localeSnapshot())))
        .catch(() => []);
      throw redirect({
        to: "/classrooms",
        search: { view: readViewpoint(me.id) ?? defaultViewpoint(rooms) },
        replace: true,
      });
    }
  },
  component: ClassroomsPage,
});

function requireView(view: View | undefined): View {
  if (!view) throw new Error("view is canonical: beforeLoad redirects param-less /classrooms to a resolved ?view");
  return view;
}

function ClassroomsPage() {
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const me = useQuery(meQueryOptions);
  const classrooms = useQuery(classroomsOptions(apiLangOf(locale)));
  const [code, setCode] = useState("");
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const search = Route.useSearch();
  const all = classrooms.data ?? [];
  const view: View = requireView(search.view);
  const teaching = view === "teaching";
  const list = all.filter((room) => (room.role === "teacher") === teaching);

  const create = useMutation({
    mutationFn: () => client.classrooms.create({ name: name.trim() }),
    onSuccess: async (created) => {
      setName("");
      setCreating(false);
      await queryClient.invalidateQueries({ queryKey: classroomsScopeOptions.queryKey });
      void navigate({ to: "/classrooms/$classroomId", params: { classroomId: created.classroomId } });
    },
  });

  function join() {
    const target = parseJoinTarget(code);
    if (target) void navigate(target);
  }

  return (
    <div className="min-h-full pb-16">
      <PageHeader
        width="max-w-5xl"
        eyebrow={t("nav_classrooms")}
        title={t(teaching ? "classrooms_manage" : "classrooms_enrolled")}
        description={teaching ? t("classrooms_intro_teacher") : t("classrooms_intro_student")}
        actions={
          teaching ? (
            <Button
              onClick={() => {
                create.reset();
                setName("");
                setCreating(true);
              }}
            >
              <Plus className="size-4" />
              {t("nav_setup")}
            </Button>
          ) : (
            <form
              className="flex w-full min-w-0 items-center gap-2 sm:w-auto"
              onSubmit={(event) => {
                event.preventDefault();
                join();
              }}
            >
              <Input
                value={code}
                aria-label={t("join_code_label")}
                placeholder={t("join_code_placeholder")}
                onChange={(event) => setCode(event.target.value)}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                className="min-w-0 flex-1 font-mono tracking-[0.2em] sm:w-44 sm:flex-none"
              />
              <Button type="submit" disabled={!code.trim()}>
                {t("join_code_go")}
              </Button>
            </form>
          )
        }
      />
      <div className="mx-auto w-full max-w-5xl px-6 pt-8">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((room) => (
            <ClassroomCard key={room.id} room={room} />
          ))}
        </div>
        {classrooms.isError && (
          <div role="alert" className="rounded-3xl border border-line-strong px-6 py-14 text-center text-sm text-flag">
            {t("common_error")}
          </div>
        )}
        {!classrooms.isPending && !classrooms.isError && !list.length && (
          <div className="rounded-3xl border border-dashed border-line-strong px-6 py-14 text-center text-sm text-ink-faint">
            {teaching ? t("classrooms_empty_teacher") : t("classrooms_empty_student")}
          </div>
        )}
        {!teaching && me.data && <PersonalReports key={me.data.id} userId={me.data.id} />}
      </div>
      <FormDialog
        open={creating}
        title={t("setup_title")}
        submitLabel={t("setup_create")}
        cancelLabel={t("common_cancel")}
        canSubmit={Boolean(name.trim())}
        submitting={create.isPending}
        onSubmit={() => create.mutate()}
        onCancel={() => setCreating(false)}
      >
        <Field label={t("setup_class_label")}>
          <Input
            value={name}
            placeholder={t("setup_class_placeholder")}
            maxLength={80}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        {create.isError && (
          <p role="alert" className="text-[13px] text-flag">
            {apiErrorMessage(t, create.error)}
          </p>
        )}
      </FormDialog>
    </div>
  );
}

function ClassroomCard({ room }: { room: ClassroomSummary }) {
  const t = useT();
  return (
    <Link
      to="/classrooms/$classroomId"
      params={{ classroomId: room.id }}
      className="group flex flex-col overflow-hidden comic-lift rounded-3xl border border-line bg-card hover:border-ember-deep"
    >
      <div className="bg-gradient-to-br from-ember-wash via-ember-wash/60 to-transparent px-5 pt-5 pb-4">
        <h3 className="truncate font-serif text-[19px] leading-snug text-ink">
          <Truncate text={room.name} kind="title" />
        </h3>
        <p className="mt-0.5 truncate text-[12.5px] text-ink-soft">
          <Truncate text={room.role === "teacher" ? t("classroom_you_teach") : room.teacherName} kind="body" />
        </p>
        {room.unreadAnnouncementId && (
          <p className="mt-2 text-sm font-semibold text-ember-deep">{t("room_announce_unread")}</p>
        )}
      </div>
      <div className="flex flex-1 flex-col px-5 pt-3 pb-4">
        <p className="line-clamp-2 min-h-10 text-[13.5px] leading-relaxed text-ink">
          {room.currentActivities[0] ? (
            room.currentActivities[0].topicTitle
          ) : (
            <span className="text-ink-faint">{t("classroom_no_topic")}</span>
          )}
        </p>
        {room.currentActivities[0] && <TopicTranslationNotice status={room.currentActivities[0].translationStatus} />}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-ink-faint">
          <span className="flex items-center gap-1">
            <Users className="size-3.5" />
            {t("classroom_members", { n: room.memberCount })}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {room.role === "teacher" && room.code && (
              <span
                title={t("classroom_code_label")}
                className="rounded-md border border-line bg-paper-deep px-2 py-0.5 font-mono text-[11.5px] tracking-[0.15em] text-ink-soft"
              >
                <span className="sr-only">{t("classroom_code_label")}</span>
                <span>{room.code}</span>
              </span>
            )}
            {room.currentActivities.length > 0 && (
              <span className="rounded-full bg-moss-wash px-2.5 py-0.5 text-[11.5px] text-moss">
                {room.currentActivities.length > 1
                  ? t("classroom_active_count", { n: room.currentActivities.length })
                  : t("classroom_running")}
              </span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}

function PersonalReports({ userId }: { userId: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const contentId = useId();
  return (
    <section className="mt-8 border-t border-line pt-4">
      <h2 className="font-serif text-xl text-ink">
        <Button
          variant="ghost"
          className="h-auto px-2 py-2 font-serif text-xl"
          aria-expanded={open}
          aria-controls={contentId}
          onClick={() => setOpen(!open)}
        >
          <ChartNoAxesColumn className="size-5" aria-hidden />
          {t("room_my_reports")}
          <ChevronDown className={cn("size-4", open && "rotate-180")} aria-hidden />
        </Button>
      </h2>
      <div id={contentId} hidden={!open} className="mt-2">
        {open && <PersonalReportList userId={userId} />}
      </div>
    </section>
  );
}

function PersonalReportList({ userId }: { userId: string }) {
  const { t, locale } = useI18n();
  const formatDate = useFormatDate();
  const reports = useInfiniteQuery(myReportsOptions(userId, apiLangOf(locale)));
  const items = reports.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <div className="space-y-3">
      <PanelState pending={reports.isPending} error={reports.isError} retry={() => void reports.refetch()} />
      {reports.isSuccess && !items.length && <EmptyPanel>{t("room_my_reports_empty")}</EmptyPanel>}
      {items.length > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-paper">
          {items.map((report) => (
            <li key={report.activityId}>
              <Link
                to="/report/$id"
                params={{ id: report.activityId }}
                className="block px-4 py-3 outline-none hover:bg-paper-deep focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ember"
              >
                <p className="break-words font-serif text-base text-ink">{report.topicTitle}</p>
                <TopicTranslationNotice status={report.translationStatus} />
                <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-ink-soft">
                  <span className="break-words">{report.classroomName}</span>
                  {report.finishedAt && <time dateTime={report.finishedAt}>{formatDate(report.finishedAt)}</time>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {reports.hasNextPage && (
        <LoadMore pending={reports.isFetchingNextPage} onClick={() => void reports.fetchNextPage()} />
      )}
    </div>
  );
}
