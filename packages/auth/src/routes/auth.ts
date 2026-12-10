import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import {
  AVATAR_IMAGE_VERSION_PATTERN,
  EMAIL_CHANGE_TTL_MINUTES,
  EMAIL_VERIFY_TTL_HOURS,
  PASSWORD_RESET_TTL_MINUTES,
  AvatarTokenSchema,
  BindEmailInputSchema,
  EmailChangeCancelInputSchema,
  EmailChangeInputSchema,
  EmailVerifyInputSchema,
  LoginInputSchema,
  IdentitySummarySchema,
  OAuthStartInputSchema,
  PasswordChangeInputSchema,
  PasswordForgotInputSchema,
  PasswordResetInputSchema,
  PreferencesPatchSchema,
  ProfileUpdateInputSchema,
  ReauthPasswordInputSchema,
  RegisterInputSchema,
  SignupInputSchema,
  sanitizePreferences,
  type BindEmailResult,
  type ErrorCode,
  type Lang,
  type OAuthStartResult,
  type Profile,
  type ReauthResult,
  type User,
  ApiError,
} from "@socrates/contract";
import {
  all,
  batch,
  one,
  run,
  DUMMY_HASH,
  contextCookieSink,
  emailVerifyBinding,
  emailChangeCancelBinding,
  endReauth,
  endSession,
  hashPassword,
  issueReauth,
  openAccountToken,
  openPayload,
  passwordResetBinding,
  readReauth,
  requireReauth,
  requireAccountState,
  resumeSession,
  sealAccountToken,
  sealPayload,
  secureCookie,
  sendEmailChangeNoticeEmail,
  sendEmailChangeVerifyEmail,
  sendEmailVerificationEmail,
  sendPasswordResetEmail,
  startReauth,
  startSession,
  toUser,
  verifyPassword,
  type Db,
} from "@socrates/lib";
import {
  allowIdentifier,
  clearIdentifierLimit,
  enforceIpLimit,
  enforceUserLimit,
  fail,
  failLimited,
  langOf,
  newId,
  nowIso,
  rateLimit,
  REAUTH_COOKIE,
  requireUser,
  sessionUserOf,
  sessionVersionOf,
  validateJson,
  uniqueViolationColumns,
} from "@socrates/lib";
import {
  HAS_EMAIL_LOGIN_METHOD,
  LACKS_EMAIL_LOGIN_METHOD,
  OAUTH_UNBIND_ALLOWED,
  type MethodSetRow,
  emailMethodOf,
  identityPresence,
  unbindDecision,
} from "../identity-state";
import type { AppEnv, Ctx } from "../env";
import type { Context } from "hono";
import type { ClassroomEventResource } from "@socrates/contract";

type PublishEnv = {
  DB: D1Database;
  ClassroomEvents?: {
    getByName(name: string): { publish(resource: string, removedUserId?: string): Promise<void> };
  };
};

type ParticipantDb = D1Database;

/** Structural slice the composition root fans out to close live sockets.
 * Optional: the auth env slice itself carries no DO bindings — the port is
 * implemented against the composition root's full Env. */
export interface SessionRevocationEnv {
  DB: D1Database;
  Chat?: { getByName(name: string): { disconnectMember(userId: string): Promise<void> } };
  SoloChat?: { getByName(name: string): { disconnectMember(userId: string): Promise<void> } };
  ClassroomEvents?: { getByName(name: string): { disconnectUser(userId: string): Promise<void> } };
}

export interface IdentityPorts {
  publishClassroom(
    env: PublishEnv,
    classroomId: string,
    resource: ClassroomEventResource,
    removedUserId?: string,
  ): Promise<void>;
  revokeUserSessions(env: SessionRevocationEnv, userId: string): Promise<void>;
  ensureParticipant(
    db: ParticipantDb,
    activityId: string,
    participant: { id: string; name: string },
    now: string,
  ): Promise<unknown>;
}

import {
  OAuthError,
  facebookAuthorizeUrl,
  facebookProfile,
  googleAuthorizeUrl,
  googleProfile,
  isOAuthProvider,
  oauthProviders,
  randomToken,
  type FacebookConfig,
  type GoogleConfig,
  type OAuthPending,
  type OAuthProfile,
  type OAuthProvider,
  readOAuthPending,
} from "../oauth";

const OAUTH_COOKIE = "socrates_oauth";
const OAUTH_COOKIE_PATH = "/api/auth/oauth";
const OAUTH_TTL_SECONDS = 600;
const OAUTH_SUCCESS_PATH = "/home";
const LOGIN_FAIL_SCOPE = "login-fail";
const LOGIN_FAIL_LIMIT = 10;
const LOGIN_FAIL_WINDOW_MS = 15 * 60_000;
const FORGOT_EMAIL_SCOPE = "password-forgot-email";
const FORGOT_EMAIL_COOLDOWN_MS = 5 * 60_000;

interface ResetAccountRow {
  id: string;
  email: string | null;
  password_hash: string | null;
  lang: Lang;
  disabled_at: string | null;
}

interface UserRow {
  id: string;
  name: string;
  email: string | null;
  email_verified_at: string | null;
  password_hash: string | null;
  is_admin: number;
  disabled_at: string | null;
  has_identity: number;
}

interface VerifyAccount {
  id: string;
  email: string;
  lang: Lang;
}

interface ProfileRow {
  name: string;
  email: string | null;
  lang: Lang;
  avatar: string | null;
}

function profileOf(row: ProfileRow): Profile {
  return {
    name: row.name,
    email: row.email,
    lang: row.lang,
    avatar: AvatarTokenSchema.safeParse(row.avatar).success ? row.avatar : null,
  };
}

const AVATAR_MAX_BYTES = 64 * 1024;
const AVATAR_CACHE_CONTROL = "private, max-age=31536000, immutable";

const avatarKey = (userId: string, version: string) => `avatars/${userId}/${version}.jpg`;

