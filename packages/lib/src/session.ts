import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type { Context } from "hono";
import type { User } from "@socrates/contract";
import {
  EMAIL_CHANGE_TTL_MINUTES,
  EMAIL_VERIFY_TTL_HOURS,
  PASSWORD_RESET_TTL_MINUTES,
  REAUTH_TTL_SECONDS,
} from "@socrates/contract";
import { b64url, fromB64url, timingSafeEqual } from "./crypto";
import { type Db, one } from "./d1";
import { fail, sessionUserOf, sessionVersionOf, type RequestVars } from "./http";
import type { SessionLookup, SessionStart } from "./session-types";

type SessionCtxBase = RequestVars & { Bindings: SessionEnv };

type SecretCtx = { env: { AUTH_SECRET?: string } };

export const SESSION_COOKIE = "socrates_session";
export const REAUTH_COOKIE = "socrates_reauth";
export const PARTICIPANT_COOKIE = "socrates_participant";
export const GUEST_SOLO_COOKIE = "socrates_guest";
const SESSION_DAYS = 30;
const PARTICIPANT_DAYS = 7;
const GUEST_SOLO_HOURS = 24;
const REAUTH_PATH = "/api";

export type { Session, SessionLookup, SessionStart } from "./session-types";

/** Minimal cookie capability for session-state transitions: handlers write
 * cookies through this sink instead of a transport-specific context, so the
 * same functions serve the Hono shell and the oRPC handler. */
export interface CookieOptions {
  readonly maxAge?: number;
  readonly path?: string;
  readonly sameSite?: "Strict" | "Lax" | "None";
  readonly httpOnly?: boolean;
  readonly secure?: boolean;
}

export interface CookieSink {
  set(name: string, value: string, options: CookieOptions): void;
  delete(name: string, options: CookieOptions): void;
}

export function serializeSetCookie(name: string, value: string, options: CookieOptions): string {
  const parts = [`${name}=${value}`];
  if (options.maxAge !== undefined) parts.push(`Max-Age=${Math.floor(options.maxAge)}`);
  if (options.path) parts.push(`Path=${options.path}`);
  if (options.sameSite) parts.push(`SameSite=${options.sameSite}`);
  if (options.httpOnly) parts.push("HttpOnly");
  if (options.secure) parts.push("Secure");
  return parts.join("; ");
}

export function headersCookieSink(headers: Headers): CookieSink {
  return {
    set: (name, value, options) => headers.append("Set-Cookie", serializeSetCookie(name, value, options)),
    delete: (name, options) => headers.append("Set-Cookie", serializeSetCookie(name, "", { ...options, maxAge: 0 })),
  };
}

/** Cookie-writing adapter for a Hono context of any shape: Hono's cookie
 * helpers only need the shape-erased context. */
export function contextCookieSink(c: { env: unknown }): CookieSink {
  const raw = c as Context;
  return {
    set: (name, value, options) => setCookie(raw, name, value, options),
    delete: (name, options) => deleteCookie(raw, name, options),
  };
}

export function cookieValue(header: string | undefined, name: string): string | undefined {
  if (header === undefined) return undefined;
  return header
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

interface TokenClaims {
  uid: string;
  ver: number;
  exp: number;
}

export interface SessionEnv {
  AUTH_SECRET?: string;
  ENVIRONMENT?: string;
  DB: Db;
}

export interface CookieScope {
  env: { AUTH_SECRET?: string; ENVIRONMENT?: string };
  req: { url: string };
}

export function secureCookie(scope: CookieScope): boolean {
  if (scope.env.ENVIRONMENT !== "dev") return true;
  const url = new URL(scope.req.url);
  const loopback = url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]";
  return url.protocol !== "http:" || !loopback;
}

interface UserRow {
  id: string;
  name: string;
  email: string | null;
  email_verified_at: string | null;
  is_admin: number;
  disabled_at: string | null;
  session_version: number;
  has_identity: number;
}

export function toUser(row: {
  id: string;
  name: string;
  email: string | null;
  email_verified_at: string | null;
  is_admin: number;
  has_identity: number;
}): User {
  const emailOnly = row.email === null;
  const emailVerified = row.email !== null && row.email_verified_at !== null;
  const hasIdentity = row.has_identity === 1;
  return {
    id: row.id,
    name: row.name,
    isAdmin: row.is_admin === 1,
    // emailVerified means "gate key present" (accounts.md §8): an SSO-only
    // account, a verified email, or any SSO identity counts as verified.
    emailVerified: emailOnly || emailVerified || hasIdentity,
  };
}

