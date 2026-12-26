import { all, one } from "@socrates/lib/d1";
import { gatewayConfig } from "./gateway/config.gen";
import { quotaWindowKindOf, quotaWindowOf } from "./gateway/quota-window";
import type { LlmTrafficClass } from "./endpoint/contract";
import type { QuotaWindowKind } from "@socrates/contract";
import type { LlmEnv } from "./env";

export function attestationCutoff(now: Date = new Date()): string {
  const weeks = gatewayConfig.adminChain.attestationFreshnessWeeks;
  return new Date(now.getTime() - weeks * 7 * 86_400_000).toISOString().slice(0, 10);
}

export interface DecidedCredential {
  provider: string;
  credential: string;
}

export interface KeyedMember {
  provider: string;
  model: string;
  credential: string;
  maxConcurrency: number;
  providerMaxConcurrency: number | null;
  priority: number;
  rpmLimit: number | null;
  estimatedCostUsd: number;
  keyHeadroomUsd?: number;
  legHeadroomUsd?: number;
}

export interface LegSpend {
  monthSpend: number;
  reserve: number;
  spendCapMonthly: number | null;
}

export function legWithinSpendCap(leg: LegSpend): boolean {
  return leg.spendCapMonthly === null || leg.monthSpend + leg.reserve < leg.spendCapMonthly;
}

export function keyWithinQuota(spend: number, reserve: number, quota: number | null): boolean {
  return quota === null || quota <= 0 || spend + reserve < quota;
}

export const RESERVES_READ_DEADLINE_MS = 5_000;

export async function reservesOf(
  env: Pick<LlmEnv, "RoutingLedger">,
  credential: string,
): Promise<Record<string, number>> {
  const namespace = env.RoutingLedger;
  if (!namespace) return {};
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return await Promise.race([
      namespace.getByName(credential).reservesOf(credential),
      new Promise<Record<string, number>>((resolve) => {
        timer = setTimeout(() => resolve({}), RESERVES_READ_DEADLINE_MS);
      }),
    ]);
  } catch {
    return {};
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}

const legReserve = (reserves: Record<string, number>, provider: string, model: string): number =>
  reserves[`${provider}|${model}`] ?? 0;

interface TeacherMemberRow {
  provider_id: string;
  model: string;
  max_concurrency: number | null;
  provider_max_concurrency: number | null;
  rpm_limit: number | null;
  spend_cap_monthly: number | null;
  leg_month_spend: number;
  avg_cost: number | null;
}

const teacherMembersSql = `
  SELECT m.provider_id, m.model, m.max_concurrency, m.rpm_limit, m.spend_cap_monthly,
         k.max_concurrency AS provider_max_concurrency,
         (SELECT COALESCE(SUM(cost_usd), 0) FROM teacher_key_usage u
          WHERE u.user_id = m.user_id AND u.provider_id = m.provider_id AND u.model = m.model
            AND u.created_at >= $monthStart) AS leg_month_spend,
         (SELECT AVG(cost_usd) FROM (
            SELECT cost_usd FROM teacher_key_usage u
            WHERE u.user_id = m.user_id AND u.provider_id = m.provider_id AND u.model = m.model
            ORDER BY created_at DESC LIMIT 20
          ) recent) AS avg_cost
  FROM teacher_key_models m
  JOIN teacher_keys k ON k.user_id = m.user_id AND k.provider_id = m.provider_id
  WHERE m.user_id = $uid AND k.disabled_at IS NULL
  ORDER BY k.sort_order, m.sort_order`;

function teacherMembersFromRows(
  rows: TeacherMemberRow[],
  credential: string,
  fallbackConcurrency: number,
  reserves: Record<string, number>,
): KeyedMember[] {
  return rows
    .map((row) => ({
      row,
      leg: {
        monthSpend: row.leg_month_spend,
        reserve: legReserve(reserves, row.provider_id, row.model),
        spendCapMonthly: row.spend_cap_monthly,
      },
    }))
    .filter(({ leg }) => legWithinSpendCap(leg))
    .map(({ row }) => ({
      provider: row.provider_id,
      model: row.model,
      credential,
      maxConcurrency: row.max_concurrency ?? fallbackConcurrency,
      providerMaxConcurrency: row.provider_max_concurrency,
      priority: 0,
      rpmLimit: row.rpm_limit,
      estimatedCostUsd: row.avg_cost ?? 0,
      ...(row.spend_cap_monthly === null
        ? {}
        : { legHeadroomUsd: Math.max(0, row.spend_cap_monthly - row.leg_month_spend) }),
    }));
}

