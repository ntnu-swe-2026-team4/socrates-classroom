import {
  AdminKeyCreateInputSchema,
  AdminTeacherKeyDisableInputSchema,
  AdminKeyModelEchoSchema,
  AdminKeyModelInputSchema,
  AdminKeyModelOrderInputSchema,
  AdminKeyOrderInputSchema,
  AdminKeyUpdateInputSchema,
  AdminKeyZdrInputSchema,
  type AdminKeyStatus,
  type AdminProviderChain,
  type AdminTeacherKeyStatus,
  type ZdrVerification,
} from "@socrates/contract";
import { all, batchWithAdminAction, one } from "@socrates/lib";
import { fail, newId, nowIso, uniqueViolationColumns } from "@socrates/lib";
import { attestationCutoff } from "@socrates/gateway/credentials";
import { gatewayConfig } from "@socrates/gateway/gateway/config.gen";
import { keyableModels, keyableProvider, keyableProviders } from "@socrates/gateway/keyable-providers";
import { supportsTools } from "@socrates/gateway/tool-support";
import { encryptKey } from "@socrates/gateway/secret-box";
import { enforceIpLimitByHeader } from "@socrates/lib/http";
import type { RestContext } from "@socrates/contract/orpc";
import type { AuthPorts, AuthImplementer } from "./ports";
import { requireAdminOf } from "./ports";
import { patched } from "../patch";

interface AdminKeyRow {
  id: string;
  provider_id: string;
  last4: string;
  sort_order: number;
  updated_at: string;
  max_concurrency: number | null;
  monthly_quota_usd: number | null;
  zdr_status: "unverified" | "approved";
  zdr_retention_source: string | null;
  zdr_verified_at: string | null;
}

interface ModelRow {
  admin_key_id: string;
  model: string;
  max_concurrency: number | null;
  sort_order: number;
}

export type DisableState =
  | { kind: "enabled" }
  | { kind: "disabled"; by: string | null; at: string }
  | { kind: "orphan_author"; by: string };

/** Total parser for the managed-disable state. `disabled_at` is the state
 * carrier: a timestamp means the key is disabled, and `disabled_by` is author
 * metadata that `ON DELETE SET NULL` may clear independently when the author
 * account is deleted (the key must stay disabled — migration 028 aborts only
 * the one illegal shape, an author without a timestamp, and the gateway
 * enables a key on `disabled_at IS NULL`). The parser stays total (not a
 * throw) so a legacy orphan-author row degrades fail-closed instead of
 * failing every request that merely lists keys. */
export function disableStateOf(row: { disabled_by: string | null; disabled_at: string | null }): DisableState {
  if (row.disabled_at !== null) return { kind: "disabled", by: row.disabled_by, at: row.disabled_at };
  if (row.disabled_by !== null) return { kind: "orphan_author", by: row.disabled_by };
  return { kind: "enabled" };
}

/** Fail-closed projection for the admin console: an orphan-author row renders
 * as disabled (never as enabled), with `warnDisableCorruption` supplying the
 * observability the old throw gave — without letting one bad row take down
 * the whole key list or block healthy-key mutations. */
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
    "SELECT id, provider_id, last4, sort_order, updated_at, max_concurrency, monthly_quota_usd, zdr_status, zdr_retention_source, zdr_verified_at FROM admin_keys WHERE id = $id",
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
      "SELECT admin_key_id, model, max_concurrency, sort_order FROM admin_key_models WHERE admin_key_id = $id ORDER BY sort_order",
      { id: row.id },
    ),
  ]);
  return {
    id: row.id,
    provider: row.provider_id,
    last4: row.last4,
    maxConcurrency: row.max_concurrency,
    monthlyQuotaUsd: row.monthly_quota_usd,
    monthCostUsd: usage?.cost ?? 0,
    monthTokens: usage?.tokens ?? 0,
    sortOrder: row.sort_order,
    updatedAt: row.updated_at,
    zdr: zdrVerificationOf(row, cutoff),
    models: members.map((modelRow) => ({
      model: modelRow.model,
      maxConcurrency: modelRow.max_concurrency,
      sortOrder: modelRow.sort_order,
    })),
  };
}

