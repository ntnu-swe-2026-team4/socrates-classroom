import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import {
  ADMIN_USAGE_DIMENSIONS,
  type AdminUsageDimension,
  USAGE_BUCKETS,
  USAGE_DIMENSIONS,
  USAGE_SOURCES,
  type UsageBucket,
  type UsageDimension,
  type UsagePoint,
  type UsageSource,
} from "@socrates/contract";
import { BarChart3 } from "lucide-react";
import { useState } from "react";
import {
  adminUsageBreakdownOptions,
  adminUsageDetailOptions,
  adminUsageSeriesOptions,
  adminUsageTotalsOptions,
  usageBreakdownOptions,
  usageDetailOptions,
  usageSeriesOptions,
  usageTotalsOptions,
} from "@/api/queries";
import { Card, Segmented, cn } from "@/components/ui";
import { useI18n, useT } from "@/i18n";

const BUCKET_MS: Record<UsageBucket, number> = {
  hour: 3_600_000,
  day: 86_400_000,
  week: 7 * 86_400_000,
};

const BAR_MS: Record<UsageBucket, number> = { hour: 10, day: 14, week: 20 };

/** Continuous bucket axis over [from, to) — the server returns only non-empty
 * points, the chart fills the gaps so the shape of quiet time stays visible.
 * Weeks are Monday-anchored, mirroring the server's `bucketExpr`/`bucketFloor`
 * grid (the epoch-floor grid alone is Thursday-anchored and would miss every
 * server point). */
function bucketAxis(from: string, to: string, bucket: UsageBucket): string[] {
  const axis: string[] = [];
  const size = BUCKET_MS[bucket];
  let at = Math.floor(Date.parse(from) / size) * size;
  if (bucket === "week") {
    const monday = new Date(at);
    monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
    at = monday.getTime();
  }
  const end = Date.parse(to);
  while (at < end && axis.length < 120) {
    axis.push(new Date(at).toISOString());
    at += size;
  }
  return axis;
}

function UsageMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] uppercase tracking-wide text-ink-faint">{label}</div>
      <div className="font-mono text-[15px] text-ink">{value}</div>
    </div>
  );
}

interface UsageObservationProps {
  variant: "teacher" | "admin";
}

/** Isomorphic LLM usage observation panel (#627): bucketed time series, ranked
 * breakdowns, and click-through request detail. Shared by the teacher settings
 * (own usage) and the admin console (platform + teacher pools). */
