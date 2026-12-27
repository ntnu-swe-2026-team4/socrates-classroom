import type { ModerationRecord } from "@socrates/contract";
import { useInfiniteQuery, type UseInfiniteQueryResult } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import { classroomModerationHistoryOptions, reportModerationHistoryOptions } from "@/api/queries";
import { EmptyPanel, LoadMore, PanelState } from "@/components/ClassroomCommunity";
import { cn } from "@/components/ui";
import { type ModerationAccount, useModerationLabels } from "@/components/useModerationLabels";
import { useI18n, useT } from "@/i18n";

type ClassroomScope = { kind: "classroom"; classroomId: string; targets: readonly ModerationAccount[] };
type ReportScope = { kind: "report"; activityId: string; participantId: string };

export function MuteHistory(scope: ClassroomScope | ReportScope) {
  const t = useT();
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <div className="min-w-0 rounded-xl border border-line bg-card">
      <button
        type="button"
        className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl p-4 text-left text-sm font-medium text-ink hover:text-ember focus-visible:outline-2 focus-visible:outline-ember"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((value) => !value)}
      >
        {t(scope.kind === "classroom" ? "mute_history" : "mute_history_activity")}
        <ChevronDown className={cn("size-4 shrink-0", open && "rotate-180")} aria-hidden />
      </button>
      <div id={id} hidden={!open} className="px-4 pb-4">
        {open && (scope.kind === "classroom" ? <Records {...scope} /> : <ReportHistory {...scope} />)}
      </div>
    </div>
  );
}

function HistoryStatus({ history }: { history: UseInfiniteQueryResult }) {
  return (
    <>
      <PanelState
        pending={history.isPending}
        error={history.isError}
        retry={() => void (history.isFetchNextPageError ? history.fetchNextPage() : history.refetch())}
      />
      {history.hasNextPage && !history.isError && (
        <LoadMore pending={history.isFetching} onClick={() => void history.fetchNextPage()} />
      )}
    </>
  );
}

function ReportHistory({ activityId, participantId }: ReportScope) {
  const t = useT();
  const history = useInfiniteQuery(reportModerationHistoryOptions(activityId, participantId));
  const pages = history.data?.pages ?? [];
  const bans = pages.flatMap((page) => (page.kind === "records" ? page.bans.items : []));
  const mutes = pages.flatMap((page) => (page.kind === "records" ? page.mutes.items : []));
  const label = useModerationLabels([], [...bans, ...mutes]);
  if (history.isPending || (history.isError && !history.isFetchNextPageError))
    return <HistoryStatus history={history} />;
  const current = pages.at(-1);
  if (current?.kind === "no_account") return <EmptyPanel>{t("mute_history_no_account")}</EmptyPanel>;
  if (current?.kind !== "records") return <EmptyPanel>{t("mute_history_unavailable")}</EmptyPanel>;
  return (
    <div className="space-y-5">
      <RecordList kind="bans" items={bans} label={label} />
      <RecordList kind="mutes" items={mutes} label={label} />
      <HistoryStatus history={history} />
    </div>
  );
}

function Records({ classroomId, targets }: ClassroomScope) {
  const banHistory = useInfiniteQuery(classroomModerationHistoryOptions(classroomId, "bans"));
  const muteHistory = useInfiniteQuery(classroomModerationHistoryOptions(classroomId, "mutes"));
  const bans = banHistory.data?.pages.flatMap((page) => page.items);
  const mutes = muteHistory.data?.pages.flatMap((page) => page.items);
  const label = useModerationLabels(targets, [...(bans ?? []), ...(mutes ?? [])]);
  return (
    <div className="space-y-5">
      <RecordList kind="bans" items={bans} label={label} showTarget />
      <HistoryStatus history={banHistory} />
      <RecordList kind="mutes" items={mutes} label={label} showTarget />
      <HistoryStatus history={muteHistory} />
    </div>
  );
}

type ListProps = {
  kind: "mutes" | "bans";
  items: readonly ModerationRecord[] | undefined;
  label: (id: string) => string;
  showTarget?: boolean;
};

function RecordList({ kind, items, label, showTarget }: ListProps) {
  const { t, locale } = useI18n();
  const heading = useId();
  const format = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "medium" });
  const date = (iso: string) => format.format(new Date(iso));
  return (
    <section aria-labelledby={heading} className="space-y-3 text-sm text-ink-soft">
      <h3 id={heading} className="font-medium text-ink">
        {t(kind === "bans" ? "ban_history" : "mute_history_mutes")}
      </h3>
      {items && items.length > 0 && (
        <ol className="divide-y divide-line border-t border-line">
          {items.map((record) => (
            <li key={record.id} className="space-y-1 py-3 wrap-anywhere">
              {showTarget && <p className="font-medium text-ink">{label(record.userId)}</p>}
              <p>
                {t(kind === "bans" ? "ban_history_created" : "mute_history_created", {
                  actor: label(record.createdBy),
                  time: date(record.createdAt),
                })}
              </p>
              {"expiresAt" in record && <p>{t("mute_history_expiry", { time: date(record.expiresAt) })}</p>}
              {record.revokedAt && record.revokedBy && (
                <p>
                  {t(kind === "bans" ? "ban_history_lifted" : "mute_history_lifted", {
                    actor: label(record.revokedBy),
                    time: date(record.revokedAt),
                  })}
                </p>
              )}
              <dl className="pt-1">
                <dt className="text-xs">{t("mute_reason")}</dt>
                <dd className="whitespace-pre-wrap text-ink">{record.reason}</dd>
              </dl>
            </li>
          ))}
        </ol>
      )}
      {items?.length === 0 && (
        <EmptyPanel>{t(kind === "bans" ? "ban_history_empty" : "mute_history_empty")}</EmptyPanel>
      )}
    </section>
  );
}