export async function teacherMembersOf(env: LlmEnv, teacherId: string | null): Promise<KeyedMember[]> {
  const fallbackConcurrency = gatewayConfig.teacherChain.maxConcurrency;
  if (!teacherId) return [];
  const credential = `teacher:${teacherId}`;
  const monthStart = quotaWindowOf("monthly").start;
  const [rows, reserves] = await Promise.all([
    all<TeacherMemberRow>(env.DB, teacherMembersSql, { uid: teacherId, monthStart }),
    reservesOf(env, credential),
  ]);
  return teacherMembersFromRows(rows, credential, fallbackConcurrency, reserves);
}

interface BindingRow {
  group_id: string;
}

const boundMembersSql = `
  SELECT m.provider_id, m.model, m.max_concurrency, m.rpm_limit, m.spend_cap_monthly,
         k.max_concurrency AS provider_max_concurrency,
         (SELECT COALESCE(SUM(cost_usd), 0) FROM teacher_key_usage u
          WHERE u.user_id = m.user_id AND u.provider_id = m.provider_id AND u.model = m.model
            AND u.created_at >= $monthStart) AS leg_month_spend,
         (SELECT AVG(cost_usd) FROM (
            SELECT cost_usd FROM teacher_key_usage u
            WHERE u.user_id = m.user_id AND u.provider_id = m.provider_id AND u.model = m.model
            ORDER BY created_at DESC LIMIT 20
          ) recent) AS avg_cost
  FROM teacher_group_members g
  JOIN teacher_key_models m ON m.user_id = $uid AND m.provider_id = g.provider_id AND m.model = g.model
  JOIN teacher_keys k ON k.user_id = m.user_id AND k.provider_id = m.provider_id
  WHERE g.group_id = $gid AND k.disabled_at IS NULL
  ORDER BY g.sort_order, m.provider_id, m.model`;

export async function boundGroupMembersOf(
  env: LlmEnv,
  teacherId: string | null,
  trafficClass: LlmTrafficClass,
): Promise<KeyedMember[] | null> {
  const fallbackConcurrency = gatewayConfig.teacherChain.maxConcurrency;
  if (!teacherId) return null;
  const binding = await one<BindingRow>(
    env.DB,
    "SELECT group_id FROM teacher_group_bindings WHERE user_id = $uid AND traffic_class = $tc",
    { uid: teacherId, tc: trafficClass },
  );
  if (!binding) return null;
  const credential = `teacher:${teacherId}`;
  const monthStart = quotaWindowOf("monthly").start;
  const [rows, reserves] = await Promise.all([
    all<TeacherMemberRow>(env.DB, boundMembersSql, { uid: teacherId, gid: binding.group_id, monthStart }),
    reservesOf(env, credential),
  ]);
  return teacherMembersFromRows(rows, credential, fallbackConcurrency, reserves);
}

export async function teacherChainMembersOf(
  env: LlmEnv,
  teacherId: string | null,
  trafficClass: LlmTrafficClass,
): Promise<KeyedMember[]> {
  return (await boundGroupMembersOf(env, teacherId, trafficClass)) ?? (await teacherMembersOf(env, teacherId));
}

interface AdminMemberRow {
  admin_key_id: string;
  provider_id: string;
  model: string;
  max_concurrency: number | null;
  provider_max_concurrency: number | null;
  rpm_limit: number | null;
  spend_cap_monthly: number | null;
  monthly_quota_usd: number | null;
  quota_window: string;
  avg_cost: number | null;
}

interface AdminSpendRow {
  admin_key_id: string;
  month_spend: number;
  week_spend: number;
  rolling_spend: number;
}

interface AdminLegSpendRow {
  admin_key_id: string;
  model: string;
  month_spend: number;
}

export function adminSpendOf(row: AdminSpendRow | undefined, kind: QuotaWindowKind): number {
  if (!row) return 0;
  if (kind === "weekly") return row.week_spend;
  if (kind === "rolling7d") return row.rolling_spend;
  return row.month_spend;
}

