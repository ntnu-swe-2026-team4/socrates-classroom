import { useId, useMemo, useRef, useState } from "react";
import {
  type ActivityLive,
  IDLE_THRESHOLD_MINUTES_MAX,
  IDLE_THRESHOLD_MINUTES_MIN,
  type LiveFlag,
  type LiveTone,
  type StudentLive,
} from "@socrates/contract";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CircleHelp, Flag, TriangleAlert } from "lucide-react";
import { client } from "@/api";
import { activityLiveOptions } from "@/api/queries";
import { Button, Card, Field, Input, Spinner, cn } from "@/components/ui";
import { type MessageKey, useI18n } from "@/i18n";

const PAGE_SIZE = 50;

const statusLabel = {
  not_started: "live_status_silent",
  idle: "live_status_idle",
  active: "live_status_active",
  concluded: "live_status_concluded",
  unknown: "live_status_unknown",
} as const satisfies Record<StudentLive["status"], MessageKey>;

const flagLabel = {
  math: "live_flag_math",
  coding: "live_flag_coding",
  injection: "live_flag_injection",
  other: "live_flag_other",
} as const satisfies Record<LiveFlag["type"], MessageKey>;

const toneLabel = {
  engaged: "live_tone_engaged",
  neutral: "live_tone_neutral",
  confused: "live_tone_confused",
  dismissive: "live_tone_dismissive",
} as const satisfies Record<LiveTone, MessageKey>;

const providerNames = (providers: readonly string[]) => providers.join(", ");

const legend = [
  ["live_status_active", "live_legend_active"],
  ["live_status_idle", "live_legend_idle"],
  ["live_status_silent", "live_legend_silent"],
  ["live_status_proposed", "live_legend_proposed"],
  ["live_status_concluded", "live_legend_concluded"],
  ["live_status_unknown", "live_legend_unknown"],
] as const satisfies readonly (readonly [MessageKey, MessageKey])[];

const MINUTE_MS = 60_000;

function parseIdleThreshold(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < IDLE_THRESHOLD_MINUTES_MIN || parsed > IDLE_THRESHOLD_MINUTES_MAX)
    return null;
  return parsed;
}

function IdleThresholdForm({ activityId, current }: { activityId: string; current: number }) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const hintId = useId();
  const [draft, setDraft] = useState(String(current));
  const [lastCurrent, setLastCurrent] = useState(current);
  if (lastCurrent !== current) {
    setLastCurrent(current);
    setDraft(String(current));
  }
  const parsed = parseIdleThreshold(draft);
  const save = useMutation({
    mutationFn: (idleThresholdMinutes: number) =>
      client.activity.setIdleThreshold({ id: activityId, idleThresholdMinutes }),
    onSuccess: (saved) => {
      queryClient.setQueryData<ActivityLive>(activityLiveOptions(activityId).queryKey, (previous) =>
        previous ? { ...previous, idleThresholdMinutes: saved.idleThresholdMinutes } : previous,
      );
    },
  });
  const dirty = parsed !== null && parsed !== current;
  const invalid = parsed === null;
  const message = invalid
    ? t("live_idle_threshold_invalid", {
        min: IDLE_THRESHOLD_MINUTES_MIN,
        max: IDLE_THRESHOLD_MINUTES_MAX,
      })
    : save.isError
      ? t("common_error")
      : save.isSuccess
        ? t("live_idle_threshold_saved")
        : t("live_idle_threshold_hint");
  return (
    <form
      noValidate
      className="flex flex-wrap items-end gap-x-3 gap-y-2 border-t border-line px-4 py-3 sm:px-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (parsed !== null && dirty && !save.isPending) save.mutate(parsed);
      }}
    >
      <div className="w-36 max-w-full">
        <Field label={t("live_idle_threshold_label")}>
          <Input
            type="number"
            inputMode="numeric"
            min={IDLE_THRESHOLD_MINUTES_MIN}
            max={IDLE_THRESHOLD_MINUTES_MAX}
            step={1}
            value={draft}
            disabled={save.isPending}
            aria-invalid={invalid || undefined}
            aria-describedby={hintId}
            onChange={(event) => {
              if (save.isError || save.isSuccess) save.reset();
              setDraft(event.currentTarget.value);
            }}
          />
        </Field>
      </div>
      <Button type="submit" variant="outline" size="sm" disabled={invalid || !dirty || save.isPending}>
        {save.isPending ? <Spinner /> : t("live_idle_threshold_save")}
      </Button>
      <p
        id={hintId}
        role={invalid || save.isError ? "alert" : "status"}
        className={cn("text-[12.5px]", invalid || save.isError ? "text-flag" : "text-ink-faint")}
      >
        {message}
      </p>
    </form>
  );
}

