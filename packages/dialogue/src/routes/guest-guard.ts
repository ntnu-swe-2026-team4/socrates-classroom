import { getCookie } from "hono/cookie";
import type { Context, MiddlewareHandler } from "hono";
import { GUEST_SOLO_COOKIE, PARTICIPANT_COOKIE, fail, lookupGuestSolo, lookupParticipant } from "@socrates/lib";
import type { AppEnv, DialogueCaller } from "../env";

export type { DialogueCaller };

async function resolveDialogueCaller(c: Context<AppEnv>): Promise<DialogueCaller> {
  const lookup = c.get("session");
  if (lookup.kind === "ok") return { kind: "user", userId: lookup.session.user.id };
  if (lookup.kind === "disabled") fail(403, "account_disabled");
  const guestSolo = await lookupGuestSolo({ env: c.env }, getCookie(c, GUEST_SOLO_COOKIE));
  if (guestSolo) return { kind: "guest" };
  const participant = await lookupParticipant({ env: c.env }, getCookie(c, PARTICIPANT_COOKIE));
  if (participant) return { kind: "guest" };
  fail(401, "unauthorized");
}

export async function requireDialogueCaller(c: Context<AppEnv>): Promise<DialogueCaller> {
  const cached = c.get("dialogueCaller");
  if (cached) return cached;
  const caller = await resolveDialogueCaller(c);
  c.set("dialogueCaller", caller);
  return caller;
}

export function dialogueCallerOf(c: Context<AppEnv>): DialogueCaller {
  const caller = c.get("dialogueCaller");
  if (!caller) fail(401, "unauthorized");
  return caller;
}

export function guardDialogueCaller(): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    await requireDialogueCaller(c);
    await next();
  };
}
