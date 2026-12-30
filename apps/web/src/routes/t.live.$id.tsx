import { useId, useState } from "react";
import {
  activityLiveOptions,
  activitySlotsOptions,
  backgroundTasksScopeOptions,
  classroomsOptions,
  classroomsScopeOptions,
  liveActivityUnavailable,
  reportOptions,
  teacherActivityOptions,
} from "@/api/queries";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageSquare, QrCode } from "lucide-react";
import { ACTIVITY_SLOT_MAX } from "@socrates/contract";
import { ApiError, client } from "@/api";
import { meOf } from "@/api/me";
import {
  Button,
  buttonStyles,
  Card,
  ConfirmDialog,
  Field,
  Input,
  PageHeader,
  PageShell,
  SectionTitle,
  Spinner,
  cn,
  Truncate,
} from "@/components/ui";
import { apiLangOf, localeSnapshot, useI18n, useT } from "@/i18n";
import { JoinCodeModal } from "@/components/JoinCodeModal";
import { LiveHiveWall } from "@/components/LiveHiveWall";
import { ActivityIdleTimeoutSettings } from "@/components/ActivityIdleTimeout";
import { LiveBoard } from "@/components/LiveBoard";
import { ReportProgressBar } from "@/components/ReportProgressBar";
import { TopicTranslationNotice } from "@/components/TopicTranslationNotice";

export const Route = createFileRoute("/t/live/$id")({
  beforeLoad: async ({ context, params, location }) => {
    const me = await meOf(context.queryClient);
    if (!me) throw redirect({ to: "/login", search: { next: location.href }, replace: true });
    const lang = apiLangOf(localeSnapshot());
    const activity = await context.queryClient.ensureQueryData(teacherActivityOptions(params.id, lang)).catch(() => {
      throw redirect({ to: "/classrooms" });
    });
    const rooms = await context.queryClient.ensureQueryData(classroomsOptions(lang));
    const room = rooms.find((entry) => entry.id === activity.classroomId);
    if (room?.role !== "teacher") {
      throw redirect({ to: "/classrooms/$classroomId", params: { classroomId: activity.classroomId } });
    }
  },
  component: LivePage,
});

