import {
  StoredAdminJsonCodec,
  type AdminAction,
  type AdminHealth,
  type AdminOverview,
  type AdminSettings,
  type AdminUser,
  type AdminUserBulkCreateResult,
} from "@socrates/contract";
import { attestationCutoff } from "@socrates/gateway/credentials";
import { getRouter } from "@socrates/gateway/gateway/router";
import {
  adminActionEntry,
  all,
  batch,
  batchWithAdminAction,
  fail,
  hashPassword,
  newId,
  nowIso,
  one,
  storageHealthOf,
  temporaryPassword,
  uniqueViolationColumns,
  type Db,
} from "@socrates/lib";
import { requireAdminOf, type AuthImplementer } from "./ports";
import { enforcePasswordPolicy } from "../password-policy";

interface AdminUserRow {
  id: string;
  name: string;
  email: string | null;
  is_admin: number;
  disabled_at: string | null;
  created_at: string;
}

interface AdminActionRow {
  id: number;
  actor_id: string | null;
  action: string;
  target: string;
  before_json: string | null;
  after_json: string | null;
  created_at: string;
}

function safeJsonParse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

function toAdminAction(row: AdminActionRow): AdminAction {
  const parse = (raw: string | null): unknown => {
    if (raw === null) return null;
    try {
      const parsed = StoredAdminJsonCodec.safeParse(safeJsonParse(raw));
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
  };
  return {
    id: row.id,
    actorId: row.actor_id,
    action: row.action,
    target: row.target,
    before: parse(row.before_json),
    after: parse(row.after_json),
    createdAt: row.created_at,
  };
}

const ADMIN_USER_COLUMNS = "id, name, email, is_admin, disabled_at, created_at";

function toAdminUser(row: AdminUserRow): AdminUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    isAdmin: row.is_admin === 1,
    disabled: row.disabled_at !== null,
    createdAt: row.created_at,
  };
}

async function loadAdminUser(db: Db, id: string): Promise<AdminUser | null> {
  const row = await one<AdminUserRow>(db, `SELECT ${ADMIN_USER_COLUMNS} FROM users WHERE id = $id`, { id });
  return row ? toAdminUser(row) : null;
}

interface AdminUserRowInput {
  name: string;
  email: string;
  password?: string;
}

type InsertAdminUserResult =
  { kind: "created"; user: AdminUser; temporaryPassword: string | null } | { kind: "conflict" };

async function insertAdminUser(
  db: Db,
  actorId: string,
  row: AdminUserRowInput,
  lang: string,
): Promise<InsertAdminUserResult> {
  const password = row.password ?? temporaryPassword();
  const id = newId("u_");
  const at = nowIso();
  const hash = await hashPassword(password);
  try {
    await batchWithAdminAction(
      db,
      [
        {
          sql: `INSERT INTO users (id, name, email, password_hash, lang, email_verified_at, created_at)
           VALUES ($id, $name, $email, $hash, $lang, $at, $at)`,
          params: {
            id,
            name: row.name,
            email: row.email,
            hash,
            lang,
            at,
          },
        },
      ],
      {
        actorId,
        action: "admin_user.create",
        target: `user:${id}`,
        after: { name: row.name, email: row.email },
      },
    );
  } catch (error) {
    if (uniqueViolationColumns(error).some(([table, column]) => table === "users" && column === "email")) {
      return { kind: "conflict" };
    }
    throw error;
  }
  return {
    kind: "created",
    user: { id, name: row.name, email: row.email, isAdmin: false, disabled: false, createdAt: at },
    temporaryPassword: row.password === undefined ? password : null,
  };
}

