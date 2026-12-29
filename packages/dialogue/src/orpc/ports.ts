import type { Implementer } from "@orpc/server";
import type { DialogueContract, RestContext } from "@socrates/contract/orpc";
import { fail } from "@socrates/lib";
import type { Db } from "@socrates/lib/d1";
import type { RateLimiterBindings } from "@socrates/lib/http";
import type { DialogueCaller, DialogueEnv, SoloChatNamespace } from "../env";

export interface DialoguePorts {
  readonly db: Db;
  readonly llm: DialogueEnv & RateLimiterBindings;
  readonly soloChat: SoloChatNamespace;
  readonly rateLimiter: RateLimiterBindings;
  readonly authSecret: string;
  readonly environment: string | undefined;
}

export interface DialogueContext extends RestContext {
  readonly dialoguePorts: DialoguePorts;
}

export type DialogueImplementer = Implementer<
  DialogueContract,
  DialogueContext & Record<never, never>,
  DialogueContext
>;

export function requireUserOf(context: RestContext): { id: string } {
  if (context.principal.kind === "ok") return { id: context.principal.user.id };
  if (context.principal.kind === "disabled") fail(403, "account_disabled");
  fail(401, "unauthorized");
}

export async function requireDialogueCaller(context: DialogueContext): Promise<DialogueCaller> {
  if (context.principal.kind === "ok") {
    const { id, isAnonymous } = context.principal.user;
    return { kind: "user", id, platformOnly: isAnonymous };
  }
  if (context.principal.kind === "disabled") fail(403, "account_disabled");
  fail(401, "unauthorized");
}

export function dialogueCallerIdentifierOf(context: DialogueContext): Promise<string | undefined> {
  return Promise.resolve(context.principal.kind === "ok" ? `user:${context.principal.user.id}` : undefined);
}
