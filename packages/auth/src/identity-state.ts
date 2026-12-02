import type { OAuthProvider } from "@socrates/contract";
import { type Db, one } from "@socrates/lib";

/** SQL predicates for the email login method. The email method exists iff
 * `email` and `password_hash` are both present (they are only ever written and
 * cleared together); it counts as a verified login method only with
 * `email_verified_at`. Every endpoint that reads or mutates the method set
 * MUST gate its SQL with one of these predicates so the legal transitions stay
 * defined in exactly one place. */
export const HAS_EMAIL_LOGIN_METHOD = "email IS NOT NULL AND password_hash IS NOT NULL";
export const HAS_VERIFIED_LOGIN_METHOD = `${HAS_EMAIL_LOGIN_METHOD} AND email_verified_at IS NOT NULL`;
export const LACKS_EMAIL_LOGIN_METHOD = "email IS NULL AND password_hash IS NULL";

export type EmailMethod =
  | { kind: "none" }
  | { kind: "unverified"; email: string }
  | { kind: "verified"; email: string };

export function emailMethodOf(row: {
  email: string | null;
  password_hash: string | null;
  email_verified_at: string | null;
}): EmailMethod {
  if (row.email === null || row.password_hash === null) return { kind: "none" };
  return row.email_verified_at === null
    ? { kind: "unverified", email: row.email }
    : { kind: "verified", email: row.email };
}

export interface MethodSetRow {
  email: string | null;
  password_hash: string | null;
  email_verified_at: string | null;
  oauth_identities: number;
}

export type UnbindDecision =
  | { kind: "allowed" }
  | { kind: "identity_not_found" }
  | { kind: "last_login_method" }
  | { kind: "last_verified_method" };

/** Single source of truth for which identity methods may be unbound and why an
 * unbind is illegal. `providerBound` is only consulted for OAuth methods. */
export function unbindDecision(
  row: MethodSetRow,
  method: "email" | OAuthProvider,
  providerBound: boolean,
): UnbindDecision {
  if (method === "email") {
    if (emailMethodOf(row).kind === "none") return { kind: "identity_not_found" };
    return row.oauth_identities === 0 ? { kind: "last_login_method" } : { kind: "allowed" };
  }
  if (!providerBound) return { kind: "identity_not_found" };
  if (row.oauth_identities > 1) return { kind: "allowed" };
  const email = emailMethodOf(row);
  if (email.kind === "verified") return { kind: "allowed" };
  return email.kind === "unverified" ? { kind: "last_verified_method" } : { kind: "last_login_method" };
}

/** SQL guard for unbinding one OAuth identity: the identity must be bound and
 * the method set must keep a login method after the removal (a verified email
 * method, or more than one OAuth identity). Shared by both statements of the
 * atomic unbind batch in routes/auth.ts, so the session-version bump and the
 * delete accept exactly the same pre-delete state. */
export const OAUTH_UNBIND_ALLOWED = `EXISTS (SELECT 1 FROM user_identities WHERE user_id = $id AND provider = $provider)
  AND (EXISTS (SELECT 1 FROM users WHERE id = $id AND ${HAS_VERIFIED_LOGIN_METHOD})
       OR (SELECT COUNT(*) FROM user_identities WHERE user_id = $id) > 1)`;

export async function identityPresence(db: Db, userId: string, method: "email" | OAuthProvider): Promise<boolean> {
  if (method === "email") {
    const row = await one<{ ok: number }>(
      db,
      `SELECT 1 AS ok FROM users WHERE id = $id AND ${HAS_EMAIL_LOGIN_METHOD}`,
      {
        id: userId,
      },
    );
    return row !== null;
  }
  const row = await one<{ ok: number }>(
    db,
    "SELECT 1 AS ok FROM user_identities WHERE user_id = $id AND provider = $provider",
    { id: userId, provider: method },
  );
  return row !== null;
}