function lastSpoke(lastActiveAt: string, asOf: string, locale: string): [MessageKey, Record<string, number | string>] {
  const minutes = Math.floor((Date.parse(asOf) - Date.parse(lastActiveAt)) / MINUTE_MS);
  if (minutes < 1) return ["live_last_just_now", {}];
  if (minutes < 60) return ["live_last_minutes", { n: minutes }];
  return [
    "live_last_at",
    { time: new Date(lastActiveAt).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }) },
  ];
}

const statusPriority = { not_started: 1, idle: 2, unknown: 3, active: 4, concluded: 5 };
const attention = (student: StudentLive) => (student.flags?.length ? 0 : statusPriority[student.status]);
const newestConcludedFirst = (a: StudentLive, b: StudentLive) =>
  (b.concludedAt ?? "").localeCompare(a.concludedAt ?? "");

function updateFlags(students: StudentLive[], previous = new Map<string, string>()) {
  const seen = new Map(previous);
  let newCount = 0;
  for (const student of students) {
    for (const flag of student.flags ?? []) {
      const key = JSON.stringify([student.id, flag.type]);
      if (seen.get(key) !== flag.id) newCount++;
      seen.set(key, flag.id);
    }
  }
  return { seen, newCount };
}

export type LiveSync = "current" | "failed" | "offline";

