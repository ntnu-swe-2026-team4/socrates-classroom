import { Hono } from "hono";
import {
  AdminActionsQuerySchema,
  AdminSettingsSchema,
  AdminUserCreateInputSchema,
  AdminUserUpdateInputSchema,
  type AdminAction,
  type AdminOverview,
  type AdminSettings,
  type AdminUser,
  type ReportAxesPolicy,
  StoredAdminJsonCodec,
} from "@socrates/contract";
import { all, batchWithAdminAction, type AdminActionEntry, type Db, hashPassword, one } from "@socrates/lib";
import {
  fail,
  guardAdmin,
  langOf,
  newId,
  nowIso,
  rateLimit,
  requireAdmin,
  uniqueViolationColumns,
  validateJson,
  validateQuery,
} from "@socrates/lib";
import type { AppEnv } from "../env";
import type { SessionRevocationEnv } from "./auth";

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

async function loadAdminUser(db: D1Database, id: string): Promise<AdminUser | null> {
  const row = await one<AdminUserRow>(db, `SELECT ${ADMIN_USER_COLUMNS} FROM users WHERE id = $id`, { id });
  return row ? toAdminUser(row) : null;
}

export interface AdminPorts {
  reportAxesPolicyOf(db: Db): Promise<ReportAxesPolicy>;
  setReportAxesPolicy(db: Db, value: ReportAxesPolicy, audit: AdminActionEntry): Promise<void>;
  revokeUserSessions(env: SessionRevocationEnv, userId: string): Promise<void>;
}

export function adminRoutes(ports: AdminPorts) {
  return new Hono<AppEnv>()
    .get("/admin/actions", guardAdmin(), validateQuery(AdminActionsQuerySchema), async (c) => {
      const { limit, cursor, since, until, target } = c.req.valid("query");
      const targetPattern = target === undefined ? null : target.replace(/[\\%_]/g, "\\$&");
      const rows = await all<AdminActionRow>(
        c.env.DB,
        `SELECT id, actor_id, action, target, before_json, after_json, created_at
         FROM admin_actions
         WHERE ($cursor IS NULL OR id < $cursor)
           AND ($since IS NULL OR created_at >= $since)
           AND ($until IS NULL OR created_at <= $until)
           AND ($target IS NULL OR target LIKE $target || '%' ESCAPE '\\')
         ORDER BY id DESC
         LIMIT $limit`,
        {
          cursor: cursor ?? null,
          since: since ?? null,
          until: until ?? null,
          target: targetPattern,
          limit: limit + 1,
        },
      );
      const page = rows.slice(0, limit);
      return c.json({
        items: page.map(toAdminAction),
        nextCursor: rows.length > limit ? (page[page.length - 1]?.id ?? null) : null,
      });
    })
    .get("/admin/overview", guardAdmin(), async (c) => {
      const counts = await one<{ users: number; classrooms: number; running: number }>(
        c.env.DB,
        `SELECT (SELECT COUNT(*) FROM users) AS users,
                (SELECT COUNT(*) FROM classrooms) AS classrooms,
                (SELECT COUNT(*) FROM activities WHERE finished_at IS NULL) AS running`,
      );
      if (!counts) fail(500, "internal_error");
      return c.json({
        users: counts.users,
        classrooms: counts.classrooms,
        runningActivities: counts.running,
      } satisfies AdminOverview);
    })
    .get("/admin/users", async (c) => {
      requireAdmin(c);
      const rows = await all<AdminUserRow>(
        c.env.DB,
        `SELECT ${ADMIN_USER_COLUMNS} FROM users ORDER BY is_admin DESC, created_at, name`,
      );
      return c.json(rows.map(toAdminUser));
    })
    .post(
      "/admin/users",
      guardAdmin(),
      rateLimit("admin-create-user", 30),
      validateJson(AdminUserCreateInputSchema),
      async (c) => {
        const actor = requireAdmin(c);
        const input = c.req.valid("json");
        const id = newId("u_");
        const hash = await hashPassword(input.password);
        try {
          await batchWithAdminAction(
            c.env.DB,
            [
              {
                sql: `INSERT INTO users (id, name, email, password_hash, lang, email_verified_at, created_at)
           VALUES ($id, $name, $email, $hash, $lang, $at, $at)`,
                params: {
                  id,
                  name: input.name,
                  email: input.email,
                  hash,
                  lang: langOf(c),
                  at: nowIso(),
                },
              },
            ],
            {
              actorId: actor.id,
              action: "admin_user.create",
              target: `user:${id}`,
              after: { name: input.name, email: input.email },
            },
          );
        } catch (error) {
          if (uniqueViolationColumns(error).some(([table, column]) => table === "users" && column === "email")) {
            fail(409, "conflict");
          }
          throw error;
        }
        const created = await loadAdminUser(c.env.DB, id);
        if (!created) fail(500, "internal_error");
        return c.json(created, 201);
      },
    )
    .patch("/admin/users/:id", guardAdmin(), validateJson(AdminUserUpdateInputSchema), async (c) => {
      const actor = requireAdmin(c);
      const input = c.req.valid("json");
      const target = await one<AdminUserRow>(c.env.DB, `SELECT ${ADMIN_USER_COLUMNS} FROM users WHERE id = $id`, {
        id: c.req.param("id"),
      });
      if (!target) fail(404, "not_found");
      const disabled = input.disabled;
      if (disabled && target.id === actor.id) fail(409, "conflict");
      await batchWithAdminAction(
        c.env.DB,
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
      const updated = await loadAdminUser(c.env.DB, target.id);
      if (!updated) fail(500, "internal_error");
      if (disabled) await ports.revokeUserSessions(c.env, target.id);
      return c.json(updated);
    })
    .get("/admin/settings", guardAdmin(), async (c) =>
      c.json({ reportAxes: await ports.reportAxesPolicyOf(c.env.DB) } satisfies AdminSettings),
    )
    .put("/admin/settings", guardAdmin(), validateJson(AdminSettingsSchema), async (c) => {
      const actor = requireAdmin(c);
      const input = c.req.valid("json");
      const before = await ports.reportAxesPolicyOf(c.env.DB);
      await ports.setReportAxesPolicy(c.env.DB, input.reportAxes, {
        actorId: actor.id,
        action: "settings.report_axes",
        target: "settings",
        before: { reportAxes: before },
        after: { reportAxes: input.reportAxes },
      });
      return c.json({ reportAxes: await ports.reportAxesPolicyOf(c.env.DB) } satisfies AdminSettings);
    });
}
