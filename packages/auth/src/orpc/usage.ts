import {
  AdminUsageBreakdownQuerySchema,
  AdminUsageDetailQuerySchema,
  AdminUsageSeriesQuerySchema,
  AdminUsageTotalsQuerySchema,
  UsageBreakdownQuerySchema,
  UsageDetailQuerySchema,
  UsageSeriesQuerySchema,
  UsageTotalsQuerySchema,
  UsageBreakdownSchema,
  UsageDetailPageSchema,
  UsageSeriesSchema,
  UsageTotalsSchema,
  type UsageBucket,
} from "@socrates/contract";
import type { RestContext } from "@socrates/contract/orpc";
import type { AuthPorts, AuthImplementer } from "./ports";
import { requireAdminOf, requireUserOf } from "./ports";
import {
  adminUsageFrom,
  detailWindow,
  resolveRange,
  teacherUsageFrom,
  teacherUsageScope,
  usageBreakdown,
  usageDetail,
  usageSeries,
  usageTotals,
} from "./usage-core";

export function registerUsage(implementer: AuthImplementer, ports: AuthPorts, context: RestContext) {
  const series = implementer.settings.usage.series.handler(async ({ input }) => {
    const user = requireUserOf(context);
    const query = UsageSeriesQuerySchema.parse(input);
    const range = resolveRange(query, query.bucket);
    const scope = teacherUsageScope(user);
    const from = teacherUsageFrom(scope);
    const points = await usageSeries(ports.db, from, query.bucket, scopedParamsOf(scope, range));
    return UsageSeriesSchema.parse({ bucket: query.bucket, from: range.from, to: range.to, points });
  });

  const breakdown = implementer.settings.usage.breakdown.handler(async ({ input }) => {
    const user = requireUserOf(context);
    const query = UsageBreakdownQuerySchema.parse(input);
    const range = resolveRange(query, "day");
    const scope = teacherUsageScope(user);
    const from = teacherUsageFrom(scope);
    const items = await usageBreakdown(ports.db, from, query.dimension, scopedParamsOf(scope, range));
    return UsageBreakdownSchema.parse({ dimension: query.dimension, items });
  });

  const totals = implementer.settings.usage.totals.handler(async ({ input }) => {
    const user = requireUserOf(context);
    const query = UsageTotalsQuerySchema.parse(input);
    const range = resolveRange(query, "day");
    const scope = teacherUsageScope(user);
    const from = teacherUsageFrom(scope);
    const totals = await usageTotals(ports.db, from, scopedParamsOf(scope, range));
    return UsageTotalsSchema.parse(totals);
  });

  const detail = implementer.settings.usage.detail.handler(async ({ input }) => {
    const user = requireUserOf(context);
    const query = UsageDetailQuerySchema.parse(input);
    const range = detailWindow(query.at, query.bucket satisfies UsageBucket);
    const scope = teacherUsageScope(user);
    const from = teacherUsageFrom(scope);
    const page = await usageDetail(ports.db, from, scopedParamsOf(scope, range), query, ["teacher"]);
    return UsageDetailPageSchema.parse(page);
  });

  const adminSeries = implementer.platform.usage.series.handler(async ({ input }) => {
    requireAdminOf(context);
    const query = AdminUsageSeriesQuerySchema.parse(input);
    const range = resolveRange(query, query.bucket);
    const from = adminUsageFrom(query.source);
    const points = await usageSeries(ports.db, from, query.bucket, { ...range });
    return UsageSeriesSchema.parse({ bucket: query.bucket, from: range.from, to: range.to, points });
  });

  const adminBreakdown = implementer.platform.usage.breakdown.handler(async ({ input }) => {
    requireAdminOf(context);
    const query = AdminUsageBreakdownQuerySchema.parse(input);
    const range = resolveRange(query, "day");
    const from = adminUsageFrom(query.source);
    const items = await usageBreakdown(ports.db, from, query.dimension, { ...range });
    return UsageBreakdownSchema.parse({ dimension: query.dimension, items });
  });

  const adminTotals = implementer.platform.usage.totals.handler(async ({ input }) => {
    requireAdminOf(context);
    const query = AdminUsageTotalsQuerySchema.parse(input);
    const range = resolveRange(query, "day");
    const from = adminUsageFrom(query.source);
    const totals = await usageTotals(ports.db, from, { ...range });
    return UsageTotalsSchema.parse(totals);
  });

  const adminDetail = implementer.platform.usage.detail.handler(async ({ input }) => {
    requireAdminOf(context);
    const query = AdminUsageDetailQuerySchema.parse(input);
    const range = detailWindow(query.at, query.bucket);
    const from = adminUsageFrom(query.source);
    const page = await usageDetail(ports.db, from, { ...range }, query, SOURCE_POOLS[query.source]);
    return UsageDetailPageSchema.parse(page);
  });

  return {
    settings: { usage: { series, breakdown, totals, detail } },
    platform: { usage: { series: adminSeries, breakdown: adminBreakdown, totals: adminTotals, detail: adminDetail } },
  };
}

function scopedParamsOf(scope: { scopeParams: Record<string, unknown> }, range: { from: string; to: string }) {
  return { ...scope.scopeParams, from: range.from, to: range.to };
}

import { SOURCE_POOLS } from "./usage-core";
