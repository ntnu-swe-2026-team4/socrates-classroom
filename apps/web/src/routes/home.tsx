import { takeClassroomInvite } from "@/lib/classroomInvite";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { classroomsOptions, soloThreadsOptions } from "@/api/queries";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";

import { meQueryOptions } from "@/api/me";
import { meOf } from "@/api/me";
import { DotField } from "@/components/DotField";
import { TopicTranslationNotice } from "@/components/TopicTranslationNotice";
import { buttonStyles, Card, PageHeader, PageShell, Truncate } from "@/components/ui";
import { apiLangOf, useFormatDate, useI18n, type MessageKey } from "@/i18n";

export const Route = createFileRoute("/home")({
  beforeLoad: async ({ context, preload }) => {
    const me = await meOf(context.queryClient);
    if (!me) throw redirect({ to: "/login" });
    const invite = preload ? undefined : takeClassroomInvite();
    if (invite) throw redirect({ href: invite, replace: true });
  },
  component: HomePage,
});

function greetingKey(): MessageKey {
  const h = new Date().getHours();
  return h < 5
    ? "greet_night"
    : h < 11
      ? "greet_morning"
      : h < 14
        ? "greet_noon"
        : h < 18
          ? "greet_afternoon"
          : "greet_evening";
}

function StatCardHint({ label }: { label: string }) {
  return (
    <span className="mt-auto inline-flex items-center gap-inline self-end pt-inline text-xs text-ink-faint opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none">
      {label}
      <ArrowRight aria-hidden className="size-3.5" />
    </span>
  );
}

function HomePage() {
  const { t, locale } = useI18n();
  const me = useQuery(meQueryOptions);
  const classrooms = useQuery(classroomsOptions(apiLangOf(locale)));
  const chats = useQuery({ ...soloThreadsOptions(me.data?.id ?? ""), enabled: Boolean(me.data) });
  const formatDate = useFormatDate();
  const chatList = chats.data ?? [];
  const canManage = Boolean(me.data);
  const roomList = classrooms.data ?? [];
  const running = roomList.reduce((count, room) => count + room.currentActivities.length, 0);
  const students = roomList.reduce((n, room) => n + room.memberCount, 0);
  const managesClassrooms = me.data?.isAdmin === true || roomList.some((room) => room.role === "teacher");

  return (
    <div className="relative isolate min-h-full">
      <DotField className="-z-10" />
      <PageShell>
        <PageHeader eyebrow={t("home_eyebrow")} title={t("nav_home")} />
        <Card className="grid gap-section bg-linear-to-br from-ember-wash to-transparent md:grid-cols-[1fr_240px]">
          <div className="min-w-0">
            <p className="text-xs text-ember">
              {t("home_greeting", { greeting: t(greetingKey()), name: me.data?.name ?? "" })}
            </p>
            <h2 className="mt-1 font-serif text-3xl text-balance">{t("home_question")}</h2>
            <div className="mt-stack flex flex-wrap gap-inline">
              <Link to="/chat" className={buttonStyles()}>
                {t("home_start")}
              </Link>
              <Link to="/classrooms" className={buttonStyles({ variant: "outline" })}>
                {t(canManage ? "home_open_classroom" : "home_enter_classroom")}
              </Link>
            </div>
          </div>
          <blockquote className="flex flex-col justify-center gap-stack border-line pl-section max-md:hidden md:border-l">
            <p className="font-serif text-lg leading-relaxed">“{t("home_quote")}”</p>
            <cite className="text-xs not-italic text-ink-faint">— {t("dlg_socrates")}</cite>
          </blockquote>
        </Card>

        <section className="grid gap-stack sm:grid-cols-2">
          <Link to="/classrooms" className="group">
            <Card className="comic-lift flex h-full flex-col hover:border-ember-deep">
              <span className="block text-sm">{t("home_stat_classrooms")}</span>
              <b className="mt-1 block font-serif text-4xl font-medium text-ember">{roomList.length}</b>
              <span className="text-xs text-ink-faint">
                {canManage ? t("home_stat_students", { n: students }) : t("home_stat_running", { n: running })}
              </span>
              <StatCardHint label={t(managesClassrooms ? "home_manage_classrooms" : "home_go_classrooms")} />
            </Card>
          </Link>
          <Link to="/chat" className="group">
            <Card className="comic-lift flex h-full flex-col hover:border-ember-deep">
              <span className="block text-sm">{t("home_stat_chats")}</span>
              <b className="mt-1 block font-serif text-4xl font-medium text-ember">{chatList.length}</b>
              <span className="mt-1 block truncate text-xs text-ink-faint">
                <Truncate text={chatList[0]?.title ?? t("chat_empty")} kind="title" />
              </span>
              <StatCardHint label={t("home_go_chat")} />
            </Card>
          </Link>
        </section>

        <section>
          <Card>
            <div className="mb-inline flex flex-wrap items-center justify-between gap-inline">
              <h3 className="font-serif text-[15.5px]">{t("home_recent_chats")}</h3>
              <Link
                to="/chat"
                className="touch-target inline-flex items-center justify-end text-xs text-ember hover:underline"
              >
                {t("home_all")}
              </Link>
            </div>
            {chatList.slice(0, 5).map((chat) => (
              <Link
                key={chat.id}
                to="/chat/$chatId"
                params={{ chatId: chat.id }}
                className="flex items-center justify-between gap-stack border-t border-line py-stack first:border-t-0"
              >
                <span className="min-w-0 truncate text-sm">
                  <Truncate text={chat.title} kind="title" />
                </span>
                <span className="shrink-0 text-xs text-ink-faint">{formatDate(chat.updatedAt)}</span>
              </Link>
            ))}
            {!chatList.length && <p className="text-sm text-ink-faint">{t("chat_empty")}</p>}
          </Card>
        </section>

        <section>
          <Card>
            <div className="mb-inline flex flex-wrap items-center justify-between gap-inline">
              <h3 className="font-serif text-[15.5px]">{t("home_classroom_feed")}</h3>
              <Link
                to="/classrooms"
                className="touch-target inline-flex items-center justify-end text-xs text-ember hover:underline"
              >
                {t("home_all")}
              </Link>
            </div>
            {roomList.slice(0, 5).map((room) => (
              <Link
                key={room.id}
                to="/classrooms/$classroomId"
                params={{ classroomId: room.id }}
                className="flex items-center justify-between gap-stack border-t border-line py-stack first:border-t-0"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm">
                    <Truncate text={room.name} kind="title" />
                  </span>
                  <span className="block truncate text-xs text-ink-faint">
                    <Truncate
                      text={room.currentActivities[0] ? room.currentActivities[0].topicTitle : t("classroom_no_topic")}
                      kind="title"
                    />
                  </span>
                  {room.currentActivities[0] && (
                    <TopicTranslationNotice status={room.currentActivities[0].translationStatus} />
                  )}
                </span>
                {room.currentActivities.length > 0 && (
                  <span className="shrink-0 rounded-full bg-moss-wash px-2.5 py-0.5 text-[11.5px] text-moss">
                    {room.currentActivities.length > 1
                      ? t("classroom_active_count", { n: room.currentActivities.length })
                      : t("classroom_running")}
                  </span>
                )}
              </Link>
            ))}
            {!roomList.length && (
              <p className="text-sm text-ink-faint">
                {canManage ? t("classrooms_empty_teacher") : t("classrooms_empty_student")}
              </p>
            )}
          </Card>
        </section>
      </PageShell>
    </div>
  );
}
