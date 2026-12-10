import { fail } from "@socrates/lib";
import { ApiError } from "@socrates/contract";
import { GUEST_SOLO_COOKIE, PARTICIPANT_COOKIE, cookieValue, lookupParticipant } from "@socrates/lib";
import type { RestContext } from "@socrates/contract/orpc";
import type { ActivityAccess } from "../services/members";
import { activityAccess } from "../services/members";
import type { ClassroomEnv, ChatNamespace } from "../env";

/**
 * Narrow port view of the Worker environment consumed by classroom handlers.
 * Handlers see exactly the bindings they need — never the full Env — so the
 * least-privilege boundary is enforced by construction.
 */
export interface ClassroomPorts {
  readonly db: import("@socrates/lib/d1").Db;
  readonly chat: ChatNamespace;
  readonly classroomEvents: import("../env").ClassroomEventsNamespace;
  readonly llm: ClassroomEnv;
  readonly rateLimiter: import("@socrates/lib/http").RateLimiterBindings;
  readonly publicBaseUrl: string | undefined;
  readonly authSecret: string;
  readonly environment: string | undefined;
}

export type { ClassroomEnv };

export function userOf(
  context: RestContext,
): { id: string; name: string; isAdmin: boolean; emailVerified: boolean } | null {
  return context.principal.kind === "ok" ? context.principal.user : null;
}

export function requireUserOf(context: RestContext): {
  id: string;
  name: string;
  isAdmin: boolean;
  emailVerified: boolean;
} {
  const user = userOf(context);
  if (user) return user;
  if (context.principal.kind === "disabled") fail(403, "account_disabled");
  fail(401, "unauthorized");
}

export function requireAdminOf(context: RestContext): { id: string } {
  const user = requireUserOf(context);
  if (!user.isAdmin) fail(403, "forbidden");
  return user;
}

export function requireVerifiedOf(context: RestContext): { id: string; name: string } {
  const user = requireUserOf(context);
  if (!user.emailVerified) fail(403, "email_unverified");
  return user;
}

export function heldParticipantOf(context: RestContext, ports: ClassroomPorts) {
  return lookupParticipant(
    { env: { AUTH_SECRET: ports.authSecret } },
    cookieValue(context.cookieHeader, PARTICIPANT_COOKIE),
  );
}

export function guestSoloCookieOf(context: RestContext) {
  return cookieValue(context.cookieHeader, GUEST_SOLO_COOKIE);
}

export async function activityAccessOfContext(
  context: RestContext,
  ports: ClassroomPorts,
  activityId: string,
): Promise<ActivityAccess> {
  const user = userOf(context);
  const participant = await heldParticipantOf(context, ports);
  if (user) {
    try {
      return await activityAccess(ports.db, activityId, { user, participant: null });
    } catch (error) {
      const cookieOnlyGuest = participant !== null && error instanceof ApiError && error.code === "forbidden";
      if (!cookieOnlyGuest) throw error;
    }
  }
  return await activityAccess(ports.db, activityId, { user: null, participant });
}
