import type { Implementer } from "@orpc/server";
import type { ClassroomContract, MetaContract, RestContext } from "@socrates/contract/orpc";
import { fail } from "@socrates/lib";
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

export function userOf(context: RestContext) {
  return context.principal.kind === "ok" ? context.principal.user : null;
}

export function requireUserOf(context: RestContext) {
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

export async function activityAccessOfContext(context: ClassroomContext, activityId: string): Promise<ActivityAccess> {
  const user = userOf(context);
  if (!user) {
    if (context.principal.kind === "disabled") fail(403, "account_disabled");
    fail(401, "unauthorized");
  }
  return await activityAccess(context.classroomPorts.db, activityId, { user });
}
