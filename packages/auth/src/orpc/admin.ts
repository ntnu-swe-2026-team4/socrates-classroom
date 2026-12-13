import {
  AdminActionsQuerySchema,
  AdminSettingsSchema,
  AdminUserCreateInputSchema,
  AdminUserUpdateInputSchema,
  type AdminAction,
  type AdminOverview,
  type AdminSettings,
  type AdminUser,
  StoredAdminJsonCodec,
} from "@socrates/contract";
import { all, batchWithAdminAction, type Db, hashPassword, newId, nowIso, one } from "@socrates/lib";
import { fail, uniqueViolationColumns } from "@socrates/lib";
import type { RestContext } from "@socrates/contract/orpc";
import type { AuthPorts, AuthImplementer } from "./ports";
import { requireAdminOf } from "./ports";
import { enforceIpLimitByHeader } from "@socrates/lib/http";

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

export function registerAdmin(implementer: AuthImplementer, ports: AuthPorts, context: RestContext) {
  const actions = implementer.platform.actions.handler(async ({ input }) => {
    requireAdminOf(context);
    const query = AdminActionsQuerySchema.parse(input);
    const targetPattern = query.target === undefined ? null : query.target.replace(/[\\%_]/g, "\\$&");
    const rows = await all<AdminActionRow>(
      ports.db,
      `SELECT id, actor_id, action, target, before_json, after_json, created_at
       FROM admin_actions
       WHERE ($cursor IS NULL OR id < $cursor)
         AND ($since IS NULL OR created_at >= $since)
         AND ($until IS NULL OR created_at <= $until)
         AND ($target IS NULL OR target LIKE $target || '%' ESCAPE '\\')
       ORDER BY id DESC
       LIMIT $limit`,
      {
        cursor: query.cursor ?? null,
        since: query.since ?? null,
        until: query.until ?? null,
        target: targetPattern,
        limit: query.limit + 1,
      },
    );
    const page = rows.slice(0, query.limit);
    return {
      items: page.map(toAdminAction),
      nextCursor: rows.length > query.limit ? (page[page.length - 1]?.id ?? null) : null,
    };
  });

  const overview = implementer.platform.overview.handler(async (): Promise<AdminOverview> => {
    requireAdminOf(context);
    const counts = await one<{ users: number; classrooms: number; running: number }>(
      ports.db,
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

  const usersList = implementer.platform.users.list.handler(async (): Promise<AdminUser[]> => {
    requireAdminOf(context);
    const rows = await all<AdminUserRow>(
      ports.db,
      `SELECT ${ADMIN_USER_COLUMNS} FROM users ORDER BY is_admin DESC, created_at, name`,
    );
    return rows.map(toAdminUser);
  });

  const usersCreate = implementer.platform.users.create.handler(async ({ input }): Promise<AdminUser> => {
    const actor = requireAdminOf(context);
    await enforceIpLimitByHeader(ports.rateLimiter, context.connectingIp, "admin-create-user", 30);
    const parsed = AdminUserCreateInputSchema.parse(input);
    const id = newId("u_");
    const hash = await hashPassword(parsed.password);
    try {
      await batchWithAdminAction(
        ports.db,
        [
          {
            sql: `INSERT INTO users (id, name, email, password_hash, lang, email_verified_at, created_at)
         VALUES ($id, $name, $email, $hash, $lang, $at, $at)`,
            params: {
              id,
              name: parsed.name,
              email: parsed.email,
              hash,
              lang: context.lang,
              at: nowIso(),
            },
          },
        ],
        {
          actorId: actor.id,
          action: "admin_user.create",
          target: `user:${id}`,
          after: { name: parsed.name, email: parsed.email },
        },
      );
    } catch (error) {
      if (uniqueViolationColumns(error).some(([table, column]) => table === "users" && column === "email")) {
        fail(409, "conflict");
      }
      throw error;
    }
    const created = await loadAdminUser(ports.db, id);
    if (!created) fail(500, "internal_error");
    return created;
  });

  const usersUpdate = implementer.platform.users.update.handler(async ({ input }): Promise<AdminUser> => {
    const actor = requireAdminOf(context);
    const parsed = AdminUserUpdateInputSchema.parse(input);
    const target = await one<AdminUserRow>(ports.db, `SELECT ${ADMIN_USER_COLUMNS} FROM users WHERE id = $id`, {
      id: input.id,
    });
    if (!target) fail(404, "not_found");
    const disabled = parsed.disabled;
    if (disabled && target.id === actor.id) fail(409, "conflict");
    await batchWithAdminAction(
      ports.db,
      [
        {
          sql: `UPDATE users SET disabled_at = $disabled, session_version = session_version + 1 WHERE id = $id`,
          params: {
            id: target.id,
            disabled: disabled ? (target.disabled_at ?? nowIso()) : null,
          },
        },
      ],
      {
        actorId: actor.id,
        action: disabled ? "admin_user.disable" : "admin_user.enable",
        target: `user:${target.id}`,
        before: { disabled: target.disabled_at !== null },
        after: { disabled },
      },
    );
    const updated = await loadAdminUser(ports.db, target.id);
    if (!updated) fail(500, "internal_error");
    if (disabled) await ports.revokeUserSessions(target.id);
    return updated;
  });

  const settingsGet = implementer.platform.settings.get.handler(async (): Promise<AdminSettings> => {
    requireAdminOf(context);
    return { reportAxes: await ports.reportAxesPolicyOf(ports.db) };
  });

  const settingsUpdate = implementer.platform.settings.update.handler(async ({ input }): Promise<AdminSettings> => {
    const actor = requireAdminOf(context);
    const parsed = AdminSettingsSchema.parse(input);
    const before = await ports.reportAxesPolicyOf(ports.db);
    await ports.setReportAxesPolicy(ports.db, parsed.reportAxes, {
      actorId: actor.id,
      action: "settings.report_axes",
      target: "settings",
      before: { reportAxes: before },
      after: { reportAxes: parsed.reportAxes },
    });
    return { reportAxes: await ports.reportAxesPolicyOf(ports.db) };
  });

  return {
    overview,
    actions,
    users: { list: usersList, create: usersCreate, update: usersUpdate },
    settings: { get: settingsGet, update: settingsUpdate },
  };
}
