import type { User } from "@socrates/contract";

/**
 * Leaf module for session-domain value types, shared by `http.ts` (middleware
 * variables) and `session.ts` (lookup/state transitions) with no dependency
 * between the two.
 */
export interface Session {
  user: User;
  version: number;
  expiresAt: number;
}

/** Result of resolving the session cookie: the current session, or exactly
 * why there is none. Consumers branch on `kind` instead of combining
 * nullable user/version/issue variables. */
export type SessionLookup =
  | { kind: "ok"; session: Session }
  | { kind: "missing" }
  | { kind: "stale" }
  | { kind: "disabled" };

/** Outcome of starting a session for a user object that may predate a DB
 * check: only an existing account gets a cookie minted. */
export type SessionStart = { kind: "started"; version: number } | { kind: "user_missing" };
