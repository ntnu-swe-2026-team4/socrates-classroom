import { Hono } from "hono";
import {
  AdminUsageBreakdownQuerySchema,
  AdminUsageDetailQuerySchema,
  AdminUsageSeriesQuerySchema,
  AdminUsageTotalsQuerySchema,
  type AdminUsageDimension,
  UsageBreakdownQuerySchema,
  UsageBreakdownSchema,
  UsageDetailPageSchema,
  UsageDetailQuerySchema,
  UsageSeriesQuerySchema,
  UsageSeriesSchema,
  UsageTotalsQuerySchema,
  UsageTotalsSchema,
  USAGE_BREAKDOWN_LIMIT,
  type UsageBucket,
  type UsageDimension,
  type UsagePoint,
  type UsageSource,
} from "@socrates/contract";
import { all, fetchPage, one } from "@socrates/lib";
import { fail, guardAdmin, guardUser, nowIso, requireAdmin, requireUser, validateQuery } from "@socrates/lib";
import type { AppEnv } from "../env";

const BUCKET_MS: Record<UsageBucket, number> = {
  hour: 3_600_000,
  day: 86_400_000,
  week: 7 * 86_400_000,
};

const DEFAULT_SPAN_MS: Record<UsageBucket, number> = {
  hour: 48 * 3_600_000,
  day: 90 * 86_400_000,
  week: 365 * 86_400_000,
};

/** Aggregation window cap: bounded scans, bounded result sets. */
const MAX_SPAN_MS = 366 * 86_400_000;

/** SQL fragment turning the UTC ISO `created_at` text into a bucket-start key.
 * Buckets are UTC-anchored (weeks Monday-anchored, ISO 8601): `created_at` is
 * UTC ISO text, so bucket keys stay fixed-width, index-friendly prefix ranges
 * and every caller agrees on one timeline. Local-timezone bucketing was
 * rejected: it breaks the prefix-range trick and makes buckets DST-ambiguous. */
export function bucketExpr(bucket: UsageBucket): string {
  switch (bucket) {
    case "hour":
      return "substr(created_at, 1, 13) || ':00:00.000Z'";
    case "day":
      return "substr(created_at, 1, 10) || 'T00:00:00.000Z'";
    case "week":
      return "date(created_at, 'weekday 0', '-6 days') || 'T00:00:00.000Z'";
  }
}

/** Mirror of `bucketExpr` for the detail window start: snaps `at` down onto
 * the bucket grid so the half-open window [at, at + size) can never straddle. */
export function bucketFloor(at: string, bucket: UsageBucket): string {
  switch (bucket) {
    case "hour":
      return `${at.slice(0, 13)}:00:00.000Z`;
    case "day":
      return `${at.slice(0, 10)}T00:00:00.000Z`;
    case "week": {
      const date = new Date(Date.parse(at.slice(0, 10)));
      if (Number.isNaN(date.getTime())) fail(422, "validation");
      date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
      return `${date.toISOString().slice(0, 10)}T00:00:00.000Z`;
    }
  }
}

interface RangeQuery {
  from?: string;
  to?: string;
}

interface Range {
  from: string;
  to: string;
}

function resolveRange(query: RangeQuery, bucket: UsageBucket): Range {
  const to = query.to ?? nowIso();
  const from = query.from ?? new Date(Date.parse(to) - DEFAULT_SPAN_MS[bucket]).toISOString();
  const fromMs = Date.parse(from);
  const toMs = Date.parse(to);
  if (Number.isNaN(fromMs) || Number.isNaN(toMs) || fromMs >= toMs) fail(422, "validation");
  if (toMs - fromMs > MAX_SPAN_MS) fail(422, "validation");
  // Normalize to fixed-width .000Z so the half-open [from, to) string compares
  // hold for schema-valid input that omits milliseconds (`...00Z` vs `...00.000Z`).
  return { from: new Date(fromMs).toISOString(), to: new Date(toMs).toISOString() };
}

interface AggRow {
  bucket_start?: string;
  owner_name?: string | null;
  requests: number;
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  cost_usd: number;
}

