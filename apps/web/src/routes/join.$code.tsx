import { useState } from "react";
import { classroomsScopeOptions, joinOptions } from "@/api/queries";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ChevronRight, Ghost, UserRound } from "lucide-react";
import { ApiError, client, logout, persistActivityId } from "@/api";
import { meQueryOptions } from "@/api/me";
import { JoinBackButton } from "@/components/JoinBack";
import { LegalLinks } from "@/components/Legal";
import {
  Button,
  Card,
  Checkbox,
  Field,
  Initial,
  Input,
  PageHeader,
  PageShell,
  Pending,
  Spinner,
  Truncate,
} from "@/components/ui";
import { TopicTranslationNotice } from "@/components/TopicTranslationNotice";
import { apiLangOf, useI18n } from "@/i18n";
import { normalizeJoinCode } from "@/lib/joinCode";

export const Route = createFileRoute("/join/$code")({
  validateSearch: (search: Record<string, unknown>): { draft?: string } => ({
    draft: typeof search.draft === "string" ? search.draft : undefined,
  }),
  component: JoinPage,
});

function JoinPage() {
  const { code: rawCode } = Route.useParams();
  const code = normalizeJoinCode(rawCode);
  const { draft } = Route.useSearch();
  const returnPath = draft ? `/join/${code}?draft=${encodeURIComponent(draft)}` : `/join/${code}`;
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [tos, setTos] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [teacherNotice, setTeacherNotice] = useState<string | null>(null);
  const [asGuest, setAsGuest] = useState(false);
  const [pickedActivityId, setPickedActivityId] = useState<string | null>(null);
  const info = useQuery(joinOptions(code, apiLangOf(locale)));
  const me = useQuery(meQueryOptions);
  const account = me.data ?? null;
  const signedIn = Boolean(account);

  async function switchAccount() {
    try {
      await logout();
    } finally {
      queryClient.clear();
      queryClient.setQueryData(meQueryOptions.queryKey, null);
      await navigate({ to: "/login", search: { next: returnPath } });
    }
  }

  const scope = info.data?.scope ?? null;
  const activityScope = scope === "activity";
  const activities = info.data ? (info.data.scope === "activity" ? [info.data.activity] : info.data.activities) : [];
  const empty = info.isSuccess && activities.length === 0;
  const multi = activities.length > 1;
  const guest = asGuest && !empty && !signedIn;
  const selected =
    activities.find((activity) => activity.activityId === pickedActivityId) ??
    (activities.length === 1 ? activities[0] : undefined);
  const topic = selected?.topic;
  const canJoin = signedIn || (guest && selected !== undefined && name.trim().length > 0);
  const ready = canJoin && tos && !submitting;
  const joinLabel = activityScope
    ? t("join_start")
    : empty || (signedIn && multi)
      ? t("room_invite_accept_classroom")
      : t("join_start");

  async function start() {
    if (!info.data || !ready) return;
    setSubmitting(true);
    setFailed(null);
    try {
      const joined = await client.join.join({
        code,
        activityId: selected?.activityId,
        name: signedIn ? undefined : name.trim(),
        tosAccepted: tos,
      });
      const activityId = joined.activityId;
      if (activityId !== null) persistActivityId(activityId);
      if (joined.kind === "guest") {
        await queryClient.refetchQueries({ queryKey: meQueryOptions.queryKey, exact: true });
        await navigate({ to: "/dialogue", search: { activityId: joined.activityId, ...(draft ? { q: draft } : {}) } });
        return;
      }
      if (joined.kind === "teacher") {
        queryClient.setQueryData(meQueryOptions.queryKey, joined.user);
        setTeacherNotice(joined.classroomId);
        return;
      }
      queryClient.setQueryData(meQueryOptions.queryKey, joined.user);
      await queryClient.invalidateQueries({ queryKey: classroomsScopeOptions.queryKey });
      if (joined.kind === "classroom_only" && joined.activityId === null) {
        await navigate({ to: "/classrooms/$classroomId", params: { classroomId: joined.classroomId } });
        return;
      }
      const enrolledActivityId = joined.activityId;
      if (enrolledActivityId === null) return;
      if (activityScope || (joined.kind === "member" && draft)) {
        await navigate({
          to: "/dialogue",
          search: { activityId: enrolledActivityId, ...(draft ? { q: draft } : {}) },
        });
        return;
      }
      const activity = await client.activity.info({ id: enrolledActivityId }).catch(() => null);
      await navigate(
        activity
          ? { to: "/classrooms/$classroomId", params: { classroomId: activity.classroomId } }
          : { to: "/classrooms" },
      );
    } catch (error) {
      const errorCode = error instanceof ApiError ? error.code : null;
      if (errorCode === "unauthorized") {
        setAsGuest(false);
        setTos(false);
        await Promise.all([me.refetch(), info.refetch()]);
        return;
      }
      setFailed(
        errorCode === "name_taken"
          ? signedIn
            ? t("join_err_name_taken_account")
            : t("join_err_name_taken")
          : errorCode === "activity_finished"
            ? t("join_err_finished")
            : t("join_failed"),
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PageShell className="max-w-xl">
      <PageHeader
        eyebrow={
          info.data
            ? t(info.data.scope === "activity" ? "join_scope_activity" : "join_scope_classroom")
            : t("hero_chip_join")
        }
        title={!info.isError ? (info.data?.classroomName ?? t("join_title")) : t("join_unavailable_title")}
      />
      <Card>
        {info.isPending || (me.isPending && !info.isError) ? (
          <Pending label={t("common_loading")} />
        ) : info.isError ? (
          <div className="flex flex-col items-start gap-stack">
            <p className="text-[15px] text-ink-soft">
              {info.error instanceof ApiError && info.error.code === "rate_limited"
                ? t("join_failed")
                : info.error instanceof ApiError && info.error.code === "activity_finished"
                  ? t("join_err_finished")
                  : t("join_invalid")}
            </p>
            <JoinBackButton />
          </div>
        ) : (
          <div className="flex flex-col gap-stack">
            {scope && (
              <p className="text-[13px] leading-relaxed text-ink-soft">
                {t(activityScope ? "join_scope_activity_hint" : "join_scope_classroom_hint")}
              </p>
            )}
            {multi && !signedIn && (
              <Field label={t("join_pick_activity")}>
                <select
                  className="h-10 w-full rounded-lg border border-line-strong bg-paper px-3 text-sm text-ink outline-none focus:border-ink"
                  value={pickedActivityId ?? ""}
                  disabled={submitting}
                  onChange={(event) => setPickedActivityId(event.target.value || null)}
                >
                  <option value="">{t("join_pick_activity")}</option>
                  {activities.map((activity) => (
                    <option key={activity.activityId} value={activity.activityId}>
                      {activity.topic.title}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            {topic ? (
              <div>
                <p className="text-xs tracking-wider text-ink-faint">{t("join_title")}</p>
                <h2 className="mt-1 font-serif text-2xl leading-snug">{topic.title}</h2>
                <p className="mt-stack border-l-2 border-ember-deep pl-4 font-serif text-[15px] leading-8 text-ink-soft">
                  {topic.summary ?? topic.statement}
                </p>
                <TopicTranslationNotice status={topic.translationStatus} />
              </div>
            ) : empty ? (
              <p role="status" className="text-[15px] text-ink-soft">
                {t("join_no_activity")}
              </p>
            ) : multi && signedIn ? (
              <p role="status" className="text-[14px] leading-relaxed text-ink-soft">
                {t("join_multiple_activities")}
              </p>
            ) : (
              <p className="text-[14px] leading-relaxed text-ink-soft">{t("join_pick_activity_hint")}</p>
            )}
            {failed && (
              <p role="alert" className="text-[13px] text-flag">
                {failed}
              </p>
            )}
            {teacherNotice ? (
              <div className="flex flex-col items-start gap-stack">
                <div>
                  <h2 className="font-serif text-xl leading-snug">{t("join_teacher_title")}</h2>
                  <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{t("join_teacher_hint")}</p>
                </div>
                <Button
                  variant="outline"
                  onClick={() =>
                    void navigate({ to: "/classrooms/$classroomId", params: { classroomId: teacherNotice } })
                  }
                >
                  {t("join_teacher_goto")}
                </Button>
              </div>
            ) : account ? (
              <div className="flex items-center gap-stack rounded-xl border border-line bg-paper px-3 py-2.5">
                <Initial name={account.name} className="size-9 text-sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] text-ink">
                    <Truncate text={t("join_as", { name: account.name })} kind="body" />
                  </p>
                  <p className="text-[12px] text-ink-faint">{t("join_with_account")}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void switchAccount()}
                  className="shrink-0 cursor-pointer rounded-lg px-2.5 py-1 text-[12.5px] text-ember hover:bg-ember-wash"
                >
                  {t("login_switch_account")}
                </button>
              </div>
            ) : !guest ? (
              <div className="flex flex-col gap-inline">
                {!empty && (
                  <p className="text-[13px] text-ink-soft">
                    {t(activityScope ? "join_choose_activity" : "join_choose")}
                  </p>
                )}
                <Link
                  to="/login"
                  search={{ next: returnPath }}
                  className="flex items-center gap-stack rounded-xl border border-line-strong bg-paper px-3 py-3 transition-colors hover:border-ember"
                >
                  <UserRound className="size-5 shrink-0 text-ember" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] text-ink">
                      {t(empty ? "login_title" : "join_option_account")}
                    </span>
                    <span className="block text-[12px] text-ink-faint">{t("join_option_account_hint")}</span>
                  </span>
                  <ChevronRight className="size-4 text-ink-faint" />
                </Link>
                {!empty && (
                  <button
                    type="button"
                    onClick={() => setAsGuest(true)}
                    className="flex cursor-pointer items-center gap-stack rounded-xl border border-line-strong bg-paper px-3 py-3 text-left transition-colors hover:border-ember"
                  >
                    <Ghost className="size-5 shrink-0 text-ink-soft" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] text-ink">{t("join_option_guest")}</span>
                      <span className="block text-[12px] text-ink-faint">{t("join_option_guest_hint")}</span>
                    </span>
                    <ChevronRight className="size-4 text-ink-faint" />
                  </button>
                )}
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setAsGuest(false)}
                  className="touch-target flex cursor-pointer items-center gap-inline self-start text-[12.5px] text-ink-faint hover:text-ink"
                >
                  <ArrowLeft className="size-3.5" />
                  {t("join_choose_again")}
                </button>
                <Field label={t("join_name_label")}>
                  <Input
                    value={name}
                    placeholder={t("join_name_placeholder")}
                    maxLength={24}
                    onChange={(event) => setName(event.target.value)}
                  />
                </Field>
              </>
            )}
            {(account || guest) && !teacherNotice && (
              <>
                <Checkbox label={t("join_tos")} checked={tos} onCheckedChange={setTos} />
                <LegalLinks
                  className="text-[12px] leading-relaxed text-ink-faint"
                  linkClassName="underline underline-offset-2 hover:text-ink"
                />
                <Button size="lg" disabled={!ready} onClick={() => void start()}>
                  {submitting ? <Spinner /> : joinLabel}
                </Button>
              </>
            )}
          </div>
        )}
      </Card>
    </PageShell>
  );
}
