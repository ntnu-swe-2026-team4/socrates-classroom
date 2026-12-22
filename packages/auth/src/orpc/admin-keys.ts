import type { AdminKeyStatus, AdminProviderChain, AdminTeacherKeyStatus, ZdrVerification } from "@socrates/contract";
import { attestationCutoff } from "@socrates/gateway/credentials";
import { quotaWindowKindOf } from "@socrates/gateway/gateway/quota-window";
import { gatewayConfig } from "@socrates/gateway/gateway/config.gen";
import { keyableModels, keyableProvider, keyableProviders } from "@socrates/gateway/keyable-providers";
import { encryptKey } from "@socrates/gateway/secret-box";
import { supportsTools } from "@socrates/gateway/tool-support";
import { all, batchWithAdminAction, fail, newId, nowIso, one, uniqueViolationColumns } from "@socrates/lib";
import { patched } from "../patch";
import { requireAdminOf, type AuthImplementer, type AuthPorts } from "./ports";

interface AdminKeyRow {
  id: string;
  provider_id: string;
  last4: string;
  sort_order: number;
  updated_at: string;
  max_concurrency: number | null;
  monthly_quota_usd: number | null;
  quota_window: string;
  zdr_status: "unverified" | "approved";
  zdr_retention_source: string | null;
  zdr_verified_at: string | null;
}

interface ModelRow {
  admin_key_id: string;
  model: string;
  max_concurrency: number | null;
  rpm_limit: number | null;
  spend_cap_monthly: number | null;
  sort_order: number;
}

export type DisableState =
  | { kind: "enabled" }
  | { kind: "disabled"; by: string | null; at: string }
  | { kind: "orphan_author"; by: string };

export function disableStateOf(row: { disabled_by: string | null; disabled_at: string | null }): DisableState {
  if (row.disabled_at !== null) return { kind: "disabled", by: row.disabled_by, at: row.disabled_at };
  if (row.disabled_by !== null) return { kind: "orphan_author", by: row.disabled_by };
  return { kind: "enabled" };
}

function disableFieldsOf(state: DisableState): { disabled: boolean; disabledAt: string | null } {
  if (state.kind === "enabled") return { disabled: false, disabledAt: null };
  return { disabled: true, disabledAt: state.kind === "disabled" ? state.at : null };
}

function warnDisableCorruption(where: string, target: string): void {
  console.warn(
    `[admin-keys] teacher_keys ${target}: disabled_by without disabled_at in ${where}; rendering fail-closed`,
  );
}

async function loadAdminKey(db: AuthPorts["db"], id: string): Promise<AdminKeyRow | null> {
  return await one<AdminKeyRow>(
    db,
    "SELECT id, provider_id, last4, sort_order, updated_at, max_concurrency, monthly_quota_usd, quota_window, zdr_status, zdr_retention_source, zdr_verified_at FROM admin_keys WHERE id = $id",
    { id },
  );
}

function zdrVerificationOf(row: AdminKeyRow, cutoff: string): ZdrVerification {
  return row.zdr_status === "approved" && row.zdr_retention_source !== null && row.zdr_verified_at !== null
    ? {
        status: "approved",
        retentionSource: row.zdr_retention_source,
        verifiedAt: row.zdr_verified_at,
        stale: row.zdr_verified_at < cutoff,
      }
    : { status: "unverified" };
}

