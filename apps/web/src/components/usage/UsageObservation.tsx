import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import {
  ADMIN_USAGE_DIMENSIONS,
  type AdminUsageDimension,
  USAGE_BUCKETS,
  USAGE_DIMENSIONS,
  USAGE_SOURCES,
  type UsageBreakdownItem,
  type UsageBucket,
  type UsageDetailItem,
  type UsageDimension,
  type UsageSource,
  type UsageTotals,
} from "@socrates/contract";
import { BarChart3 } from "lucide-react";
import { type ReactNode, useState } from "react";
import {
  adminUsageBreakdownOptions,
  adminUsageDetailOptions,
  adminUsageSeriesOptions,
  adminUsageTotalsOptions,
  teacherKeysOptions,
  usageBreakdownOptions,
  usageDetailOptions,
  usageSeriesOptions,
  usageTotalsOptions,
} from "@/api/queries";
import { Card, Segmented, cn } from "@/components/ui";
import { type Translate, useI18n, useT } from "@/i18n";

const BUCKET_MS: Record<UsageBucket, number> = {
  hour: 3_600_000,
  day: 86_400_000,
  week: 7 * 86_400_000,
};

const BAR_MS: Record<UsageBucket, number> = { hour: 10, day: 14, week: 20 };

const USAGE_METRICS = ["tokens", "cost"] as const;
type UsageMetric = (typeof USAGE_METRICS)[number];

type Measured = Pick<UsageTotals, "totalTokens" | "costUsd">;

const zero: Measured = { totalTokens: 0, costUsd: 0 };

const measure = (row: Measured, metric: UsageMetric): number => (metric === "cost" ? row.costUsd : row.totalTokens);

/** Sub-dollar amounts keep four decimals: a single request often costs a fraction of a cent. */
function formatUsd(value: number): string {
  return `$${value >= 1 ? value.toFixed(2) : value.toFixed(4)}`;
}

function formatMetric(value: number, metric: UsageMetric): string {
  return metric === "cost" ? formatUsd(value) : `${value.toLocaleString()} tok`;
}

const shareOf = (part: number, total: number): number => (total > 0 ? Math.round((part / total) * 100) : 0);

/** Bucket start as a UTC label: date and hour for hourly buckets, date otherwise. */
function bucketLabel(start: string, bucket: UsageBucket): string {
  return bucket === "hour" ? `${start.slice(0, 13).replace("T", " ")}:00` : start.slice(0, 10);
}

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

/** Admin owner labels (#626): a teacher's name, or "Platform key · provider ····last4". */
function credentialLabel(item: UsageBreakdownItem, t: Translate): string {
  if (item.key.startsWith("admin:")) return `${t("usage_owner_platform")} · ${item.ownerName ?? item.key.slice(6)}`;
  return item.ownerName ?? item.key;
}

function detailOwnerLabel(item: UsageDetailItem, t: Translate): string {
  if (item.source === "admin") {
    return item.ownerName ? `${t("usage_owner_platform")} · ${item.ownerName}` : t("usage_owner_platform");
  }
  return item.ownerName ?? t("usage_source_teacher");
}

function UsageMetricTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] uppercase tracking-wide text-ink-faint">{label}</div>
      <div className="font-mono text-[15px] text-ink">{value}</div>
    </div>
  );
}

function StatusLine({ children, busy }: { children: ReactNode; busy?: boolean }) {
  return (
    <p aria-busy={busy} className="py-3 text-center text-[13px] text-ink-faint">
      {children}
    </p>
  );
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  const t = useT();
  return (
    <div role="alert" className="flex flex-wrap items-center justify-center gap-3 py-3 text-[13px] text-ink-faint">
      <span>{t("usage_error")}</span>
      <button type="button" onClick={onRetry} className="text-ink-soft underline underline-offset-2 hover:text-ink">
        {t("usage_retry")}
      </button>
    </div>
  );
}

interface UsageObservationProps {
  variant: "teacher" | "admin";
}

/** Isomorphic LLM usage observation panel (#627, #625, #626): bucketed time
 * series, ranked breakdowns, and click-through request detail. Shared by the
 * teacher settings (own usage) and the admin console (platform + teacher pools). */
