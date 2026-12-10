import { participantOf } from "@socrates/classroom/services/members";
import { chatThreadPermits, soloThreadOwned } from "@socrates/dialogue/access";
import { parseChatThreadName, parseSoloThreadName } from "@socrates/dialogue/thread-name";
import {
  GUEST_SOLO_COOKIE,
  PARTICIPANT_COOKIE,
  PRINCIPAL_HEADER,
  SESSION_COOKIE,
  cookieValue,
  lookupGuestSolo,
  lookupParticipant,
  lookupSession,
  principalRequest,
  type Principal,
} from "@socrates/lib";
import type { Env } from "./env";

interface UpgradeRoute {
  className: string;
  name: string;
}

export type PrincipalConnectHook = (request: Request, route: UpgradeRoute) => Promise<Request | Response>;

/**
 * Edge auth boundary: cookies and all identity/membership D1 lookups happen
 * here, once, before a WebSocket upgrade reaches a DO. On success the verified
 * principal rides a header the DO trusts; on refusal the upgrade completes and
 * immediately closes with the protocol close code, so the client observes the
 * same 1008/1011 close as before the lift. The chat upgrades are the only
 * client endpoints: the agents SDK exposes every DO binding under
 * `/agents/<class>/<name>`, so every other class (ClassroomEvents, ReportRunner,
 * …) is refused here — an unverified request can never reach a DO, and the
 * injected header is trustworthy because no other path reaches the objects.
 * Non-upgrade `/agents/*` requests get the strip hook (`principalStripHook`),
 * so a client-supplied principal header is never forwarded to any DO.
 */
export function principalConnectHook(env: Env): PrincipalConnectHook {
  return async (request, route) => {
    if (route.className !== "Chat" && route.className !== "SoloChat") {
      return new Response(null, { status: 404 });
    }
    let principal: Principal | null;
    try {
      principal = await resolvePrincipal(request, env, route);
    } catch (error) {
      console.error("edge auth verification failed", error);
      return refuseUpgrade(1011, "verification unavailable");
    }
    if (!principal) return refuseUpgrade(1008, "unauthorized");
    return principalRequest(request, principal);
  };
}

/**
 * Non-upgrade /agents/* requests never carry a principal: strip any
 * client-supplied header so the injected-header invariant is unconditional —
 * a future DO-side consumer can never read an unverified identity.
 */
export function principalStripHook(): (request: Request) => Request {
  return (request) => {
    if (!request.headers.has(PRINCIPAL_HEADER)) return request;
    const stripped = new Request(request);
    stripped.headers.delete(PRINCIPAL_HEADER);
    return stripped;
  };
}

function refuseUpgrade(code: 1008 | 1011, reason: string): Response {
  const pair = new WebSocketPair();
  pair[1].accept();
  pair[1].close(code, reason);
  return new Response(null, { status: 101, webSocket: pair[0] });
}

async function resolvePrincipal(request: Request, env: Env, route: UpgradeRoute): Promise<Principal | null> {
  const cookie = request.headers.get("Cookie") ?? "";
  const lookup = await lookupSession(env, cookieValue(cookie, SESSION_COOKIE));
  if (lookup.kind === "ok") {
    if (!lookup.session.user.emailVerified) return null;
    const { user, version, expiresAt } = lookup.session;
    if (route.className === "Chat") return chatMemberPrincipal(env, route.name, user.id, version, expiresAt);
    if (route.className === "SoloChat") return soloMemberPrincipal(env, route.name, user.id, version, expiresAt);
    return null;
  }
  if (lookup.kind !== "missing") return null;
  return guestPrincipal(request, env, route);
}

async function chatMemberPrincipal(
  env: Env,
  name: string,
  userId: string,
  version: number,
  expiresAt: number,
): Promise<Principal | null> {
  const thread = parseChatThreadName(name);
  if (!thread) return null;
  if (!(await chatThreadPermits(env.DB, thread.activityId, thread.participantId, userId))) return null;
  const participant = await participantOf(env.DB, thread.activityId, thread.participantId);
  return {
    kind: "member",
    userId,
    version,
    expiresAt,
    grantedFor: name,
    maySubmit: participant?.user_id === userId,
  };
}

async function soloMemberPrincipal(
  env: Env,
  name: string,
  userId: string,
  version: number,
  expiresAt: number,
): Promise<Principal | null> {
  const thread = parseSoloThreadName(name);
  if (thread?.kind !== "member" || thread.userId !== userId) return null;
  if (!(await soloThreadOwned(env.DB, thread.userId, thread.threadId))) return null;
  return { kind: "member", userId, version, expiresAt, grantedFor: name, maySubmit: true };
}

async function guestPrincipal(request: Request, env: Env, route: UpgradeRoute): Promise<Principal | null> {
  const cookie = request.headers.get("Cookie") ?? "";
  if (route.className === "SoloChat") {
    const thread = parseSoloThreadName(route.name);
    if (thread?.kind !== "guest") return null;
    const held = await lookupGuestSolo({ env }, cookieValue(cookie, GUEST_SOLO_COOKIE));
    if (!held || held.guestId !== thread.guestId || held.threadId !== thread.threadId) return null;
    return { kind: "guest", grantedFor: route.name };
  }
  if (route.className !== "Chat") return null;
  const thread = parseChatThreadName(route.name);
  if (!thread) return null;
  const held = await lookupParticipant({ env }, cookieValue(cookie, PARTICIPANT_COOKIE));
  if (!held || held.activityId !== thread.activityId || held.participantId !== thread.participantId) return null;
  const participant = await participantOf(env.DB, thread.activityId, thread.participantId);
  if (participant?.kind !== "guest" || participant.user_id !== null) return null;
  return { kind: "guest", grantedFor: route.name };
}
