import { useQuery } from "@tanstack/react-query";
import { Wallet } from "lucide-react";
import { teacherKeysOptions, usageTotalsOptions } from "@/api/queries";
import { Card } from "@/components/ui";
import { useT } from "@/i18n";
import { formatUsd, UsageMetricTile } from "./UsageObservation";

export function utcMonthStart(now: Date): string {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}-01T00:00:00.000Z`;
}

export function utcMonthLabel(now: Date): string {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function MonthlyUsageCard({ now = new Date() }: { now?: Date }) {
  const t = useT();
  const from = utcMonthStart(now);
  const keysQuery = useQuery(teacherKeysOptions);
  const hasKeys = (keysQuery.data?.length ?? 0) > 0;
  const totalsQuery = useQuery({ ...usageTotalsOptions({ from }), enabled: hasKeys });
  const totals = totalsQuery.data;

  if (!hasKeys) return null;

  return (
    <Card>
      <div className="flex flex-wrap items-baseline justify-between gap-inline">
        <h3 className="flex items-center gap-inline font-serif text-base text-ink">
          <Wallet className="size-4 text-ink-soft" aria-hidden />
          {t("usage_month_title")}
        </h3>
        <span className="font-mono text-[12px] text-ink-faint">
          {t("usage_month_label", { month: utcMonthLabel(now) })}
        </span>
      </div>
      <p className="mt-1 text-[13px] text-ink-soft">{t("usage_month_subtitle")}</p>
      {totalsQuery.isError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-center gap-stack py-3 text-[13px] text-ink-faint"
        >
          <span>{t("usage_error")}</span>
          <button
            type="button"
            onClick={() => void totalsQuery.refetch()}
            className="text-ink-soft underline underline-offset-2 hover:text-ink"
          >
            {t("usage_retry")}
          </button>
        </div>
      ) : totals === undefined ? (
        <p aria-busy className="py-3 text-center text-[13px] text-ink-faint">
          {t("usage_loading")}
        </p>
      ) : totals.requests === 0 ? (
        <p className="py-3 text-center text-[13px] text-ink-faint">{t("usage_month_empty")}</p>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-stack sm:grid-cols-3">
          <UsageMetricTile label={t("usage_metric_cost")} value={formatUsd(totals.costUsd)} />
          <UsageMetricTile label={t("usage_metric_requests")} value={totals.requests.toLocaleString()} />
          <UsageMetricTile label={t("usage_metric_tokens_total")} value={totals.totalTokens.toLocaleString()} />
        </div>
      )}
    </Card>
  );
}