export function registerAdminKeys(implementer: AuthImplementer, ports: AuthPorts, context: RestContext) {
  const teacherKeysList = implementer.platform.teacherKeys.list.handler(async (): Promise<AdminTeacherKeyStatus[]> => {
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
      updated_at: string;
    }>(
      ports.db,
      `SELECT k.user_id, u.name AS user_name, u.email AS user_email, k.provider_id, k.last4,
              k.disabled_by, k.disabled_at, k.monthly_quota_usd, k.updated_at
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
      if (state.kind === "orphan_author")
        warnDisableCorruption("admin.teacherKeys.list", `${row.user_id}/${row.provider_id}`);
      return {
        userId: row.user_id,
        userName: row.user_name,
        userEmail: row.user_email,
        provider: row.provider_id,
        last4: row.last4,
        ...disableFieldsOf(state),
        monthlyQuotaUsd: row.monthly_quota_usd,
        monthCostUsd: usageMap.get(usageKey(row.user_id, row.provider_id))?.cost ?? 0,
        monthTokens: usageMap.get(usageKey(row.user_id, row.provider_id))?.tokens ?? 0,
        updatedAt: row.updated_at,
        models: legMap.get(usageKey(row.user_id, row.provider_id)) ?? [],
      } satisfies AdminTeacherKeyStatus;
    });
  });

  const teacherKeysSetDisabled = implementer.platform.teacherKeys.setDisabled.handler(async ({ input }) => {
    const actor = requireAdminOf(context);
    await enforceIpLimitByHeader(ports.rateLimiter, context.connectingIp, "admin-teacher-key-toggle", 30);
    const { userId, provider, ...rest } = input;
    const parsed = AdminTeacherKeyDisableInputSchema.parse(rest);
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
    if ((targetState.kind === "disabled" && parsed.disabled) || (targetState.kind === "enabled" && !parsed.disabled)) {
      const unchanged = await one<{ disabled_by: string | null; disabled_at: string | null }>(
        ports.db,
        "SELECT disabled_by, disabled_at FROM teacher_keys WHERE user_id = $uid AND provider_id = $pid",
        { uid: userId, pid: provider },
      );
      if (!unchanged) fail(500, "internal_error");
      return { userId, provider, ...disableFieldsOf(disableStateOf(unchanged)) };
    }
    if (parsed.disabled) {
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
    async (): Promise<AdminProviderChain> => {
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

  const keysList = implementer.platform.keys.list.handler(async (): Promise<AdminKeyStatus[]> => {
    requireAdminOf(context);
    const keys = await all<AdminKeyRow>(
      ports.db,
      "SELECT id, provider_id, last4, sort_order, updated_at, max_concurrency, monthly_quota_usd, zdr_status, zdr_retention_source, zdr_verified_at FROM admin_keys ORDER BY sort_order",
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
      "SELECT admin_key_id, model, max_concurrency, sort_order FROM admin_key_models ORDER BY sort_order",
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
      monthCostUsd: usageById.get(row.id)?.cost ?? 0,
      monthTokens: usageById.get(row.id)?.tokens ?? 0,
      sortOrder: row.sort_order,
      updatedAt: row.updated_at,
      zdr: zdrVerificationOf(row, cutoff),
      models: (byKey.get(row.id) ?? []).map((modelRow) => ({
        model: modelRow.model,
        maxConcurrency: modelRow.max_concurrency,
        sortOrder: modelRow.sort_order,
      })),
    }));
  });

  const keysProviders = implementer.platform.keys.providers.handler(async () =>
    keyableProviders.map((provider) => ({ id: provider.id, name: provider.name })),
  );

  const keysProviderModels = implementer.platform.keys.providerModels.handler(async ({ input }) => {
    requireAdminOf(context);
    const provider = keyableProvider(input.provider);
    if (!provider) fail(404, "not_found");
    return keyableModels(provider).map((model) => ({ id: model.id, name: model.name }));
  });

  const keysCreate = implementer.platform.keys.create.handler(async ({ input }): Promise<AdminKeyStatus> => {
    const actor = requireAdminOf(context);
    await enforceIpLimitByHeader(ports.rateLimiter, context.connectingIp, "admin-create-key", 30);
    const parsed = AdminKeyCreateInputSchema.parse(input);
    if (!keyableProvider(parsed.provider)) fail(422, "byok_provider_invalid");
    const enc = await encryptKey(ports.llm, parsed.key);
    const id = newId("ak_");
    try {
      await batchWithAdminAction(
        ports.db,
        [
          {
            sql: `INSERT INTO admin_keys (id, provider_id, key_enc, last4, sort_order, updated_at, max_concurrency, monthly_quota_usd)
                  SELECT $id, $pid, $enc, $last4, COALESCE((SELECT MAX(sort_order) FROM admin_keys), -1) + 1, $at, $maxConcurrency, $quota`,
            params: {
              id,
              pid: parsed.provider,
              enc,
              last4: parsed.key.slice(-4),
              at: nowIso(),
              maxConcurrency: parsed.maxConcurrency ?? null,
              quota: parsed.monthlyQuotaUsd ?? null,
            },
          },
        ],
        {
          actorId: actor.id,
          action: "admin_key.create",
          target: `admin_key:${id}`,
          after: {
            provider: parsed.provider,
            last4: parsed.key.slice(-4),
            maxConcurrency: parsed.maxConcurrency ?? null,
            monthlyQuotaUsd: parsed.monthlyQuotaUsd ?? null,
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

  const keysOrder = implementer.platform.keys.order.handler(async ({ input }) => {
    const actor = requireAdminOf(context);
    const parsed = AdminKeyOrderInputSchema.parse(input);
    const owned = await all<{ id: string; sort_order: number }>(ports.db, "SELECT id, sort_order FROM admin_keys");
    const ownedIds = new Set(owned.map((row) => row.id));
    if (parsed.keys.some((id) => !ownedIds.has(id))) fail(422, "validation");
    const ordered = new Set(parsed.keys);
    let unlisted = 0;
    await batchWithAdminAction(
      ports.db,
      owned.map((row) => {
        const order = ordered.has(row.id) ? parsed.keys.indexOf(row.id) : parsed.keys.length + unlisted++;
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
        after: { keys: parsed.keys },
      },
    );
    return { keys: parsed.keys };
  });

  const keysUpdate = implementer.platform.keys.update.handler(async ({ input }): Promise<AdminKeyStatus> => {
    const actor = requireAdminOf(context);
    const target = await loadAdminKey(ports.db, input.id);
    if (!target) fail(404, "not_found");
    const parsed = AdminKeyUpdateInputSchema.parse(input);
    const keyPatch =
      parsed.key === undefined ? null : { enc: await encryptKey(ports.llm, parsed.key), last4: parsed.key.slice(-4) };
    const maxConcurrency = patched(parsed.maxConcurrency, target.max_concurrency);
    const monthlyQuotaUsd = patched(parsed.monthlyQuotaUsd, target.monthly_quota_usd);
    const assignments = [
      ...(keyPatch ? ["key_enc = $enc", "last4 = $last4"] : []),
      "max_concurrency = $maxConcurrency",
      "monthly_quota_usd = $quota",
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
        },
        after: {
          provider: target.provider_id,
          last4: keyPatch?.last4 ?? target.last4,
          maxConcurrency,
          monthlyQuotaUsd,
        },
      },
    );
    const updated = await loadAdminKey(ports.db, target.id);
    if (!updated) fail(500, "internal_error");
    return adminKeyStatusOf(ports.db, updated);
  });

  const keysRemove = implementer.platform.keys.remove.handler(async ({ input }) => {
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
        },
      },
    );
    return undefined;
  });

  const keysModelsOrder = implementer.platform.keys.modelsOrder.handler(async ({ input }) => {
    const actor = requireAdminOf(context);
    const key = await loadAdminKey(ports.db, input.id);
    if (!key) fail(404, "not_found");
    const parsed = AdminKeyModelOrderInputSchema.parse(input);
    const owned = await all<{ model: string; sort_order: number }>(
      ports.db,
      "SELECT model, sort_order FROM admin_key_models WHERE admin_key_id = $id",
      { id: key.id },
    );
    const ownedModels = new Set(owned.map((row) => row.model));
    if (parsed.models.some((model) => !ownedModels.has(model))) fail(422, "validation");
    const ordered = new Set(parsed.models);
    let unlisted = 0;
    await batchWithAdminAction(
      ports.db,
      owned.map((row) => {
        const order = ordered.has(row.model) ? parsed.models.indexOf(row.model) : parsed.models.length + unlisted++;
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
        after: { models: parsed.models },
      },
    );
    return { models: parsed.models };
  });

  const keysModelUpsert = implementer.platform.keys.modelUpsert.handler(async ({ input }) => {
    const actor = requireAdminOf(context);
    const key = await loadAdminKey(ports.db, input.id);
    if (!key) fail(404, "not_found");
    const parsed = AdminKeyModelInputSchema.parse(input);
    const def = keyableProvider(key.provider_id);
    if (!def) fail(422, "byok_provider_invalid");
    if (!def.getModels().some((model) => model.id === parsed.model)) fail(422, "byok_provider_invalid");
    const existing = await one<{ max_concurrency: number | null }>(
      ports.db,
      "SELECT max_concurrency FROM admin_key_models WHERE admin_key_id = $id AND model = $model",
      { id: key.id, model: parsed.model },
    );
    if (!existing && !supportsTools(def.id, parsed.model)) fail(422, "byok_model_no_tools");
    const maxConcurrency = patched(parsed.maxConcurrency, existing?.max_concurrency ?? null);
    const write = existing
      ? {
          sql: "UPDATE admin_key_models SET max_concurrency = $maxConcurrency, updated_at = $at WHERE admin_key_id = $id AND model = $model",
          params: { id: key.id, model: parsed.model, maxConcurrency, at: nowIso() },
        }
      : {
          sql: `INSERT INTO admin_key_models (admin_key_id, model, max_concurrency, sort_order, updated_at)
                SELECT $id, $model, $maxConcurrency, COALESCE(
                  (SELECT MAX(sort_order) FROM admin_key_models WHERE admin_key_id = $id
                ), -1) + 1, $at`,
          params: { id: key.id, model: parsed.model, maxConcurrency, at: nowIso() },
        };
    await batchWithAdminAction(ports.db, [write], {
      actorId: actor.id,
      action: "admin_key_model.upsert",
      target: `admin_key:${key.id}`,
      before: existing ? { model: parsed.model, maxConcurrency: existing.max_concurrency } : null,
      after: { model: parsed.model, maxConcurrency },
    });
    return AdminKeyModelEchoSchema.parse({
      id: key.id,
      provider: key.provider_id,
      model: parsed.model,
      maxConcurrency,
    });
  });

  const keysZdr = implementer.platform.keys.zdr.handler(async ({ input }): Promise<AdminKeyStatus> => {
    const actor = requireAdminOf(context);
    const key = await loadAdminKey(ports.db, input.id);
    if (!key) fail(404, "not_found");
    const parsed = AdminKeyZdrInputSchema.parse(input);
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
          params: { source: parsed.retentionSource, verified: parsed.verifiedAt, at: nowIso(), id: key.id },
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
          zdrRetentionSource: parsed.retentionSource,
          zdrVerifiedAt: parsed.verifiedAt,
          models,
        },
      },
    );
    const approved = await loadAdminKey(ports.db, key.id);
    if (!approved) fail(500, "internal_error");
    return adminKeyStatusOf(ports.db, approved);
  });

  const keysModelRemove = implementer.platform.keys.modelRemove.handler(async ({ input }) => {
    const actor = requireAdminOf(context);
    const key = await loadAdminKey(ports.db, input.id);
    if (!key) fail(404, "not_found");
    const model = input.model;
    const existing = await one<{ max_concurrency: number | null }>(
      ports.db,
      "SELECT max_concurrency FROM admin_key_models WHERE admin_key_id = $id AND model = $model",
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
        before: { model, maxConcurrency: existing.max_concurrency },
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