export function registerAdmin(implementer: AuthImplementer) {
  const actions = implementer.platform.actions.handler(async ({ input, context }) => {
    requireAdminOf(context);
    const targetPattern = input.target === undefined ? null : input.target.replace(/[\\%_]/g, "\\$&");
    const rows = await all<AdminActionRow>(
      context.authPorts.db,
      `SELECT id, actor_id, action, target, before_json, after_json, created_at
       FROM admin_actions
       WHERE ($cursor IS NULL OR id < $cursor)
         AND ($since IS NULL OR created_at >= $since)
         AND ($until IS NULL OR created_at <= $until)
         AND ($target IS NULL OR target LIKE $target || '%' ESCAPE '\\')
       ORDER BY id DESC
       LIMIT $limit`,
      {
        cursor: input.cursor ?? null,
        since: input.since ?? null,
        until: input.until ?? null,
        target: targetPattern,
        limit: input.limit + 1,
      },
    );
    const page = rows.slice(0, input.limit);
    return {
      items: page.map(toAdminAction),
      nextCursor: rows.length > input.limit ? (page[page.length - 1]?.id ?? null) : null,
    };
  });

  const overview = implementer.platform.overview.handler(async ({ context }): Promise<AdminOverview> => {
    requireAdminOf(context);
    const counts = await one<{ users: number; classrooms: number; running: number }>(
      context.authPorts.db,
      `SELECT (SELECT COUNT(*) FROM users) AS users,
              (SELECT COUNT(*) FROM classrooms) AS classrooms,
              (SELECT COUNT(*) FROM activities WHERE finished_at IS NULL) AS running`,
    );
    if (!counts) fail(500, "internal_error");
    return {
      users: counts.users,
      classrooms: counts.classrooms,
      runningActivities: counts.running,
    };
  });

  const systemHealth = implementer.platform.systemHealth.handler(async ({ context }): Promise<AdminHealth> => {
    requireAdminOf(context);
    const rows = await all<{ credential: string }>(
      context.authPorts.db,
      `SELECT DISTINCT 'admin:' || k.id AS credential
       FROM admin_keys k JOIN admin_key_models m ON m.admin_key_id = k.id
       WHERE k.zdr_status = 'approved' AND k.zdr_verified_at IS NOT NULL AND k.zdr_verified_at >= $cutoff`,
      { cutoff: attestationCutoff() },
    );
    const [ledger, storage] = await Promise.all([
      getRouter(context.authPorts.llm).ledgerHealth(["platform", ...rows.map((row) => row.credential)]),
      storageHealthOf(context.authPorts.db),
    ]);
    return { ledger, storage };
  });

  const usersList = implementer.platform.users.list.handler(async ({ input, context }): Promise<AdminUser[]> => {
    requireAdminOf(context);
    const search = input.search?.trim() || null;
    const pattern = search === null ? null : `%${search.replace(/[\\%_]/g, "\\$&")}%`;
    const rows = await all<AdminUserRow>(
      context.authPorts.db,
      `SELECT ${ADMIN_USER_COLUMNS} FROM users
       WHERE ($search IS NULL
              OR name LIKE $search ESCAPE '\\'
              OR COALESCE(email, '') LIKE $search ESCAPE '\\')
       ORDER BY is_admin DESC, created_at, name`,
      { search: pattern },
    );
    return rows.map(toAdminUser);
  });

  const usersCreate = implementer.platform.users.create.handler(async ({ input, context }): Promise<AdminUser> => {
    const actor = requireAdminOf(context);
    await enforcePasswordPolicy({ password: input.password, email: input.email, name: input.name });
    const result = await insertAdminUser(context.authPorts.db, actor.id, input, context.lang);
    if (result.kind === "conflict") fail(409, "conflict");
    return result.user;
  });

  const usersBulk = implementer.platform.users.bulk.handler(
    async ({ input, context }): Promise<AdminUserBulkCreateResult> => {
      const actor = requireAdminOf(context);
      await Promise.all(
        input.rows.map((row) =>
          row.password === undefined
            ? Promise.resolve()
            : enforcePasswordPolicy({ password: row.password, email: row.email, name: row.name }),
        ),
      );
      const result: AdminUserBulkCreateResult = { created: [], failed: [] };
      for (const [index, row] of input.rows.entries()) {
        try {
          const inserted = await insertAdminUser(context.authPorts.db, actor.id, row, context.lang);
          if (inserted.kind === "conflict") {
            result.failed.push({ line: index + 1, name: row.name, email: row.email, code: "conflict" });
          } else {
            result.created.push({ user: inserted.user, temporaryPassword: inserted.temporaryPassword });
          }
        } catch {
          result.failed.push({ line: index + 1, name: row.name, email: row.email, code: "error" });
        }
      }
      return result;
    },
  );

  const usersUpdate = implementer.platform.users.update.handler(async ({ input, context }): Promise<AdminUser> => {
    const ports = context.authPorts;
    const actor = requireAdminOf(context);
    const target = await one<AdminUserRow>(ports.db, `SELECT ${ADMIN_USER_COLUMNS} FROM users WHERE id = $id`, {
      id: input.id,
    });
    if (!target) fail(404, "not_found");
    const disabled = input.disabled;
    if (disabled && target.id === actor.id) fail(409, "conflict");
    const updateSql = disabled
      ? `UPDATE users SET disabled_at = $disabled, session_version = session_version + 1
         WHERE id = $id
           AND (is_admin = 0
                OR disabled_at IS NOT NULL
                OR EXISTS (
                  SELECT 1 FROM users AS other
                  WHERE other.is_admin = 1 AND other.disabled_at IS NULL AND other.id IS NOT $id
                ))`
      : `UPDATE users SET disabled_at = $disabled, session_version = session_version + 1 WHERE id = $id`;
    const results = await batch(ports.db, [
      {
        sql: updateSql,
        params: {
          id: target.id,
          disabled: disabled ? (target.disabled_at ?? nowIso()) : null,
        },
      },
      adminActionEntry(
        {
          actorId: actor.id,
          action: disabled ? "admin_user.disable" : "admin_user.enable",
          target: `user:${target.id}`,
          before: { disabled: target.disabled_at !== null },
          after: { disabled },
        },
        { sql: "changes() > 0" },
      ),
    ]);
    if ((results[0]?.meta.changes ?? 0) === 0) fail(409, "last_admin");
    const updated = await loadAdminUser(ports.db, target.id);
    if (!updated) fail(500, "internal_error");
    if (disabled) await ports.revokeUserSessions(target.id);
    return updated;
  });

  const usersSetAdmin = implementer.platform.users.setAdmin.handler(async ({ input, context }): Promise<AdminUser> => {
    const ports = context.authPorts;
    const actor = requireAdminOf(context);
    const target = await one<AdminUserRow>(ports.db, `SELECT ${ADMIN_USER_COLUMNS} FROM users WHERE id = $id`, {
      id: input.id,
    });
    if (!target) fail(404, "not_found");
    const wasAdmin = target.is_admin === 1;
    if (wasAdmin === input.isAdmin) return toAdminUser(target);
    if (input.isAdmin) {
      const results = await batch(ports.db, [
        {
          sql: "UPDATE users SET is_admin = 1 WHERE id = $id AND is_admin = 0",
          params: { id: target.id },
        },
        adminActionEntry(
          {
            actorId: actor.id,
            action: "admin_user.promote",
            target: `user:${target.id}`,
            before: { isAdmin: false },
            after: { isAdmin: true },
          },
          { sql: "changes() > 0" },
        ),
      ]);
      if ((results[0]?.meta.changes ?? 0) === 0) {
        const current = await loadAdminUser(ports.db, target.id);
        if (!current) fail(404, "not_found");
        return current;
      }
      const promoted = await loadAdminUser(ports.db, target.id);
      if (!promoted) fail(500, "internal_error");
      return promoted;
    }
    const results = await batch(ports.db, [
      {
        sql: `UPDATE users SET is_admin = 0, session_version = session_version + 1
                WHERE id = $id
                  AND is_admin = 1
                  AND (disabled_at IS NOT NULL
                       OR EXISTS (
                         SELECT 1 FROM users AS other
                         WHERE other.is_admin = 1 AND other.disabled_at IS NULL AND other.id IS NOT $id
                       ))`,
        params: { id: target.id },
      },
      adminActionEntry(
        {
          actorId: actor.id,
          action: "admin_user.demote",
          target: `user:${target.id}`,
          before: { isAdmin: true },
          after: { isAdmin: false },
        },
        { sql: "changes() > 0" },
      ),
    ]);
    if ((results[0]?.meta.changes ?? 0) === 0) {
      const current = await loadAdminUser(ports.db, target.id);
      if (!current) fail(404, "not_found");
      if (current.isAdmin) fail(409, "last_admin");
      return current;
    }
    await ports.revokeUserSessions(target.id);
    const demoted = await loadAdminUser(ports.db, target.id);
    if (!demoted) fail(500, "internal_error");
    return demoted;
  });

  const settingsGet = implementer.platform.settings.get.handler(async ({ context }): Promise<AdminSettings> => {
    requireAdminOf(context);
    return { reportAxes: await context.authPorts.reportAxesPolicyOf(context.authPorts.db) };
  });

  const settingsUpdate = implementer.platform.settings.update.handler(
    async ({ input, context }): Promise<AdminSettings> => {
      const ports = context.authPorts;
      const actor = requireAdminOf(context);
      const before = await ports.reportAxesPolicyOf(ports.db);
      await ports.setReportAxesPolicy(ports.db, input.reportAxes, {
        actorId: actor.id,
        action: "settings.report_axes",
        target: "settings",
        before: { reportAxes: before },
        after: { reportAxes: input.reportAxes },
      });
      return { reportAxes: await ports.reportAxesPolicyOf(ports.db) };
    },
  );

  return {
    overview,
    systemHealth,
    actions,
    users: { list: usersList, create: usersCreate, bulk: usersBulk, update: usersUpdate, setAdmin: usersSetAdmin },
    settings: { get: settingsGet, update: settingsUpdate },
  };
}