const AGG_COLUMNS =
  "COUNT(*) AS requests, COALESCE(SUM(input_tokens), 0) AS input_tokens, COALESCE(SUM(output_tokens), 0) AS output_tokens, COALESCE(SUM(total_tokens), 0) AS total_tokens, COALESCE(SUM(cost_usd), 0) AS cost_usd";

const USAGE_COLUMNS = "id, created_at, provider_id, model, input_tokens, output_tokens, total_tokens, cost_usd";

function mapPoint(row: AggRow): UsagePoint {
  return {
    bucketStart: row.bucket_start ?? "",
    requests: row.requests,
    inputTokens: row.input_tokens,
    outputTokens: row.output_tokens,
    totalTokens: row.total_tokens,
    costUsd: row.cost_usd,
  };
}

function mapTotals(row: AggRow) {
  return {
    requests: row.requests,
    inputTokens: row.input_tokens,
    outputTokens: row.output_tokens,
    totalTokens: row.total_tokens,
    costUsd: row.cost_usd,
  };
}

function dimExpr(dimension: UsageDimension | AdminUsageDimension): string {
  switch (dimension) {
    case "provider":
      return "provider_id";
    case "model":
      return "model";
    case "credential":
      return "credential";
  }
}

/** The authenticated-user filter every teacher usage query is built from.
 * The scope takes the session user only — no route can bind another id, so
 * "teacher reads someone else's usage" is unrepresentable rather than guarded. */
export interface UsageScope {
  scopeWhere: string;
  scopeParams: Record<string, unknown>;
}

export function teacherUsageScope(user: { id: string }): UsageScope {
  return { scopeWhere: "user_id = $uid", scopeParams: { uid: user.id } };
}

const RANGE_WHERE = "created_at >= $from AND created_at < $to";

function teacherUsageFrom(scope: UsageScope): string {
  return (
    "(SELECT " +
    USAGE_COLUMNS +
    ", 'teacher' AS source, NULL AS owner_name FROM teacher_key_usage WHERE " +
    scope.scopeWhere +
    " AND " +
    RANGE_WHERE +
    ") AS usage"
  );
}

/** Owner labels for the admin view (#626): the teacher's name, or `provider ····last4` for a platform key.
 * NULL once the owner row is gone; callers fall back to the raw credential. */
const TEACHER_OWNER_NAME = "(SELECT users.name FROM users WHERE users.id = teacher_key_usage.user_id) AS owner_name";
const PLATFORM_OWNER_NAME =
  "(SELECT admin_keys.provider_id || ' ····' || admin_keys.last4 FROM admin_keys WHERE admin_keys.id = admin_key_usage.admin_key_id) AS owner_name";

function adminUsageFrom(source: UsageSource): string {
  // A parenthesized compound arm is a syntax error in SQLite — the UNION must
  // sit directly inside the single pair of parens wrapping the subquery.
  const teacher =
    "SELECT " +
    USAGE_COLUMNS +
    ", 'teacher' AS source, 'teacher:' || user_id AS credential, " +
    TEACHER_OWNER_NAME +
    " FROM teacher_key_usage WHERE " +
    RANGE_WHERE;
  const platform =
    "SELECT " +
    USAGE_COLUMNS +
    ", 'admin' AS source, 'admin:' || admin_key_id AS credential, " +
    PLATFORM_OWNER_NAME +
    " FROM admin_key_usage WHERE " +
    RANGE_WHERE;
  switch (source) {
    case "all":
      return `(${teacher} UNION ALL ${platform}) AS usage`;
    case "platform":
      return `(${platform}) AS usage`;
    case "teacher":
      return `(${teacher}) AS usage`;
  }
}

function scopedParams(scope: UsageScope, range: Range): Record<string, unknown> {
  return { ...scope.scopeParams, from: range.from, to: range.to };
}

