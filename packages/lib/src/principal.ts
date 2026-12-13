import { b64url, fromB64url } from "./crypto";

const encoder = new TextEncoder();

export interface MemberPrincipal {
  readonly kind: "member";
  readonly userId: string;
  readonly version: number;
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

export function principalRequest(request: Request, principal: Principal): Request {
  const forwarded = new Request(request);
  forwarded.headers.delete(PRINCIPAL_HEADER);
  forwarded.headers.set(PRINCIPAL_HEADER, encodePrincipal(principal));
  return forwarded;
}

export function encodePrincipal(principal: Principal): string {
  return b64url(encoder.encode(JSON.stringify(principal)));
}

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
