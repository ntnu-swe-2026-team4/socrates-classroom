import type { TeacherKeyEcho, TeacherKeyModelEcho, TeacherKeyStatus, QuotaWindowKind } from "@socrates/contract";
import { keyableModels, keyableProvider, keyableProviders } from "@socrates/gateway/keyable-providers";
import { encryptKey } from "@socrates/gateway/secret-box";
import { supportsTools } from "@socrates/gateway/tool-support";
import { isQuotaWindowKind } from "@socrates/gateway/gateway/quota-window";
import { all, batch, fail, nowIso, one, run } from "@socrates/lib";
import { patched } from "../patch";
import { requireUserOf, type AuthImplementer } from "./ports";

interface ProviderKeyRow {
  provider_id: string;
  last4: string;
  sort_order: number;
  updated_at: string;
  max_concurrency: number | null;
  monthly_quota_usd: number | null;
  quota_window: string;
}

interface ModelRow {
  provider_id: string;
  model: string;
  max_concurrency: number | null;
  rpm_limit: number | null;
  spend_cap_monthly: number | null;
  sort_order: number;
}

function quotaWindowOf(value: string): QuotaWindowKind {
  return isQuotaWindowKind(value) ? value : "monthly";
}

export function registerTeacherKeys(implementer: AuthImplementer) {
  const list = implementer.teacherKeys.list.handler(async ({ context }): Promise<TeacherKeyStatus[]> => {
    const ports = context.authPorts;
    const user = requireUserOf(context);
    const keys = await all<ProviderKeyRow>(
      ports.db,
      "SELECT provider_id, last4, sort_order, updated_at, max_concurrency, monthly_quota_usd, quota_window FROM teacher_keys WHERE user_id = $uid ORDER BY sort_order",
      { uid: user.id },
    );
    const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)).toISOString();
    const usage = await all<{ provider_id: string; cost: number; tokens: number }>(
      ports.db,
      "SELECT provider_id, COALESCE(SUM(cost_usd), 0) AS cost, COALESCE(SUM(total_tokens), 0) AS tokens FROM teacher_key_usage WHERE user_id = $uid AND created_at >= $start GROUP BY provider_id",
      { uid: user.id, start: monthStart },
    );
    const usageByProvider = new Map(usage.map((row) => [row.provider_id, row]));
    const members = await all<ModelRow>(
      ports.db,
      "SELECT provider_id, model, max_concurrency, rpm_limit, spend_cap_monthly, sort_order FROM teacher_key_models WHERE user_id = $uid ORDER BY sort_order",
      { uid: user.id },
    );
    const byProvider = new Map<string, ModelRow[]>();
    for (const modelRow of members) {
      const list = byProvider.get(modelRow.provider_id) ?? [];
      list.push(modelRow);
      byProvider.set(modelRow.provider_id, list);
    }
    return keys.map((row) => ({
      provider: row.provider_id,
      last4: row.last4,
      maxConcurrency: row.max_concurrency,
      monthlyQuotaUsd: row.monthly_quota_usd,
      quotaWindow: quotaWindowOf(row.quota_window),
      monthCostUsd: usageByProvider.get(row.provider_id)?.cost ?? 0,
      monthTokens: usageByProvider.get(row.provider_id)?.tokens ?? 0,
      sortOrder: row.sort_order,
      updatedAt: row.updated_at,
      models: (byProvider.get(row.provider_id) ?? []).map((modelRow) => ({
        model: modelRow.model,
        maxConcurrency: modelRow.max_concurrency,
        rpmLimit: modelRow.rpm_limit,
        spendCapMonthly: modelRow.spend_cap_monthly,
        sortOrder: modelRow.sort_order,
      })),
    }));
  });

  const providers = implementer.teacherKeys.providers.handler(async () =>
    keyableProviders.map((provider) => ({ id: provider.id, name: provider.name })),
  );

  const providerModels = implementer.teacherKeys.providerModels.handler(async ({ input, context }) => {
    requireUserOf(context);
    const provider = keyableProvider(input.provider);
    if (!provider) fail(404, "not_found");
    return keyableModels(provider).map((model) => ({ id: model.id, name: model.name }));
  });

  const order = implementer.teacherKeys.order.handler(async ({ input, context }) => {
    const ports = context.authPorts;
    const user = requireUserOf(context);
    const owned = await all<{ provider_id: string }>(
      ports.db,
      "SELECT provider_id FROM teacher_keys WHERE user_id = $uid",
      { uid: user.id },
    );
    const ownedProviders = new Set(owned.map((row) => row.provider_id));
    if (input.providers.some((pid) => !ownedProviders.has(pid))) fail(422, "validation");
    const ordered = new Set(input.providers);
    let unlisted = 0;
    await batch(
      ports.db,
      owned.map((row) => {
        const order = ordered.has(row.provider_id)
          ? input.providers.indexOf(row.provider_id)
          : input.providers.length + unlisted++;
        return {
          sql: "UPDATE teacher_keys SET sort_order = $order, updated_at = $at WHERE user_id = $uid AND provider_id = $pid",
          params: { order, at: nowIso(), uid: user.id, pid: row.provider_id },
        };
      }),
    );
    return { providers: input.providers };
  });

  const providerModelsOrder = implementer.teacherKeys.providerModelsOrder.handler(async ({ input, context }) => {
    const ports = context.authPorts;
    const user = requireUserOf(context);
    const owned = await all<{ model: string }>(
      ports.db,
      "SELECT model FROM teacher_key_models WHERE user_id = $uid AND provider_id = $pid",
      { uid: user.id, pid: input.provider },
    );
    const ownedModels = new Set(owned.map((row) => row.model));
    if (input.models.some((model) => !ownedModels.has(model))) fail(422, "validation");
    const ordered = new Set(input.models);
    let unlisted = 0;
    await batch(
      ports.db,
      owned.map((row) => {
        const order = ordered.has(row.model) ? input.models.indexOf(row.model) : input.models.length + unlisted++;
        return {
          sql: "UPDATE teacher_key_models SET sort_order = $order, updated_at = $at WHERE user_id = $uid AND provider_id = $pid AND model = $model",
          params: { order, at: nowIso(), uid: user.id, pid: input.provider, model: row.model },
        };
      }),
    );
    return { models: input.models };
  });

  const modelUpsert = implementer.teacherKeys.modelUpsert.handler(
    async ({ input, context }): Promise<TeacherKeyModelEcho> => {
      const ports = context.authPorts;
      const user = requireUserOf(context);
      const def = keyableProvider(input.provider);
      if (!def) fail(422, "byok_provider_invalid");
      if (!def.getModels().some((model) => model.id === input.model)) fail(422, "byok_provider_invalid");
      const key = await one<{ n: number }>(
        ports.db,
        "SELECT 1 AS n FROM teacher_keys WHERE user_id = $uid AND provider_id = $pid",
        { uid: user.id, pid: input.provider },
      );
      if (!key) fail(422, "validation");
      const existing = await one<{
        max_concurrency: number | null;
        rpm_limit: number | null;
        spend_cap_monthly: number | null;
      }>(
        ports.db,
        "SELECT max_concurrency, rpm_limit, spend_cap_monthly FROM teacher_key_models WHERE user_id = $uid AND provider_id = $pid AND model = $model",
        { uid: user.id, pid: input.provider, model: input.model },
      );
      if (!existing && !supportsTools(def.id, input.model)) fail(422, "byok_model_no_tools");
      const maxConcurrency = patched(input.maxConcurrency, existing?.max_concurrency ?? null);
      const rpmLimit = patched(input.rpmLimit, existing?.rpm_limit ?? null);
      const spendCapMonthly = patched(input.spendCapMonthly, existing?.spend_cap_monthly ?? null);
      if (existing) {
        await run(
          ports.db,
          "UPDATE teacher_key_models SET max_concurrency = $maxConcurrency, rpm_limit = $rpmLimit, spend_cap_monthly = $spendCapMonthly, updated_at = $at WHERE user_id = $uid AND provider_id = $pid AND model = $model",
          {
            uid: user.id,
            pid: input.provider,
            model: input.model,
            maxConcurrency,
            rpmLimit,
            spendCapMonthly,
            at: nowIso(),
          },
        );
      } else {
        await run(
          ports.db,
          `INSERT INTO teacher_key_models (user_id, provider_id, model, max_concurrency, rpm_limit, spend_cap_monthly, sort_order, updated_at)
           SELECT $uid, $pid, $model, $maxConcurrency, $rpmLimit, $spendCapMonthly, COALESCE((
             SELECT MAX(sort_order) FROM teacher_key_models WHERE user_id = $uid AND provider_id = $pid
           ), -1) + 1, $at`,
          {
            uid: user.id,
            pid: input.provider,
            model: input.model,
            maxConcurrency,
            rpmLimit,
            spendCapMonthly,
            at: nowIso(),
          },
        );
      }
      return { provider: input.provider, model: input.model, maxConcurrency, rpmLimit, spendCapMonthly };
    },
  );

  const modelRemove = implementer.teacherKeys.modelRemove.handler(async ({ input, context }) => {
    const user = requireUserOf(context);
    const result = await run(
      context.authPorts.db,
      "DELETE FROM teacher_key_models WHERE user_id = $uid AND provider_id = $pid AND model = $model",
      { uid: user.id, pid: input.provider, model: input.model },
    );
    if ((result.meta?.changes ?? 0) === 0) fail(404, "not_found");
    return undefined;
  });

  const upsert = implementer.teacherKeys.upsert.handler(async ({ input, context }): Promise<TeacherKeyEcho> => {
    const ports = context.authPorts;
    const user = requireUserOf(context);
    if (!keyableProvider(input.provider)) fail(422, "byok_provider_invalid");
    if (input.key === undefined) {
      const existing = await one<{
        max_concurrency: number | null;
        monthly_quota_usd: number | null;
        quota_window: string;
      }>(
        ports.db,
        "SELECT max_concurrency, monthly_quota_usd, quota_window FROM teacher_keys WHERE user_id = $uid AND provider_id = $pid",
        { uid: user.id, pid: input.provider },
      );
      if (!existing) fail(404, "not_found");
      const maxConcurrency = patched(input.maxConcurrency, existing.max_concurrency);
      const monthlyQuotaUsd = patched(input.monthlyQuotaUsd, existing.monthly_quota_usd);
      const quotaWindow = input.quotaWindow ?? existing.quota_window;
      await run(
        ports.db,
        "UPDATE teacher_keys SET max_concurrency = $maxConcurrency, monthly_quota_usd = $quota, quota_window = $window, updated_at = $at WHERE user_id = $uid AND provider_id = $pid",
        {
          uid: user.id,
          pid: input.provider,
          maxConcurrency,
          quota: monthlyQuotaUsd,
          window: quotaWindow,
          at: nowIso(),
        },
      );
      return { provider: input.provider, maxConcurrency, monthlyQuotaUsd, quotaWindow: quotaWindowOf(quotaWindow) };
    }
    const enc = await encryptKey(ports.llm, input.key);
    const existing = await one<{
      sort_order: number;
      max_concurrency: number | null;
      monthly_quota_usd: number | null;
      quota_window: string;
    }>(
      ports.db,
      "SELECT sort_order, max_concurrency, monthly_quota_usd, quota_window FROM teacher_keys WHERE user_id = $uid AND provider_id = $pid",
      { uid: user.id, pid: input.provider },
    );
    const last = await one<{ n: number }>(
      ports.db,
      "SELECT COALESCE(MAX(sort_order), -1) AS n FROM teacher_keys WHERE user_id = $uid AND provider_id IS NOT $pid",
      { uid: user.id, pid: input.provider },
    );
    const order = existing?.sort_order ?? (last?.n ?? -1) + 1;
    const maxConcurrency = patched(input.maxConcurrency, existing?.max_concurrency ?? null);
    const monthlyQuotaUsd = patched(input.monthlyQuotaUsd, existing?.monthly_quota_usd ?? null);
    const quotaWindow = input.quotaWindow ?? existing?.quota_window ?? "monthly";
    await run(
      ports.db,
      `INSERT INTO teacher_keys (user_id, provider_id, key_enc, last4, sort_order, updated_at, max_concurrency, monthly_quota_usd, quota_window)
       VALUES ($uid, $pid, $enc, $last4, $order, $at, $maxConcurrency, $quota, $window)
       ON CONFLICT(user_id, provider_id) DO UPDATE SET key_enc = $enc, last4 = $last4, updated_at = $at, max_concurrency = $maxConcurrency, monthly_quota_usd = $quota, quota_window = $window`,
      {
        uid: user.id,
        pid: input.provider,
        enc,
        last4: input.key.slice(-4),
        order,
        maxConcurrency,
        quota: monthlyQuotaUsd,
        window: quotaWindow,
        at: nowIso(),
      },
    );
    return {
      provider: input.provider,
      last4: input.key.slice(-4),
      maxConcurrency,
      monthlyQuotaUsd,
      quotaWindow: quotaWindowOf(quotaWindow),
    };
  });

  const remove = implementer.teacherKeys.remove.handler(async ({ input, context }) => {
    const user = requireUserOf(context);
    const result = await run(
      context.authPorts.db,
      "DELETE FROM teacher_keys WHERE provider_id = $pid AND user_id = $uid",
      { pid: input.provider, uid: user.id },
    );
    if ((result.meta?.changes ?? 0) === 0) fail(404, "not_found");
    return undefined;
  });

  return { list, providers, providerModels, order, providerModelsOrder, modelUpsert, modelRemove, upsert, remove };
}