async function usageSeries(
  db: D1Database,
  from: string,
  bucket: UsageBucket,
  params: Record<string, unknown>,
): Promise<UsagePoint[]> {
  const rows = await all<AggRow>(
    db,
    "SELECT " +
      bucketExpr(bucket) +
      " AS bucket_start, " +
      AGG_COLUMNS +
      " FROM " +
      from +
      " GROUP BY bucket_start ORDER BY bucket_start",
    params,
  );
  return rows.map(mapPoint);
}

async function usageBreakdown(
  db: D1Database,
  from: string,
  dimension: UsageDimension | AdminUsageDimension,
  params: Record<string, unknown>,
): Promise<Array<{ key: string; ownerName?: string } & ReturnType<typeof mapTotals>>> {
  const rows = await all<AggRow & { key: string }>(
    db,
    "SELECT " +
      dimExpr(dimension) +
      " AS key, " +
      // Owner labels only matter for the credential ranking; other dimensions skip the per-row lookups.
      (dimension === "credential" ? "MAX(owner_name)" : "NULL") +
      " AS owner_name, " +
      AGG_COLUMNS +
      " FROM " +
      from +
      " GROUP BY key ORDER BY total_tokens DESC, cost_usd DESC, key ASC LIMIT " +
      USAGE_BREAKDOWN_LIMIT,
    params,
  );
  return rows.map((row) => ({
    key: row.key,
    ...(dimension === "credential" && row.owner_name ? { ownerName: row.owner_name } : {}),
    ...mapTotals(row),
  }));
}

async function usageTotals(db: D1Database, from: string, params: Record<string, unknown>) {
  const row = await one<AggRow>(db, `SELECT ${AGG_COLUMNS} FROM ${from}`, params);
  if (!row) fail(500, "internal_error");
  return mapTotals(row);
}

interface DetailRow {
  id: number;
  created_at: string;
  source: string;
  owner_name: string | null;
  provider_id: string;
  model: string;
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  cost_usd: number;
}

/** Cursor composite decode: the second tuple element is "source:id". Parsed
 * at the boundary — a schema-valid but malformed cursor is a 422, never a NaN
 * bind that SQLite would silently treat as NULL and mis-page. */
const CURSOR_AFTER = /^(teacher|admin):(\d+)$/;

/** Keyset page over a half-open bucket window; walk order and the cursor
 * tuple agree, so pages never repeat or skip a row across the admin UNION arms. */
function usageDetail(
  db: D1Database,
  from: string,
  params: Record<string, unknown>,
  query: { limit: number; cursor?: string },
) {
  return fetchPage<DetailRow, import("@socrates/contract").UsageDetailItem>(
    async (limit, cursorAt, after) => {
      let sSource: string | null = null;
      let afterId: number | null = null;
      if (after !== null) {
        const match = CURSOR_AFTER.exec(after);
        if (!match) fail(422, "validation");
        sSource = match[1] ?? "";
        afterId = Number(match[2] ?? 0);
      }
      return await all<DetailRow>(
        db,
        "SELECT id, created_at, provider_id, model, input_tokens, output_tokens, total_tokens, cost_usd, source, owner_name FROM " +
          from +
          " WHERE created_at >= $from AND created_at < $to AND ($at IS NULL OR created_at < $at OR (created_at = $at AND (source < $sSource OR (source = $sSource AND id < $after)))) ORDER BY created_at DESC, source DESC, id DESC LIMIT $limit",
        {
          ...params,
          at: cursorAt,
          sSource,
          after: afterId,
          limit,
        },
      );
    },
    query,
    (row) => [row.created_at, `${row.source}:${row.id}`],
    mapDetailItem,
  );
}

function mapDetailItem(row: DetailRow): import("@socrates/contract").UsageDetailItem {
  return {
    id: row.id,
    createdAt: row.created_at,
    source: row.source === "admin" ? "admin" : "teacher",
    ...(row.owner_name ? { ownerName: row.owner_name } : {}),
    provider: row.provider_id,
    model: row.model,
    inputTokens: row.input_tokens,
    outputTokens: row.output_tokens,
    totalTokens: row.total_tokens,
    costUsd: row.cost_usd,
  };
}

function detailWindow(at: string, bucket: UsageBucket): Range {
  const from = bucketFloor(at, bucket);
  return { from, to: new Date(Date.parse(from) + BUCKET_MS[bucket]).toISOString() };
}

