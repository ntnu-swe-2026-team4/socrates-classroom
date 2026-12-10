import { fail } from "@socrates/lib";
import type { RestContext } from "@socrates/contract/orpc";
import type { IdentityEnv } from "../env";

/** Narrow port view of the Worker environment consumed by auth handlers.
 * Cross-domain interactions (classroom events, session revocation) enter
 * through ports injected by the composition root — same shape as the
 * existing `IdentityPorts`/`AdminPorts` on the Hono routes. */
export interface AuthPorts {
  readonly db: import("@socrates/lib/d1").Db;
  readonly avatars: IdentityEnv["AVATARS"];
  readonly llm: IdentityEnv;
  readonly rateLimiter: import("@socrates/lib/http").RateLimiterBindings;
  readonly publicBaseUrl: string | undefined;
  readonly authSecret: string;
  readonly environment: string | undefined;
  readonly publishClassroom: IdentityPortsLike["publishClassroom"];
  readonly revokeUserSessions: IdentityPortsLike["revokeUserSessions"];
  readonly ensureParticipant: IdentityPortsLike["ensureParticipant"];
  readonly reportAxesPolicyOf: (
    db: import("@socrates/lib/d1").Db,
  ) => Promise<import("@socrates/contract").ReportAxesPolicy>;
  readonly setReportAxesPolicy: (
    db: import("@socrates/lib/d1").Db,
    value: import("@socrates/contract").ReportAxesPolicy,
    audit: import("@socrates/lib/audit").AdminActionEntry,
  ) => Promise<void>;
}

export interface IdentityPortsLike {
  publishClassroom(
    env: {
      DB: import("@socrates/lib/d1").Db;
      ClassroomEvents?: {
        getByName(name: string): { publish(resource: string, removedUserId?: string): Promise<void> };
      };
    },
    classroomId: string,
    resource: string,
    removedUserId?: string,
  ): Promise<void>;
  revokeUserSessions(
    env: {
      DB: import("@socrates/lib/d1").Db;
      Chat?: { getByName(name: string): { disconnectMember(userId: string): Promise<void> } };
      SoloChat?: { getByName(name: string): { disconnectMember(userId: string): Promise<void> } };
      ClassroomEvents?: { getByName(name: string): { disconnectUser(userId: string): Promise<void> } };
    },
    userId: string,
  ): Promise<void>;
  ensureParticipant(
    db: import("@socrates/lib/d1").Db,
    activityId: string,
    participant: { id: string; name: string },
    now: string,
  ): Promise<unknown>;
}

export type { IdentityEnv };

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