function HealthNotice({ snapshot }: { snapshot: ActivityLive }) {
  const { t, locale } = useI18n();
  const { systemHealth, byokQuota } = snapshot;
  const system =
    systemHealth.kind === "degraded" ? (
      <p role="alert" className="flex items-start gap-2">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          {t(systemHealth.scope === "teacher" ? "live_health_teacher_key" : "live_health_platform", {
            providers: providerNames(systemHealth.providers),
          })}
          {systemHealth.retryableAt !== null && (
            <span className="block text-ink-soft">
              {t("live_health_retry", {
                time: new Date(systemHealth.retryableAt).toLocaleTimeString(locale, {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
              })}
            </span>
          )}
        </span>
      </p>
    ) : null;
  const quota =
    byokQuota.kind === "warning" || byokQuota.kind === "exhausted" ? (
      <p role="alert" className="flex items-start gap-2">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          {t(byokQuota.kind === "exhausted" ? "live_health_byok_exhausted" : "live_health_byok_warning", {
            providers: providerNames(byokQuota.providers),
          })}
        </span>
      </p>
    ) : null;
  if (!system && !quota) return null;
  return (
    <div className="flex flex-col gap-1.5 border-y border-line bg-flag-wash px-4 py-3 text-[13px] text-flag sm:px-5">
      {system}
      {quota}
    </div>
  );
}

export function LiveBoard({
  snapshot,
  sync,
  retrying,
  onRetry,
}: {
  snapshot: ActivityLive;
  sync: LiveSync;
  retrying: boolean;
  onRetry: () => void;
}) {
  const { t, locale } = useI18n();
  const { students, asOf, idleThresholdMinutes, status: lifecycle } = snapshot;
  const heading = useRef<HTMLHeadingElement>(null);
  const [search, setSearch] = useState("");
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(0);
  const [alerts, setAlerts] = useState(() => ({ students, seen: updateFlags(students).seen, count: 0 }));
  if (students !== alerts.students) {
    const { seen, newCount } = updateFlags(students, alerts.seen);
    setAlerts({ students, seen, count: alerts.count + newCount });
  }

  const sorted = useMemo(() => {
    const collator = new Intl.Collator(locale, { numeric: true });
    return students.toSorted(
      (a, b) =>
        attention(a) - attention(b) ||
        newestConcludedFirst(a, b) ||
        collator.compare(a.name, b.name) ||
        a.id.localeCompare(b.id),
    );
  }, [locale, students]);
  const searchTerm = search.trim().toLocaleLowerCase(locale);
  const filtered = sorted.filter(
    (student) =>
      (!flaggedOnly || Boolean(student.flags?.length)) &&
      (status === "all" || student.status === status) &&
      student.name.toLocaleLowerCase(locale).includes(searchTerm),
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visiblePage = Math.min(page, pageCount - 1);
  const visibleStudents = filtered.slice(visiblePage * PAGE_SIZE, (visiblePage + 1) * PAGE_SIZE);
  const active = students.filter((student) => student.status === "active").length;
  const idle = students.filter((student) => student.status === "idle").length;
  const notStarted = students.filter((student) => student.status === "not_started").length;
  const flagged = students.filter((student) => student.flags?.length).length;
  const time = new Date(asOf).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const statItems = [
    ["live_stat_total", students.length],
    ["live_stat_active", active],
    ["live_stat_idle", idle],
    ["live_stat_silent", notStarted],
    ["live_stat_flagged", flagged],
  ] as const;

  return (
    <Card className="min-w-0 overflow-hidden">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 pt-4 sm:px-5">
        <h2 ref={heading} tabIndex={-1} className="font-serif text-lg text-ink">
          {t("live_roster_title")}
        </h2>
        {lifecycle === "finished" ? (
          <p className="text-xs text-ink-soft">{t("live_ended")}</p>
        ) : sync === "current" ? (
          <p className="text-xs text-ink-soft">{t("live_updated", { time })}</p>
        ) : (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p role="alert" className="text-xs font-medium text-flag">
              {t(sync === "offline" ? "live_offline" : "live_stale", { time })}
            </p>
            <Button variant="outline" size="sm" onClick={onRetry} disabled={retrying}>
              {t("live_retry")}
            </Button>
          </div>
        )}
      </div>

      <dl className="grid grid-cols-3 gap-3 p-4 sm:grid-cols-5 sm:px-5">
        {statItems.map(([label, count]) => (
          <div key={label} className="min-w-0 border-l border-line-strong pl-3">
            <dt className="text-xs text-ink-soft">{t(label)}</dt>
            <dd
              className={cn(
                "text-xl font-semibold tabular-nums text-ink",
                label === "live_stat_flagged" && count > 0 && "text-flag",
              )}
            >
              {count.toLocaleString(locale)}
            </dd>
          </div>
        ))}
      </dl>

      <details className="px-4 pb-3 sm:px-5">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded text-xs text-ink-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-ink [&::-webkit-details-marker]:hidden">
          <CircleHelp className="size-3.5" aria-hidden />
          {t("live_legend_toggle")}
        </summary>
        <dl className="mt-2 grid gap-x-4 gap-y-1 text-xs sm:grid-cols-[max-content_1fr]">
          {legend.map(([label, description]) => (
            <div key={label} className="contents">
              <dt className="font-medium text-ink">{t(label)}</dt>
              <dd className="mb-1.5 text-ink-soft sm:mb-0">{t(description, { minutes: idleThresholdMinutes })}</dd>
            </div>
          ))}
        </dl>
      </details>

      {lifecycle === "active" && <IdleThresholdForm activityId={snapshot.activityId} current={idleThresholdMinutes} />}

      <HealthNotice snapshot={snapshot} />

      <div className="flex flex-wrap items-center justify-between gap-x-3 px-4 sm:px-5">
        <p role="status" className={cn("text-sm font-medium text-flag", alerts.count > 0 && "py-2")}>
          {alerts.count > 0 ? t("live_new_flags", { n: alerts.count }) : ""}
        </p>
        {alerts.count > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              heading.current?.focus();
              setAlerts((current) => ({ ...current, count: 0 }));
            }}
          >
            {t("live_alert_dismiss")}
          </Button>
        )}
      </div>

      {students.length === 0 ? (
        <p className="border-t border-line p-5 text-sm text-ink-soft">{t("live_empty")}</p>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-3 border-y border-line bg-paper-deep p-4 sm:px-5">
            <div className="min-w-0 basis-full sm:max-w-xs sm:flex-1 sm:basis-auto">
              <Field label={t("live_search")}>
                <Input
                  type="search"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.currentTarget.value);
                    setPage(0);
                  }}
                />
              </Field>
            </div>
            <Field label={t("live_col_status")}>
              <select
                className="h-9 max-w-full rounded-lg border border-line-strong bg-paper px-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-ink"
                value={status}
                onChange={(event) => {
                  setStatus(event.currentTarget.value);
                  setPage(0);
                }}
              >
                <option value="all">{t("live_all_statuses")}</option>
                {Object.entries(statusLabel).map(([value, label]) => (
                  <option key={value} value={value}>
                    {t(label)}
                  </option>
                ))}
              </select>
            </Field>
            <Button
              variant={flaggedOnly ? "primary" : "outline"}
              aria-pressed={flaggedOnly}
              className="min-h-9"
              onClick={() => {
                setFlaggedOnly(!flaggedOnly);
                setPage(0);
              }}
            >
              <Flag className="size-3.5" aria-hidden />
              {t("live_filter_flagged")}
            </Button>
          </div>
          <table className="w-full table-fixed text-left text-xs sm:text-sm">
            <caption className="sr-only">{t("live_roster_title")}</caption>
            <thead className="bg-paper-deep text-ink-soft">
              <tr>
                <th scope="col" className="w-[31%] px-2 py-2.5 sm:px-5">
                  {t("live_col_name")}
                </th>
                <th scope="col" className="w-[28%] px-2 py-2.5 sm:px-5">
                  {t("live_col_status")}
                </th>
                <th scope="col" className="w-[14%] px-1 py-2.5 text-right sm:px-3">
                  {t("live_col_rounds")}
                </th>
                <th scope="col" className="w-[27%] px-2 py-2.5 sm:px-5">
                  {t("live_col_flags")}
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleStudents.map((student) => (
                <tr
                  key={student.id}
                  className={cn("border-t border-line", Boolean(student.flags?.length) && "bg-flag-wash")}
                >
                  <th scope="row" className="px-2 py-3 font-medium text-ink wrap-anywhere sm:px-5">
                    <span>{student.name}</span>
                    {student.kind === "guest" && (
                      <span className="ml-1.5 inline-block border border-line-strong bg-ember-wash px-1.5 py-0.5 text-[11px] font-medium text-ink">
                        {t("guest_badge")}
                      </span>
                    )}
                  </th>
                  <td className="px-2 py-3 text-ink-soft wrap-anywhere sm:px-5">
                    {t(statusLabel[student.status])}
                    {student.conclusionProposed && student.status !== "concluded" && (
                      <span className="block">{t("live_status_proposed")}</span>
                    )}
                    {student.status !== "unknown" && (
                      <span className="block text-xs">
                        {student.lastActiveAt === null ? (
                          t("live_last_never")
                        ) : (
                          <time
                            dateTime={student.lastActiveAt}
                            title={new Date(student.lastActiveAt).toLocaleString(locale)}
                          >
                            {t(...lastSpoke(student.lastActiveAt, asOf, locale))}
                          </time>
                        )}
                      </span>
                    )}
                    {student.tone ? (
                      <span className="block text-ink">
                        <span className="sr-only">{t("live_col_tone")}</span>
                        {t(toneLabel[student.tone])}
                      </span>
                    ) : (
                      <span className="block">
                        <span className="sr-only">{t("live_col_tone")}</span>
                        {t("live_tone_none")}
                      </span>
                    )}
                  </td>
                  <td className="px-1 py-3 text-right tabular-nums text-ink wrap-anywhere sm:px-3">
                    {student.rounds?.toLocaleString(locale) ?? "—"}
                  </td>
                  <td className="px-2 py-3 text-ink-soft wrap-anywhere sm:px-5">
                    {student.flags?.length ? (
                      <ul className="flex flex-wrap gap-x-2 gap-y-1 text-ink">
                        {student.flags.map((flag) => (
                          <li key={flag.type}>{t(flagLabel[flag.type])}</li>
                        ))}
                      </ul>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {visibleStudents.length === 0 && (
            <p className="border-t border-line p-5 text-sm text-ink-soft">{t("live_no_matches")}</p>
          )}
          {pageCount > 1 && (
            <nav
              aria-label={t("live_pagination")}
              className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 sm:px-5"
            >
              <span className="text-sm tabular-nums text-ink-soft">
                {t("live_page", { page: visiblePage + 1, total: pageCount })}
              </span>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={visiblePage === 0}
                  onClick={() => setPage(visiblePage - 1)}
                >
                  {t("live_previous")}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={visiblePage + 1 === pageCount}
                  onClick={() => setPage(visiblePage + 1)}
                >
                  {t("live_next")}
                </Button>
              </div>
            </nav>
          )}
        </>
      )}
    </Card>
  );
}