export function usageTeacherRoutes() {
  return new Hono<AppEnv>()
    .get("/settings/usage/series", guardUser(), validateQuery(UsageSeriesQuerySchema), async (c) => {
      const user = requireUser(c);
      const query = c.req.valid("query");
      const range = resolveRange(query, query.bucket);
      const scope = teacherUsageScope(user);
      const from = teacherUsageFrom(scope);
      const points = await usageSeries(c.env.DB, from, query.bucket, scopedParams(scope, range));
      return c.json(UsageSeriesSchema.parse({ bucket: query.bucket, from: range.from, to: range.to, points }));
    })
    .get("/settings/usage/breakdown", guardUser(), validateQuery(UsageBreakdownQuerySchema), async (c) => {
      const user = requireUser(c);
      const query = c.req.valid("query");
      const range = resolveRange(query, "day");
      const scope = teacherUsageScope(user);
      const from = teacherUsageFrom(scope);
      const items = await usageBreakdown(c.env.DB, from, query.dimension, scopedParams(scope, range));
      return c.json(UsageBreakdownSchema.parse({ dimension: query.dimension, items }));
    })
    .get("/settings/usage/totals", guardUser(), validateQuery(UsageTotalsQuerySchema), async (c) => {
      const user = requireUser(c);
      const query = c.req.valid("query");
      const range = resolveRange(query, "day");
      const scope = teacherUsageScope(user);
      const from = teacherUsageFrom(scope);
      const totals = await usageTotals(c.env.DB, from, scopedParams(scope, range));
      return c.json(UsageTotalsSchema.parse(totals));
    })
    .get("/settings/usage/detail", guardUser(), validateQuery(UsageDetailQuerySchema), async (c) => {
      const user = requireUser(c);
      const query = c.req.valid("query");
      const range = detailWindow(query.at, query.bucket);
      const scope = teacherUsageScope(user);
      const from = teacherUsageFrom(scope);
      const page = await usageDetail(c.env.DB, from, scopedParams(scope, range), query);
      return c.json(UsageDetailPageSchema.parse(page));
    });
}

export function usageAdminRoutes() {
  return new Hono<AppEnv>()
    .get("/admin/usage/series", guardAdmin(), validateQuery(AdminUsageSeriesQuerySchema), async (c) => {
      requireAdmin(c);
      const query = c.req.valid("query");
      const range = resolveRange(query, query.bucket);
      const from = adminUsageFrom(query.source);
      const points = await usageSeries(c.env.DB, from, query.bucket, { ...range });
      return c.json(UsageSeriesSchema.parse({ bucket: query.bucket, from: range.from, to: range.to, points }));
    })
    .get("/admin/usage/breakdown", guardAdmin(), validateQuery(AdminUsageBreakdownQuerySchema), async (c) => {
      requireAdmin(c);
      const query = c.req.valid("query");
      const range = resolveRange(query, "day");
      const from = adminUsageFrom(query.source);
      const items = await usageBreakdown(c.env.DB, from, query.dimension, { ...range });
      return c.json(UsageBreakdownSchema.parse({ dimension: query.dimension, items }));
    })
    .get("/admin/usage/totals", guardAdmin(), validateQuery(AdminUsageTotalsQuerySchema), async (c) => {
      requireAdmin(c);
      const query = c.req.valid("query");
      const range = resolveRange(query, "day");
      const from = adminUsageFrom(query.source);
      const totals = await usageTotals(c.env.DB, from, { ...range });
      return c.json(UsageTotalsSchema.parse(totals));
    })
    .get("/admin/usage/detail", guardAdmin(), validateQuery(AdminUsageDetailQuerySchema), async (c) => {
      requireAdmin(c);
      const query = c.req.valid("query");
      const range = detailWindow(query.at, query.bucket);
      const from = adminUsageFrom(query.source);
      const page = await usageDetail(c.env.DB, from, { ...range }, query);
      return c.json(UsageDetailPageSchema.parse(page));
    });
}
