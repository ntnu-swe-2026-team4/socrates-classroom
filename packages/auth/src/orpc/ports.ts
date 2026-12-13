import { fail } from "@socrates/lib";
import type { Implementer } from "@orpc/server";
import type { AuthContract, RestContext } from "@socrates/contract/orpc";
import type { ReportAxesPolicy } from "@socrates/contract";
import type { AdminActionEntry } from "@socrates/lib/audit";
import type { Db } from "@socrates/lib/d1";
import type { RateLimiterBindings } from "@socrates/lib/http";
import type { IdentityEnv } from "../env";

/** Narrow port view of the Worker environment consumed by auth handlers.
 * Cross-domain interactions (classroom events, session revocation, activity
 * participation) are closures wired by the composition root — the handlers
 * never see another domain's bindings. */
export interface AuthPorts {
  readonly db: Db;
  readonly avatars: IdentityEnv["AVATARS"];
  readonly llm: IdentityEnv;
  readonly rateLimiter: RateLimiterBindings;
  readonly publicBaseUrl: string | undefined;
  readonly authSecret: string;
  readonly environment: string | undefined;
  publishClassroom(classroomId: string, resource: string, removedUserId?: string): Promise<void>;
  revokeUserSessions(userId: string): Promise<void>;
  ensureParticipant(activityId: string, participant: { id: string; name: string }, now: string): Promise<unknown>;
  reportAxesPolicyOf(db: Db): Promise<ReportAxesPolicy>;
  setReportAxesPolicy(db: Db, value: ReportAxesPolicy, audit: AdminActionEntry): Promise<void>;
}

export type { IdentityEnv };

/** Implementer shape produced by `implement(authContract).$context<RestContext>()`;
 * shared by every auth register function so oRPC's deep generics agree. */
export type AuthImplementer = Implementer<AuthContract, RestContext & Record<never, never>, RestContext>;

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

export function requireAdminOf(context: RestContext): {
  id: string;
  name: string;
  isAdmin: boolean;
  emailVerified: boolean;
} {
  const user = requireUserOf(context);
  if (!user.isAdmin) fail(403, "forbidden");
  return user;
}
