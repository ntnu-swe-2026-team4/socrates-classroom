import { Hono } from "hono";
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
  type AdminTeacherKeyStatus,
  type ZdrVerification,
} from "@socrates/contract";
import { all, one } from "@socrates/lib";
import { batchWithAdminAction } from "@socrates/lib";
import { attestationCutoff } from "@socrates/gateway/credentials";
import { gatewayConfig } from "@socrates/gateway/gateway/config.gen";
import { keyableModels, keyableProvider, keyableProviders } from "@socrates/gateway/keyable-providers";
import { supportsTools } from "@socrates/gateway/tool-support";
import { encryptKey } from "@socrates/gateway/secret-box";
import {
  fail,
  guardAdmin,
  newId,
  nowIso,
  rateLimit,
  requireAdmin,
  uniqueViolationColumns,
  validateJson,
} from "@socrates/lib";
import type { AppEnv } from "../env";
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

async function loadAdminKey(db: D1Database, id: string): Promise<AdminKeyRow | null> {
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

async function adminKeyStatusOf(db: D1Database, row: AdminKeyRow): Promise<AdminKeyStatus> {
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

export function adminKeyRoutes() {
  return new Hono<AppEnv>()
    .get("/admin/teacher-keys", async (c) => {
      requireAdmin(c);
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
        c.env.DB,
        `SELECT k.user_id, u.name AS user_name, u.email AS user_email, k.provider_id, k.last4,
                k.disabled_by, k.disabled_at, k.monthly_quota_usd, k.updated_at
         FROM teacher_keys k JOIN users u ON u.id = k.user_id
         ORDER BY u.name, k.provider_id`,
      );
      const usage = await all<{ user_id: string; provider_id: string; cost: number; tokens: number }>(
        c.env.DB,
        "SELECT user_id, provider_id, COALESCE(SUM(cost_usd), 0) AS cost, COALESCE(SUM(total_tokens), 0) AS tokens FROM teacher_key_usage WHERE created_at >= $start GROUP BY user_id, provider_id",
        { start: monthStart },
      );
      const usageKey = (userId: string, providerId: string) => `${userId}|${providerId}`;
      const usageMap = new Map(usage.map((row) => [usageKey(row.user_id, row.provider_id), row]));
      const members = await all<{ user_id: string; provider_id: string; model: string; sort_order: number }>(
        c.env.DB,
        "SELECT user_id, provider_id, model, sort_order FROM teacher_key_models ORDER BY sort_order",
      );
      const legMap = new Map<string, Array<{ model: string; sortOrder: number }>>();
      for (const modelRow of members) {
        const key = usageKey(modelRow.user_id, modelRow.provider_id);
        const list = legMap.get(key) ?? [];
        list.push({ model: modelRow.model, sortOrder: modelRow.sort_order });
        legMap.set(key, list);
      }
      return c.json(
        rows.map((row) => {
          const state = disableStateOf(row);
          if (state.kind === "orphan_author")
            warnDisableCorruption("GET /admin/teacher-keys", `${row.user_id}/${row.provider_id}`);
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
        }),
      );
    })
    .patch(
      "/admin/teacher-keys/:userId/:provider",
      guardAdmin(),
      rateLimit("admin-teacher-key-toggle", 30),
      validateJson(AdminTeacherKeyDisableInputSchema),
      async (c) => {
        const actor = requireAdmin(c);
        const userId = c.req.param("userId");
        const provider = c.req.param("provider");
        const input = c.req.valid("json");
        const target = await one<{ last4: string; disabled_by: string | null; disabled_at: string | null }>(
          c.env.DB,
          "SELECT last4, disabled_by, disabled_at FROM teacher_keys WHERE user_id = $uid AND provider_id = $pid",
          { uid: userId, pid: provider },
        );
        if (!target) fail(404, "not_found");
        const targetState = disableStateOf(target);
        if (targetState.kind === "orphan_author") {
          warnDisableCorruption("PATCH /admin/teacher-keys", `${userId}/${provider}`);
        }
        // Only a row whose parsed state exactly matches the request is a no-op;
        // an orphan-author row falls through to the paired write below, which
        // repairs it.
        if (
          (targetState.kind === "disabled" && input.disabled) ||
          (targetState.kind === "enabled" && !input.disabled)
        ) {
          const unchanged = await one<{ disabled_by: string | null; disabled_at: string | null }>(
            c.env.DB,
            "SELECT disabled_by, disabled_at FROM teacher_keys WHERE user_id = $uid AND provider_id = $pid",
            { uid: userId, pid: provider },
          );
          if (!unchanged) fail(500, "internal_error");
          return c.json({ userId, provider, ...disableFieldsOf(disableStateOf(unchanged)) });
        }
        if (input.disabled) {
          await batchWithAdminAction(
            c.env.DB,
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
            c.env.DB,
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
          c.env.DB,
          "SELECT disabled_by, disabled_at FROM teacher_keys WHERE user_id = $uid AND provider_id = $pid",
          { uid: userId, pid: provider },
        );
        if (!updated) fail(500, "internal_error");
        return c.json({ userId, provider, ...disableFieldsOf(disableStateOf(updated)) });
      },
    )
    .get("/admin/platform-chain", async (c) => {
      requireAdmin(c);
      return c.json({
        mode: "static" as const,
        members: [...gatewayConfig.defaults.availability]
          .sort((a, b) => a.priority - b.priority)
          .map((entry) => ({
            provider: entry.provider,
            model: entry.model ?? entry.provider,
            credential: entry.credential,
            maxConcurrency: entry.maxConcurrency,
            priority: entry.priority,
          })),
      });
    })
    .get("/admin/keys", async (c) => {
      requireAdmin(c);
      const keys = await all<AdminKeyRow>(
        c.env.DB,
        "SELECT id, provider_id, last4, sort_order, updated_at, max_concurrency, monthly_quota_usd, zdr_status, zdr_retention_source, zdr_verified_at FROM admin_keys ORDER BY sort_order",
      );
      const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)).toISOString();
      const usage = await all<{ admin_key_id: string; cost: number; tokens: number }>(
        c.env.DB,
        "SELECT admin_key_id, COALESCE(SUM(cost_usd), 0) AS cost, COALESCE(SUM(total_tokens), 0) AS tokens FROM admin_key_usage WHERE created_at >= $start GROUP BY admin_key_id",
        { start: monthStart },
      );
      const usageById = new Map(usage.map((row) => [row.admin_key_id, row]));
      const members = await all<ModelRow>(
        c.env.DB,
        "SELECT admin_key_id, model, max_concurrency, sort_order FROM admin_key_models ORDER BY sort_order",
      );
      const byKey = new Map<string, ModelRow[]>();
      for (const modelRow of members) {
        const list = byKey.get(modelRow.admin_key_id) ?? [];
        list.push(modelRow);
        byKey.set(modelRow.admin_key_id, list);
      }
      const cutoff = attestationCutoff();
      const statuses: AdminKeyStatus[] = keys.map((row) => ({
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
      return c.json(statuses);
    })
    .get("/admin/keys/providers", async (c) => {
      requireAdmin(c);
      return c.json(keyableProviders.map((provider) => ({ id: provider.id, name: provider.name })));
    })
    .get("/admin/keys/providers/:provider/models", async (c) => {
      requireAdmin(c);
      const provider = keyableProvider(c.req.param("provider"));
      if (!provider) fail(404, "not_found");
      return c.json(keyableModels(provider).map((model) => ({ id: model.id, name: model.name })));
    })
    .post(
      "/admin/keys",
      guardAdmin(),
      rateLimit("admin-create-key", 30),
      validateJson(AdminKeyCreateInputSchema),
      async (c) => {
        const actor = requireAdmin(c);
        const input = c.req.valid("json");
        if (!keyableProvider(input.provider)) fail(422, "byok_provider_invalid");
        const enc = await encryptKey(c.env, input.key);
        const id = newId("ak_");
        try {
          await batchWithAdminAction(
            c.env.DB,
            [
              {
                sql: `INSERT INTO admin_keys (id, provider_id, key_enc, last4, sort_order, updated_at, max_concurrency, monthly_quota_usd)
                      SELECT $id, $pid, $enc, $last4, COALESCE((SELECT MAX(sort_order) FROM admin_keys), -1) + 1, $at, $maxConcurrency, $quota`,
                params: {
                  id,
                  pid: input.provider,
                  enc,
                  last4: input.key.slice(-4),
                  at: nowIso(),
                  maxConcurrency: input.maxConcurrency ?? null,
                  quota: input.monthlyQuotaUsd ?? null,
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
              },
            },
          );
        } catch (error) {
          if (
            uniqueViolationColumns(error).some(([table, column]) => table === "admin_keys" && column === "provider_id")
          ) {
            fail(409, "conflict");
          }
          throw error;
        }
        const created = await loadAdminKey(c.env.DB, id);
        if (!created) fail(500, "internal_error");
        return c.json(await adminKeyStatusOf(c.env.DB, created), 201);
      },
    )
    .put("/admin/keys/order", guardAdmin(), validateJson(AdminKeyOrderInputSchema), async (c) => {
      const actor = requireAdmin(c);
      const input = c.req.valid("json");
      const owned = await all<{ id: string; sort_order: number }>(c.env.DB, "SELECT id, sort_order FROM admin_keys");
      const ownedIds = new Set(owned.map((row) => row.id));
      if (input.keys.some((id) => !ownedIds.has(id))) fail(422, "validation");
      const ordered = new Set(input.keys);
      let unlisted = 0;
      await batchWithAdminAction(
        c.env.DB,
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
      return c.json({ keys: input.keys });
    })
    .put(
      "/admin/keys/:id",
      guardAdmin(),
      rateLimit("admin-update-key", 30),
      validateJson(AdminKeyUpdateInputSchema),
      async (c) => {
        const actor = requireAdmin(c);
        const target = await loadAdminKey(c.env.DB, c.req.param("id"));
        if (!target) fail(404, "not_found");
        const input = c.req.valid("json");
        const keyPatch =
          input.key === undefined ? null : { enc: await encryptKey(c.env, input.key), last4: input.key.slice(-4) };
        const maxConcurrency = patched(input.maxConcurrency, target.max_concurrency);
        const monthlyQuotaUsd = patched(input.monthlyQuotaUsd, target.monthly_quota_usd);
        const assignments = [
          ...(keyPatch ? ["key_enc = $enc", "last4 = $last4"] : []),
          "max_concurrency = $maxConcurrency",
          "monthly_quota_usd = $quota",
          "updated_at = $at",
        ];
        await batchWithAdminAction(
          c.env.DB,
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
        const updated = await loadAdminKey(c.env.DB, target.id);
        if (!updated) fail(500, "internal_error");
        return c.json(await adminKeyStatusOf(c.env.DB, updated));
      },
    )
    .delete("/admin/keys/:id", guardAdmin(), async (c) => {
      const actor = requireAdmin(c);
      const target = await loadAdminKey(c.env.DB, c.req.param("id"));
      if (!target) fail(404, "not_found");
      await batchWithAdminAction(
        c.env.DB,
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
      return c.body(null, 204);
    })
    .put("/admin/keys/:id/models/order", guardAdmin(), validateJson(AdminKeyModelOrderInputSchema), async (c) => {
      const actor = requireAdmin(c);
      const key = await loadAdminKey(c.env.DB, c.req.param("id"));
      if (!key) fail(404, "not_found");
      const input = c.req.valid("json");
      const owned = await all<{ model: string; sort_order: number }>(
        c.env.DB,
        "SELECT model, sort_order FROM admin_key_models WHERE admin_key_id = $id",
        { id: key.id },
      );
      const ownedModels = new Set(owned.map((row) => row.model));
      if (input.models.some((model) => !ownedModels.has(model))) fail(422, "validation");
      const ordered = new Set(input.models);
      let unlisted = 0;
      await batchWithAdminAction(
        c.env.DB,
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
      return c.json({ models: input.models });
    })
    .put("/admin/keys/:id/models", guardAdmin(), validateJson(AdminKeyModelInputSchema), async (c) => {
      const actor = requireAdmin(c);
      const key = await loadAdminKey(c.env.DB, c.req.param("id"));
      if (!key) fail(404, "not_found");
      const input = c.req.valid("json");
      const def = keyableProvider(key.provider_id);
      if (!def) fail(422, "byok_provider_invalid");
      if (!def.getModels().some((model) => model.id === input.model)) fail(422, "byok_provider_invalid");
      const existing = await one<{ max_concurrency: number | null }>(
        c.env.DB,
        "SELECT max_concurrency FROM admin_key_models WHERE admin_key_id = $id AND model = $model",
        { id: key.id, model: input.model },
      );
      // Only new model entries are gated: an entry saved before #670 stays editable (and deletable).
      if (!existing && !supportsTools(def.id, input.model)) fail(422, "byok_model_no_tools");
      const maxConcurrency = patched(input.maxConcurrency, existing?.max_concurrency ?? null);
      const write = existing
        ? {
            sql: "UPDATE admin_key_models SET max_concurrency = $maxConcurrency, updated_at = $at WHERE admin_key_id = $id AND model = $model",
            params: { id: key.id, model: input.model, maxConcurrency, at: nowIso() },
          }
        : {
            sql: `INSERT INTO admin_key_models (admin_key_id, model, max_concurrency, sort_order, updated_at)
                  SELECT $id, $model, $maxConcurrency, COALESCE(
                    (SELECT MAX(sort_order) FROM admin_key_models WHERE admin_key_id = $id
                  ), -1) + 1, $at`,
            params: { id: key.id, model: input.model, maxConcurrency, at: nowIso() },
          };
      await batchWithAdminAction(c.env.DB, [write], {
        actorId: actor.id,
        action: "admin_key_model.upsert",
        target: `admin_key:${key.id}`,
        before: existing ? { model: input.model, maxConcurrency: existing.max_concurrency } : null,
        after: { model: input.model, maxConcurrency },
      });
      const payload = AdminKeyModelEchoSchema.parse({
        id: key.id,
        provider: key.provider_id,
        model: input.model,
        maxConcurrency,
      });
      return c.json(payload);
    })
    .post(
      "/admin/keys/:id/zdr",
      guardAdmin(),
      rateLimit("admin-zdr-approve", 30),
      validateJson(AdminKeyZdrInputSchema),
      async (c) => {
        const actor = requireAdmin(c);
        const key = await loadAdminKey(c.env.DB, c.req.param("id"));
        if (!key) fail(404, "not_found");
        const input = c.req.valid("json");
        const members = await all<{ model: string }>(
          c.env.DB,
          "SELECT model FROM admin_key_models WHERE admin_key_id = $id ORDER BY sort_order",
          { id: key.id },
        );
        if (members.length === 0) fail(422, "validation");
        const models = members.map((modelRow) => modelRow.model);
        await batchWithAdminAction(
          c.env.DB,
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
        const approved = await loadAdminKey(c.env.DB, key.id);
        if (!approved) fail(500, "internal_error");
        return c.json(await adminKeyStatusOf(c.env.DB, approved));
      },
    )
    .delete("/admin/keys/:id/models/:model", guardAdmin(), async (c) => {
      const actor = requireAdmin(c);
      const key = await loadAdminKey(c.env.DB, c.req.param("id"));
      if (!key) fail(404, "not_found");
      const model = c.req.param("model");
      const existing = await one<{ max_concurrency: number | null }>(
        c.env.DB,
        "SELECT max_concurrency FROM admin_key_models WHERE admin_key_id = $id AND model = $model",
        { id: key.id, model },
      );
      if (!existing) fail(404, "not_found");
      await batchWithAdminAction(
        c.env.DB,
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
      return c.body(null, 204);
    });
}
