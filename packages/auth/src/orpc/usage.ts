import { requireAdminOf, requireUserOf, type AuthImplementer } from "./ports";
import {
  SOURCE_POOLS,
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

function scopedParamsOf(scope: { scopeParams: Record<string, unknown> }, range: { from: string; to: string }) {
  return { ...scope.scopeParams, from: range.from, to: range.to };
}

export function registerUsage(implementer: AuthImplementer) {
  const series = implementer.settings.usage.series.handler(async ({ input, context }) => {
    const user = requireUserOf(context);
    const range = resolveRange(input, input.bucket);
    const scope = teacherUsageScope(user);
    const from = teacherUsageFrom(scope);
    const points = await usageSeries(context.authPorts.db, from, input.bucket, scopedParamsOf(scope, range));
    return { bucket: input.bucket, from: range.from, to: range.to, points };
  });

  const breakdown = implementer.settings.usage.breakdown.handler(async ({ input, context }) => {
    const user = requireUserOf(context);
    const range = resolveRange(input, "day");
    const scope = teacherUsageScope(user);
    const from = teacherUsageFrom(scope);
    const items = await usageBreakdown(context.authPorts.db, from, input.dimension, scopedParamsOf(scope, range));
    return { dimension: input.dimension, items };
  });

  const totals = implementer.settings.usage.totals.handler(async ({ input, context }) => {
    const user = requireUserOf(context);
    const range = resolveRange(input, "day");
    const scope = teacherUsageScope(user);
    const from = teacherUsageFrom(scope);
    return usageTotals(context.authPorts.db, from, scopedParamsOf(scope, range));
  });

  const detail = implementer.settings.usage.detail.handler(async ({ input, context }) => {
    const user = requireUserOf(context);
    const range = detailWindow(input.at, input.bucket);
    const scope = teacherUsageScope(user);
    const from = teacherUsageFrom(scope);
    return usageDetail(context.authPorts.db, from, scopedParamsOf(scope, range), input, ["teacher"]);
  });

  const adminSeries = implementer.platform.usage.series.handler(async ({ input, context }) => {
    requireAdminOf(context);
    const range = resolveRange(input, input.bucket);
    const from = adminUsageFrom(input.source);
    const points = await usageSeries(context.authPorts.db, from, input.bucket, { ...range });
    return { bucket: input.bucket, from: range.from, to: range.to, points };
  });

  const adminBreakdown = implementer.platform.usage.breakdown.handler(async ({ input, context }) => {
    requireAdminOf(context);
    const range = resolveRange(input, "day");
    const from = adminUsageFrom(input.source);
    const items = await usageBreakdown(context.authPorts.db, from, input.dimension, { ...range });
    return { dimension: input.dimension, items };
  });

  const adminTotals = implementer.platform.usage.totals.handler(async ({ input, context }) => {
    requireAdminOf(context);
    const range = resolveRange(input, "day");
    const from = adminUsageFrom(input.source);
    return usageTotals(context.authPorts.db, from, { ...range });
  });

  const adminDetail = implementer.platform.usage.detail.handler(async ({ input, context }) => {
    requireAdminOf(context);
    const range = detailWindow(input.at, input.bucket);
    const from = adminUsageFrom(input.source);
    return usageDetail(context.authPorts.db, from, { ...range }, input, SOURCE_POOLS[input.source]);
  });

  return {
    settings: { usage: { series, breakdown, totals, detail } },
    platform: { usage: { series: adminSeries, breakdown: adminBreakdown, totals: adminTotals, detail: adminDetail } },
  };
}
