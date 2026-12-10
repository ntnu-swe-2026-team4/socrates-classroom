import { all } from "@socrates/lib/d1";
import { gatewayConfig } from "./gateway/config.gen";
import type { LlmEnv } from "./env";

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
}

interface TeacherMemberRow {
  provider_id: string;
  model: string;
  max_concurrency: number | null;
  provider_max_concurrency: number | null;
}

export async function teacherMembersOf(env: LlmEnv, teacherId: string | null): Promise<KeyedMember[]> {
  const fallbackConcurrency = gatewayConfig.teacherChain.maxConcurrency;
  if (!teacherId) return [];
  const rows = await all<TeacherMemberRow>(
    env.DB,
    `SELECT m.provider_id, m.model, m.max_concurrency, k.max_concurrency AS provider_max_concurrency
     FROM teacher_key_models m
     JOIN teacher_keys k ON k.user_id = m.user_id AND k.provider_id = m.provider_id
     WHERE m.user_id = $uid AND k.disabled_at IS NULL
     ORDER BY k.sort_order, m.sort_order`,
    { uid: teacherId },
  );
  return rows.map((row) => ({
    provider: row.provider_id,
    model: row.model,
    credential: `teacher:${teacherId}`,
    maxConcurrency: row.max_concurrency ?? fallbackConcurrency,
    providerMaxConcurrency: row.provider_max_concurrency,
    priority: 0,
  }));
}

interface AdminMemberRow {
  admin_key_id: string;
  provider_id: string;
  model: string;
  max_concurrency: number | null;
  provider_max_concurrency: number | null;
  monthly_quota_usd: number | null;
  month_spend: number;
}

export function attestationCutoff(now: Date = new Date()): string {
  const weeks = gatewayConfig.adminChain.attestationFreshnessWeeks;
  return new Date(now.getTime() - weeks * 7 * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Admin BYOK members of the platform pool. A key whose monthly quota is already
 * spent skips the chain until the UTC month window resets — the prepay
 * exposure cap of the middle tier (#355 拍板: skip, not manual disable).
 */
export async function adminMembersOf(env: LlmEnv): Promise<KeyedMember[]> {
  const fallbackConcurrency = gatewayConfig.adminChain.maxConcurrency;
  const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)).toISOString();
  const cutoff = attestationCutoff();
  const rows = await all<AdminMemberRow>(
    env.DB,
    `SELECT m.admin_key_id, m.model, m.max_concurrency, k.provider_id,
            k.max_concurrency AS provider_max_concurrency, k.monthly_quota_usd,
            (SELECT COALESCE(SUM(cost_usd), 0) FROM admin_key_usage u
             WHERE u.admin_key_id = k.id AND u.created_at >= $start) AS month_spend
     FROM admin_key_models m
     JOIN admin_keys k ON k.id = m.admin_key_id
     WHERE k.zdr_status = 'approved' AND k.zdr_verified_at IS NOT NULL AND k.zdr_verified_at >= $cutoff
     ORDER BY k.sort_order, m.sort_order`,
    { start: monthStart, cutoff },
  );
  return rows
    .filter(
      (row) => row.monthly_quota_usd === null || row.monthly_quota_usd <= 0 || row.month_spend < row.monthly_quota_usd,
    )
    .map((row) => ({
      provider: row.provider_id,
      model: row.model,
      credential: `admin:${row.admin_key_id}`,
      maxConcurrency: row.max_concurrency ?? fallbackConcurrency,
      providerMaxConcurrency: row.provider_max_concurrency,
      priority: 0,
    }));
}

export async function keyedMembersOf(env: LlmEnv, teacherId: string | null): Promise<KeyedMember[]> {
  return [...(await teacherMembersOf(env, teacherId)), ...(await adminMembersOf(env))];
}
