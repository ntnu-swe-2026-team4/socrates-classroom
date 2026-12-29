import type { Implementer } from "@orpc/server";
import type { ClassroomEventResource, ReportAxesPolicy } from "@socrates/contract";
import type { AuthContract, RestContext } from "@socrates/contract/orpc";
import type { LlmEnv } from "@socrates/gateway/env";
import { fail } from "@socrates/lib";
import type { AdminActionEntry } from "@socrates/lib/audit";
import type { Db, SqlEntry } from "@socrates/lib/d1";
import type { RateLimiterBindings } from "@socrates/lib/http";
import type { IdentityEnv } from "../env";

export interface AccountFootprint {
  readonly chatThreads: ReadonlyArray<{ readonly activityId: string; readonly participantId: string }>;
  readonly soloThreads: readonly string[];
  readonly classrooms: readonly string[];
}

export interface AuthPorts {
  readonly db: Db;
  readonly avatars: IdentityEnv["AVATARS"];
  readonly llm: IdentityEnv & LlmEnv;
  readonly rateLimiter: RateLimiterBindings;
  readonly publicBaseUrl: string | undefined;
  readonly authSecret: string;
  readonly environment: string | undefined;
  publishClassroom(classroomId: string, resource: ClassroomEventResource, removedUserId?: string): Promise<void>;
  revokeUserSessions(userId: string): Promise<void>;
  deleteUserData(userId: string, footprint: AccountFootprint): Promise<void>;
  ensureParticipant(activityId: string, participant: { id: string; name: string }, now: string): Promise<unknown>;
  planDisplayNameSync(
    db: Db,
    userId: string,
    name: string,
  ): Promise<{ entries: readonly SqlEntry[]; classrooms: readonly string[] }>;
  enrollDefaultClassroom(db: Db, user: { id: string; name: string }, now: string): Promise<string | null>;
  reportAxesPolicyOf(db: Db): Promise<ReportAxesPolicy>;
  setReportAxesPolicy(db: Db, value: ReportAxesPolicy, audit: AdminActionEntry): Promise<void>;
  invalidatePreferences(userId: string): void;
}

export interface AuthContext extends RestContext {
  readonly authPorts: AuthPorts;
}

export type { IdentityEnv };

export type AuthImplementer = Implementer<AuthContract, AuthContext & Record<never, never>, AuthContext>;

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
