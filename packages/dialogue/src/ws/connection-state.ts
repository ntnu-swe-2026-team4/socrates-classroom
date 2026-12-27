import { LANGUAGES, type Lang } from "@socrates/contract";
import { ROOT_SESSION } from "agents/harness/pi";

export interface GuestIdentity {
  readonly kind: "guest";
  readonly participantId: string;
}

export interface MemberIdentity {
  readonly kind: "member";
  readonly userId: string;
  readonly participantId: string;
  readonly version: number;
  readonly expiresAt: number;
  readonly maySubmit: boolean;
}

export type SocketIdentity = GuestIdentity | MemberIdentity;

export type SessionBinding =
  | { readonly kind: "unbound" }
  | { readonly kind: "root" }
  | { readonly kind: "btw"; readonly session: string };

export const UNBOUND: SessionBinding = { kind: "unbound" };

export interface SocketAttachment {
  readonly identity: SocketIdentity;
  readonly binding: SessionBinding;
  readonly protocol?: string;
  readonly notifiedRunFailure?: string;
}

export function sessionOf(binding: SessionBinding): string {
  return binding.kind === "btw" ? binding.session : ROOT_SESSION;
}

export function identityExpired(identity: SocketIdentity, now: number): boolean {
  return identity.kind === "member" && identity.expiresAt <= now;
}

export function bindBtw(session: string): SessionBinding {
  return { kind: "btw", session };
}

export function parseSocketLang(value: string | null): Lang | undefined {
  if (!value) return undefined;
  try {
    const primary = new Intl.Locale(value).language;
    return LANGUAGES.find(({ lang }) => lang === primary)?.lang;
  } catch {
    return undefined;
  }
}

export function parseSocketIdentity(value: unknown): SocketIdentity | null {
  if (typeof value !== "object" || value === null) return null;
  const participantId = Reflect.get(value, "participantId");
  if (typeof participantId !== "string" || !participantId) return null;
  const kind = Reflect.get(value, "kind");
  if (kind === "guest") return { kind: "guest", participantId };
  const userId = Reflect.get(value, "userId");
  const version = Reflect.get(value, "version");
  const maySubmit = Reflect.get(value, "maySubmit");
  if (kind === "member") {
    if (typeof userId !== "string" || !userId) return null;
    if (typeof version !== "number" || !Number.isInteger(version)) return null;
    const expiresAt = Reflect.get(value, "expiresAt");
    if (typeof expiresAt !== "number" || !Number.isFinite(expiresAt)) return null;
    if (typeof maySubmit !== "boolean") return null;
    return { kind: "member", userId, participantId, version, expiresAt, maySubmit };
  }
  if (userId === null && version === null) return { kind: "guest", participantId };
  return null;
}

export function parseBinding(value: unknown): SessionBinding {
  if (typeof value !== "string" || !value) return UNBOUND;
  return value === ROOT_SESSION ? { kind: "root" } : { kind: "btw", session: value };
}

export function parseSocketAttachment(value: unknown): SocketAttachment | null {
  if (typeof value !== "object" || value === null) return null;
  const identity = parseSocketIdentity(Reflect.get(value, "auth"));
  if (identity === null) return null;
  const protocol = Reflect.get(value, "protocol");
  const notifiedRunFailure = Reflect.get(value, "notifiedRunFailure");
  return {
    identity,
    binding: parseBinding(Reflect.get(value, "session")),
    ...(typeof protocol === "string" ? { protocol } : {}),
    ...(typeof notifiedRunFailure === "string" ? { notifiedRunFailure } : {}),
  };
}

export function serializeAttachment(attachment: SocketAttachment): Record<string, unknown> {
  const { identity, binding, protocol, notifiedRunFailure } = attachment;
  return {
    auth: identity,
    ...(binding.kind === "unbound" ? {} : { session: sessionOf(binding) }),
    ...(protocol === undefined ? {} : { protocol }),
    ...(notifiedRunFailure === undefined ? {} : { notifiedRunFailure }),
  };
}