async function adminKeyStatusOf(db: AuthPorts["db"], row: AdminKeyRow): Promise<AdminKeyStatus> {
  const cutoff = attestationCutoff();
  const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)).toISOString();
  const [usage, members] = await Promise.all([
    one<{ cost: number; tokens: number }>(
      db,
      "SELECT COALESCE(SUM(cost_usd), 0) AS cost, COALESCE(SUM(total_tokens), 0) AS tokens FROM admin_key_usage WHERE admin_key_id = $id AND created_at >= $start",
      { id: row.id, start: monthStart },
    ),
    all<ModelRow>(
      db,
      "SELECT admin_key_id, model, max_concurrency, rpm_limit, spend_cap_monthly, sort_order FROM admin_key_models WHERE admin_key_id = $id ORDER BY sort_order",
      { id: row.id },
    ),
  ]);
  return {
    id: row.id,
    provider: row.provider_id,
    last4: row.last4,
    maxConcurrency: row.max_concurrency,
    monthlyQuotaUsd: row.monthly_quota_usd,
    quotaWindow: quotaWindowKindOf(row.quota_window),
    monthCostUsd: usage?.cost ?? 0,
    monthTokens: usage?.tokens ?? 0,
    sortOrder: row.sort_order,
    updatedAt: row.updated_at,
    zdr: zdrVerificationOf(row, cutoff),
    models: members.map((modelRow) => ({
      model: modelRow.model,
      maxConcurrency: modelRow.max_concurrency,
      rpmLimit: modelRow.rpm_limit,
      spendCapMonthly: modelRow.spend_cap_monthly,
      sortOrder: modelRow.sort_order,
    })),
  };
}

