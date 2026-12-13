import type { Lang, User } from "./contract-base";

export type RestPrincipal =
  | { kind: "ok"; user: User; version: number; expiresAt: number }
  | { kind: "missing" }
  | { kind: "stale" }
  | { kind: "disabled" };

export interface RestContext {
  readonly lang: Lang;
  readonly principal: RestPrincipal;
  readonly cookieHeader: string | undefined;
  readonly url: string;
  readonly connectingIp: string | undefined;
  readonly idempotencyKey: string | undefined;
  readonly waitUntil: ((promise: Promise<unknown>) => void) | undefined;
  readonly resHeaders: Headers;
}