export async function adminMembersOf(env: LlmEnv): Promise<KeyedMember[]> {
  const fallbackConcurrency = gatewayConfig.adminChain.maxConcurrency;
  const now = new Date();
  const monthStart = quotaWindowOf("monthly", now).start;
  const weekStart = quotaWindowOf("weekly", now).start;
  const rollingStart = quotaWindowOf("rolling7d", now).start;
  const earliestStart = new Date(
    Math.min(Date.parse(monthStart), Date.parse(weekStart), Date.parse(rollingStart)),
  ).toISOString();
  const cutoff = attestationCutoff();
  const [rows, spendRows, legRows] = await Promise.all([
    all<AdminMemberRow>(
      env.DB,
      `SELECT m.admin_key_id, m.model, m.max_concurrency, m.rpm_limit, m.spend_cap_monthly,
              k.provider_id, k.max_concurrency AS provider_max_concurrency,
              k.monthly_quota_usd, k.quota_window,
              (SELECT AVG(cost_usd) FROM (
                 SELECT cost_usd FROM admin_key_usage u
                 WHERE u.admin_key_id = m.admin_key_id AND u.model = m.model
                 ORDER BY created_at DESC LIMIT 20
               ) recent) AS avg_cost
       FROM admin_key_models m
       JOIN admin_keys k ON k.id = m.admin_key_id
       WHERE k.zdr_status = 'approved' AND k.zdr_verified_at IS NOT NULL AND k.zdr_verified_at >= $cutoff
       ORDER BY k.sort_order, m.sort_order`,
      { cutoff },
    ),
    all<AdminSpendRow>(
      env.DB,
      `SELECT admin_key_id,
              COALESCE(SUM(CASE WHEN created_at >= $monthStart THEN cost_usd ELSE 0 END), 0) AS month_spend,
              COALESCE(SUM(CASE WHEN created_at >= $weekStart THEN cost_usd ELSE 0 END), 0) AS week_spend,
              COALESCE(SUM(CASE WHEN created_at >= $rollingStart THEN cost_usd ELSE 0 END), 0) AS rolling_spend
       FROM admin_key_usage
       WHERE created_at >= $earliestStart
       GROUP BY admin_key_id`,
      { monthStart, weekStart, rollingStart, earliestStart },
    ),
    all<AdminLegSpendRow>(
      env.DB,
      `SELECT admin_key_id, model, COALESCE(SUM(cost_usd), 0) AS month_spend
       FROM admin_key_usage
       WHERE created_at >= $monthStart
       GROUP BY admin_key_id, model`,
      { monthStart },
    ),
  ]);
  const spendByKey = new Map(spendRows.map((row) => [row.admin_key_id, row]));
  const legByKey = new Map<string, AdminLegSpendRow>();
  for (const row of legRows) legByKey.set(`${row.admin_key_id}|${row.model}`, row);
  const reserveByKey = new Map(
    await Promise.all(
      [...new Set(rows.map((row) => row.admin_key_id))].map(
        async (id) => [id, await reservesOf(env, `admin:${id}`)] as const,
      ),
    ),
  );
  const members: KeyedMember[] = [];
  for (const row of rows) {
    const kind: QuotaWindowKind = quotaWindowKindOf(row.quota_window);
    const spend = adminSpendOf(spendByKey.get(row.admin_key_id), kind);
    const reserves = reserveByKey.get(row.admin_key_id) ?? {};
    const keyReserve = Object.values(reserves).reduce((sum, value) => sum + value, 0);
    const quota = row.monthly_quota_usd;
    if (!keyWithinQuota(spend, keyReserve, quota)) continue;
    const leg = legByKey.get(`${row.admin_key_id}|${row.model}`);
    const monthSpend = leg?.month_spend ?? 0;
    const cap = row.spend_cap_monthly;
    const legState = {
      monthSpend,
      reserve: legReserve(reserves, row.provider_id, row.model),
      spendCapMonthly: cap,
    };
    if (!legWithinSpendCap(legState)) continue;
    members.push({
      provider: row.provider_id,
      model: row.model,
      credential: `admin:${row.admin_key_id}`,
      maxConcurrency: row.max_concurrency ?? fallbackConcurrency,
      providerMaxConcurrency: row.provider_max_concurrency,
      priority: 0,
      rpmLimit: row.rpm_limit,
      estimatedCostUsd: row.avg_cost ?? 0,
      ...(quota !== null && quota > 0 ? { keyHeadroomUsd: Math.max(0, quota - spend) } : {}),
      ...(cap === null ? {} : { legHeadroomUsd: Math.max(0, cap - monthSpend) }),
    });
  }
  return members;
}

export async function keyedMembersOf(
  env: LlmEnv,
  teacherId: string | null,
  trafficClass: LlmTrafficClass,
): Promise<KeyedMember[]> {
  return [...(await teacherChainMembersOf(env, teacherId, trafficClass)), ...(await adminMembersOf(env))];
}