export function registerAdminKeys(implementer: AuthImplementer) {
  const teacherKeysList = implementer.platform.teacherKeys.list.handler(
    async ({ context }): Promise<AdminTeacherKeyStatus[]> => {
      const ports = context.authPorts;
      requireAdminOf(context);
      const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)).toISOString();
      const rows = await all<{
        user_id: string;
        user_name: string;
        user_email: string | null;
        provider_id: string;
        last4: string;
        disabled_by: string | null;
        disabled_at: string | null;
        monthly_quota_usd: number | null;
        quota_window: string;
        updated_at: string;
      }>(
        ports.db,
        `SELECT k.user_id, u.name AS user_name, u.email AS user_email, k.provider_id, k.last4,
                k.disabled_by, k.disabled_at, k.monthly_quota_usd, k.quota_window, k.updated_at
         FROM teacher_keys k JOIN users u ON u.id = k.user_id
         ORDER BY u.name, k.provider_id`,
      );
      const usage = await all<{ user_id: string; provider_id: string; cost: number; tokens: number }>(
        ports.db,
        "SELECT user_id, provider_id, COALESCE(SUM(cost_usd), 0) AS cost, COALESCE(SUM(total_tokens), 0) AS tokens FROM teacher_key_usage WHERE created_at >= $start GROUP BY user_id, provider_id",
        { start: monthStart },
      );
      const usageKey = (userId: string, providerId: string) => `${userId}|${providerId}`;
      const usageMap = new Map(usage.map((row) => [usageKey(row.user_id, row.provider_id), row]));
      const members = await all<{ user_id: string; provider_id: string; model: string; sort_order: number }>(
        ports.db,
        "SELECT user_id, provider_id, model, sort_order FROM teacher_key_models ORDER BY sort_order",
      );
      const legMap = new Map<string, Array<{ model: string; sortOrder: number }>>();
      for (const modelRow of members) {
        const key = usageKey(modelRow.user_id, modelRow.provider_id);
        const list = legMap.get(key) ?? [];
        list.push({ model: modelRow.model, sortOrder: modelRow.sort_order });
        legMap.set(key, list);
      }
      return rows.map((row) => {
        const state = disableStateOf(row);
        if (state.kind === "orphan_author") {
          warnDisableCorruption("admin.teacherKeys.list", `${row.user_id}/${row.provider_id}`);
        }
        return {
          userId: row.user_id,
          userName: row.user_name,
          userEmail: row.user_email,
          provider: row.provider_id,
          last4: row.last4,
          ...disableFieldsOf(state),
          monthlyQuotaUsd: row.monthly_quota_usd,
          quotaWindow: quotaWindowKindOf(row.quota_window),
          monthCostUsd: usageMap.get(usageKey(row.user_id, row.provider_id))?.cost ?? 0,
          monthTokens: usageMap.get(usageKey(row.user_id, row.provider_id))?.tokens ?? 0,
          updatedAt: row.updated_at,
          models: legMap.get(usageKey(row.user_id, row.provider_id)) ?? [],
        };
      });
    },
  );

  const teacherKeysSetDisabled = implementer.platform.teacherKeys.setDisabled.handler(async ({ input, context }) => {
    const ports = context.authPorts;
    const actor = requireAdminOf(context);
    const { userId, provider, disabled } = input;
    const target = await one<{ last4: string; disabled_by: string | null; disabled_at: string | null }>(
      ports.db,
      "SELECT last4, disabled_by, disabled_at FROM teacher_keys WHERE user_id = $uid AND provider_id = $pid",
      { uid: userId, pid: provider },
    );
    if (!target) fail(404, "not_found");
    const targetState = disableStateOf(target);
    if (targetState.kind === "orphan_author") {
      warnDisableCorruption("admin.teacherKeys.setDisabled", `${userId}/${provider}`);
    }
    if ((targetState.kind === "disabled" && disabled) || (targetState.kind === "enabled" && !disabled)) {
      const unchanged = await one<{ disabled_by: string | null; disabled_at: string | null }>(
        ports.db,
        "SELECT disabled_by, disabled_at FROM teacher_keys WHERE user_id = $uid AND provider_id = $pid",
        { uid: userId, pid: provider },
      );
      if (!unchanged) fail(500, "internal_error");
      return { userId, provider, ...disableFieldsOf(disableStateOf(unchanged)) };
    }
    if (disabled) {
      await batchWithAdminAction(
        ports.db,
        [
          {
            sql: "UPDATE teacher_keys SET disabled_by = $actor, disabled_at = $at WHERE user_id = $uid AND provider_id = $pid",
            params: { actor: actor.id, at: nowIso(), uid: userId, pid: provider },
          },
        ],
        {
          actorId: actor.id,
          action: "teacher_key.disable",
          target: `teacher_key:${userId}/${provider}`,
          before: { last4: target.last4, disabled: targetState.kind !== "enabled" },
          after: { last4: target.last4, disabled: true },
        },
      );
    } else {
      await batchWithAdminAction(
        ports.db,
        [
          {
            sql: "UPDATE teacher_keys SET disabled_by = NULL, disabled_at = NULL WHERE user_id = $uid AND provider_id = $pid",
            params: { uid: userId, pid: provider },
          },
        ],
        {
          actorId: actor.id,
          action: "teacher_key.enable",
          target: `teacher_key:${userId}/${provider}`,
          before: { last4: target.last4, disabled: targetState.kind !== "enabled" },
          after: { last4: target.last4, disabled: false },
        },
      );
    }
    const updated = await one<{ disabled_by: string | null; disabled_at: string | null }>(
      ports.db,
      "SELECT disabled_by, disabled_at FROM teacher_keys WHERE user_id = $uid AND provider_id = $pid",
      { uid: userId, pid: provider },
    );
    if (!updated) fail(500, "internal_error");
    return { userId, provider, ...disableFieldsOf(disableStateOf(updated)) };
  });

  const platformChain = implementer.platform.teacherKeys.platformChain.handler(
    async ({ context }): Promise<AdminProviderChain> => {
      requireAdminOf(context);
      return {
        mode: "static",
        members: [...gatewayConfig.defaults.availability]
          .sort((a, b) => a.priority - b.priority)
          .map((entry) => ({
            provider: entry.provider,
            model: entry.model ?? entry.provider,
            credential: entry.credential,
            maxConcurrency: entry.maxConcurrency,
            priority: entry.priority,
          })),
      };
    },
  );

  const keysList = implementer.platform.keys.list.handler(async ({ context }): Promise<AdminKeyStatus[]> => {
    const ports = context.authPorts;
    requireAdminOf(context);
    const keys = await all<AdminKeyRow>(
      ports.db,
      "SELECT id, provider_id, last4, sort_order, updated_at, max_concurrency, monthly_quota_usd, quota_window, zdr_status, zdr_retention_source, zdr_verified_at FROM admin_keys ORDER BY sort_order",
    );
    const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)).toISOString();
    const usage = await all<{ admin_key_id: string; cost: number; tokens: number }>(
      ports.db,
      "SELECT admin_key_id, COALESCE(SUM(cost_usd), 0) AS cost, COALESCE(SUM(total_tokens), 0) AS tokens FROM admin_key_usage WHERE created_at >= $start GROUP BY admin_key_id",
      { start: monthStart },
    );
    const usageById = new Map(usage.map((row) => [row.admin_key_id, row]));
    const members = await all<ModelRow>(
      ports.db,
      "SELECT admin_key_id, model, max_concurrency, rpm_limit, spend_cap_monthly, sort_order FROM admin_key_models ORDER BY sort_order",
    );
    const byKey = new Map<string, ModelRow[]>();
    for (const modelRow of members) {
      const list = byKey.get(modelRow.admin_key_id) ?? [];
      list.push(modelRow);
      byKey.set(modelRow.admin_key_id, list);
    }
    const cutoff = attestationCutoff();
    return keys.map((row) => ({
      id: row.id,
      provider: row.provider_id,
      last4: row.last4,
      maxConcurrency: row.max_concurrency,
      monthlyQuotaUsd: row.monthly_quota_usd,
      quotaWindow: quotaWindowKindOf(row.quota_window),
      monthCostUsd: usageById.get(row.id)?.cost ?? 0,
      monthTokens: usageById.get(row.id)?.tokens ?? 0,
      sortOrder: row.sort_order,
      updatedAt: row.updated_at,
      zdr: zdrVerificationOf(row, cutoff),
      models: (byKey.get(row.id) ?? []).map((modelRow) => ({
        model: modelRow.model,
        maxConcurrency: modelRow.max_concurrency,
        rpmLimit: modelRow.rpm_limit,
        spendCapMonthly: modelRow.spend_cap_monthly,
        sortOrder: modelRow.sort_order,
      })),
    }));
  });

  const keysProviders = implementer.platform.keys.providers.handler(async () =>
    keyableProviders.map((provider) => ({ id: provider.id, name: provider.name })),
  );

  const keysProviderModels = implementer.platform.keys.providerModels.handler(async ({ input, context }) => {
    requireAdminOf(context);
    const provider = keyableProvider(input.provider);
    if (!provider) fail(404, "not_found");
    return keyableModels(provider).map((model) => ({ id: model.id, name: model.name }));
  });

  const keysCreate = implementer.platform.keys.create.handler(async ({ input, context }): Promise<AdminKeyStatus> => {
    const ports = context.authPorts;
    const actor = requireAdminOf(context);
    if (!keyableProvider(input.provider)) fail(422, "byok_provider_invalid");
    const enc = await encryptKey(ports.llm, input.key);
    const id = newId("ak_");
    try {
      await batchWithAdminAction(
        ports.db,
        [
          {
            sql: `INSERT INTO admin_keys (id, provider_id, key_enc, last4, sort_order, updated_at, max_concurrency, monthly_quota_usd, quota_window)
                  SELECT $id, $pid, $enc, $last4, COALESCE((SELECT MAX(sort_order) FROM admin_keys), -1) + 1, $at, $maxConcurrency, $quota, $window`,
            params: {
              id,
              pid: input.provider,
              enc,
              last4: input.key.slice(-4),
              at: nowIso(),
              maxConcurrency: input.maxConcurrency ?? null,
              quota: input.monthlyQuotaUsd ?? null,
              window: input.quotaWindow ?? "monthly",
            },
          },
        ],
        {
          actorId: actor.id,
          action: "admin_key.create",
          target: `admin_key:${id}`,
          after: {
            provider: input.provider,
            last4: input.key.slice(-4),
            maxConcurrency: input.maxConcurrency ?? null,
            monthlyQuotaUsd: input.monthlyQuotaUsd ?? null,
            quotaWindow: input.quotaWindow ?? "monthly",
          },
        },
      );
    } catch (error) {
      if (uniqueViolationColumns(error).some(([table, column]) => table === "admin_keys" && column === "provider_id")) {
        fail(409, "conflict");
      }
      throw error;
    }
    const created = await loadAdminKey(ports.db, id);
    if (!created) fail(500, "internal_error");
    return adminKeyStatusOf(ports.db, created);
  });

  const keysOrder = implementer.platform.keys.order.handler(async ({ input, context }) => {
    const ports = context.authPorts;
    const actor = requireAdminOf(context);
    const owned = await all<{ id: string; sort_order: number }>(ports.db, "SELECT id, sort_order FROM admin_keys");
    const ownedIds = new Set(owned.map((row) => row.id));
    if (input.keys.some((id) => !ownedIds.has(id))) fail(422, "validation");
    const ordered = new Set(input.keys);
    let unlisted = 0;
    await batchWithAdminAction(
      ports.db,
      owned.map((row) => {
        const order = ordered.has(row.id) ? input.keys.indexOf(row.id) : input.keys.length + unlisted++;
        return {
          sql: "UPDATE admin_keys SET sort_order = $order, updated_at = $at WHERE id = $id",
          params: { order, at: nowIso(), id: row.id },
        };
      }),
      {
        actorId: actor.id,
        action: "admin_key.order",
        target: "admin_keys",
        before: { order: Object.fromEntries(owned.map((row) => [row.id, row.sort_order])) },
        after: { keys: input.keys },
      },
    );
    return { keys: input.keys };
  });

  const keysUpdate = implementer.platform.keys.update.handler(async ({ input, context }): Promise<AdminKeyStatus> => {
    const ports = context.authPorts;
    const actor = requireAdminOf(context);
    const target = await loadAdminKey(ports.db, input.id);
    if (!target) fail(404, "not_found");
    const keyPatch =
      input.key === undefined ? null : { enc: await encryptKey(ports.llm, input.key), last4: input.key.slice(-4) };
    const maxConcurrency = patched(input.maxConcurrency, target.max_concurrency);
    const monthlyQuotaUsd = patched(input.monthlyQuotaUsd, target.monthly_quota_usd);
    const quotaWindow = input.quotaWindow ?? target.quota_window;
    const assignments = [
      ...(keyPatch ? ["key_enc = $enc", "last4 = $last4"] : []),
      "max_concurrency = $maxConcurrency",
      "monthly_quota_usd = $quota",
      "quota_window = $window",
      "updated_at = $at",
    ];
    await batchWithAdminAction(
      ports.db,
      [
        {
          sql: `UPDATE admin_keys SET ${assignments.join(", ")} WHERE id = $id`,
          params: {
            enc: keyPatch?.enc,
            last4: keyPatch?.last4,
            maxConcurrency,
            quota: monthlyQuotaUsd,
            window: quotaWindow,
            at: nowIso(),
            id: target.id,
          },
        },
      ],
      {
        actorId: actor.id,
        action: "admin_key.update",
        target: `admin_key:${target.id}`,
        before: {
          provider: target.provider_id,
          last4: target.last4,
          maxConcurrency: target.max_concurrency,
          monthlyQuotaUsd: target.monthly_quota_usd,
          quotaWindow: quotaWindowKindOf(target.quota_window),
        },
        after: {
          provider: target.provider_id,
          last4: keyPatch?.last4 ?? target.last4,
          maxConcurrency,
          monthlyQuotaUsd,
          quotaWindow: quotaWindowKindOf(quotaWindow),
        },
      },
    );
    const updated = await loadAdminKey(ports.db, target.id);
    if (!updated) fail(500, "internal_error");
    return adminKeyStatusOf(ports.db, updated);
  });

  const keysRemove = implementer.platform.keys.remove.handler(async ({ input, context }) => {
    const ports = context.authPorts;
    const actor = requireAdminOf(context);
    const target = await loadAdminKey(ports.db, input.id);
    if (!target) fail(404, "not_found");
    await batchWithAdminAction(
      ports.db,
      [{ sql: "DELETE FROM admin_keys WHERE id = $id", params: { id: target.id } }],
      {
        actorId: actor.id,
        action: "admin_key.delete",
        target: `admin_key:${target.id}`,
        before: {
          provider: target.provider_id,
          last4: target.last4,
          maxConcurrency: target.max_concurrency,
          monthlyQuotaUsd: target.monthly_quota_usd,
          quotaWindow: quotaWindowKindOf(target.quota_window),
        },
      },
    );
    return undefined;
  });

  const keysModelsOrder = implementer.platform.keys.modelsOrder.handler(async ({ input, context }) => {
    const ports = context.authPorts;
    const actor = requireAdminOf(context);
    const key = await loadAdminKey(ports.db, input.id);
    if (!key) fail(404, "not_found");
    const owned = await all<{ model: string; sort_order: number }>(
      ports.db,
      "SELECT model, sort_order FROM admin_key_models WHERE admin_key_id = $id",
      { id: key.id },
    );
    const ownedModels = new Set(owned.map((row) => row.model));
    if (input.models.some((model) => !ownedModels.has(model))) fail(422, "validation");
    const ordered = new Set(input.models);
    let unlisted = 0;
    await batchWithAdminAction(
      ports.db,
      owned.map((row) => {
        const order = ordered.has(row.model) ? input.models.indexOf(row.model) : input.models.length + unlisted++;
        return {
          sql: "UPDATE admin_key_models SET sort_order = $order, updated_at = $at WHERE admin_key_id = $id AND model = $model",
          params: { order, at: nowIso(), id: key.id, model: row.model },
        };
      }),
      {
        actorId: actor.id,
        action: "admin_key_model.order",
        target: `admin_key:${key.id}`,
        before: { order: Object.fromEntries(owned.map((row) => [row.model, row.sort_order])) },
        after: { models: input.models },
      },
    );
    return { models: input.models };
  });

  const keysModelUpsert = implementer.platform.keys.modelUpsert.handler(async ({ input, context }) => {
    const ports = context.authPorts;
    const actor = requireAdminOf(context);
    const key = await loadAdminKey(ports.db, input.id);
    if (!key) fail(404, "not_found");
    const def = keyableProvider(key.provider_id);
    if (!def) fail(422, "byok_provider_invalid");
    if (!def.getModels().some((model) => model.id === input.model)) fail(422, "byok_provider_invalid");
    const existing = await one<{
      max_concurrency: number | null;
      rpm_limit: number | null;
      spend_cap_monthly: number | null;
    }>(
      ports.db,
      "SELECT max_concurrency, rpm_limit, spend_cap_monthly FROM admin_key_models WHERE admin_key_id = $id AND model = $model",
      { id: key.id, model: input.model },
    );
    if (!existing && !supportsTools(def.id, input.model)) fail(422, "byok_model_no_tools");
    const maxConcurrency = patched(input.maxConcurrency, existing?.max_concurrency ?? null);
    const rpmLimit = patched(input.rpmLimit, existing?.rpm_limit ?? null);
    const spendCapMonthly = patched(input.spendCapMonthly, existing?.spend_cap_monthly ?? null);
    const write = existing
      ? {
          sql: "UPDATE admin_key_models SET max_concurrency = $maxConcurrency, rpm_limit = $rpmLimit, spend_cap_monthly = $spendCapMonthly, updated_at = $at WHERE admin_key_id = $id AND model = $model",
          params: { id: key.id, model: input.model, maxConcurrency, rpmLimit, spendCapMonthly, at: nowIso() },
        }
      : {
          sql: `INSERT INTO admin_key_models (admin_key_id, model, max_concurrency, rpm_limit, spend_cap_monthly, sort_order, updated_at)
                SELECT $id, $model, $maxConcurrency, $rpmLimit, $spendCapMonthly, COALESCE(
                  (SELECT MAX(sort_order) FROM admin_key_models WHERE admin_key_id = $id
                ), -1) + 1, $at`,
          params: { id: key.id, model: input.model, maxConcurrency, rpmLimit, spendCapMonthly, at: nowIso() },
        };
    await batchWithAdminAction(ports.db, [write], {
      actorId: actor.id,
      action: "admin_key_model.upsert",
      target: `admin_key:${key.id}`,
      before: existing
        ? {
            model: input.model,
            maxConcurrency: existing.max_concurrency,
            rpmLimit: existing.rpm_limit,
            spendCapMonthly: existing.spend_cap_monthly,
          }
        : null,
      after: { model: input.model, maxConcurrency, rpmLimit, spendCapMonthly },
    });
    return {
      id: key.id,
      provider: key.provider_id,
      model: input.model,
      maxConcurrency,
      rpmLimit,
      spendCapMonthly,
    };
  });

  const keysZdr = implementer.platform.keys.zdr.handler(async ({ input, context }): Promise<AdminKeyStatus> => {
    const ports = context.authPorts;
    const actor = requireAdminOf(context);
    const key = await loadAdminKey(ports.db, input.id);
    if (!key) fail(404, "not_found");
    const members = await all<{ model: string }>(
      ports.db,
      "SELECT model FROM admin_key_models WHERE admin_key_id = $id ORDER BY sort_order",
      { id: key.id },
    );
    if (members.length === 0) fail(422, "validation");
    const models = members.map((modelRow) => modelRow.model);
    await batchWithAdminAction(
      ports.db,
      [
        {
          sql: `UPDATE admin_keys SET zdr_status = 'approved', zdr_retention_source = $source, zdr_verified_at = $verified, updated_at = $at
                WHERE id = $id`,
          params: { source: input.retentionSource, verified: input.verifiedAt, at: nowIso(), id: key.id },
        },
      ],
      {
        actorId: actor.id,
        action: "admin_key.zdr_approve",
        target: `admin_key:${key.id}`,
        before: {
          zdrStatus: key.zdr_status,
          zdrRetentionSource: key.zdr_retention_source,
          zdrVerifiedAt: key.zdr_verified_at,
        },
        after: {
          zdrStatus: "approved",
          zdrRetentionSource: input.retentionSource,
          zdrVerifiedAt: input.verifiedAt,
          models,
        },
      },
    );
    const approved = await loadAdminKey(ports.db, key.id);
    if (!approved) fail(500, "internal_error");
    return adminKeyStatusOf(ports.db, approved);
  });

  const keysModelRemove = implementer.platform.keys.modelRemove.handler(async ({ input, context }) => {
    const ports = context.authPorts;
    const actor = requireAdminOf(context);
    const key = await loadAdminKey(ports.db, input.id);
    if (!key) fail(404, "not_found");
    const model = input.model;
    const existing = await one<{
      max_concurrency: number | null;
      rpm_limit: number | null;
      spend_cap_monthly: number | null;
    }>(
      ports.db,
      "SELECT max_concurrency, rpm_limit, spend_cap_monthly FROM admin_key_models WHERE admin_key_id = $id AND model = $model",
      { id: key.id, model },
    );
    if (!existing) fail(404, "not_found");
    await batchWithAdminAction(
      ports.db,
      [
        {
          sql: "DELETE FROM admin_key_models WHERE admin_key_id = $id AND model = $model",
          params: { id: key.id, model },
        },
      ],
      {
        actorId: actor.id,
        action: "admin_key_model.delete",
        target: `admin_key:${key.id}`,
        before: {
          model,
          maxConcurrency: existing.max_concurrency,
          rpmLimit: existing.rpm_limit,
          spendCapMonthly: existing.spend_cap_monthly,
        },
      },
    );
    return undefined;
  });

  return {
    teacherKeys: { list: teacherKeysList, setDisabled: teacherKeysSetDisabled, platformChain },
    keys: {
      list: keysList,
      providers: keysProviders,
      providerModels: keysProviderModels,
      create: keysCreate,
      order: keysOrder,
      update: keysUpdate,
      remove: keysRemove,
      modelsOrder: keysModelsOrder,
      modelUpsert: keysModelUpsert,
      zdr: keysZdr,
      modelRemove: keysModelRemove,
    },
  };
}
