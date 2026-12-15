import type { User } from "@socrates/contract";

export interface Session {
  user: User;
  version: number;
  expiresAt: number;
}

export type SessionLookup =
  | { kind: "ok"; session: Session; preferencesUpdatedAt: string | null }
  | { kind: "missing" }
  | { kind: "stale" }
  | { kind: "disabled" };

export type SessionStart = { kind: "started"; version: number } | { kind: "user_missing" };
