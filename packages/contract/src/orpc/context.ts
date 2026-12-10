import type { Lang, User } from "../index";

/**
 * Transport-agnostic request context shared by every oRPC procedure. The
 * composition root builds it once per request (session lookup, lang, cookies);
 * domain handlers consume it through narrow per-domain views and never touch
 * the raw Request or Cloudflare Env.
 */
export type RestPrincipal =
  | { kind: "ok"; user: User; version: number; expiresAt: number }
  | { kind: "missing" }
  | { kind: "stale" }
  | { kind: "disabled" };

export interface RestCookieOptions {
  readonly maxAge?: number;
  readonly path?: string;
  readonly sameSite?: "Strict" | "Lax" | "None";
  readonly httpOnly?: boolean;
  readonly secure?: boolean;
}

export interface RestContext {
  readonly lang: Lang;
  readonly principal: RestPrincipal;
  /** Raw `Cookie` request header; parse with `cookieValue`. */
  readonly cookieHeader: string | undefined;
  /** Request URL (for cookie Secure decisions). */
  readonly url: string;
  /** `CF-Connecting-IP` request header, for IP-scoped rate limiting. */
  readonly connectingIp: string | undefined;
  /** Raw incoming request, for passthrough fetches (e.g. ClassroomEvents SSE). */
  readonly request: Request;
  /** `waitUntil` from the Worker execution context; undefined in pure Node tests. */
  readonly waitUntil: ((promise: Promise<unknown>) => void) | undefined;
  /** Response header sink (via oRPC ResponseHeadersPlugin); undefined when the plugin is absent. */
  readonly resHeaders: Headers | undefined;
}

export interface RestAuthContext extends RestContext {
  readonly principal: Extract<RestPrincipal, { kind: "ok" }>;
}
