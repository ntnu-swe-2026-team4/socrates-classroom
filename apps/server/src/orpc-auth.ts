import type { User } from "@socrates/contract";
import { DevLoginInputSchema } from "@socrates/contract";
import { all, one, run } from "@socrates/lib/d1";
import { fail } from "@socrates/lib/http";
import { startSession } from "@socrates/lib/session";
import type { RestContext } from "@socrates/contract/orpc";
import { cookieScopeOf, sinkOf, oauthStartRedirect, oauthCallbackResponse } from "@socrates/auth/orpc/shared";
import type { AuthDevHandlers } from "@socrates/auth/orpc/router";
import type { AuthPorts } from "@socrates/auth/orpc/ports";
import type { Env } from "./env";
import { FIXTURE_ACCOUNTS, FIXTURE_PASSWORD } from "./seed";
import { publishClassroom } from "@socrates/classroom/classroom-events";
import { ensureParticipant } from "@socrates/classroom/services/members";
import { reportAxesPolicyOf, setReportAxesPolicy } from "@socrates/classroom/services/settings";
import { revokeUserSessions } from "./revocation";
import type { ClassroomEventResource } from "@socrates/contract";

/** Ports wired from the Worker Env for the auth domain (narrow view). */
export function authPortsOf(env: Env): AuthPorts {
  return {
    db: env.DB,
    avatars: env.AVATARS,
    llm: env,
    rateLimiter: env,
    publicBaseUrl: env.PUBLIC_BASE_URL,
    authSecret: env.AUTH_SECRET ?? "",
    environment: env.ENVIRONMENT,
    publishClassroom: (classroomId, resource, removedUserId) =>
      publishClassroom(env, classroomId, resource as ClassroomEventResource, removedUserId),
    revokeUserSessions: (userId) => revokeUserSessions(env, userId),
    ensureParticipant: (activityId, participant, now) => ensureParticipant(env.DB, activityId, participant, now),
    reportAxesPolicyOf,
    setReportAxesPolicy,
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

async function loadAccount(db: AuthPorts["db"], email: string): Promise<AccountRow | null> {
  return one<AccountRow>(
    db,
    "SELECT id, name, is_admin, disabled_at, email, email_verified_at FROM users WHERE email = $email",
    { email },
  );
}

export function isDev(env: { ENVIRONMENT?: string }): boolean {
  return env.ENVIRONMENT === "dev";
}

/** Dev-only contract procedures (fixture accounts and login). Both fail 404
 * outside the dev environment, matching the former Hono dev guard. */
export function authDevHandlersOf(ports: AuthPorts, context: RestContext): AuthDevHandlers {
  return {
    accounts: async () => {
      if (!isDev(ports.llm)) fail(404, "not_found");
      const base = ports.publicBaseUrl?.replace(/\/$/, "") ?? "";
      const accounts = [];
      for (const fixture of FIXTURE_ACCOUNTS) {
        const row = await loadAccount(ports.db, fixture.email);
        if (!row) continue;
        const rooms = await all<RoomRow>(ports.db, ROOMS_SQL, { uid: row.id });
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
      return { password: FIXTURE_PASSWORD, accounts };
    },
    login: async ({ input }) => {
      if (!isDev(ports.llm)) fail(404, "not_found");
      const parsed = DevLoginInputSchema.parse(input);
      const fixture = FIXTURE_ACCOUNTS.find((account) => account.email === parsed.email);
      if (!fixture) fail(404, "not_found");
      let row = await loadAccount(ports.db, parsed.email);
      if (!row) fail(404, "not_found");
      if (row.is_admin !== (fixture.isAdmin ? 1 : 0)) {
        await run(ports.db, "UPDATE users SET is_admin = $admin WHERE id = $id", {
          admin: fixture.isAdmin ? 1 : 0,
          id: row.id,
        });
        row = (await loadAccount(ports.db, parsed.email)) ?? row;
      }
      if (row.disabled_at !== null) fail(403, "account_disabled");
      const user: User = {
        id: row.id,
        name: row.name,
        isAdmin: row.is_admin === 1,
        emailVerified: row.email_verified_at !== null,
      };
      await startSession(ports.db, cookieScopeOf(ports, context), sinkOf(context), user);
      return user;
    },
  };
}

/** Browser-facing OAuth redirects: the provider start/callback endpoints are
 * raw 302 flows (vendor query params, external redirect target), not contract
 * procedures, so the composition root serves them ahead of the oRPC handler. */
export async function handleOAuthRedirects(
  request: Request,
  ports: AuthPorts,
  context: RestContext,
): Promise<Response | undefined> {
  if (request.method !== "GET") return undefined;
  const url = new URL(request.url);
  const segments = url.pathname.split("/").filter(Boolean);
  if (segments.length !== 5 || segments[0] !== "api" || segments[1] !== "auth" || segments[2] !== "oauth") {
    return undefined;
  }
  const provider = segments[3] as string;
  const action = segments[4] as string;
  let response: Response | undefined;
  if (action === "start") response = await oauthStartRedirect(ports, context, provider);
  else if (action === "callback") response = await oauthCallbackResponse(ports, context, provider, url.searchParams);
  if (!response) return undefined;
  const headers = new Headers(response.headers);
  if (context.resHeaders) {
    for (const [key, value] of context.resHeaders.entries()) {
      if (key.toLowerCase() === "set-cookie") headers.append(key, value);
      else headers.set(key, value);
    }
  }
  return new Response(response.body, { status: response.status, headers });
}
