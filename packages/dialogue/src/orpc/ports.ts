import { fail } from "@socrates/lib";
import { GUEST_SOLO_COOKIE, PARTICIPANT_COOKIE, cookieValue, lookupGuestSolo, lookupParticipant } from "@socrates/lib";
import type { RestContext } from "@socrates/contract/orpc";
import type { DialogueCaller, SoloChatNamespace } from "../env";

/**
 * Narrow port view of the Worker environment consumed by dialogue handlers.
 * Handlers see exactly the bindings they need — never the full Env — so the
 * least-privilege boundary is enforced by construction.
 */
export interface DialoguePorts {
  readonly db: import("@socrates/lib/d1").Db;
  readonly llm: import("../env").DialogueEnv & import("@socrates/lib/http").RateLimitEnv["Bindings"];
  readonly soloChat: SoloChatNamespace;
  readonly rateLimiter: import("@socrates/lib/http").RateLimiterBindings;
  readonly connectingIp: string | undefined;
  readonly authSecret: string;
  readonly environment: string | undefined;
}

export function callerOf(context: RestContext): DialogueCaller {
  if (context.principal.kind === "ok") return { kind: "user", userId: context.principal.user.id };
  return { kind: "guest" };
}

export function requireUserOf(context: RestContext): { id: string } {
  if (context.principal.kind === "ok") return { id: context.principal.user.id };
  if (context.principal.kind === "disabled") fail(403, "account_disabled");
  fail(401, "unauthorized");
}

export async function requireDialogueCaller(context: RestContext, ports: DialoguePorts): Promise<DialogueCaller> {
  if (context.principal.kind === "ok") return { kind: "user", userId: context.principal.user.id };
  if (context.principal.kind === "disabled") fail(403, "account_disabled");
  const cookieHeader = context.cookieHeader;
  const guestSolo = await lookupGuestSolo(
    { env: { AUTH_SECRET: ports.authSecret } },
    cookieValue(cookieHeader, GUEST_SOLO_COOKIE),
  );
  if (guestSolo) return { kind: "guest" };
  const participant = await lookupParticipant(
    { env: { AUTH_SECRET: ports.authSecret } },
    cookieValue(cookieHeader, PARTICIPANT_COOKIE),
  );
  if (participant) return { kind: "guest" };
  fail(401, "unauthorized");
}
