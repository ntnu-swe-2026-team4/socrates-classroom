import type { Implementer } from "@orpc/server";
import { ApiError } from "@socrates/contract";
import type { ClassroomContract, MetaContract, RestContext } from "@socrates/contract/orpc";
import { PARTICIPANT_COOKIE, cookieValue, fail, lookupParticipant } from "@socrates/lib";
import type { Db } from "@socrates/lib/d1";
import type { RateLimiterBindings } from "@socrates/lib/http";
import type { ChatNamespace, ClassroomEnv, ClassroomEventsNamespace } from "../env";
import { activityAccess, type ActivityAccess } from "../services/members";
import type { TopicTranslationContext } from "../services/topic-translation-jobs";

export interface ClassroomPorts {
  readonly db: Db;
  readonly chat: ChatNamespace;
  readonly classroomEvents: ClassroomEventsNamespace;
  readonly llm: ClassroomEnv;
  readonly rateLimiter: RateLimiterBindings;
  readonly publicBaseUrl: string | undefined;
  readonly authSecret: string;
  readonly environment: string | undefined;
}

export interface ClassroomContext extends RestContext {
  readonly classroomPorts: ClassroomPorts;
}

export type ClassroomImplementer = Implementer<
  ClassroomContract,
  ClassroomContext & Record<never, never>,
  ClassroomContext
>;

export type MetaImplementer = Implementer<MetaContract, ClassroomContext & Record<never, never>, ClassroomContext>;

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

export function translationContextOf(context: ClassroomContext): TopicTranslationContext {
  return { env: context.classroomPorts.llm, lang: context.lang, waitUntil: context.waitUntil };
}

export function heldParticipantOf(context: ClassroomContext) {
  return lookupParticipant(
    { env: { AUTH_SECRET: context.classroomPorts.authSecret } },
    cookieValue(context.cookieHeader, PARTICIPANT_COOKIE),
  );
}

export async function activityAccessOfContext(context: ClassroomContext, activityId: string): Promise<ActivityAccess> {
  const user = userOf(context);
  const participant = await heldParticipantOf(context);
  if (user) {
    try {
      return await activityAccess(context.classroomPorts.db, activityId, { user, participant: null });
    } catch (error) {
      const cookieOnlyGuest = participant !== null && error instanceof ApiError && error.code === "forbidden";
      if (!cookieOnlyGuest) throw error;
    }
  }
  return await activityAccess(context.classroomPorts.db, activityId, { user: null, participant });
}