function LivePage() {
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { id } = Route.useParams();
  const activity = useQuery(teacherActivityOptions(id, apiLangOf(locale)));
  const board = useQuery({ ...activityLiveOptions(id), enabled: activity.data?.mode === "live" });
  const boardUnavailable = liveActivityUnavailable(board.error);
  const sessionExpired = board.error instanceof ApiError && board.error.code === "unauthorized";
  const finished = board.data?.status === "finished" || activity.data?.status === "finished";
  const report = useQuery({ ...reportOptions(id, apiLangOf(locale)), enabled: finished });
  const reportData = report.data;
  const reportGenerating = reportData?.status === "generating";
  const [confirming, setConfirming] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const finish = useMutation({
    mutationFn: () => client.activity.finish({ id }),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: classroomsScopeOptions.queryKey }),
        queryClient.invalidateQueries({ queryKey: backgroundTasksScopeOptions.queryKey }),
      ]),
  });

  async function finishAndReport() {
    if (finish.isPending || finished || boardUnavailable) return;
    setConfirming(null);
    try {
      await finish.mutateAsync();
    } catch {
      return;
    }
    await navigate({ to: "/report/$id", params: { id } });
  }

  const topic = activity.data?.topic;
  return (
    <PageShell>
      <PageHeader
        eyebrow={t("eyebrow_teacher")}
        title={t("live_title")}
        actions={
          <>
            {activity.data && (
              <Link
                to="/classrooms/$classroomId"
                params={{ classroomId: activity.data.classroomId }}
                className={buttonStyles({ variant: "ghost", size: "sm" })}
              >
                {t("classroom_back_to_room")}
              </Link>
            )}
            {!finished && activity.data?.mode === "live" && activity.data.joinCode && activity.data.joinUrl && (
              <Button variant="outline" size="sm" aria-haspopup="dialog" onClick={() => setInviteOpen(true)}>
                <QrCode className="size-3.5" aria-hidden />
                {t("live_invite_students")}
              </Button>
            )}
            {finished ? (
              <Link to="/report/$id" params={{ id }} className={buttonStyles({ variant: "outline", size: "sm" })}>
                {t("live_view_report")}
              </Link>
            ) : (
              <Button
                variant="danger"
                size="sm"
                onClick={() => setConfirming(id)}
                disabled={finish.isPending || boardUnavailable}
              >
                {finish.isPending ? <Spinner /> : null}
                {t("live_finish")}
              </Button>
            )}
          </>
        }
      />

      <ConfirmDialog
        open={confirming === id && !finished && !boardUnavailable}
        title={t("live_finish_title")}
        body={t("live_finish_body")}
        confirmLabel={t("live_finish")}
        cancelLabel={t("common_cancel")}
        danger
        onConfirm={() => void finishAndReport()}
        onCancel={() => setConfirming(null)}
      />
      {inviteOpen && !finished && activity.data?.joinCode && activity.data.joinUrl && (
        <JoinCodeModal
          onClose={() => setInviteOpen(false)}
          label={t("activity_code_title")}
          title={t("live_invite_title")}
          subtitle={topic?.title}
          code={activity.data.joinCode}
          url={activity.data.joinUrl}
          hint={t("activity_code_hint")}
        />
      )}
      {finished && (report.data?.status === "pending" || report.data?.status === "generating") && (
        <Card>
          <p className="mb-3 text-[13px] text-ink-soft">{t("report_generating")}</p>
          <ReportProgressBar
            status={reportGenerating ? "generating" : "pending"}
            progress={reportData?.status === "generating" ? reportData.progress : null}
          />
        </Card>
      )}
      {finish.isError && (
        <p role="alert" className="text-[13px] text-flag">
          {t("common_error")}
        </p>
      )}
      {topic && (
        <Card>
          <p className="text-[12.5px] font-medium text-ember">
            {activity.data?.mode === "test" ? t("live_test_badge") : t("live_live_badge")}
          </p>
          <h2 className="mt-1.5 font-serif text-2xl leading-snug text-ink">{topic.title}</h2>
          <p className="mt-3 border-l-2 border-ember-deep pl-4 font-serif text-[15px] leading-8 text-ink-soft">
            {topic.statement}
          </p>
          <TopicTranslationNotice status={topic.translationStatus} />
          {activity.data?.status === "active" && (
            <div className="mt-card border-t border-line pt-card">
              <p className="text-xs text-ink-soft">
                {t("activity_idle_timeout_current", { minutes: activity.data.idleTimeoutMinutes })}
              </p>
              <div className="mt-stack">
                <ActivityIdleTimeoutSettings activityId={id} current={activity.data.idleTimeoutMinutes} />
              </div>
            </div>
          )}
        </Card>
      )}

      {activity.data?.mode === "test" && <SlotPanel activityId={id} finished={finished} />}
      {activity.data?.mode === "live" &&
        (boardUnavailable ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-stack rounded-xl border border-line bg-paper p-card text-sm text-ink"
          >
            <p>{t(sessionExpired ? "live_session_expired" : "live_unavailable")}</p>
            {sessionExpired ? (
              <Link
                to="/login"
                search={{ next: `/t/live/${id}` }}
                className={buttonStyles({ variant: "outline", size: "sm" })}
              >
                {t("login_title")}
              </Link>
            ) : (
              <Link to="/classrooms" className={buttonStyles({ variant: "outline", size: "sm" })}>
                {t("live_back_classrooms")}
              </Link>
            )}
          </div>
        ) : board.data ? (
          <>
            <LiveHiveWall key={id} snapshot={board.data} />
            <LiveBoard
              key={`${id}-roster`}
              snapshot={board.data}
              sync={board.fetchStatus === "paused" ? "offline" : board.isError ? "failed" : "current"}
              retrying={board.isFetching}
              onRetry={() => void board.refetch()}
            />
          </>
        ) : (
          <Card className="text-sm text-ink-soft">
            {board.isError ? (
              <div className="flex flex-wrap items-center gap-stack">
                <p role="alert">{t("live_load_failed")}</p>
                <Button variant="outline" size="sm" onClick={() => void board.refetch()} disabled={board.isFetching}>
                  {t("live_retry")}
                </Button>
              </div>
            ) : (
              <p role="status">{t(board.fetchStatus === "paused" ? "live_load_failed" : "live_loading")}</p>
            )}
          </Card>
        ))}
    </PageShell>
  );
}

function parseSlotCount(raw: string, remaining: number): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > remaining) return null;
  return parsed;
}

