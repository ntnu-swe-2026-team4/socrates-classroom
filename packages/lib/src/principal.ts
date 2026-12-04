import { b64url, fromB64url } from "./crypto";

const encoder = new TextEncoder();

/**
 * Edge-verified identity injected into Durable Objects over
 * ${PRINCIPAL_HEADER}. Only the Worker's fetch entry resolves cookies and
 * membership; DOs consume the parsed union below and nothing else from the
 * identity domain. The injected header from an external client is always
 * stripped before the edge value is set, so the only producer of a principal
 * is the Worker itself.
 *
 * Discriminated union invariants:
 * - a principal is granted for exactly one DO thread name (`grantedFor`); a DO
 *   accepts only a principal whose `grantedFor` equals its own instance name,
 * - a member always carries an account id and session version, a guest never
 *   does, so an anonymous visitor cannot claim an account identity and
 *   vice versa,
 * - the submit capability (`maySubmit`) is resolved once at the edge, where
 *   the classroom rows live; the DO consults it per message without I/O.
 */
export interface MemberPrincipal {
  readonly kind: "member";
  readonly userId: string;
  readonly version: number;
  /** Session expiry (epoch ms), kept for pure client-side liveness checks. */
  readonly expiresAt: number;
  readonly grantedFor: string;
  readonly maySubmit: boolean;
}

export interface GuestPrincipal {
  readonly kind: "guest";
  readonly grantedFor: string;
}

export type Principal = MemberPrincipal | GuestPrincipal;

export const PRINCIPAL_HEADER = "x-socrates-principal";

/**
 * Forward a request to a DO with the principal attached. Any client-supplied
 * principal header is stripped first: only the edge may mint a principal.
 */
export function principalRequest(request: Request, principal: Principal): Request {
  const forwarded = new Request(request);
  forwarded.headers.delete(PRINCIPAL_HEADER);
  forwarded.headers.set(PRINCIPAL_HEADER, encodePrincipal(principal));
  return forwarded;
}

export function encodePrincipal(principal: Principal): string {
  return b64url(encoder.encode(JSON.stringify(principal)));
}

/** Strict parse: anything that is not a well-shaped principal is anonymous. */
export function parsePrincipal(value: string | null | undefined): Principal | null {
  if (!value) return null;
  let decoded: unknown;
  try {
    decoded = JSON.parse(new TextDecoder().decode(fromB64url(value)));
  } catch {
    return null;
  }
  if (typeof decoded !== "object" || decoded === null || Array.isArray(decoded)) return null;
  const grantedFor = Reflect.get(decoded, "grantedFor");
  if (typeof grantedFor !== "string" || !grantedFor) return null;
  const kind = Reflect.get(decoded, "kind");
  if (kind === "guest") return { kind: "guest", grantedFor };
  if (kind !== "member") return null;
  const userId = Reflect.get(decoded, "userId");
  const version = Reflect.get(decoded, "version");
  const expiresAt = Reflect.get(decoded, "expiresAt");
  const maySubmit = Reflect.get(decoded, "maySubmit");
  if (typeof userId !== "string" || !userId) return null;
  if (typeof version !== "number" || !Number.isInteger(version)) return null;
  if (typeof expiresAt !== "number" || !Number.isFinite(expiresAt)) return null;
  if (typeof maySubmit !== "boolean") return null;
  return { kind: "member", userId, version, expiresAt, grantedFor, maySubmit };
}
