import { useState } from "react";
import { classroomsOptions, classroomsScopeOptions } from "@/api/queries";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Users } from "lucide-react";
import type { ClassroomSummary } from "@socrates/contract";

import { meOf, meQueryOptions } from "@/api/me";
import { client } from "@/api";
import { apiErrorMessage } from "@/api/errors";
import { TopicTranslationNotice } from "@/components/TopicTranslationNotice";
import { Button, Field, FormDialog, Input, PageHeader, PageShell, Truncate } from "@/components/ui";
import { apiLangOf, localeSnapshot, useI18n, useT } from "@/i18n";
import { parseJoinTarget } from "@/lib/joinCode";
import { PAGE_PAN } from "@/lib/pagePan";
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
        viewTransition: PAGE_PAN,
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
  const anonymous = me.data?.isAnonymous === true;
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
    <PageShell>
      <PageHeader
        eyebrow={t("nav_classrooms")}
        title={t(teaching ? "classrooms_manage" : "classrooms_enrolled")}
        description={teaching ? t("classrooms_intro_teacher") : t("classrooms_intro_student")}
        actions={
          teaching && !anonymous ? (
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
          ) : !teaching ? (
            <form
              className="flex w-full min-w-0 items-center gap-inline sm:w-auto"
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
          ) : null
        }
      />
      <div className="grid gap-stack sm:grid-cols-2 lg:grid-cols-3">
        {list.map((room) => (
          <ClassroomCard key={room.id} room={room} />
        ))}
      </div>
      {classrooms.isError && (
        <div role="alert" className="rounded-3xl border border-line-strong px-card py-14 text-center text-sm text-flag">
          {t("common_error")}
        </div>
      )}
      {!classrooms.isPending && !classrooms.isError && !list.length && (
        <div className="rounded-3xl border border-dashed border-line-strong px-card py-14 text-center text-sm text-ink-faint">
          {teaching ? t("classrooms_empty_teacher") : t("classrooms_empty_student")}
        </div>
      )}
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
    </PageShell>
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
      <div className="border-b border-line bg-paper-deep px-card pt-card pb-stack">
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
      <div className="flex flex-1 flex-col px-card pt-stack pb-card">
        <p className="line-clamp-2 min-h-10 text-[13.5px] leading-relaxed text-ink">
          {room.currentActivities[0] ? (
            room.currentActivities[0].topicTitle
          ) : (
            <span className="text-ink-faint">{t("classroom_no_topic")}</span>
          )}
        </p>
        {room.currentActivities[0] && <TopicTranslationNotice status={room.currentActivities[0].translationStatus} />}
        <div className="mt-stack flex flex-wrap items-center justify-between gap-inline border-t border-line pt-3 text-xs text-ink-faint">
          <span className="flex items-center gap-1">
            <Users className="size-3.5" />
            {t("classroom_members", { n: room.memberCount })}
          </span>
          <div className="flex flex-wrap items-center gap-inline">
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