function SlotPanel({ activityId, finished }: { activityId: string; finished: boolean }) {
  const t = useT();
  const queryClient = useQueryClient();
  const countHintId = useId();
  const [countInput, setCountInput] = useState("1");
  const [badInput, setBadInput] = useState(false);
  const slots = useQuery(activitySlotsOptions(activityId, !finished));
  const create = useMutation({
    mutationFn: (n: number) => client.activity.createSlots({ id: activityId, count: n }),
    onSuccess: (data) => {
      queryClient.setQueryData(activitySlotsOptions(activityId).queryKey, data);
      setCountInput("1");
      setBadInput(false);
    },
  });

  const list = slots.data?.slots ?? [];
  const max = slots.data?.maxSlots ?? ACTIVITY_SLOT_MAX;
  const remaining = Math.max(max - list.length, 0);
  const validCount = badInput ? null : parseSlotCount(countInput, remaining);
  const countInvalid = remaining > 0 && (badInput || (countInput.trim() !== "" && validCount === null));
  const analyses = list.length + (validCount ?? 0);

  return (
    <section>
      <SectionTitle>{t("live_slots_title")}</SectionTitle>
      <Card>
        <p className="text-[13px] leading-relaxed text-ink-soft">{t("live_test_body")}</p>
        <p className="mt-1.5 text-[12px] text-ink-faint">{t("live_slots_cap", { max })}</p>

        {slots.isError && <p className="mt-stack text-[13px] text-flag">{t("common_error")}</p>}
        {!slots.isError && list.length === 0 && (
          <p className="mt-section rounded-2xl border border-dashed border-line-strong px-4 py-6 text-center text-[13px] text-ink-faint">
            {t("live_slots_empty")}
          </p>
        )}

        <ul className="mt-stack flex flex-col gap-inline">
          {list.map((slot) => (
            <li key={slot.id}>
              <div className="flex flex-wrap items-center gap-stack rounded-2xl border border-line bg-paper-deep px-4 py-3">
                <span className="min-w-0 flex-1">
                  <b className="block font-serif text-[15px] font-medium text-ink">{slot.name}</b>
                  <span className="mt-0.5 block truncate text-[12.5px] text-ink-faint">
                    <Truncate
                      text={[
                        slot.concludedAt ? t("live_status_concluded") : null,
                        slot.rounds > 0 ? t("live_slot_rounds", { n: slot.rounds }) : t("live_slot_no_utterance"),
                        slot.lastUtterance,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                      kind="body"
                    />
                  </span>
                </span>
                <Link
                  to="/dialogue"
                  search={{ activityId, slot: slot.id }}
                  target="_blank"
                  rel="noreferrer"
                  className={buttonStyles({ variant: "outline", size: "sm" })}
                >
                  <MessageSquare className="size-3.5" aria-hidden />
                  <span className="sr-only">{t("live_slot_open_named", { name: slot.name })}</span>
                  <span aria-hidden>{t("live_slot_open")}</span>
                </Link>
              </div>
            </li>
          ))}
        </ul>

        {finished ? (
          <p className="mt-section text-[13px] text-ink-faint">{t("live_slots_finished")}</p>
        ) : (
          <form
            noValidate
            className="mt-section flex flex-wrap items-end gap-stack"
            onSubmit={(event) => {
              event.preventDefault();
              if (validCount === null || create.isPending || !slots.data) return;
              create.mutate(validCount);
            }}
          >
            <div className="w-36">
              <Field label={t("live_slots_count")}>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={Math.max(remaining, 1)}
                  step={1}
                  value={countInput}
                  disabled={remaining === 0 || create.isPending}
                  aria-invalid={countInvalid || undefined}
                  aria-describedby={countHintId}
                  onInput={(event) => {
                    if (create.isError) create.reset();
                    setBadInput(event.currentTarget.validity.badInput);
                  }}
                  onChange={(event) => {
                    if (create.isError) create.reset();
                    setCountInput(event.target.value);
                  }}
                />
              </Field>
            </div>
            <Button type="submit" disabled={remaining === 0 || create.isPending || !slots.data || validCount === null}>
              {create.isPending ? <Spinner /> : t("live_slots_create")}
            </Button>
            {countInvalid ? (
              <p id={countHintId} role="alert" className="text-[12.5px] text-flag">
                {t("live_slots_count_invalid", { max: remaining })}
              </p>
            ) : (
              <p
                id={countHintId}
                role={create.isError ? "alert" : undefined}
                className={cn("text-[12.5px] text-ink-faint", create.isError && "text-flag")}
              >
                {create.isError ? t("common_error") : t("live_slots_cost", { n: analyses })}
              </p>
            )}
          </form>
        )}
      </Card>
    </section>
  );
}
