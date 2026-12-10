import type { MiddlewareHandler } from "hono";
import { Hono } from "hono";
import { DevLoginInputSchema, type DevAccount, type User } from "@socrates/contract";
import { all, one, run } from "@socrates/lib/d1";
import { contextCookieSink, startSession } from "@socrates/lib/session";
import { fail, validateJson } from "@socrates/lib/http";
import type { AppEnv, Ctx } from "../env";
import { FIXTURE_ACCOUNTS, FIXTURE_PASSWORD } from "../seed";

export function isDev(env: { ENVIRONMENT?: string }): boolean {
  return env.ENVIRONMENT === "dev";
}

function requireDev(c: Ctx): void {
  if (!isDev(c.env)) fail(404, "not_found");
}

function devGuard(): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    requireDev(c);
    await next();
  };
}

interface AccountRow {
  id: string;
  name: string;
  is_admin: number;
  disabled_at: string | null;
  email: string;
  email_verified_at: string | null;
}

interface RoomRow {
  id: string;
  name: string;
  teacher_id: string;
  join_code: string;
  current_activity_id: string | null;
}

const ROOMS_SQL = `SELECT id, name, teacher_id, join_code, current_activity_id FROM classrooms c
  WHERE c.teacher_id = $uid OR EXISTS (SELECT 1 FROM members m WHERE m.classroom_id = c.id AND m.user_id = $uid)
  ORDER BY c.created_at`;

async function loadAccount(db: D1Database, email: string): Promise<AccountRow | null> {
  return one<AccountRow>(
    db,
    "SELECT id, name, is_admin, disabled_at, email, email_verified_at FROM users WHERE email = $email",
    { email },
  );
}

export function devRoutes() {
  return new Hono<AppEnv>()
    .get("/dev/accounts", async (c) => {
      requireDev(c);
      const base = c.env.PUBLIC_BASE_URL?.replace(/\/$/, "") ?? "";
      const accounts: DevAccount[] = [];
      for (const fixture of FIXTURE_ACCOUNTS) {
        const row = await loadAccount(c.env.DB, fixture.email);
        if (!row) continue;
        const rooms = await all<RoomRow>(c.env.DB, ROOMS_SQL, { uid: row.id });
        accounts.push({
          id: row.id,
          name: row.name,
          email: row.email,
          isAdmin: row.is_admin === 1,
          fixtureRole: fixture.fixtureRole,
          classrooms: rooms.map((room) => {
            const owner = room.teacher_id === row.id;
            return {
              id: room.id,
              name: room.name,
              role: owner ? ("teacher" as const) : ("student" as const),
              code: owner ? room.join_code : null,
              url: owner ? `${base}/join/${room.join_code}` : null,
              activityId: room.current_activity_id,
            };
          }),
        });
      }
      return c.json({ password: FIXTURE_PASSWORD, accounts });
    })
    .post("/dev/login", devGuard(), validateJson(DevLoginInputSchema), async (c) => {
      const input = c.req.valid("json");
      const fixture = FIXTURE_ACCOUNTS.find((account) => account.email === input.email);
      if (!fixture) fail(404, "not_found");
      let row = await loadAccount(c.env.DB, input.email);
      if (!row) fail(404, "not_found");
      if (row.is_admin !== (fixture.isAdmin ? 1 : 0)) {
        await run(c.env.DB, "UPDATE users SET is_admin = $admin WHERE id = $id", {
          admin: fixture.isAdmin ? 1 : 0,
          id: row.id,
        });
        row = (await loadAccount(c.env.DB, input.email)) ?? row;
      }
      if (row.disabled_at !== null) fail(403, "account_disabled");
      const user: User = {
        id: row.id,
        name: row.name,
        isAdmin: row.is_admin === 1,
        emailVerified: row.email_verified_at !== null,
      };
      await startSession(c.env.DB, c, contextCookieSink(c), user);
      return c.json(user);
    });
}
