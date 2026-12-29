import type { AuthDevHandlers } from "@socrates/auth/orpc/router";
import type { AuthPorts } from "@socrates/auth/orpc/ports";
import { cookieScopeOf, oauthCallbackResponse, oauthStartRedirect, sinkOf } from "@socrates/auth/orpc/shared";
import { publishClassroom } from "@socrates/classroom/classroom-events";
import { ensureParticipant, enrollDefaultClassroom } from "@socrates/classroom/services/members";
import { reportAxesPolicyOf, setReportAxesPolicy } from "@socrates/classroom/services/settings";
import { classroomInteractionAllowed } from "@socrates/classroom/services/violation-dispositions";
import type { User } from "@socrates/contract";
import type { RestContext } from "@socrates/contract/orpc";
import { all, one, run } from "@socrates/lib/d1";
import { fail } from "@socrates/lib/http";
import { startSession } from "@socrates/lib/session";
import { invalidatePreferencesCache } from "./bootstrap-shell";
import type { Env } from "./env";
import { deleteUserData, revokeUserSessions } from "./revocation";
import { FIXTURE_ACCOUNTS, FIXTURE_PASSWORD } from "./seed";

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
      publishClassroom(env, classroomId, resource, removedUserId),
    classroomInteractionAllowed: (db, classroomId, userId) => classroomInteractionAllowed(db, classroomId, userId),
    revokeUserSessions: (userId) => revokeUserSessions(env, userId),
    deleteUserData: (userId, footprint) => deleteUserData(env, userId, footprint),
    ensureParticipant: (activityId, participant, now) => ensureParticipant(env.DB, activityId, participant, now),
    enrollDefaultClassroom: (db, user, now) => enrollDefaultClassroom(db, user, now),
    reportAxesPolicyOf,
    setReportAxesPolicy,
    invalidatePreferences: (userId) => invalidatePreferencesCache(userId),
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
  activity_id: string | null;
}

const ROOMS_SQL = `SELECT c.id, c.name, c.teacher_id, c.join_code,
    (SELECT a.id FROM activities a
     WHERE a.classroom_id = c.id AND a.mode = 'live' AND a.finished_at IS NULL
     ORDER BY a.created_at DESC, a.id DESC LIMIT 1) AS activity_id
  FROM classrooms c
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

export const authDevHandlers: AuthDevHandlers = {
  accounts: async ({ context }) => {
    const ports = context.authPorts;
    if (!isDev({ ENVIRONMENT: ports.environment })) fail(404, "not_found");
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
            activityId: room.activity_id,
          };
        }),
      });
    }
    return { password: FIXTURE_PASSWORD, accounts };
  },
  login: async ({ input, context }) => {
    const ports = context.authPorts;
    if (!isDev({ ENVIRONMENT: ports.environment })) fail(404, "not_found");
    const fixture = FIXTURE_ACCOUNTS.find((account) => account.email === input.email);
    if (!fixture) fail(404, "not_found");
    let row = await loadAccount(ports.db, input.email);
    if (!row) fail(404, "not_found");
    if (row.is_admin !== (fixture.isAdmin ? 1 : 0)) {
      await run(ports.db, "UPDATE users SET is_admin = $admin WHERE id = $id", {
        admin: fixture.isAdmin ? 1 : 0,
        id: row.id,
      });
      row = (await loadAccount(ports.db, input.email)) ?? row;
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
  const [, , , provider, action] = segments;
  if (!provider || !action) return undefined;
  let response: Response | undefined;
  if (action === "start") response = await oauthStartRedirect(ports, context, provider);
  else if (action === "callback") response = await oauthCallbackResponse(ports, context, provider, url.searchParams);
  if (!response) return undefined;
  const headers = new Headers(response.headers);
  for (const [key, value] of context.resHeaders.entries()) {
    if (key.toLowerCase() === "set-cookie") headers.append(key, value);
    else headers.set(key, value);
  }
  return new Response(response.body, { status: response.status, headers });
}