export function UsageObservation({ variant }: UsageObservationProps) {
  const t = useT();
  const { locale } = useI18n();
  // The bucket grid is UTC (labeled below), so the range label formats in UTC too.
  const formatDate = (iso: string) => new Date(iso).toLocaleDateString(locale, { timeZone: "UTC" });
  const admin = variant === "admin";

  const [bucket, setBucket] = useState<UsageBucket>("day");
  const [metric, setMetric] = useState<UsageMetric>("tokens");
  const [dimension, setDimension] = useState<UsageDimension | AdminUsageDimension>("provider");
  const teacherDimension: UsageDimension = dimension === "credential" ? "provider" : dimension;
  const activeDimension = admin ? dimension : teacherDimension;
  const [source, setSource] = useState<UsageSource>("all");
  const [selected, setSelected] = useState<string | null>(null);

  const keysQuery = useQuery({ ...teacherKeysOptions, enabled: !admin });
  const teacherSeries = useQuery({ ...usageSeriesOptions({ bucket }), enabled: !admin });
  const adminSeries = useQuery({ ...adminUsageSeriesOptions({ source, bucket }), enabled: admin });
  const seriesQuery = admin ? adminSeries : teacherSeries;
  const series = seriesQuery.data;
  // Totals, the pool split and the ranking cover exactly the chart's window, so every number on screen
  // agrees whatever the bucket size (the server's default window differs per bucket).
  const range = series ? { from: series.from, to: series.to } : {};
  const hasRange = series !== undefined;
  // A series refetch moves `to`, which re-keys these queries; keep the last numbers on screen meanwhile.
  const ranged = { placeholderData: keepPreviousData };
  const teacherTotals = useQuery({ ...usageTotalsOptions(range), ...ranged, enabled: !admin && hasRange });
  const adminTotals = useQuery({
    ...adminUsageTotalsOptions({ source, ...range }),
    ...ranged,
    enabled: admin && hasRange,
  });
  const totalsQuery = admin ? adminTotals : teacherTotals;
  // "All" splits into the two pools so the admin can tell platform spend from teacher spend.
  const platformTotals = useQuery({
    ...adminUsageTotalsOptions({ source: "platform", ...range }),
    ...ranged,
    enabled: admin && source === "all" && hasRange,
  });
  const teacherPoolTotals = useQuery({
    ...adminUsageTotalsOptions({ source: "teacher", ...range }),
    ...ranged,
    enabled: admin && source === "all" && hasRange,
  });
  const teacherBreakdown = useQuery({
    ...usageBreakdownOptions({ dimension: teacherDimension, ...range }),
    ...ranged,
    enabled: !admin && hasRange,
  });
  const adminBreakdown = useQuery({
    ...adminUsageBreakdownOptions({ source, dimension: activeDimension, ...range }),
    ...ranged,
    enabled: admin && hasRange,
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

  const totals = totalsQuery.data;

  // No key and nothing recorded: point the teacher at the key form instead of an empty chart.
  if (!admin && keysQuery.data?.length === 0 && totals?.requests === 0) {
    return (
      <Card className="p-5">
        <h3 className="mb-2 flex items-center gap-2 font-serif text-base text-ink">
          <BarChart3 className="size-4 text-ink-soft" aria-hidden />
          {t("usage_panel_title")}
        </h3>
        <p className="text-[13px] text-ink-soft">{t("usage_no_keys")}</p>
        <a
          href="#provider-keys"
          className="mt-2 inline-block text-[13px] text-ember underline decoration-ember/40 underline-offset-2 hover:decoration-ember"
        >
          {t("usage_no_keys_action")}
        </a>
      </Card>
    );
  }

  const points = new Map((series?.points ?? []).map((point) => [point.bucketStart, point]));
  const axis = series ? bucketAxis(series.from, series.to, bucket) : [];
  const max = Math.max(Number.MIN_VALUE, ...axis.map((start) => measure(points.get(start) ?? zero, metric)));

  const breakdownItems = [...(breakdownQuery.data?.items ?? [])].sort(
    (a, b) => measure(b, metric) - measure(a, metric),
  );
  const breakdownTotal = breakdownItems.reduce((sum, item) => sum + measure(item, metric), 0);
  const maxShare = Math.max(Number.MIN_VALUE, ...breakdownItems.map((item) => measure(item, metric)));

  const detailItems = (detailQuery.data?.pages ?? []).flatMap((page) => page.items);

  const platformShare = platformTotals.data ? measure(platformTotals.data, metric) : undefined;
  const teacherShare = teacherPoolTotals.data ? measure(teacherPoolTotals.data, metric) : undefined;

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

      <div className="mb-4 flex flex-wrap items-center gap-3">
        {admin && (
          <Segmented
            label={t("usage_source_label")}
            value={source}
            onChange={setSource}
            items={USAGE_SOURCES.map((value) => ({ value, label: t(`usage_source_${value}`) }))}
          />
        )}
        <Segmented
          label={t("usage_metric_label")}
          value={metric}
          onChange={setMetric}
          items={USAGE_METRICS.map((value) => ({ value, label: t(`usage_metric_${value}`) }))}
        />
      </div>

      {seriesQuery.isError ? null : totalsQuery.isError ? (
        <LoadError onRetry={() => void totalsQuery.refetch()} />
      ) : totals === undefined ? (
        <StatusLine busy>{t("usage_loading")}</StatusLine>
      ) : (
        <div className="mb-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <UsageMetricTile label={t("usage_metric_cost")} value={formatUsd(totals.costUsd)} />
            <UsageMetricTile label={t("usage_metric_requests")} value={totals.requests.toLocaleString()} />
            <UsageMetricTile label={t("usage_metric_tokens_total")} value={totals.totalTokens.toLocaleString()} />
            <UsageMetricTile label={t("usage_metric_tokens_in")} value={totals.inputTokens.toLocaleString()} />
            <UsageMetricTile label={t("usage_metric_tokens_out")} value={totals.outputTokens.toLocaleString()} />
          </div>
          {admin && source === "all" && (platformTotals.isError || teacherPoolTotals.isError) && (
            <LoadError
              onRetry={() => {
                void platformTotals.refetch();
                void teacherPoolTotals.refetch();
              }}
            />
          )}
          {admin && source === "all" && platformShare !== undefined && teacherShare !== undefined && (
            <p className="mt-2 text-[12px] text-ink-soft">
              {t("usage_split", {
                platform: formatMetric(platformShare, metric),
                platformPct: shareOf(platformShare, platformShare + teacherShare),
                teacher: formatMetric(teacherShare, metric),
                teacherPct: shareOf(teacherShare, platformShare + teacherShare),
              })}
            </p>
          )}
        </div>
      )}

      <div className="mb-1 text-[12px] text-ink-faint">
        {series ? `${t("usage_range", { from: formatDate(series.from), to: formatDate(series.to) })} · UTC` : ""}
      </div>
      {seriesQuery.isError ? (
        <LoadError onRetry={() => void seriesQuery.refetch()} />
      ) : series === undefined ? (
        <StatusLine busy>{t("usage_loading")}</StatusLine>
      ) : (
        <>
          {series.points.length === 0 && <StatusLine>{t("usage_empty")}</StatusLine>}
          <fieldset
            aria-label={t("usage_chart_label")}
            className="flex h-28 items-end gap-0.5 overflow-x-auto rounded-none border-0 p-0 pb-1"
          >
            {axis.map((start) => {
              const point = points.get(start);
              const value = point ? measure(point, metric) : 0;
              const isSelected = selected === start;
              const time = bucketLabel(start, bucket);
              const label = point
                ? t("usage_bar_aria", {
                    time,
                    tokens: point.totalTokens.toLocaleString(),
                    requests: point.requests.toLocaleString(),
                    cost: formatUsd(point.costUsd),
                  })
                : t("usage_bucket_empty", { time });
              return (
                <button
                  key={start}
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={label}
                  title={label}
                  onClick={() => setSelected(isSelected ? null : start)}
                  style={{
                    minWidth: BAR_MS[bucket],
                    height: `${Math.max(value > 0 ? 4 : 2, (value / max) * 100)}%`,
                  }}
                  className={cn(
                    "flex-1 rounded-t-sm transition-colors",
                    value === 0 ? "bg-paper-deep" : isSelected ? "bg-ember" : "bg-ink-soft/60 hover:bg-ink-soft",
                    value === 0 && isSelected && "outline outline-1 outline-ember",
                  )}
                />
              );
            })}
          </fieldset>
        </>
      )}
      <p className="mt-1 text-[11px] text-ink-faint">{t("usage_chart_hint")}</p>

      {selected !== null && (
        <div className="mt-5 border-t border-line pt-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-[13px] font-semibold text-ink">{t("usage_detail_title")}</h4>
            <div className="flex items-center gap-3">
              <span className="font-mono text-[12px] text-ink-faint">{bucketLabel(selected, bucket)} UTC</span>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="text-[12px] text-ink-soft underline underline-offset-2 hover:text-ink"
              >
                {t("usage_detail_clear")}
              </button>
            </div>
          </div>
          {detailQuery.isError ? (
            <LoadError onRetry={() => void detailQuery.refetch()} />
          ) : detailQuery.isPending ? (
            <StatusLine busy>{t("usage_loading")}</StatusLine>
          ) : detailItems.length === 0 ? (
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
                    <span className="rounded-sm bg-paper-deep px-1.5 py-0.5 text-[11px] text-ink-faint">
                      {detailOwnerLabel(item, t)}
                    </span>
                  )}
                  <span className="font-mono text-ink-soft">
                    {t("usage_detail_tokens", {
                      input: item.inputTokens.toLocaleString(),
                      output: item.outputTokens.toLocaleString(),
                      total: item.totalTokens.toLocaleString(),
                    })}
                  </span>
                  <span className="w-16 text-right font-mono text-ink-faint">{formatUsd(item.costUsd)}</span>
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
        {seriesQuery.isError ? null : breakdownQuery.isError ? (
          <LoadError onRetry={() => void breakdownQuery.refetch()} />
        ) : breakdownQuery.data === undefined ? (
          <StatusLine busy>{t("usage_loading")}</StatusLine>
        ) : breakdownItems.length === 0 ? (
          <p className="py-2 text-[13px] text-ink-faint">{t("usage_empty")}</p>
        ) : (
          <ol className="space-y-2">
            {breakdownItems.map((item) => {
              const value = measure(item, metric);
              return (
                <li key={item.key} className="text-[12px]">
                  <div className="flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate font-medium text-ink">
                      {activeDimension === "credential" ? credentialLabel(item, t) : item.key}
                    </span>
                    <span className="shrink-0 font-mono text-ink-faint">
                      {item.totalTokens.toLocaleString()} tok · {item.requests} req · {formatUsd(item.costUsd)} ·{" "}
                      {shareOf(value, breakdownTotal)}%
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-paper-deep">
                    <div className="h-full rounded-full bg-ember" style={{ width: `${(value / maxShare) * 100}%` }} />
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </Card>
  );
}
