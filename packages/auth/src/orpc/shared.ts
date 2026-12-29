import {
  AVATAR_IMAGE_VERSION_PATTERN,
  EMAIL_CHANGE_TTL_MINUTES,
  EMAIL_VERIFY_TTL_HOURS,
  PASSWORD_RESET_TTL_MINUTES,
  REAUTH_TTL_SECONDS,
  coerceAvatarOrNull,
  coerceLang,
  type Lang,
  type Profile,
  type User,
} from "@socrates/contract";
import type { UserProfileRow } from "@socrates/lib";
import { perIp, type RestContext } from "@socrates/contract/orpc";
import {
  REAUTH_COOKIE,
  batch,
  cookieValue,
  emailVerifyBinding,
  fail,
  headersCookieSink,
  issueReauth,
  newId,
  nowIso,
  one,
  openPayload,
  readReauth,
  requireAccountState,
  requireReauthOf,
  resumeSession,
  run,
  sealAccountToken,
  sealPayload,
  secureCookie,
  sendEmailVerificationEmail,
  startSession,
  toUser,
  uniqueViolationColumns,
  type CookieScope,
  type CookieSink,
} from "@socrates/lib";
import { enforceRestRateLimit } from "@socrates/lib/http";
import { CLEAR_PENDING_EMAIL, identityPresence, unbindDecision } from "../identity-state";
import {
  OAuthError,
  facebookAuthorizeUrl,
  facebookProfile,
  googleAuthorizeUrl,
  googleProfile,
  isOAuthProvider,
  randomToken,
  readOAuthPending,
  type FacebookConfig,
  type GoogleConfig,
  type OAuthPending,
  type OAuthProfile,
  type OAuthProvider,
} from "../oauth";
import type { AuthPorts } from "./ports";

const OAUTH_COOKIE = "socrates_oauth";
const OAUTH_COOKIE_PATH = "/api/auth/oauth";
const OAUTH_TTL_SECONDS = 600;
const OAUTH_SUCCESS_PATH = "/home";
export const LOGIN_FAIL_SCOPE = "login-fail";
export const LOGIN_FAIL_LIMIT = 10;
export const LOGIN_FAIL_WINDOW_MS = 15 * 60_000;
export const FORGOT_EMAIL_SCOPE = "password-forgot-email";
export const FORGOT_EMAIL_COOLDOWN_MS = 5 * 60_000;

export function profileOf(row: UserProfileRow): Profile {
  return {
    name: row.name,
    email: row.email,
    lang: coerceLang(row.lang),
    avatar: coerceAvatarOrNull(row.avatar),
  };
}

export const AVATAR_MAX_BYTES = 64 * 1024;
export const AVATAR_CACHE_CONTROL = "private, max-age=31536000, immutable";

export const avatarKeyOf = (userId: string, version: string) => `avatars/${userId}/${version}.jpg`;