export function UsageObservation({ variant }: UsageObservationProps) {
  const t = useT();
  const { locale } = useI18n();
  // The bucket grid is UTC (labeled below), so the range label formats in UTC too.
  const formatDate = (iso: string) => new Date(iso).toLocaleDateString(locale, { timeZone: "UTC" });
  const admin = variant === "admin";

  const [bucket, setBucket] = useState<UsageBucket>("day");
  const [dimension, setDimension] = useState<UsageDimension | AdminUsageDimension>("provider");
  const teacherDimension: UsageDimension = dimension === "credential" ? "provider" : dimension;
  const activeDimension = admin ? dimension : teacherDimension;
  const [source, setSource] = useState<UsageSource>("all");
  const [selected, setSelected] = useState<string | null>(null);

  const teacherSeries = useQuery({ ...usageSeriesOptions({ bucket }), enabled: !admin });
  const adminSeries = useQuery({ ...adminUsageSeriesOptions({ source, bucket }), enabled: admin });
  const seriesQuery = admin ? adminSeries : teacherSeries;
  const teacherTotals = useQuery({ ...usageTotalsOptions({}), enabled: !admin });
  const adminTotals = useQuery({ ...adminUsageTotalsOptions({ source }), enabled: admin });
  const totalsQuery = admin ? adminTotals : teacherTotals;
  const teacherBreakdown = useQuery({ ...usageBreakdownOptions({ dimension: teacherDimension }), enabled: !admin });
  const adminBreakdown = useQuery({
    ...adminUsageBreakdownOptions({ source, dimension: activeDimension }),
    enabled: admin,
  });
  const breakdownQuery = admin ? adminBreakdown : teacherBreakdown;
  const teacherDetail = useInfiniteQuery({
    ...usageDetailOptions({ bucket, at: selected ?? "", limit: 30 }),
    enabled: !admin && selected !== null,
  });
  const adminDetail = useInfiniteQuery({
    ...adminUsageDetailOptions({ source, bucket, at: selected ?? "", limit: 30 }),
    enabled: admin && selected !== null,
  });
  const detailQuery = admin ? adminDetail : teacherDetail;

  const series = seriesQuery.data;
  const points = new Map((series?.points ?? []).map((point) => [point.bucketStart, point]));
  const axis = series ? bucketAxis(series.from, series.to, bucket) : [];
  const max = Math.max(1, ...axis.map((start) => points.get(start)?.totalTokens ?? 0));

  const totals = totalsQuery.data;
  const breakdown = breakdownQuery.data;
  const maxShare = Math.max(1, ...(breakdown?.items ?? []).map((item) => item.totalTokens));

  const detailItems = (detailQuery.data?.pages ?? []).flatMap((page) => page.items);

  const barLabel = (point: UsagePoint) => t("usage_bar_aria", { tokens: point.totalTokens, requests: point.requests });

  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 font-serif text-base text-ink">
          <BarChart3 className="size-4 text-ink-soft" aria-hidden />
          {t("usage_panel_title")}
        </h3>
        <Segmented
          label={t("usage_bucket_label")}
          value={bucket}
          onChange={(value) => {
            setBucket(value);
            setSelected(null);
          }}
          items={USAGE_BUCKETS.map((value) => ({ value, label: t(`usage_bucket_${value}`) }))}
        />
      </div>

      {admin && (
        <div className="mb-4">
          <Segmented
            label={t("usage_source_label")}
            value={source}
            onChange={setSource}
            items={USAGE_SOURCES.map((value) => ({ value, label: t(`usage_source_${value}`) }))}
          />
        </div>
      )}

      {totals && (
        <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <UsageMetric label={t("usage_metric_requests")} value={totals.requests.toLocaleString()} />
          <UsageMetric label={t("usage_metric_tokens_total")} value={totals.totalTokens.toLocaleString()} />
          <UsageMetric label={t("usage_metric_tokens_in")} value={totals.inputTokens.toLocaleString()} />
          <UsageMetric label={t("usage_metric_tokens_out")} value={totals.outputTokens.toLocaleString()} />
        </div>
      )}

      <div className="mb-1 text-[12px] text-ink-faint">
        {series ? `${t("usage_range", { from: formatDate(series.from), to: formatDate(series.to) })} · UTC` : ""}
      </div>
      {seriesQuery.isError ? (
        <p className="py-6 text-center text-[13px] text-ink-faint">{t("usage_empty")}</p>
      ) : series === undefined ? (
        <p aria-busy className="py-6 text-center text-[13px] text-ink-faint">
          {t("usage_loading")}
        </p>
      ) : (
        <fieldset
          aria-label={t("usage_chart_label")}
          className="flex h-28 items-end gap-0.5 overflow-x-auto rounded-none border-0 p-0 pb-1"
        >
          {axis.map((start) => {
            const point = points.get(start);
            const value = point?.totalTokens ?? 0;
            const isSelected = selected === start;
            return (
              <button
                key={start}
                type="button"
                aria-pressed={isSelected}
                aria-label={point ? barLabel(point) : t("usage_bucket_empty")}
                title={point ? barLabel(point) : t("usage_bucket_empty")}
                onClick={() => setSelected(isSelected ? null : start)}
                style={{ minWidth: BAR_MS[bucket], height: `${Math.max(value > 0 ? 4 : 2, (value / max) * 100)}%` }}
                className={cn(
                  "flex-1 rounded-t-sm transition-colors",
                  value === 0 ? "bg-paper-deep" : isSelected ? "bg-ember" : "bg-ink-soft/60 hover:bg-ink-soft",
                )}
              />
            );
          })}
        </fieldset>
      )}
      <p className="mt-1 text-[11px] text-ink-faint">{t("usage_chart_hint")}</p>

      {selected !== null && (
        <div className="mt-5 border-t border-line pt-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-[13px] font-semibold text-ink">{t("usage_detail_title")}</h4>
            <span className="font-mono text-[12px] text-ink-faint">{selected.slice(0, 16).replace("T", " ")} UTC</span>
          </div>
          {detailItems.length === 0 ? (
            <p className="py-3 text-[13px] text-ink-faint">{t("usage_detail_empty")}</p>
          ) : (
            <ul className="divide-y divide-line">
              {detailItems.map((item) => (
                <li
                  key={`${item.source}:${item.id}`}
                  className="flex flex-wrap items-center gap-x-3 gap-y-0.5 py-2 text-[12px]"
                >
                  <span className="font-mono text-ink-faint">
                    {new Date(item.createdAt).toLocaleTimeString(undefined, {
                      timeZone: "UTC",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  <span className="font-medium text-ink">{item.provider}</span>
                  <span className="min-w-0 flex-1 truncate text-ink-soft">{item.model}</span>
                  {admin && (
                    <span className="rounded-sm bg-paper-deep px-1.5 py-0.5 font-mono text-[11px] text-ink-faint">
                      {item.source}
                    </span>
                  )}
                  <span className="font-mono text-ink-soft">{item.totalTokens.toLocaleString()} tok</span>
                  <span className="w-16 text-right font-mono text-ink-faint">${item.costUsd.toFixed(4)}</span>
                </li>
              ))}
            </ul>
          )}
          {detailQuery.hasNextPage && (
            <button
              type="button"
              onClick={() => void detailQuery.fetchNextPage()}
              className="mt-2 text-[12px] text-ink-soft underline underline-offset-2 hover:text-ink"
            >
              {t("usage_load_more")}
            </button>
          )}
        </div>
      )}

      <div className="mt-5 border-t border-line pt-4">
        <div className="mb-3">
          <Segmented
            label={t("usage_dimension_label")}
            value={dimension}
            onChange={setDimension}
            items={(admin ? ADMIN_USAGE_DIMENSIONS : USAGE_DIMENSIONS).map((value) => ({
              value,
              label: t(`usage_dimension_${value}`),
            }))}
          />
        </div>
        {(breakdown?.items.length ?? 0) === 0 ? (
          <p className="py-2 text-[13px] text-ink-faint">{t("usage_empty")}</p>
        ) : (
          <ol className="space-y-2">
            {breakdown?.items.map((item) => (
              <li key={item.key} className="text-[12px]">
                <div className="flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate font-medium text-ink">{item.key}</span>
                  <span className="shrink-0 font-mono text-ink-faint">
                    {item.totalTokens.toLocaleString()} tok · {item.requests} req · ${item.costUsd.toFixed(4)}
                  </span>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-paper-deep">
                  <div
                    className="h-full rounded-full bg-ember"
                    style={{ width: `${(item.totalTokens / maxShare) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </Card>
  );
}
