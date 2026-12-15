import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import { classroomModerationHistoryOptions, reportMuteScopeOptions } from "@/api/queries";
import { EmptyPanel, LoadMore, PanelState } from "@/components/ClassroomCommunity";
import { cn } from "@/components/ui";
import { useI18n, useT } from "@/i18n";

type ClassroomScope = { kind: "classroom"; classroomId: string; targets: ReadonlyMap<string, { name: string }> };
type ReportScope = { kind: "report"; activityId: string; participantId: string };
type StudentScope = { kind: "student"; classroomId: string; userId: string; start: number; end: number };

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

function ReportHistory({ activityId, participantId }: ReportScope) {
  const t = useT();
  const scope = useQuery(reportMuteScopeOptions(activityId));
  if (scope.isPending || scope.isError) {
    return <PanelState pending={scope.isPending} error={scope.isError} retry={() => void scope.refetch()} />;
  }
  const participant = scope.data?.accounts.find((entry) => entry.participantId === participantId);
  if (!scope.data || !participant) return <EmptyPanel>{t("mute_history_unavailable")}</EmptyPanel>;
  if (!participant.userId) return <EmptyPanel>{t("mute_history_no_account")}</EmptyPanel>;
  const { classroomId, start, end } = scope.data;
  return <Records kind="student" classroomId={classroomId} userId={participant.userId} start={start} end={end} />;
}

function Records(scope: ClassroomScope | StudentScope) {
  return (
    <div className="space-y-5">
      <RecordList scope={scope} kind="bans" />
      <RecordList scope={scope} kind="mutes" />
    </div>
  );
}

function RecordList({ scope, kind }: { scope: ClassroomScope | StudentScope; kind: "mutes" | "bans" }) {
  const { t, locale } = useI18n();
  const heading = useId();
  const history = useInfiniteQuery(classroomModerationHistoryOptions(scope.classroomId, kind));
  const items = history.data?.pages
    .flatMap((page) => page.items)
    .filter((record) => {
      if (record.classroomId !== scope.classroomId) return false;
      if (scope.kind === "classroom") return true;
      const end = record.revokedAt ?? ("expiresAt" in record ? record.expiresAt : null);
      return (
        record.userId === scope.userId &&
        Date.parse(record.createdAt) < scope.end &&
        (end === null || Date.parse(end) > scope.start)
      );
    });
  const format = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "medium" });
  const date = (iso: string) => format.format(new Date(iso));
  return (
    <section aria-labelledby={heading} className="space-y-3 text-sm text-ink-soft">
      <h3 id={heading} className="font-medium text-ink">
        {t(kind === "bans" ? "ban_history" : "mute_history_mutes")}
      </h3>
      {items && items.length > 0 && (
        <ol className="divide-y divide-line border-t border-line">
          {items.map((record) => {
            const name = scope.kind === "classroom" ? scope.targets.get(record.userId)?.name : undefined;
            return (
              <li key={record.id} className="space-y-1 py-3 wrap-anywhere">
                {scope.kind === "classroom" && (
                  <p className="font-medium text-ink">
                    {name && name !== record.userId ? `${name} (${record.userId})` : record.userId}
                  </p>
                )}
                <p>
                  {t(kind === "bans" ? "ban_history_created" : "mute_history_created", {
                    actor: record.createdBy,
                    time: date(record.createdAt),
                  })}
                </p>
                {"expiresAt" in record && <p>{t("mute_history_expiry", { time: date(record.expiresAt) })}</p>}
                {record.revokedAt && record.revokedBy && (
                  <p>
                    {t(kind === "bans" ? "ban_history_lifted" : "mute_history_lifted", {
                      actor: record.revokedBy,
                      time: date(record.revokedAt),
                    })}
                  </p>
                )}
                <dl className="pt-1">
                  <dt className="text-xs">{t("mute_reason")}</dt>
                  <dd className="whitespace-pre-wrap text-ink">{record.reason}</dd>
                </dl>
              </li>
            );
          })}
        </ol>
      )}
      <PanelState
        pending={history.isPending}
        error={history.isError}
        retry={() => void (history.isFetchNextPageError ? history.fetchNextPage() : history.refetch())}
      />
      {history.isSuccess && items?.length === 0 && (
        <EmptyPanel>
          {t(history.hasNextPage ? "mute_history_older" : kind === "bans" ? "ban_history_empty" : "mute_history_empty")}
        </EmptyPanel>
      )}
      {history.hasNextPage && !history.isError && (
        <LoadMore pending={history.isFetching} onClick={() => void history.fetchNextPage()} />
      )}
    </section>
  );
}