export function isJpeg(bytes: Uint8Array): boolean {
  return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

export async function avatarVersionOf(bytes: Uint8Array): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return [...digest.slice(0, 8)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function previousImageKey(userId: string, token: string | null): string | null {
  if (!token?.startsWith("image:")) return null;
  return avatarKeyOf(userId, token.slice("image:".length));
}

export function pendingEmailOf(
  row: { pending_email: string | null; pending_email_at: string | null },
  now = Date.now(),
): string | null {
  if (row.pending_email === null || row.pending_email_at === null) return null;
  const at = Date.parse(row.pending_email_at);
  return Number.isFinite(at) && at > now - EMAIL_CHANGE_TTL_MINUTES * 60_000 ? row.pending_email : null;
}

export function pendingEmailCutoff(now = Date.now()): string {
  return new Date(now - EMAIL_CHANGE_TTL_MINUTES * 60_000).toISOString();
}

export async function emailOwnedByAnother(db: AuthPorts["db"], email: string, userId: string): Promise<boolean> {
  const row = await one<{ id: string }>(db, "SELECT id FROM users WHERE email = $email AND id IS NOT $id", {
    email,
    id: userId,
  });
  return row !== null;
}

export function publicBaseOf(ports: AuthPorts, context: RestContext): string {
  return ports.publicBaseUrl?.replace(/\/$/, "") || new URL(context.url).origin;
}

export { AVATAR_IMAGE_VERSION_PATTERN as AVATAR_VERSION_PATTERN, EMAIL_CHANGE_TTL_MINUTES, PASSWORD_RESET_TTL_MINUTES };
export type { EmailClaimRow };
export { cookieValue, readReauth };

export function isStaleUnverified(row: { email_verified_at: string | null; created_at: string }): boolean {
  if (row.email_verified_at !== null) return false;
  const created = Date.parse(row.created_at);
  return Number.isFinite(created) && created <= Date.now() - EMAIL_VERIFY_TTL_HOURS * 3_600_000;
}

interface EmailClaimRow {
  id: string;
  email_verified_at: string | null;
  created_at: string;
}

export async function releaseStaleLinkedEmail(db: AuthPorts["db"], email: string, exceptId = ""): Promise<void> {
  await run(
    db,
    `UPDATE users SET email = NULL, password_hash = NULL
     WHERE email = $email AND id IS NOT $except AND email_verified_at IS NULL AND created_at <= $cutoff
       AND EXISTS (SELECT 1 FROM user_identities WHERE user_id = users.id)`,
    { email, except: exceptId, cutoff: new Date(Date.now() - EMAIL_VERIFY_TTL_HOURS * 3_600_000).toISOString() },
  );
}

export async function takeoverStaleUnverified(
  db: AuthPorts["db"],
  email: string,
  next: { name: string; hash: string; lang: Lang },
): Promise<string | null> {
  const row = await one<EmailClaimRow>(db, "SELECT id, email_verified_at, created_at FROM users WHERE email = $email", {
    email,
  });
  if (!row || !isStaleUnverified(row)) return null;
  const result = await run(
    db,
    `UPDATE users SET name = $name, password_hash = $hash, lang = $lang, created_at = $at, ${CLEAR_PENDING_EMAIL},
         session_version = session_version + 1
     WHERE id = $id AND email_verified_at IS NULL
       AND NOT EXISTS (SELECT 1 FROM user_identities WHERE user_id = users.id)`,
    { id: row.id, name: next.name, hash: next.hash, lang: next.lang, at: nowIso() },
  );
  return result.meta.changes ? row.id : null;
}

interface VerifyAccount {
  id: string;
  email: string;
  lang: unknown;
}

function sendVerificationMail(ports: AuthPorts, context: RestContext, account: VerifyAccount): Promise<void> {
  return sealAccountToken({ env: ports.llm }, "email_verify", account.id, emailVerifyBinding(account.email)).then(
    (token) =>
      sendEmailVerificationEmail(ports.llm, {
        to: account.email,
        lang: coerceLang(account.lang),
        link: `${publicBaseOf(ports, context)}/verify-email#token=${token}`,
        hours: EMAIL_VERIFY_TTL_HOURS,
      }),
  );
}

export function queueVerificationMail(ports: AuthPorts, context: RestContext, account: VerifyAccount): void {
  context.waitUntil?.(
    sendVerificationMail(ports, context, account).catch((error: unknown) => {
      console.warn("[auth] email verification mail failed:", error instanceof Error ? error.message : typeof error);
    }),
  );
}

export function safeReturnTo(value: string | undefined): string {
  if (!value?.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/settings";
  return value;
}

export function returnToUrl(returnTo: string, params: Record<string, string>): string {
  const url = new URL(returnTo, "https://socrates.invalid");
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  return `${url.pathname}${url.search}${url.hash}`;
}

export function cookieScopeOf(ports: AuthPorts, context: RestContext): CookieScope {
  return { env: { AUTH_SECRET: ports.authSecret, ENVIRONMENT: ports.environment }, req: { url: context.url } };
}

export function sinkOf(context: RestContext): CookieSink {
  return headersCookieSink(context.resHeaders);
}

export function principalUserOf(context: RestContext): User | null {
  return context.principal.kind === "ok" ? context.principal.user : null;
}

export function principalVersionOf(context: RestContext): number | null {
  return context.principal.kind === "ok" ? context.principal.version : null;
}

export function requireReauthIn(context: RestContext, ports: AuthPorts): Promise<{ exp: number; version: number }> {
  return requireReauthOf(
    principalUserOf(context),
    principalVersionOf(context),
    { env: { AUTH_SECRET: ports.authSecret } },
    cookieValue(context.cookieHeader, REAUTH_COOKIE),
  );
}

type OAuthPendingDraft = Omit<OAuthPending, "state" | "verifier" | "nonce" | "exp">;

export async function beginOAuth(
  ports: AuthPorts,
  context: RestContext,
  provider: OAuthProvider,
  draft: OAuthPendingDraft,
): Promise<string | null> {
  const runtime = providerRuntime(ports, context, provider);
  if (!runtime) return null;
  const pending: OAuthPending = {
    ...draft,
    provider,
    state: randomToken(),
    verifier: randomToken(48),
    nonce: randomToken(),
    exp: Date.now() + OAUTH_TTL_SECONDS * 1000,
  };
  const scope = cookieScopeOf(ports, context);
  sinkOf(context).set(OAUTH_COOKIE, await sealPayload({ env: ports.llm }, pending), {
    httpOnly: true,
    sameSite: "Lax",
    path: OAUTH_COOKIE_PATH,
    maxAge: OAUTH_TTL_SECONDS,
    secure: secureCookie(scope),
  });
  return runtime.authorizeUrl(pending);
}

export async function failUnbind(db: AuthPorts["db"], userId: string, method: "email" | OAuthProvider): Promise<never> {
  const row = await one<Parameters<typeof unbindDecision>[0]>(
    db,
    `SELECT email, password_hash, email_verified_at,
            (SELECT COUNT(*) FROM user_identities WHERE user_id = users.id) AS oauth_identities
     FROM users WHERE id = $id`,
    { id: userId },
  );
  const providerBound = method === "email" ? false : await identityPresence(db, userId, method);
  const decision = row ? unbindDecision(row, method, providerBound) : { kind: "identity_not_found" as const };
  if (decision.kind === "allowed") fail(409, "conflict");
  fail(decision.kind === "identity_not_found" ? 404 : 409, decision.kind);
}

export async function resumeSessionWithReauth(
  ports: AuthPorts,
  context: RestContext,
  user: User,
  expiresAt: number,
): Promise<void> {
  const state = await requireAccountState(ports.db, user.id);
  const scope = cookieScopeOf(ports, context);
  const sink = sinkOf(context);
  await resumeSession(scope, sink, user, state.version);
  await issueReauth(scope, sink, user.id, state.version, expiresAt);
}

export function oauthFailureRedirect(code: string, returnTo?: string): Response {
  return redirect(returnTo === undefined ? `/login?error=${code}` : returnToUrl(returnTo, { error: code }));
}

export function redirect(location: string): Response {
  return new Response(null, { status: 302, headers: { Location: location } });
}

interface ProviderRuntime {
  authorizeUrl: (pending: OAuthPending) => Promise<string>;
  profile: (code: string, pending: OAuthPending) => Promise<OAuthProfile>;
}

function providerRuntime(ports: AuthPorts, context: RestContext, provider: OAuthProvider): ProviderRuntime | null {
  const base = publicBaseOf(ports, context);
  if (provider === "google") {
    const clientId = ports.llm.GOOGLE_CLIENT_ID;
    const clientSecret = ports.llm.GOOGLE_CLIENT_SECRET;
    if (!clientId || !clientSecret) return null;
    const config: GoogleConfig = { clientId, clientSecret, redirectUri: `${base}/api/auth/oauth/google/callback` };
    return {
      authorizeUrl: (pending) => googleAuthorizeUrl(config, pending),
      profile: (code, pending) => googleProfile(config, code, pending),
    };
  }
  const appId = ports.llm.FACEBOOK_APP_ID;
  const appSecret = ports.llm.FACEBOOK_APP_SECRET;
  if (!appId || !appSecret) return null;
  const config: FacebookConfig = { appId, appSecret, redirectUri: `${base}/api/auth/oauth/facebook/callback` };
  return {
    authorizeUrl: (pending) => Promise.resolve(facebookAuthorizeUrl(config, pending)),
    profile: (code) => facebookProfile(config, code),
  };
}

const OAUTH_LIMIT = perIp("oauth", 30);

export async function oauthStartRedirect(ports: AuthPorts, context: RestContext, provider: string): Promise<Response> {
  await enforceRestRateLimit(ports.rateLimiter, context.principal, context.connectingIp, OAUTH_LIMIT);
  if (!isOAuthProvider(provider)) fail(404, "not_found");
  const url = await beginOAuth(ports, context, provider, { provider, intent: "login" });
  if (!url) return oauthFailureRedirect("oauth_unavailable");
  return redirect(url);
}

export async function oauthCallbackResponse(
  ports: AuthPorts,
  context: RestContext,
  provider: string,
  query: URLSearchParams,
): Promise<Response> {
  await enforceRestRateLimit(ports.rateLimiter, context.principal, context.connectingIp, OAUTH_LIMIT);
  if (!isOAuthProvider(provider)) fail(404, "not_found");
  const pending = readOAuthPending(
    await openPayload({ env: ports.llm }, cookieValue(context.cookieHeader, OAUTH_COOKIE)),
  );
  const scope = cookieScopeOf(ports, context);
  sinkOf(context).delete(OAUTH_COOKIE, { path: OAUTH_COOKIE_PATH, secure: secureCookie(scope) });
  const returnTo = pending && pending.intent !== "login" ? safeReturnTo(pending.returnTo) : undefined;
  const failed = (code: string) => oauthFailureRedirect(code, returnTo);
  const state = query.get("state");
  const code = query.get("code");
  if (!pending || pending.provider !== provider || pending.exp < Date.now() || !state || state !== pending.state) {
    return failed("oauth_state_invalid");
  }
  if (query.get("error") || !code) return failed("oauth_failed");
  const runtime = providerRuntime(ports, context, provider);
  if (!runtime) return failed("oauth_unavailable");
  let profile: OAuthProfile;
  try {
    profile = await runtime.profile(code, pending);
  } catch (error) {
    if (error instanceof OAuthError) return failed(error.code);
    throw error;
  }
  if (pending.intent === "login") {
    const resolved = await userForIdentity(ports, context, provider, profile);
    if (!resolved) return failed("account_disabled");
    const classroomId = resolved.created ? await ports.enrollDefaultClassroom(ports.db, resolved.user, nowIso()) : null;
    if (classroomId) await ports.publishClassroom(classroomId, "members");
    if ((await startSession(ports.db, scope, sinkOf(context), resolved.user)).kind === "user_missing") {
      return failed("oauth_failed");
    }
    return redirect(classroomId ? `/classrooms/${classroomId}` : OAUTH_SUCCESS_PATH);
  }
  const sessionUser = principalUserOf(context);
  const version = principalVersionOf(context);
  if (!sessionUser || version === null || sessionUser.id !== pending.uid || version !== pending.ver) {
    return failed("reauth_identity_mismatch");
  }
  const bound = await one<{ user_id: string }>(
    ports.db,
    "SELECT user_id FROM user_identities WHERE provider = $provider AND provider_user_id = $subject",
    { provider, subject: profile.subject },
  );
  if (pending.intent === "reauth") {
    if (bound?.user_id !== sessionUser.id) return failed("reauth_identity_mismatch");
    await issueReauth(scope, sinkOf(context), sessionUser.id, version, Date.now() + REAUTH_TTL_SECONDS * 1000);
    return redirect(returnToUrl(safeReturnTo(returnTo), { reauth: "ok" }));
  }
  if (bound && bound.user_id !== sessionUser.id) return failed("identity_taken");
  if (!bound) {
    const inserted = await run(
      ports.db,
      `INSERT INTO user_identities (provider, provider_user_id, user_id, email, created_at)
       SELECT $provider, $subject, $uid, $email, $at
       WHERE NOT EXISTS (SELECT 1 FROM user_identities WHERE user_id = $uid AND provider = $provider)`,
      { provider, subject: profile.subject, uid: sessionUser.id, email: profile.email, at: nowIso() },
    ).catch((error: unknown) => {
      if (uniqueViolationColumns(error).some(([table]) => table === "user_identities")) return null;
      throw error;
    });
    if (inserted === null) return failed("identity_taken");
    if (!inserted.meta.changes) return failed("provider_already_linked");
  }
  await run(
    ports.db,
    "UPDATE users SET is_anonymous = 0, anonymous_expires_at = NULL WHERE id = $uid AND is_anonymous = 1",
    { uid: sessionUser.id },
  );
  return redirect(returnToUrl(safeReturnTo(returnTo), { linked: provider }));
}

async function userForIdentity(
  ports: AuthPorts,
  context: RestContext,
  provider: OAuthProvider,
  profile: OAuthProfile,
): Promise<{ user: User; created: boolean } | null> {
  const findSql =
    "SELECT u.id, u.name, u.email, u.email_verified_at, u.is_admin, u.disabled_at, u.is_anonymous FROM user_identities i JOIN users u ON u.id = i.user_id WHERE i.provider = $provider AND i.provider_user_id = $subject";
  const key = { provider, subject: profile.subject };
  const existing = await one<OAuthUserRow>(ports.db, findSql, key);
  if (existing) {
    if (existing.disabled_at !== null) return null;
    return { user: toUser({ ...existing, has_identity: 1 }), created: false };
  }
  const id = newId("u_");
  const at = nowIso();
  try {
    await batch(ports.db, [
      {
        sql: "INSERT INTO users (id, name, lang, created_at) VALUES ($id, $name, $lang, $at)",
        params: { id, name: profile.name, lang: context.lang, at },
      },
      {
        sql: "INSERT INTO user_identities (provider, provider_user_id, user_id, email, created_at) VALUES ($provider, $subject, $id, $email, $at)",
        params: { ...key, id, email: profile.email, at },
      },
    ]);
  } catch (error) {
    if (!uniqueViolationColumns(error).some(([table]) => table === "user_identities")) throw error;
    const raced = await one<OAuthUserRow>(ports.db, findSql, key);
    if (!raced || raced.disabled_at !== null) return null;
    return { user: toUser({ ...raced, has_identity: 1 }), created: false };
  }
  return { user: { id, name: profile.name, isAdmin: false, emailVerified: true, isAnonymous: false }, created: true };
}

interface OAuthUserRow {
  id: string;
  name: string;
  email: string | null;
  email_verified_at: string | null;
  is_admin: number;
  disabled_at: string | null;
  is_anonymous: number;
}

export async function startReauthIn(
  ports: AuthPorts,
  context: RestContext,
  userId: string,
  version: number,
): Promise<number> {
  const expiresAt = Date.now() + REAUTH_TTL_SECONDS * 1000;
  await issueReauth(cookieScopeOf(ports, context), sinkOf(context), userId, version, expiresAt);
  return expiresAt;
}