function isJpeg(bytes: Uint8Array): boolean {
  return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

async function avatarVersionOf(bytes: Uint8Array): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return [...digest.slice(0, 8)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function previousImageKey(userId: string, token: string | null): string | null {
  if (!token?.startsWith("image:")) return null;
  return avatarKey(userId, token.slice("image:".length));
}

/** Single cutoff judgment for the `pending_email` claim window: a pending
 * address older than `EMAIL_CHANGE_TTL_MINUTES` is released (signup may claim
 * it) and MUST be treated as absent everywhere it surfaces — identity
 * overview, claim checks, and the promote UPDATE guard. */
function pendingEmailOf(
  row: { pending_email: string | null; pending_email_at: string | null },
  now = Date.now(),
): string | null {
  if (row.pending_email === null || row.pending_email_at === null) return null;
  const at = Date.parse(row.pending_email_at);
  return Number.isFinite(at) && at > now - EMAIL_CHANGE_TTL_MINUTES * 60_000 ? row.pending_email : null;
}

function pendingEmailCutoff(now = Date.now()): string {
  return new Date(now - EMAIL_CHANGE_TTL_MINUTES * 60_000).toISOString();
}

async function emailPendingClaimed(db: Db, email: string, excludeId = ""): Promise<boolean> {
  const row = await one<{ id: string }>(
    db,
    "SELECT id FROM users WHERE pending_email = $email AND pending_email_at > $cutoff AND id != $id",
    { email, cutoff: pendingEmailCutoff(), id: excludeId },
  );
  return row !== null;
}

function publicBase(c: Ctx): string {
  return c.env.PUBLIC_BASE_URL?.replace(/\/$/, "") || new URL(c.req.url).origin;
}

/** An unverified account older than the verification TTL never proved email
 * ownership, so the address is free to claim: re-registering overwrites the
 * credentials (and bumps session_version, killing the old sessions). */
function isStaleUnverified(row: { email_verified_at: string | null; created_at: string }): boolean {
  if (row.email_verified_at !== null) return false;
  const created = Date.parse(row.created_at);
  return Number.isFinite(created) && created <= Date.now() - EMAIL_VERIFY_TTL_HOURS * 3_600_000;
}

interface EmailClaimRow {
  id: string;
  email_verified_at: string | null;
  created_at: string;
}

async function takeoverStaleUnverified(
  db: Ctx["env"]["DB"],
  email: string,
  next: { name: string; hash: string; lang: Lang },
): Promise<string | null> {
  const row = await one<EmailClaimRow>(db, "SELECT id, email_verified_at, created_at FROM users WHERE email = $email", {
    email,
  });
  if (!row || !isStaleUnverified(row)) return null;
  const result = await run(
    db,
    `UPDATE users SET name = $name, password_hash = $hash, lang = $lang, created_at = $at, session_version = session_version + 1
     WHERE id = $id AND email_verified_at IS NULL`,
    { id: row.id, name: next.name, hash: next.hash, lang: next.lang, at: nowIso() },
  );
  return result.meta.changes ? row.id : null;
}

async function sendVerificationMail(c: Context<AppEnv>, account: VerifyAccount): Promise<void> {
  const token = await sealAccountToken({ env: c.env }, "email_verify", account.id, emailVerifyBinding(account.email));
  await sendEmailVerificationEmail(c.env, {
    to: account.email,
    lang: account.lang,
    link: `${publicBase(c)}/verify-email#token=${token}`,
    hours: EMAIL_VERIFY_TTL_HOURS,
  });
}

function queueVerificationMail(c: Ctx, account: VerifyAccount): void {
  c.executionCtx.waitUntil(
    sendVerificationMail(c, account).catch((error: unknown) => {
      console.warn("[auth] email verification mail failed:", error instanceof Error ? error.message : typeof error);
    }),
  );
}

const DEFAULT_RETURN_TO = "/settings";

function safeReturnTo(value: string | undefined): string {
  if (!value?.startsWith("/") || value.startsWith("//") || value.includes("\\")) return DEFAULT_RETURN_TO;
  return value;
}

function returnToUrl(returnTo: string, params: Record<string, string>): string {
  const url = new URL(returnTo, "https://socrates.invalid");
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  return `${url.pathname}${url.search}${url.hash}`;
}

type OAuthPendingDraft = Omit<OAuthPending, "state" | "verifier" | "nonce" | "exp">;

async function beginOAuth(c: Ctx, provider: OAuthProvider, draft: OAuthPendingDraft): Promise<string | null> {
  const runtime = providerRuntime(c, provider);
  if (!runtime) return null;
  const pending: OAuthPending = {
    ...draft,
    provider,
    state: randomToken(),
    verifier: randomToken(48),
    nonce: randomToken(),
    exp: Date.now() + OAUTH_TTL_SECONDS * 1000,
  };
  setCookie(c, OAUTH_COOKIE, await sealPayload({ env: c.env }, pending), {
    httpOnly: true,
    secure: secureCookie(c),
    sameSite: "Lax",
    path: OAUTH_COOKIE_PATH,
    maxAge: OAUTH_TTL_SECONDS,
  });
  return runtime.authorizeUrl(pending);
}

async function failUnbind(db: ParticipantDb, userId: string, method: "email" | OAuthProvider): Promise<never> {
  const row = await one<MethodSetRow>(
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

/** Unbind must rotate the session to the bumped version before reissuing the
 * reauth window against that same version; this helper is the only way the
 * pair is issued, and the version always comes from the persisted account
 * row (requireAccountState), never a defaulted read. */
async function resumeSessionWithReauth(c: Ctx, user: User, expiresAt: number): Promise<void> {
  const state = await requireAccountState(c.env.DB, user.id);
  await resumeSession(c, contextCookieSink(c), user, state.version);
  await issueReauth(c, contextCookieSink(c), user.id, state.version, expiresAt);
}

export function authRoutes(ports: IdentityPorts) {
  return new Hono<AppEnv>()
    .get("/auth/providers", (c) => {
      c.header("Cache-Control", "public, max-age=300");
      return c.json({ providers: oauthProviders(c.env) });
    })
    .get("/me", (c) => c.json(sessionUserOf(c)))
    .get("/me/profile", async (c) => {
      const user = requireUser(c);
      const row = await one<ProfileRow>(c.env.DB, "SELECT name, email, lang, avatar FROM users WHERE id = $id", {
        id: user.id,
      });
      if (!row) fail(404, "not_found");
      return c.json(profileOf(row));
    })
    .get("/me/preferences", async (c) => {
      const user = requireUser(c);
      const row = await one<{ preferences: string | null }>(c.env.DB, "SELECT preferences FROM users WHERE id = $id", {
        id: user.id,
      });
      if (!row) fail(404, "not_found");
      let stored: unknown = {};
      if (row.preferences) {
        try {
          stored = JSON.parse(row.preferences);
        } catch {
          stored = {};
        }
      }
      const { preferences, dirty } = sanitizePreferences(stored);
      if (
        dirty &&
        (
          await run(c.env.DB, "UPDATE users SET preferences = $p WHERE id = $id AND preferences = $raw", {
            id: user.id,
            p: JSON.stringify(preferences),
            raw: row.preferences ?? "",
          })
        ).meta.changes === 1
      ) {
        await run(c.env.DB, "UPDATE users SET preferences_updated_at = $now WHERE id = $id", {
          id: user.id,
          now: nowIso(),
        });
      }
      return c.json(preferences);
    })
    .patch(
      "/me/preferences",
      enforceUserLimit("preferences-update", 15),
      validateJson(PreferencesPatchSchema),
      async (c) => {
        const user = requireUser(c);
        const patch = c.req.valid("json");
        const { preferences: canonical } = sanitizePreferences(patch);
        const updated = await one<{ preferences: string | null }>(
          c.env.DB,
          `UPDATE users
         SET preferences = json_patch(CASE
           WHEN json_valid(preferences) AND json_type(preferences) = 'object'
           THEN preferences
           ELSE '{}'
         END, $patch),
             preferences_updated_at = $now
         WHERE id = $id
         RETURNING preferences`,
          { id: user.id, patch: JSON.stringify(canonical), now: nowIso() },
        );
        if (!updated) fail(404, "not_found");
        let stored: unknown = {};
        if (updated.preferences) {
          try {
            stored = JSON.parse(updated.preferences);
          } catch {
            stored = {};
          }
        }
        const { preferences, dirty } = sanitizePreferences(stored);
        if (
          dirty &&
          (
            await run(c.env.DB, "UPDATE users SET preferences = $p WHERE id = $id AND preferences = $raw", {
              id: user.id,
              p: JSON.stringify(preferences),
              raw: updated.preferences ?? "",
            })
          ).meta.changes === 1
        ) {
          await run(c.env.DB, "UPDATE users SET preferences_updated_at = $now WHERE id = $id", {
            id: user.id,
            now: nowIso(),
          });
        }
        return c.json(preferences);
      },
    )
    .patch("/me", rateLimit("profile-update", 30), validateJson(ProfileUpdateInputSchema), async (c) => {
      const user = requireUser(c);
      const input = c.req.valid("json");
      const sets: string[] = [];
      const params: Record<string, unknown> = { id: user.id };
      if (input.name !== undefined) {
        sets.push("name = $name");
        params.name = input.name;
      }
      if (input.lang !== undefined) {
        sets.push("lang = $lang");
        params.lang = input.lang;
      }
      if (input.avatar !== undefined) {
        sets.push("avatar = $avatar");
        params.avatar = input.avatar;
      }
      await run(c.env.DB, `UPDATE users SET ${sets.join(", ")} WHERE id = $id`, params);
      const row = await one<ProfileRow>(c.env.DB, "SELECT name, email, lang, avatar FROM users WHERE id = $id", {
        id: user.id,
      });
      if (!row) fail(404, "not_found");
      return c.json(profileOf(row));
    })
    .post("/me/avatar", rateLimit("avatar-upload", 20), async (c) => {
      const user = requireUser(c);
      const bytes = new Uint8Array(await c.req.arrayBuffer());
      if (bytes.length === 0 || bytes.length > AVATAR_MAX_BYTES || !isJpeg(bytes)) fail(422, "validation");
      const version = await avatarVersionOf(bytes);
      const key = avatarKey(user.id, version);
      if (!(await c.env.AVATARS.head(key))) {
        await c.env.AVATARS.put(key, bytes, {
          httpMetadata: { contentType: "image/jpeg", cacheControl: AVATAR_CACHE_CONTROL },
        });
      }
      const row = await one<ProfileRow>(c.env.DB, "SELECT name, email, lang, avatar FROM users WHERE id = $id", {
        id: user.id,
      });
      if (!row) fail(404, "not_found");
      const previous = previousImageKey(user.id, row.avatar);
      await run(c.env.DB, "UPDATE users SET avatar = $avatar WHERE id = $id", {
        id: user.id,
        avatar: `image:${version}`,
      });
      if (previous && previous !== key) await c.env.AVATARS.delete(previous);
      return c.json(profileOf({ ...row, avatar: `image:${version}` }));
    })
    .delete("/me/avatar", rateLimit("avatar-remove", 20), async (c) => {
      const user = requireUser(c);
      const row = await one<{ avatar: string | null }>(c.env.DB, "SELECT avatar FROM users WHERE id = $id", {
        id: user.id,
      });
      const previous = previousImageKey(user.id, row?.avatar ?? null);
      await run(c.env.DB, "UPDATE users SET avatar = NULL WHERE id = $id", { id: user.id });
      if (previous) await c.env.AVATARS.delete(previous);
      return c.body(null, 204);
    })
    .get("/avatars/:userId/:version", async (c) => {
      requireUser(c);
      const version = c.req.param("version");
      if (!new RegExp(`^${AVATAR_IMAGE_VERSION_PATTERN}$`).test(version)) fail(404, "not_found");
      const object = await c.env.AVATARS.get(avatarKey(c.req.param("userId"), version));
      if (!object) fail(404, "not_found");
      return new Response(object.body, {
        headers: {
          "Content-Type": "image/jpeg",
          "Cache-Control": AVATAR_CACHE_CONTROL,
          ETag: object.httpEtag,
        },
      });
    })
    .post("/me/password", rateLimit("password-change", 5), validateJson(PasswordChangeInputSchema), async (c) => {
      const user = requireUser(c);
      const input = c.req.valid("json");
      const row = await one<{ password_hash: string | null }>(
        c.env.DB,
        "SELECT password_hash FROM users WHERE id = $id",
        { id: user.id },
      );
      if (!row) fail(404, "not_found");
      if (!row.password_hash) fail(409, "password_not_set");
      if (!(await verifyPassword(input.currentPassword, row.password_hash))) fail(401, "invalid_credentials");
      const updated = await run(
        c.env.DB,
        "UPDATE users SET password_hash = $next, session_version = session_version + 1 WHERE id = $id AND password_hash = $current",
        { id: user.id, next: await hashPassword(input.newPassword), current: row.password_hash },
      );
      if (!updated.meta.changes) fail(409, "conflict");
      await ports.revokeUserSessions(c.env, user.id);
      const state = await requireAccountState(c.env.DB, user.id);
      await resumeSession(c, contextCookieSink(c), user, state.version);
      endReauth(contextCookieSink(c));
      return c.body(null, 204);
    })
    .post("/me/email/change", rateLimit("email-change", 10), validateJson(EmailChangeInputSchema), async (c) => {
      const user = requireUser(c);
      const input = c.req.valid("json");
      const row = await one<{ name: string; email: string | null; lang: Lang }>(
        c.env.DB,
        "SELECT name, email, lang FROM users WHERE id = $id",
        { id: user.id },
      );
      if (!row) fail(404, "not_found");
      if (row.email === null) fail(409, "email_not_set");
      await requireReauth(c);
      if (input.email === row.email) return c.body(null, 204);
      const claimed = await one<{ id: string }>(
        c.env.DB,
        "SELECT id FROM users WHERE (email = $email OR (pending_email = $email AND pending_email_at > $cutoff)) AND id != $id",
        { email: input.email, cutoff: pendingEmailCutoff(), id: user.id },
      );
      if (claimed) fail(409, "email_taken");
      const at = nowIso();
      await run(c.env.DB, "UPDATE users SET pending_email = $email, pending_email_at = $at WHERE id = $id", {
        email: input.email,
        at,
        id: user.id,
      }).catch((error: unknown) => {
        if (uniqueViolationColumns(error).some(([table, column]) => table === "users" && column === "pending_email")) {
          fail(409, "email_taken");
        }
        throw error;
      });
      const token = await sealAccountToken(
        { env: c.env },
        "email_change_verify",
        user.id,
        emailVerifyBinding(input.email),
      );
      const cancelToken = await sealAccountToken(
        { env: c.env },
        "email_change_cancel",
        user.id,
        emailChangeCancelBinding(row.email, input.email),
      );
      const base = publicBase(c);
      c.executionCtx.waitUntil(
        Promise.all([
          sendEmailChangeVerifyEmail(c.env, {
            to: input.email,
            lang: row.lang,
            name: row.name,
            link: `${base}/verify-email#change=${token}`,
            minutes: EMAIL_CHANGE_TTL_MINUTES,
          }),
          sendEmailChangeNoticeEmail(c.env, {
            to: row.email,
            lang: row.lang,
            newEmail: input.email,
            cancelLink: `${base}/verify-email#cancel=${cancelToken}`,
          }),
        ]).catch((error: unknown) => {
          console.warn("[auth] email change mail failed:", error instanceof Error ? error.message : typeof error);
        }),
      );
      return c.body(null, 204);
    })
    .post(
      "/me/email/change/cancel",
      rateLimit("email-change-cancel", 10),
      validateJson(EmailChangeCancelInputSchema),
      async (c) => {
        const input = c.req.valid("json");
        if (input.token) {
          const claims = await openAccountToken({ env: c.env }, "email_change_cancel", input.token, async (uid) => {
            const row = await one<{ email: string | null; pending_email: string | null }>(
              c.env.DB,
              "SELECT email, pending_email FROM users WHERE id = $id",
              { id: uid },
            );
            return [
              row?.email && row.pending_email ? emailChangeCancelBinding(row.email, row.pending_email) : null,
              row,
            ];
          });
          const row = claims?.context;
          if (!claims || !row?.email || !row.pending_email) fail(400, "cancel_token_invalid");
          const cleared = await run(
            c.env.DB,
            "UPDATE users SET pending_email = NULL, pending_email_at = NULL WHERE id = $id AND pending_email = $pending",
            { id: claims.uid, pending: row.pending_email },
          );
          if (!cleared.meta.changes) fail(400, "cancel_token_invalid");
          return c.body(null, 204);
        }
        const user = requireUser(c);
        await requireReauth(c);
        await run(c.env.DB, "UPDATE users SET pending_email = NULL, pending_email_at = NULL WHERE id = $id", {
          id: user.id,
        });
        return c.body(null, 204);
      },
    )
    .post(
      "/auth/email/change/verify",
      rateLimit("email-change-verify", 10),
      validateJson(EmailVerifyInputSchema),
      async (c) => {
        const input = c.req.valid("json");
        const claims = await openAccountToken({ env: c.env }, "email_change_verify", input.token, async (uid) => {
          const row = await one<{
            email: string | null;
            pending_email: string | null;
            pending_email_at: string | null;
          }>(c.env.DB, "SELECT email, pending_email, pending_email_at FROM users WHERE id = $id", { id: uid });
          const pending = row ? pendingEmailOf(row) : null;
          return [pending === null ? null : emailVerifyBinding(pending), row];
        });
        const row = claims?.context;
        const pending = row ? pendingEmailOf(row) : null;
        if (!claims || pending === null) fail(400, "verify_token_invalid");
        const promoted = await run(
          c.env.DB,
          `UPDATE users
           SET email = pending_email, pending_email = NULL, pending_email_at = NULL, email_verified_at = $at
           WHERE id = $id AND pending_email = $pending AND email IS NOT NULL AND pending_email_at > $cutoff`,
          { id: claims.uid, pending, at: nowIso(), cutoff: pendingEmailCutoff() },
        ).catch((error: unknown) => {
          if (uniqueViolationColumns(error).some(([table, column]) => table === "users" && column === "email")) {
            fail(409, "email_taken");
          }
          throw error;
        });
        if (!promoted.meta.changes) fail(400, "verify_token_invalid");
        return c.body(null, 204);
      },
    )
    .post("/auth/login", rateLimit("login", 30), validateJson(LoginInputSchema), async (c) => {
      const input = c.req.valid("json");
      return failLimited(
        c,
        async () => {
          const row = await one<UserRow>(
            c.env.DB,
            `SELECT *, EXISTS(SELECT 1 FROM user_identities WHERE user_id = users.id) AS has_identity
             FROM users WHERE email = $email`,
            { email: input.email },
          );
          const ok = await verifyPassword(input.password, row?.password_hash ?? DUMMY_HASH);
          if (!row || !ok) fail(401, "unauthorized");
          if (row.disabled_at !== null) fail(403, "account_disabled");
          if (emailMethodOf(row).kind === "unverified" && row.has_identity === 1) fail(403, "email_unverified");
          const user = toUser(row);
          const start = await startSession(c.env.DB, c, contextCookieSink(c), user);
          if (start.kind === "user_missing") fail(401, "unauthorized");
          return c.json(user);
        },
        (error) => error instanceof ApiError && error.status === 401,
        LOGIN_FAIL_SCOPE,
        input.email,
        LOGIN_FAIL_LIMIT,
        LOGIN_FAIL_WINDOW_MS,
      );
    })
    .post("/auth/register", rateLimit("register", 10), validateJson(RegisterInputSchema), async (c) => {
      const input = c.req.valid("json");
      if (!input.tosAccepted) fail(422, "tos_required");
      const classroom = await one<{ id: string; current_activity_id: string | null }>(
        c.env.DB,
        "SELECT id, current_activity_id FROM classrooms WHERE join_code = $code",
        { code: input.code },
      );
      if (!classroom?.current_activity_id) fail(404, "join_code_invalid");
      const activity = await one<{ finished_at: string | null }>(
        c.env.DB,
        "SELECT finished_at FROM activities WHERE id = $id",
        { id: classroom.current_activity_id },
      );
      if (activity?.finished_at) fail(409, "activity_finished");
      const hash = await hashPassword(input.password);
      if (await emailPendingClaimed(c.env.DB, input.email)) fail(409, "email_taken");
      const emailTaken = await one<EmailClaimRow>(
        c.env.DB,
        "SELECT id, email_verified_at, created_at FROM users WHERE email = $email",
        {
          email: input.email,
        },
      );
      const reclaiming = emailTaken !== null && isStaleUnverified(emailTaken);
      const clash = await one<{ id: string }>(
        c.env.DB,
        "SELECT user_id AS id FROM members WHERE classroom_id = $cid AND name = $name AND ($exclude IS NULL OR user_id != $exclude)",
        { cid: classroom.id, name: input.name, exclude: reclaiming ? emailTaken.id : null },
      );
      if (clash) fail(409, "name_taken");
      if (emailTaken && !reclaiming) fail(409, "conflict");
      const taken = reclaiming
        ? await takeoverStaleUnverified(c.env.DB, input.email, { name: input.name, hash, lang: langOf(c) })
        : null;
      if (reclaiming && !taken) fail(409, "conflict");
      if (taken) await ports.revokeUserSessions(c.env, taken);
      const id = taken ?? newId("u_");
      const at = nowIso();
      try {
        const statements: Array<{ sql: string; params: Record<string, unknown> }> = [];
        if (!taken) {
          statements.push({
            sql: "INSERT INTO users (id, name, email, password_hash, lang, created_at) VALUES ($id, $name, $email, $hash, $lang, $at)",
            params: { id, name: input.name, email: input.email, hash, at, lang: langOf(c) },
          });
        }
        statements.push({
          sql: "INSERT INTO members (classroom_id, user_id, name, tos_accepted_at, joined_at) VALUES ($cid, $uid, $name, $at, $at)",
          params: { cid: classroom.id, uid: id, name: input.name, at },
        });
        await batch(c.env.DB, statements);
      } catch (error) {
        const pairs = uniqueViolationColumns(error);
        if (pairs.length === 0) throw error;
        if (taken && pairs.some(([table]) => table === "members")) {
          await run(
            c.env.DB,
            "UPDATE members SET name = $name, tos_accepted_at = $at WHERE classroom_id = $cid AND user_id = $uid",
            { cid: classroom.id, uid: id, name: input.name, at },
          );
        } else if (pairs.some(([table, column]) => table === "members" && column === "name")) {
          fail(409, "name_taken");
        } else {
          fail(409, "conflict");
        }
      }
      await ports.publishClassroom(c.env, classroom.id, "members");
      queueVerificationMail(c, { id, email: input.email, lang: langOf(c) });
      const user: User = { id, name: input.name, isAdmin: false, emailVerified: false };
      await ports.ensureParticipant(c.env.DB, classroom.current_activity_id, user, at);
      // startSession reads the version fresh from the account row (after the
      // takeover bump), so a concurrent bump can never invalidate the token.
      if ((await startSession(c.env.DB, c, contextCookieSink(c), user)).kind === "user_missing")
        fail(500, "internal_error");
      return c.json(user);
    })
    .post("/auth/signup", rateLimit("register", 10), validateJson(SignupInputSchema), async (c) => {
      const input = c.req.valid("json");
      if (!input.tosAccepted) fail(422, "tos_required");
      if (await emailPendingClaimed(c.env.DB, input.email)) fail(409, "email_taken");
      const hash = await hashPassword(input.password);
      let id = newId("u_");
      try {
        await batch(c.env.DB, [
          {
            sql: "INSERT INTO users (id, name, email, password_hash, lang, created_at) VALUES ($id, $name, $email, $hash, $lang, $at)",
            params: { id, name: input.name, email: input.email, hash, lang: langOf(c), at: nowIso() },
          },
        ]);
      } catch (error) {
        if (!uniqueViolationColumns(error).some(([table, column]) => table === "users" && column === "email"))
          throw error;
        const overtook = await takeoverStaleUnverified(c.env.DB, input.email, {
          name: input.name,
          hash,
          lang: langOf(c),
        });
        if (!overtook) fail(409, "email_taken");
        await ports.revokeUserSessions(c.env, overtook);
        id = overtook;
      }
      const user: User = { id, name: input.name, isAdmin: false, emailVerified: false };
      queueVerificationMail(c, { id, email: input.email, lang: langOf(c) });
      if ((await startSession(c.env.DB, c, contextCookieSink(c), user)).kind === "user_missing")
        fail(500, "internal_error");
      return c.json(user);
    })
    .post("/auth/email/verify", rateLimit("email-verify", 30), validateJson(EmailVerifyInputSchema), async (c) => {
      const input = c.req.valid("json");
      const claims = await openAccountToken({ env: c.env }, "email_verify", input.token, async (uid) => {
        const row = await one<{
          id: string;
          email: string | null;
          email_verified_at: string | null;
          disabled_at: string | null;
        }>(c.env.DB, "SELECT id, email, email_verified_at, disabled_at FROM users WHERE id = $id", { id: uid });
        return [row?.email ? emailVerifyBinding(row.email) : null, row];
      });
      const row = claims?.context;
      if (!claims || !row || row.email === null || row.disabled_at !== null) fail(400, "verify_token_invalid");
      if (row.email_verified_at === null) {
        await run(
          c.env.DB,
          "UPDATE users SET email_verified_at = $at WHERE id = $id AND email = $email AND email_verified_at IS NULL",
          { id: row.id, email: row.email, at: nowIso() },
        );
      }
      return c.body(null, 204);
    })
    .post("/auth/email/verify/resend", rateLimit("email-verify-resend", 5), async (c) => {
      const user = requireUser(c);
      const row = await one<{ email: string | null; lang: Lang; email_verified_at: string | null }>(
        c.env.DB,
        "SELECT email, lang, email_verified_at FROM users WHERE id = $id",
        { id: user.id },
      );
      if (!row?.email) fail(409, "email_not_set");
      if (row.email_verified_at === null) {
        queueVerificationMail(c, { id: user.id, email: row.email, lang: row.lang });
      }
      return c.body(null, 204);
    })
    .get("/auth/oauth/:provider/start", async (c) => {
      await enforceIpLimit(c, "oauth", 30);
      const provider = c.req.param("provider");
      if (!isOAuthProvider(provider)) fail(404, "not_found");
      const url = await beginOAuth(c, provider, { provider, intent: "login" });
      if (!url) return oauthFailure(c, "oauth_unavailable");
      return c.redirect(url, 302);
    })
    .get("/auth/oauth/:provider/callback", async (c) => {
      await enforceIpLimit(c, "oauth", 30);
      const provider = c.req.param("provider");
      if (!isOAuthProvider(provider)) fail(404, "not_found");
      const pending = readOAuthPending(await openPayload({ env: c.env }, getCookie(c, OAUTH_COOKIE)));
      deleteCookie(c, OAUTH_COOKIE, { path: OAUTH_COOKIE_PATH, secure: secureCookie(c) });
      const returnTo = pending && pending.intent !== "login" ? safeReturnTo(pending.returnTo) : undefined;
      const failed = (code: ErrorCode) => oauthFailure(c, code, returnTo);
      const state = c.req.query("state");
      const code = c.req.query("code");
      if (!pending || pending.provider !== provider || pending.exp < Date.now() || !state || state !== pending.state) {
        return failed("oauth_state_invalid");
      }
      if (c.req.query("error") || !code) return failed("oauth_failed");
      const runtime = providerRuntime(c, provider);
      if (!runtime) return failed("oauth_unavailable");
      let profile: OAuthProfile;
      try {
        profile = await runtime.profile(code, pending);
      } catch (error) {
        if (error instanceof OAuthError) return failed(error.code);
        throw error;
      }
      if (pending.intent === "login") {
        const user = await userForIdentity(c, provider, profile);
        if (!user) return failed("account_disabled");
        if ((await startSession(c.env.DB, c, contextCookieSink(c), user)).kind === "user_missing")
          return failed("oauth_failed");
        return c.redirect(OAUTH_SUCCESS_PATH, 302);
      }
      const sessionUser = sessionUserOf(c);
      const version = sessionVersionOf(c);
      if (!sessionUser || version === null || sessionUser.id !== pending.uid || version !== pending.ver) {
        return failed("reauth_identity_mismatch");
      }
      const bound = await one<{ user_id: string }>(
        c.env.DB,
        "SELECT user_id FROM user_identities WHERE provider = $provider AND provider_user_id = $subject",
        { provider, subject: profile.subject },
      );
      if (pending.intent === "reauth") {
        if (bound?.user_id !== sessionUser.id) return failed("reauth_identity_mismatch");
        await startReauth(c, contextCookieSink(c), sessionUser.id, version);
        return c.redirect(returnToUrl(safeReturnTo(returnTo), { reauth: "ok" }), 302);
      }
      if (bound && bound.user_id !== sessionUser.id) return failed("identity_taken");
      if (!bound) {
        const inserted = await run(
          c.env.DB,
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
      return c.redirect(returnToUrl(safeReturnTo(returnTo), { linked: provider }), 302);
    })
    .post("/auth/logout", (c) => {
      endSession(contextCookieSink(c));
      endReauth(contextCookieSink(c));
      return c.body(null, 204);
    })
    .post("/auth/reauth/password", rateLimit("reauth", 10), validateJson(ReauthPasswordInputSchema), async (c) => {
      const user = requireUser(c);
      const version = sessionVersionOf(c);
      if (version === null) fail(401, "unauthorized");
      const row = await one<{ password_hash: string | null }>(
        c.env.DB,
        "SELECT password_hash FROM users WHERE id = $id",
        { id: user.id },
      );
      if (!row?.password_hash) fail(409, "password_not_set");
      if (!(await verifyPassword(c.req.valid("json").password, row.password_hash))) fail(401, "invalid_credentials");
      const expiresAt = await startReauth(c, contextCookieSink(c), user.id, version);
      return c.json({ expiresAt: new Date(expiresAt).toISOString() } satisfies ReauthResult);
    })
    .post(
      "/auth/reauth/oauth/:provider/start",
      rateLimit("oauth", 30),
      validateJson(OAuthStartInputSchema),
      async (c) => {
        const user = requireUser(c);
        const version = sessionVersionOf(c);
        if (version === null) fail(401, "unauthorized");
        const provider = c.req.param("provider");
        if (!isOAuthProvider(provider)) fail(404, "not_found");
        const bound = await one<{ email: string | null }>(
          c.env.DB,
          "SELECT email FROM user_identities WHERE user_id = $id AND provider = $provider",
          { id: user.id, provider },
        );
        if (!bound) fail(404, "identity_not_found");
        const returnTo = safeReturnTo(c.req.valid("json").returnTo);
        const url = await beginOAuth(c, provider, {
          provider,
          intent: "reauth",
          uid: user.id,
          ver: version,
          returnTo,
          hint: bound.email ?? undefined,
        });
        if (!url) fail(409, "oauth_unavailable");
        return c.json({ url } satisfies OAuthStartResult);
      },
    )
    .get("/me/identities", async (c) => {
      const user = requireUser(c);
      const version = sessionVersionOf(c);
      const row = await one<{
        email: string | null;
        password_hash: string | null;
        email_verified_at: string | null;
        pending_email: string | null;
        pending_email_at: string | null;
      }>(
        c.env.DB,
        "SELECT email, email_verified_at, password_hash, pending_email, pending_email_at FROM users WHERE id = $id",
        { id: user.id },
      );
      const linked = await all<{ provider: string; email: string | null; created_at: string }>(
        c.env.DB,
        "SELECT provider, email, created_at FROM user_identities WHERE user_id = $id ORDER BY created_at",
        { id: user.id },
      );
      const reauth = await readReauth({ env: c.env }, getCookie(c, REAUTH_COOKIE));
      const active = reauth && version !== null && reauth.uid === user.id && reauth.ver === version;
      const emailMethod = row ? emailMethodOf(row) : null;
      const hasEmailMethod = emailMethod !== null && emailMethod.kind !== "none";
      const oauthLinks = Object.fromEntries(
        linked.flatMap((identity) =>
          isOAuthProvider(identity.provider)
            ? [[identity.provider, { email: identity.email, linkedAt: identity.created_at }] as const]
            : [],
        ),
      );
      return c.json(
        IdentitySummarySchema.parse({
          email:
            emailMethod && emailMethod.kind !== "none"
              ? { email: emailMethod.email, verified: emailMethod.kind === "verified" }
              : null,
          pendingEmail: row ? pendingEmailOf(row) : null,
          oauth: oauthLinks,
          methods: hasEmailMethod ? ["email", ...Object.keys(oauthLinks)] : Object.keys(oauthLinks),
          reauthExpiresAt: active ? new Date(reauth.exp).toISOString() : null,
        }),
      );
    })
    .post(
      "/me/identities/oauth/:provider/start",
      rateLimit("oauth", 30),
      validateJson(OAuthStartInputSchema),
      async (c) => {
        const user = requireUser(c);
        const { version } = await requireReauth(c);
        const provider = c.req.param("provider");
        if (!isOAuthProvider(provider)) fail(404, "not_found");
        if (await identityPresence(c.env.DB, user.id, provider)) fail(409, "provider_already_linked");
        const returnTo = safeReturnTo(c.req.valid("json").returnTo);
        const url = await beginOAuth(c, provider, { provider, intent: "bind", uid: user.id, ver: version, returnTo });
        if (!url) fail(409, "oauth_unavailable");
        return c.json({ url } satisfies OAuthStartResult);
      },
    )
    .post("/me/identities/email", rateLimit("identity-bind", 10), validateJson(BindEmailInputSchema), async (c) => {
      const user = requireUser(c);
      await requireReauth(c);
      const input = c.req.valid("json");
      const row = await one<{ email: string | null; password_hash: string | null; lang: Lang }>(
        c.env.DB,
        "SELECT email, password_hash, lang FROM users WHERE id = $id",
        { id: user.id },
      );
      if (!row) fail(404, "not_found");
      if (row.email !== null || row.password_hash !== null) fail(409, "email_already_linked");
      if (await emailPendingClaimed(c.env.DB, input.email)) fail(409, "email_taken");
      const hash = await hashPassword(input.password);
      const updated = await run(
        c.env.DB,
        `UPDATE users SET email = $email, password_hash = $hash, email_verified_at = NULL
         WHERE id = $id AND ${LACKS_EMAIL_LOGIN_METHOD}`,
        { id: user.id, email: input.email, hash },
      ).catch((error: unknown) => {
        if (uniqueViolationColumns(error).some(([table, column]) => table === "users" && column === "email")) {
          fail(409, "email_taken");
        }
        throw error;
      });
      if (!updated.meta.changes) fail(409, "email_already_linked");
      queueVerificationMail(c, { id: user.id, email: input.email, lang: row.lang });
      return c.json({ email: input.email, verified: false } satisfies BindEmailResult);
    })
    .delete("/me/identities/:method", rateLimit("identity-unbind", 10), async (c) => {
      const user = requireUser(c);
      const { exp } = await requireReauth(c);
      const method = c.req.param("method");
      if (method !== "email" && !isOAuthProvider(method)) fail(404, "not_found");
      if (method === "email") {
        const updated = await run(
          c.env.DB,
          `UPDATE users
           SET email = NULL, password_hash = NULL, email_verified_at = NULL, session_version = session_version + 1
           WHERE id = $id
             AND ${HAS_EMAIL_LOGIN_METHOD}
             AND EXISTS (SELECT 1 FROM user_identities WHERE user_id = $id)`,
          { id: user.id },
        );
        if (!updated.meta.changes) await failUnbind(c.env.DB, user.id, method);
        else await ports.revokeUserSessions(c.env, user.id);
      } else {
        // One atomic batch, both statements gated by the same pre-delete
        // guard: a refused unbind bumps nothing, and a successful one can
        // never leave the session-version bump behind if the batch aborts.
        const results = await batch(c.env.DB, [
          {
            sql: `UPDATE users SET session_version = session_version + 1 WHERE id = $id AND ${OAUTH_UNBIND_ALLOWED}`,
            params: { id: user.id, provider: method },
          },
          {
            sql: `DELETE FROM user_identities WHERE user_id = $id AND provider = $provider AND ${OAUTH_UNBIND_ALLOWED}`,
            params: { id: user.id, provider: method },
          },
        ]);
        if (!results[0]?.meta.changes) await failUnbind(c.env.DB, user.id, method);
        else await ports.revokeUserSessions(c.env, user.id);
      }
      await resumeSessionWithReauth(c, user, exp);
      return c.body(null, 204);
    })
    .post(
      "/auth/password/forgot",
      rateLimit("password-forgot", 5),
      validateJson(PasswordForgotInputSchema),
      async (c) => {
        const input = c.req.valid("json");
        const row = await one<ResetAccountRow>(
          c.env.DB,
          "SELECT id, email, password_hash, lang, disabled_at FROM users WHERE email = $email",
          { email: input.email },
        );
        const account = row?.password_hash && row.email && row.disabled_at === null ? row : null;
        const token = await sealAccountToken(
          { env: c.env },
          "password_reset",
          account?.id ?? "",
          passwordResetBinding(account?.password_hash ?? DUMMY_HASH, account?.email ?? null),
        );
        if (account?.email) {
          const allowed = await allowIdentifier(c, FORGOT_EMAIL_SCOPE, account.email, 1, FORGOT_EMAIL_COOLDOWN_MS);
          if (allowed) {
            const mail = {
              to: account.email,
              lang: account.lang,
              link: `${publicBase(c)}/reset-password#token=${token}`,
            };
            c.executionCtx.waitUntil(
              sendPasswordResetEmail(c.env, { ...mail, minutes: PASSWORD_RESET_TTL_MINUTES }).catch(
                (error: unknown) => {
                  console.warn(
                    "[auth] password reset mail failed:",
                    error instanceof Error ? error.message : typeof error,
                  );
                },
              ),
            );
          }
        }
        return c.body(null, 204);
      },
    )
    .post(
      "/auth/password/reset",
      rateLimit("password-reset", 10),
      validateJson(PasswordResetInputSchema),
      async (c) => {
        const input = c.req.valid("json");
        const claims = await openAccountToken({ env: c.env }, "password_reset", input.token, async (uid) => {
          const row = await one<ResetAccountRow>(
            c.env.DB,
            "SELECT id, email, password_hash, lang, disabled_at FROM users WHERE id = $id",
            { id: uid },
          );
          return [row?.password_hash && row.email ? passwordResetBinding(row.password_hash, row.email) : null, row];
        });
        const row = claims?.context;
        if (!claims || !row?.password_hash || !row.email || row.disabled_at !== null) fail(400, "reset_token_invalid");
        const result = await run(
          c.env.DB,
          `UPDATE users SET password_hash = $next, session_version = session_version + 1
         WHERE id = $id AND password_hash = $current AND email = $email`,
          { id: row.id, next: await hashPassword(input.password), current: row.password_hash, email: row.email },
        );
        if (!result.meta.changes) fail(400, "reset_token_invalid");
        await ports.revokeUserSessions(c.env, row.id);
        await clearIdentifierLimit(c, LOGIN_FAIL_SCOPE, row.email);
        return c.body(null, 204);
      },
    );
}

interface ProviderRuntime {
  authorizeUrl: (pending: OAuthPending) => Promise<string>;
  profile: (code: string, pending: OAuthPending) => Promise<OAuthProfile>;
}

function providerRuntime(c: Ctx, provider: OAuthProvider): ProviderRuntime | null {
  const base = publicBase(c);
  if (provider === "google") {
    const clientId = c.env.GOOGLE_CLIENT_ID;
    const clientSecret = c.env.GOOGLE_CLIENT_SECRET;
    if (!clientId || !clientSecret) return null;
    const config: GoogleConfig = { clientId, clientSecret, redirectUri: `${base}/api/auth/oauth/google/callback` };
    return {
      authorizeUrl: (pending) => googleAuthorizeUrl(config, pending),
      profile: (code, pending) => googleProfile(config, code, pending),
    };
  }
  const appId = c.env.FACEBOOK_APP_ID;
  const appSecret = c.env.FACEBOOK_APP_SECRET;
  if (!appId || !appSecret) return null;
  const config: FacebookConfig = { appId, appSecret, redirectUri: `${base}/api/auth/oauth/facebook/callback` };
  return {
    authorizeUrl: (pending) => Promise.resolve(facebookAuthorizeUrl(config, pending)),
    profile: (code) => facebookProfile(config, code),
  };
}

function oauthFailure(c: Ctx, code: ErrorCode, returnTo?: string): Response {
  if (returnTo === undefined) return c.redirect(`/login?error=${code}`, 302);
  return c.redirect(returnToUrl(returnTo, { error: code }), 302);
}

async function userForIdentity(c: Ctx, provider: OAuthProvider, profile: OAuthProfile): Promise<User | null> {
  const findSql =
    "SELECT u.id, u.name, u.email, u.email_verified_at, u.is_admin, u.disabled_at FROM user_identities i JOIN users u ON u.id = i.user_id WHERE i.provider = $provider AND i.provider_user_id = $subject";
  const key = { provider, subject: profile.subject };
  const existing = await one<OAuthUserRow>(c.env.DB, findSql, key);
  if (existing) {
    if (existing.disabled_at !== null) return null;
    return toUser({ ...existing, has_identity: 1 });
  }
  const id = newId("u_");
  const at = nowIso();
  try {
    await batch(c.env.DB, [
      {
        sql: "INSERT INTO users (id, name, lang, created_at) VALUES ($id, $name, $lang, $at)",
        params: { id, name: profile.name, lang: langOf(c), at },
      },
      {
        sql: "INSERT INTO user_identities (provider, provider_user_id, user_id, email, created_at) VALUES ($provider, $subject, $id, $email, $at)",
        params: { ...key, id, email: profile.email, at },
      },
    ]);
  } catch (error) {
    if (!uniqueViolationColumns(error).some(([table]) => table === "user_identities")) throw error;
    const raced = await one<OAuthUserRow>(c.env.DB, findSql, key);
    if (!raced || raced.disabled_at !== null) return null;
    return toUser({ ...raced, has_identity: 1 });
  }
  return { id, name: profile.name, isAdmin: false, emailVerified: true };
}

interface OAuthUserRow {
  id: string;
  name: string;
  email: string | null;
  email_verified_at: string | null;
  is_admin: number;
  disabled_at: string | null;
}
