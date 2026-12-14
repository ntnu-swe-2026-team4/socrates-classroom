import type { Implementer } from "@orpc/server";
import type { DialogueContract, RestContext } from "@socrates/contract/orpc";
import {
  GUEST_SOLO_COOKIE,
  PARTICIPANT_COOKIE,
  cookieValue,
  fail,
  lookupGuestSolo,
  lookupParticipant,
} from "@socrates/lib";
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
  if (context.principal.kind === "ok") return { kind: "user", id: context.principal.user.id };
  if (context.principal.kind === "disabled") fail(403, "account_disabled");
  const guest = await dialogueGuestCaller(context);
  if (guest) return { kind: "guest", id: guest };
  fail(401, "unauthorized");
}

export async function dialogueCallerIdentifierOf(context: DialogueContext): Promise<string | undefined> {
  if (context.principal.kind === "ok") return `user:${context.principal.user.id}`;
  if (context.principal.kind === "disabled") return undefined;
  const guest = await dialogueGuestCaller(context);
  if (guest) return `guest:${guest}`;
  return undefined;
}

async function dialogueGuestCaller(context: DialogueContext): Promise<string | undefined> {
  const cookieHeader = context.cookieHeader;
  const secretCtx = { env: { AUTH_SECRET: context.dialoguePorts.authSecret } };
  const guestSolo = await lookupGuestSolo(secretCtx, cookieValue(cookieHeader, GUEST_SOLO_COOKIE));
  if (guestSolo) return guestSolo.guestId;
  const participant = await lookupParticipant(secretCtx, cookieValue(cookieHeader, PARTICIPANT_COOKIE));
  if (participant) return participant.participantId;
  return undefined;
}
