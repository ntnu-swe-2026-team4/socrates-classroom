import { coerceLang, type Lang } from "@socrates/contract";
import { one, run } from "@socrates/lib/d1";
import type { LlmEnv } from "../env";
import type { LlmTrafficClass, LlmUsageSample } from "../endpoint/contract";
import type { DecidedCredential } from "../credentials";
import { sendAdminQuotaAlertEmail, sendQuotaAlertEmail } from "@socrates/lib/mail";
import { userProfileOf } from "@socrates/lib/rows";
import { ADMIN_CREDENTIAL_PREFIX, TEACHER_CREDENTIAL_PREFIX, isAdminCredential, isTeacherCredential } from "./router";
import { claimQuotaThresholds, type QuotaAnnounceOutcome } from "./quota-alerts";
import { quotaWindowKindOf, quotaWindowOf } from "./quota-window";
import type { QuotaWindowKind } from "@socrates/contract";

export type UsageSample = LlmUsageSample;

const money = (value: number) => value.toFixed(2);

const EMAIL_PATH_UNCONFIGURED: QuotaAnnounceOutcome = { kind: "undeliverable", reason: "email-path-unconfigured" };

async function guardedAnnounce(
  env: LlmEnv,
  prefix: readonly unknown[],
  attempt: () => Promise<QuotaAnnounceOutcome>,
): Promise<QuotaAnnounceOutcome> {
  if (!env.SEND_EMAIL || !env.ALERT_FROM_EMAIL) {
    console.warn("[quota]", ...prefix, "crossed without an email path");
    return EMAIL_PATH_UNCONFIGURED;
  }
  try {
    return await attempt();
  } catch (error) {
    console.warn("[quota]", ...prefix, "announce failed:", error instanceof Error ? error.message : typeof error);
    return { kind: "failed", error };
  }
}

async function announce(
  env: LlmEnv,
  teacherId: string,
  provider: string,
  label: string,
  window: QuotaWindowKind,
  threshold: number,
  spend: number,
  quota: number,
): Promise<QuotaAnnounceOutcome> {
  return guardedAnnounce(env, [provider, label, threshold], async () => {
    const teacher = await userProfileOf(env.DB, teacherId);
    const recipients: Array<{ to: string; lang: Lang; teacherName: string }> = [];
    if (teacher?.email) {
      recipients.push({ to: teacher.email, lang: coerceLang(teacher.lang), teacherName: teacher.name });
    }
    if (env.ADMIN_ALERT_EMAIL) {
      recipients.push({ to: env.ADMIN_ALERT_EMAIL, lang: "zh", teacherName: teacher?.name ?? teacherId });
    }
    if (recipients.length === 0) return { kind: "undeliverable", reason: "no-recipients" };
    for (const recipient of recipients) {
      await sendQuotaAlertEmail(env, {
        to: recipient.to,
        lang: recipient.lang,
        teacherName: recipient.teacherName,
        provider,
        threshold,
        spend: money(spend),
        quota: money(quota),
        window,
      });
    }
    return { kind: "sent" };
  });
}

export async function recordPlatformUsage(
  env: LlmEnv,
  teacherId: string | null,
  trafficClass: LlmTrafficClass,
  { provider, model, usage }: UsageSample,
): Promise<void> {
  await run(
    env.DB,
    `INSERT INTO platform_usage (teacher_id, traffic_class, provider_id, model, input_tokens, output_tokens,
       total_tokens, cache_read, cache_write, reasoning)
     VALUES ((SELECT id FROM users WHERE id = $uid), $traffic, $pid, $model, $input, $output, $total,
       $cacheRead, $cacheWrite, $reasoning)`,
    {
      uid: teacherId,
      traffic: trafficClass,
      pid: provider,
      model,
      input: usage.input,
      output: usage.output,
      total: usage.totalTokens,
      cacheRead: usage.cacheRead,
      cacheWrite: usage.cacheWrite,
      reasoning: usage.reasoning ?? null,
    },
  );
}