const encoder = new TextEncoder();
const keyCache = new Map<string, Promise<CryptoKey>>();

function hmacKey(secret: string): Promise<CryptoKey> {
  let key = keyCache.get(secret);
  if (!key) {
    key = crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
      "sign",
      "verify",
    ]);
    keyCache.set(secret, key);
  }
  return key;
}

export function secretOf(ctx: SecretCtx): string {
  const secret = ctx.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return secret;
}

async function sign(payload: string, secret: string): Promise<string> {
  const key = await hmacKey(secret);
  const mac = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
  return b64url(new Uint8Array(mac));
}

export async function sealPayload(ctx: SecretCtx, data: unknown): Promise<string> {
  const payload = b64url(encoder.encode(JSON.stringify(data)));
  return `${payload}.${await sign(payload, secretOf(ctx))}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function decodePayload(payload: string): Record<string, unknown> | null {
  try {
    const decoded: unknown = JSON.parse(new TextDecoder().decode(fromB64url(payload)));
    return isRecord(decoded) ? decoded : null;
  } catch {
    return null;
  }
}

export function notExpired(exp: number): boolean {
  return Number.isFinite(exp) && exp > Date.now();
}

async function openToken<T>(
  token: string | undefined,
  macOf: (payload: string) => Promise<string>,
  claimsOf: (decoded: Record<string, unknown>) => T | null,
): Promise<T | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;
  if (!timingSafeEqual(await macOf(payload), sig)) return null;
  const decoded = decodePayload(payload);
  return decoded ? claimsOf(decoded) : null;
}

export async function openPayload(ctx: SecretCtx, token: string | undefined): Promise<unknown> {
  return openToken(
    token,
    (payload) => sign(payload, secretOf(ctx)),
    (decoded) => decoded,
  );
}

export type AccountTokenPurpose = "password_reset" | "email_verify" | "email_change_verify" | "email_change_cancel";
type SignedPurpose = AccountTokenPurpose | "reauth" | "guest_solo";

/** Single source of truth for account-token lifetimes, keyed by purpose:
 * `sealAccountToken` derives `exp` from it and `openAccountToken` verifies the
 * `exp` ceiling against it, so a minted token can never outlive the ceiling
 * its purpose is checked against. Signup email verification gets the 24h
 * window; the email-change flow keeps its 30-minute one under a purpose of
 * its own, so the two links are not even signature-compatible. */
export const ACCOUNT_TOKEN_TTL_MS: Record<AccountTokenPurpose, number> = {
  password_reset: PASSWORD_RESET_TTL_MINUTES * 60_000,
  email_verify: EMAIL_VERIFY_TTL_HOURS * 3_600_000,
  email_change_verify: EMAIL_CHANGE_TTL_MINUTES * 60_000,
  email_change_cancel: EMAIL_CHANGE_TTL_MINUTES * 60_000,
};

function purposeSecret(ctx: SecretCtx, purpose: SignedPurpose): Promise<string> {
  return sign(`socrates:${purpose}`, secretOf(ctx));
}

interface ReauthClaims {
  purpose: "reauth";
  uid: string;
  ver: number;
  exp: number;
}

export async function issueReauth(
  scope: CookieScope,
  sink: CookieSink,
  userId: string,
  version: number,
  expiresAt: number,
): Promise<void> {
  const claims: ReauthClaims = { purpose: "reauth", uid: userId, ver: version, exp: expiresAt };
  const payload = b64url(encoder.encode(JSON.stringify(claims)));
  const sig = await sign(payload, await purposeSecret(scope, "reauth"));
  const maxAge = Math.max(1, Math.ceil((expiresAt - Date.now()) / 1000));
  sink.set(REAUTH_COOKIE, `${payload}.${sig}`, {
    httpOnly: true,
    sameSite: "Lax",
    path: REAUTH_PATH,
    maxAge,
    secure: secureCookie(scope),
  });
}

export async function startReauth(
  scope: CookieScope,
  sink: CookieSink,
  userId: string,
  version: number,
): Promise<number> {
  const expiresAt = Date.now() + REAUTH_TTL_SECONDS * 1000;
  await issueReauth(scope, sink, userId, version, expiresAt);
  return expiresAt;
}

export function endReauth(sink: CookieSink): void {
  sink.delete(REAUTH_COOKIE, { path: REAUTH_PATH });
}

export async function readReauth(
  scope: SecretCtx,
  token: string | undefined,
): Promise<{ uid: string; ver: number; exp: number } | null> {
  return openToken(
    token,
    async (payload) => sign(payload, await purposeSecret(scope, "reauth")),
    (decoded) => {
      if (decoded.purpose !== "reauth" || typeof decoded.uid !== "string" || typeof decoded.ver !== "number") {
        return null;
      }
      if (typeof decoded.exp !== "number" || !notExpired(decoded.exp)) return null;
      return { uid: decoded.uid, ver: decoded.ver, exp: decoded.exp };
    },
  );
}

export async function requireReauth<E extends SessionCtxBase>(
  c: Context<E>,
): Promise<{ exp: number; version: number }> {
  const user = sessionUserOf(c);
  const version = sessionVersionOf(c);
  const claims = await readReauth(c, getCookie(c, REAUTH_COOKIE));
  if (!user || version === null || !claims || claims.uid !== user.id || claims.ver !== version) {
    fail(403, "reauth_required");
  }
  return { exp: claims.exp, version };
}

export function passwordResetBinding(passwordHash: string, email: string | null): string {
  return `${passwordHash}\n${email ?? ""}`;
}

export function emailVerifyBinding(email: string): string {
  return `email_verify\n${email}`;
}

export function emailChangeCancelBinding(currentEmail: string, newEmail: string): string {
  return `${currentEmail}\n${newEmail}`;
}

export async function sealAccountToken(
  ctx: SecretCtx,
  purpose: AccountTokenPurpose,
  uid: string,
  binding: string,
): Promise<string> {
  const claims: AccountTokenClaims = { purpose, uid, exp: Date.now() + ACCOUNT_TOKEN_TTL_MS[purpose] };
  const payload = b64url(encoder.encode(JSON.stringify(claims)));
  return `${payload}.${await sign(`${payload}.${binding}`, await purposeSecret(ctx, purpose))}`;
}

export interface AccountTokenClaims {
  purpose: AccountTokenPurpose;
  uid: string;
  exp: number;
}

/** Account ids are bounded-length opaque strings (fixture ids included), so a
 * longer `uid` claim cannot be minted by `sealAccountToken` and must not reach
 * the binding resolver's DB lookup. Deliberately NOT a strict `u_<hex>` shape:
 * fixture accounts use other forms and tokens are only ever minted from real
 * account rows. */
const MAX_UID_LENGTH = 64;

/** Canonical base64url only — exactly what `b64url` emits. Anything else fails
 * before the DB lookup instead of inside it. */
function isB64urlSegment(text: string): boolean {
  return /^[A-Za-z0-9_-]+$/.test(text);
}

/**
 * Verify-and-read: the returned claims are signature-verified against the
 * purpose key and the binding resolved from live account state, so no API
 * exists that reads claims without verification. The resolver returns the
 * binding together with the account row it was derived from; a null binding
 * (unknown account or unusable state) rejects the token.
 *
 * Everything decidable without account state — segment count, canonical
 * base64url, claim shape, exact purpose match, expiry, and the `exp` ceiling
 * (the purpose's own TTL, so a token cannot outlive the lifetime it was
 * sealed with) — is checked BEFORE the resolver runs, so `bindingOf` only
 * ever sees a syntactically valid uid. "Unknown account" and "bad signature" both return
 * plain null (callers render one shared 400 code), and the DB lookup result is
 * only ever consumed as verification material, so the residual timing
 * difference between the two rejections leaks nothing actionable.
 */
export async function openAccountToken<C>(
  ctx: SecretCtx,
  purpose: AccountTokenPurpose,
  token: string,
  bindingOf: (uid: string) => Promise<[binding: string | null, context: C]>,
): Promise<(AccountTokenClaims & { context: C }) | null> {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig || !isB64urlSegment(payload) || !isB64urlSegment(sig)) return null;
  const decoded = decodePayload(payload);
  if (!decoded || decoded.purpose !== purpose) return null;
  const { uid, exp } = decoded;
  if (typeof uid !== "string" || uid.length === 0 || uid.length > MAX_UID_LENGTH) return null;
  if (typeof exp !== "number" || !notExpired(exp) || exp > Date.now() + ACCOUNT_TOKEN_TTL_MS[purpose]) return null;
  const [binding, context] = await bindingOf(uid);
  if (binding === null) return null;
  const expected = await sign(`${payload}.${binding}`, await purposeSecret(ctx, purpose));
  if (!timingSafeEqual(expected, sig)) return null;
  return { purpose, uid, exp, context };
}

export async function issueSessionToken(ctx: SecretCtx, user: User, version: number): Promise<string> {
  const claims: TokenClaims = {
    uid: user.id,
    ver: version,
    exp: Date.now() + SESSION_DAYS * 864e5,
  };
  const payload = b64url(encoder.encode(JSON.stringify(claims)));
  const sig = await sign(payload, secretOf(ctx));
  return `${payload}.${sig}`;
}

async function tokenClaims(ctx: SecretCtx, token: string | undefined): Promise<TokenClaims | null> {
  return openToken(
    token,
    (payload) => sign(payload, secretOf(ctx)),
    (decoded) => {
      if (typeof decoded.uid !== "string" || typeof decoded.ver !== "number" || typeof decoded.exp !== "number") {
        return null;
      }
      if (!notExpired(decoded.exp)) return null;
      return { uid: decoded.uid, ver: decoded.ver, exp: decoded.exp };
    },
  );
}

export async function lookupSession(env: SessionEnv, token: string | undefined): Promise<SessionLookup> {
  const claims = await tokenClaims({ env }, token);
  if (!claims) return { kind: "missing" };
  const row = await one<UserRow>(
    env.DB,
    `SELECT id, name, email, email_verified_at, is_admin, disabled_at, session_version,
            EXISTS(SELECT 1 FROM user_identities WHERE user_id = users.id) AS has_identity
     FROM users WHERE id = $id`,
    { id: claims.uid },
  );
  if (!row) return { kind: "missing" };
  if (row.disabled_at !== null) return { kind: "disabled" };
  if (row.session_version !== claims.ver) return { kind: "stale" };
  return { kind: "ok", session: { user: toUser(row), version: row.session_version, expiresAt: claims.exp } };
}

export interface AccountState {
  disabled: boolean;
  version: number;
}

export async function accountState(db: Db, userId: string): Promise<AccountState | null> {
  const row = await one<{ disabled_at: string | null; session_version: number }>(
    db,
    "SELECT disabled_at, session_version FROM users WHERE id = $id",
    { id: userId },
  );
  return row ? { disabled: row.disabled_at !== null, version: row.session_version } : null;
}

/** The account state is a precondition for issuing any session: a missing row
 * is an internal error, never a silent fallback to version 0 (which would mint
 * a token no lookup can accept and hide the real fault). Every session issuer
 * MUST take its version from here or from a guarded read-modify-write, never
 * from a defaulted read. */
export async function requireAccountState(db: Db, userId: string): Promise<AccountState> {
  const state = await accountState(db, userId);
  if (!state) fail(500, "internal_error");
  return state;
}

export async function resumeSession(scope: CookieScope, sink: CookieSink, user: User, version: number): Promise<void> {
  const token = await issueSessionToken(scope, user, version);
  sink.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "Lax",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
    secure: secureCookie(scope),
  });
}

export async function startSession(db: Db, scope: CookieScope, sink: CookieSink, user: User): Promise<SessionStart> {
  const state = await accountState(db, user.id);
  if (!state) return { kind: "user_missing" };
  await resumeSession(scope, sink, user, state.version);
  return { kind: "started", version: state.version };
}

export function endSession(sink: CookieSink): void {
  sink.delete(SESSION_COOKIE, { path: "/" });
}

interface ParticipantClaims {
  aid: string;
  pid: string;
  exp: number;
}

export interface ParticipantIdentity {
  activityId: string;
  participantId: string;
}

export async function startParticipantSession(
  scope: CookieScope,
  sink: CookieSink,
  activityId: string,
  participantId: string,
): Promise<void> {
  const claims: ParticipantClaims = {
    aid: activityId,
    pid: participantId,
    exp: Date.now() + PARTICIPANT_DAYS * 864e5,
  };
  const payload = b64url(encoder.encode(JSON.stringify(claims)));
  const sig = await sign(payload, secretOf(scope));
  sink.set(PARTICIPANT_COOKIE, `${payload}.${sig}`, {
    httpOnly: true,
    sameSite: "Lax",
    path: "/",
    maxAge: PARTICIPANT_DAYS * 86400,
    secure: secureCookie(scope),
  });
}

export async function lookupParticipant(
  scope: { env: { AUTH_SECRET?: string } },
  token: string | undefined,
): Promise<ParticipantIdentity | null> {
  return openToken(
    token,
    (payload) => sign(payload, secretOf(scope)),
    (decoded) => {
      if (typeof decoded.aid !== "string" || typeof decoded.pid !== "string" || typeof decoded.exp !== "number") {
        return null;
      }
      if (!notExpired(decoded.exp)) return null;
      return { activityId: decoded.aid, participantId: decoded.pid };
    },
  );
}

interface GuestSoloClaims {
  purpose: "guest_solo";
  gid: string;
  tid: string;
  exp: number;
}

export interface GuestSoloIdentity {
  readonly guestId: string;
  readonly threadId: string;
  readonly expiresAt: number;
}

export async function issueGuestSoloToken(
  ctx: SecretCtx,
  guestId: string,
  threadId: string,
): Promise<{ token: string; expiresAt: number }> {
  const expiresAt = Date.now() + GUEST_SOLO_HOURS * 3_600_000;
  const claims: GuestSoloClaims = { purpose: "guest_solo", gid: guestId, tid: threadId, exp: expiresAt };
  const payload = b64url(encoder.encode(JSON.stringify(claims)));
  const sig = await sign(payload, await purposeSecret(ctx, "guest_solo"));
  return { token: `${payload}.${sig}`, expiresAt };
}

export async function startGuestSoloSession(
  scope: CookieScope,
  sink: CookieSink,
  guestId: string,
  threadId: string,
): Promise<GuestSoloIdentity> {
  const { token, expiresAt } = await issueGuestSoloToken(scope, guestId, threadId);
  sink.set(GUEST_SOLO_COOKIE, token, {
    httpOnly: true,
    sameSite: "Lax",
    path: "/",
    maxAge: GUEST_SOLO_HOURS * 3600,
    secure: secureCookie(scope),
  });
  return { guestId, threadId, expiresAt };
}

export async function lookupGuestSolo(
  scope: { env: { AUTH_SECRET?: string } },
  token: string | undefined,
): Promise<GuestSoloIdentity | null> {
  return openToken(
    token,
    async (payload) => sign(payload, await purposeSecret(scope, "guest_solo")),
    (decoded) => {
      if (
        decoded.purpose !== "guest_solo" ||
        typeof decoded.gid !== "string" ||
        !decoded.gid ||
        typeof decoded.tid !== "string" ||
        !decoded.tid ||
        typeof decoded.exp !== "number"
      ) {
        return null;
      }
      if (!notExpired(decoded.exp)) return null;
      return { guestId: decoded.gid, threadId: decoded.tid, expiresAt: decoded.exp };
    },
  );
}

export function endGuestSoloSession(sink: CookieSink): void {
  sink.delete(GUEST_SOLO_COOKIE, { path: "/" });
}

// OWASP recommends 600k PBKDF2-SHA256 iterations; Workers CPU limits make
// that cost prohibitive per login. 100k with per-user salt is the deliberate
// compromise — revisit if Workers CPU budgets change.
const PBKDF2_ITERATIONS = 100_000;
const MIN_PBKDF2_ITERATIONS = 100_000;

async function pbkdf2(password: string, salt: Uint8Array<ArrayBuffer>): Promise<string> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    key,
    256,
  );
  return b64url(new Uint8Array(bits));
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await pbkdf2(password, salt);
  return `pbkdf2$${PBKDF2_ITERATIONS}$${b64url(salt)}$${hash}`;
}

export const DUMMY_HASH = "pbkdf2$100000$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  if (!stored) return false;
  const [scheme, iterations, salt, hash] = stored.split("$");
  if (scheme !== "pbkdf2" || !iterations || !salt || !hash) return false;
  const count = Number(iterations);
  if (!Number.isInteger(count) || count < MIN_PBKDF2_ITERATIONS) return false;
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: fromB64url(salt), iterations: count, hash: "SHA-256" },
    key,
    256,
  );
  const computed = b64url(new Uint8Array(bits));
  return timingSafeEqual(computed, hash);
}
