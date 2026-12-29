import { useInfiniteQuery } from "@tanstack/react-query";
import type { ClassroomDispositionRecord } from "@socrates/contract";
import { classroomDispositionsOptions } from "@/api/queries";
import { EmptyPanel, LoadMore, PanelState } from "@/components/ClassroomCommunity";
import { useI18n, useT } from "@/i18n";

function actionLabelKey(action: ClassroomDispositionRecord["action"]) {
  return action === "ban" ? "disposition_action_ban" : "disposition_action_mute";
}

function statusLabelKey(status: ClassroomDispositionRecord["status"]) {
  return status === "active"
    ? "disposition_status_active"
    : status === "expired"
      ? "disposition_status_expired"
      : "disposition_status_revoked";
}

export function DispositionRecordList({ records }: { records: readonly ClassroomDispositionRecord[] }) {
  const { t, locale } = useI18n();
  const format = (iso: string) => new Date(iso).toLocaleString(locale);
  if (records.length === 0) return null;
  return (
    <ol className="flex flex-col gap-2">
      {records.map((record) => (
        <li key={record.id} className="rounded-xl border border-line bg-paper p-4 text-sm wrap-anywhere">
          <p className="font-medium text-ink">
            {record.userName ?? t("disposition_former_account")} · {t(actionLabelKey(record.action))} ·{" "}
            {t(statusLabelKey(record.status))}
          </p>
          <p className="mt-1 text-xs text-ink-soft">
            {t("disposition_recorded", {
              actor: record.actorName ?? t("disposition_former_account"),
              time: format(record.createdAt),
            })}
          </p>
          {record.expiresAt !== null && (
            <p className="text-xs text-ink-soft">{t("disposition_expires", { time: format(record.expiresAt) })}</p>
          )}
          {record.revokedAt !== null && record.revokedBy !== null && (
            <p className="text-xs text-ink-soft">
              {t("disposition_revoked", {
                actor: record.revokedByName ?? t("disposition_former_account"),
                time: format(record.revokedAt),
              })}
            </p>
          )}
          <dl className="mt-2">
            <dt className="text-xs text-ink-soft">{t("disposition_reason")}</dt>
            <dd className="whitespace-pre-wrap text-ink">{record.reason}</dd>
          </dl>
        </li>
      ))}
    </ol>
  );
}

export function DispositionHistory({
  classroomId,
  records,
}: {
  classroomId: string;
  records?: readonly ClassroomDispositionRecord[];
}) {
  const t = useT();
  const history = useInfiniteQuery({
    ...classroomDispositionsOptions(classroomId),
    enabled: records === undefined,
  });
  const items = records ?? history.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <section className="flex flex-col gap-3">
      <h3 className="font-serif text-lg text-ink">{t("disposition_history")}</h3>
      {records === undefined && (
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
      )}
      {items.length === 0 && !history.isPending && <EmptyPanel>{t("disposition_history_empty")}</EmptyPanel>}
      <DispositionRecordList records={items} />
    </section>
  );
}