export async function recordTeacherUsage(env: LlmEnv, teacherId: string | null, sample: UsageSample): Promise<void> {
  if (!teacherId) return;
  const key = await one<{ monthly_quota_usd: number | null; quota_window: string }>(
    env.DB,
    "SELECT monthly_quota_usd, quota_window FROM teacher_keys WHERE user_id = $uid AND provider_id = $pid",
    { uid: teacherId, pid: sample.provider },
  );
  if (!key) return;
  await run(
    env.DB,
    `INSERT INTO teacher_key_usage (user_id, provider_id, model, input_tokens, output_tokens, total_tokens, cost_usd, billed, cache_read, cache_write, reasoning)
     VALUES ($uid, $pid, $model, $input, $output, $total, $cost, $billed, $cacheRead, $cacheWrite, $reasoning)`,
    {
      uid: teacherId,
      pid: sample.provider,
      model: sample.model,
      input: sample.usage.input,
      output: sample.usage.output,
      total: sample.usage.totalTokens,
      cost: sample.usage.cost?.total ?? null,
      billed: sample.usage.cost?.totalFromProvider ? 1 : 0,
      cacheRead: sample.usage.cacheRead,
      cacheWrite: sample.usage.cacheWrite,
      reasoning: sample.usage.reasoning ?? null,
    },
  );
  const quota = key.monthly_quota_usd;
  if (quota === null || quota <= 0) return;
  const window = quotaWindowOf(quotaWindowKindOf(key.quota_window));
  const spendRow = await one<{ spend: number }>(
    env.DB,
    `SELECT COALESCE(SUM(cost_usd), 0) AS spend
     FROM teacher_key_usage
     WHERE user_id = $uid AND provider_id = $pid AND created_at >= $start`,
    { uid: teacherId, pid: sample.provider, start: window.start },
  );
  const spend = spendRow?.spend ?? 0;
  await claimQuotaThresholds(
    env.DB,
    "teacher_quota_alerts",
    { user_id: teacherId, provider_id: sample.provider },
    spend,
    quota,
    window.label,
    async (threshold) => announce(env, teacherId, sample.provider, window.label, window.kind, threshold, spend, quota),
  );
}

async function announceAdmin(
  env: LlmEnv,
  provider: string,
  threshold: number,
  spend: number,
  quota: number,
  window: QuotaWindowKind,
): Promise<QuotaAnnounceOutcome> {
  return guardedAnnounce(env, ["admin", provider, threshold], async () => {
    if (!env.ADMIN_ALERT_EMAIL) {
      console.warn("[quota]", "admin", provider, threshold, "crossed without an admin alert address");
      return { kind: "undeliverable", reason: "no-recipients" };
    }
    await sendAdminQuotaAlertEmail(env, {
      to: env.ADMIN_ALERT_EMAIL,
      provider,
      threshold,
      spend: money(spend),
      quota: money(quota),
      window,
    });
    return { kind: "sent" };
  });
}

export async function recordKeyedUsage(
  env: LlmEnv,
  decided: DecidedCredential | null,
  sample: UsageSample,
): Promise<void> {
  if (!decided || decided.provider !== sample.provider) return;
  if (isTeacherCredential(decided.credential)) {
    await recordTeacherUsage(env, decided.credential.slice(TEACHER_CREDENTIAL_PREFIX.length), sample);
    return;
  }
  if (isAdminCredential(decided.credential)) {
    await recordAdminUsage(env, decided.credential.slice(ADMIN_CREDENTIAL_PREFIX.length), sample);
  }
}

export async function recordAdminUsage(env: LlmEnv, adminKeyId: string, sample: UsageSample): Promise<void> {
  const key = await one<{ provider_id: string; monthly_quota_usd: number | null; quota_window: string }>(
    env.DB,
    "SELECT provider_id, monthly_quota_usd, quota_window FROM admin_keys WHERE id = $id",
    { id: adminKeyId },
  );
  if (!key) return;
  await run(
    env.DB,
    `INSERT INTO admin_key_usage (admin_key_id, provider_id, model, input_tokens, output_tokens, total_tokens, cost_usd, billed, cache_read, cache_write, reasoning)
     VALUES ($id, $pid, $model, $input, $output, $total, $cost, $billed, $cacheRead, $cacheWrite, $reasoning)`,
    {
      id: adminKeyId,
      pid: key.provider_id,
      model: sample.model,
      input: sample.usage.input,
      output: sample.usage.output,
      total: sample.usage.totalTokens,
      cost: sample.usage.cost?.total ?? null,
      billed: sample.usage.cost?.totalFromProvider ? 1 : 0,
      cacheRead: sample.usage.cacheRead,
      cacheWrite: sample.usage.cacheWrite,
      reasoning: sample.usage.reasoning ?? null,
    },
  );
  const quota = key.monthly_quota_usd;
  if (quota === null || quota <= 0) return;
  const window = quotaWindowOf(quotaWindowKindOf(key.quota_window));
  const spendRow = await one<{ spend: number }>(
    env.DB,
    `SELECT COALESCE(SUM(cost_usd), 0) AS spend
     FROM admin_key_usage
     WHERE admin_key_id = $id AND created_at >= $start`,
    { id: adminKeyId, start: window.start },
  );
  const spend = spendRow?.spend ?? 0;
  await claimQuotaThresholds(
    env.DB,
    "admin_quota_alerts",
    { admin_key_id: adminKeyId },
    spend,
    quota,
    window.label,
    (threshold) => announceAdmin(env, key.provider_id, threshold, spend, quota, window.kind),
  );
}
