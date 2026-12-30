import {
  ApiError,
  IdentitySummarySchema,
  sanitizePreferences,
  type BindEmailResult,
  coerceLang,
  type ReauthResult,
  type SignupResult,
  type User,
} from "@socrates/contract";
import type { RestContext } from "@socrates/contract/orpc";
import {
  DUMMY_HASH,
  REAUTH_COOKIE,
  all,
  batch,
  emailChangeCancelBinding,
  emailVerifyBinding,
  endReauth,
  endSession,
  fail,
  hashPassword,
  newId,
  nowIso,
  one,
  openAccountToken,
  passwordResetBinding,
  requireAccountState,
  resumeSession,
  run,
  sealAccountToken,
  sendEmailBindVerifyEmail,
  sendEmailChangeNoticeEmail,
  sendEmailChangeVerifyEmail,
  sendPasswordResetEmail,
  startSession,
  toUser,
  uniqueViolationColumns,
  type SqlEntry,
  userProfileOf,
  verifyPassword,
  type UserProfileRow,
} from "@socrates/lib";
import { allowIdentifierByEnv, clearIdentifierLimitByEnv, failLimitedByEnv } from "@socrates/lib/http";
import {
  CLEAR_PENDING_EMAIL,
  HAS_EMAIL_LOGIN_METHOD,
  LACKS_EMAIL_LOGIN_METHOD,
  OAUTH_UNBIND_ALLOWED,
  PENDING_EMAIL_PROMOTABLE,
  emailMethodOf,
  identityPresence,
} from "../identity-state";
import { isOAuthProvider, oauthProviders } from "../oauth";
import { enforcePasswordPolicy } from "../password-policy";
import type { AuthImplementer, AuthPorts } from "./ports";
import {
  AVATAR_CACHE_CONTROL,
  AVATAR_MAX_BYTES,
  AVATAR_VERSION_PATTERN,
  EMAIL_CHANGE_TTL_MINUTES,
  FORGOT_EMAIL_COOLDOWN_MS,
  FORGOT_EMAIL_SCOPE,
  LOGIN_FAIL_LIMIT,
  LOGIN_FAIL_SCOPE,
  LOGIN_FAIL_WINDOW_MS,
  PASSWORD_RESET_TTL_MINUTES,
  avatarKeyOf,
  avatarVersionOf,
  beginOAuth,
  cookieScopeOf,
  cookieValue,
  emailOwnedByAnother,
  releaseStaleLinkedEmail,
  failUnbind,
  isJpeg,
  isStaleUnverified,
  pendingEmailCutoff,
  pendingEmailOf,
  previousImageKey,
  principalUserOf,
  principalVersionOf,
  profileOf,
  publicBaseOf,
  queueVerificationMail,
  readReauth,
  requireReauthIn,
  resumeSessionWithReauth,
  safeReturnTo,
  sinkOf,
  startReauthIn,
  takeoverStaleUnverified,
  type EmailClaimRow,
} from "./shared";

interface ResetAccountRow {
  id: string;
  name: string;
  email: string | null;
  password_hash: string | null;
  lang: unknown;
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
  is_anonymous: number;
}

function userOf(context: RestContext): User {
  const user = principalUserOf(context);
  if (!user) {
    if (context.principal.kind === "disabled") fail(403, "account_disabled");
    fail(401, "unauthorized");
  }
  return user;
}

async function profileRowOf(ports: AuthPorts, userId: string): Promise<UserProfileRow> {
  const row = await userProfileOf(ports.db, userId);
  if (!row) fail(404, "not_found");
  return row;
}

interface IdentityRow {
  email: string | null;
  password_hash: string | null;
  email_verified_at: string | null;
  pending_email: string | null;
  pending_email_at: string | null;
}

export function registerAuthHandlers(implementer: AuthImplementer) {
  const providers = implementer.auth.providers.handler(async ({ context }) => {
    context.resHeaders.set("Cache-Control", "public, max-age=300");
    return { providers: oauthProviders(context.authPorts.llm) };
  });

  const meGet = implementer.me.get.handler(async ({ context }) => principalUserOf(context));

  const meProfile = implementer.me.profile.handler(async ({ context }) =>
    profileOf(await profileRowOf(context.authPorts, userOf(context).id)),
  );

  const prefsGet = implementer.me.preferences.get.handler(async ({ context }) => {
    const ports = context.authPorts;
    const user = userOf(context);
    const row = await one<{ preferences: string | null }>(ports.db, "SELECT preferences FROM users WHERE id = $id", {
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
        await run(ports.db, "UPDATE users SET preferences = $p WHERE id = $id AND preferences = $raw", {
          id: user.id,
          p: JSON.stringify(preferences),
          raw: row.preferences ?? "",
        })
      ).meta.changes === 1
    ) {
      await run(ports.db, "UPDATE users SET preferences_updated_at = $now WHERE id = $id", {
        id: user.id,
        now: nowIso(),
      });
      ports.invalidatePreferences(user.id);
    }
    return preferences;
  });

  const prefsUpdate = implementer.me.preferences.update.handler(async ({ input, context }) => {
    const ports = context.authPorts;
    const user = userOf(context);
    const { preferences: canonical } = sanitizePreferences(input);
    const updated = await one<{ preferences: string | null }>(
      ports.db,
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
        await run(ports.db, "UPDATE users SET preferences = $p WHERE id = $id AND preferences = $raw", {
          id: user.id,
          p: JSON.stringify(preferences),
          raw: updated.preferences ?? "",
        })
      ).meta.changes === 1
    ) {
      await run(ports.db, "UPDATE users SET preferences_updated_at = $now WHERE id = $id", {
        id: user.id,
        now: nowIso(),
      });
    }
    ports.invalidatePreferences(user.id);
    return preferences;
  });

  const meUpdate = implementer.me.update.handler(async ({ input, context }) => {
    const ports = context.authPorts;
    const user = userOf(context);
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
    const profileUpdate: SqlEntry = { sql: `UPDATE users SET ${sets.join(", ")} WHERE id = $id`, params };
    let classrooms: readonly string[] = [];
    if (input.name === undefined) {
      await batch(ports.db, [profileUpdate]);
    } else {
      let applied = false;
      for (let attempt = 0; attempt < 8 && !applied; attempt += 1) {
        const plan = await ports.planDisplayNameSync(ports.db, user.id, input.name);
        try {
          await batch(ports.db, [profileUpdate, ...plan.entries]);
          classrooms = plan.classrooms;
          applied = true;
        } catch (error) {
          const retryable = uniqueViolationColumns(error).some(
            ([table, column]) =>
              (table === "members" && column === "name") ||
              (table === "activity_participants" && column === "display_name"),
          );
          if (!retryable) throw error;
        }
      }
      if (!applied) fail(409, "name_taken");
    }
    await Promise.all(classrooms.map((classroomId) => ports.publishClassroom(classroomId, "members")));
    return profileOf(await profileRowOf(ports, user.id));
  });

  const avatarUpload = implementer.me.avatar.upload.handler(async ({ input, context }) => {
    const ports = context.authPorts;
    const user = userOf(context);
    const bytes = new Uint8Array(await input.arrayBuffer());
    if (bytes.length === 0 || bytes.length > AVATAR_MAX_BYTES || !isJpeg(bytes)) fail(422, "validation");
    const version = await avatarVersionOf(bytes);
    const key = avatarKeyOf(user.id, version);
    if (!(await ports.avatars.head(key))) {
      await ports.avatars.put(key, bytes, {
        httpMetadata: { contentType: "image/jpeg", cacheControl: AVATAR_CACHE_CONTROL },
      });
    }
    const row = await profileRowOf(ports, user.id);
    const previous = previousImageKey(user.id, row.avatar);
    await run(ports.db, "UPDATE users SET avatar = $avatar WHERE id = $id", {
      id: user.id,
      avatar: `image:${version}`,
    });
    if (previous && previous !== key) await ports.avatars.delete(previous);
    return profileOf({ ...row, avatar: `image:${version}` });
  });

  const avatarRemove = implementer.me.avatar.remove.handler(async ({ context }) => {
    const ports = context.authPorts;
    const user = userOf(context);
    const row = await one<{ avatar: string | null }>(ports.db, "SELECT avatar FROM users WHERE id = $id", {
      id: user.id,
    });
    const previous = previousImageKey(user.id, row?.avatar ?? null);
    await run(ports.db, "UPDATE users SET avatar = NULL WHERE id = $id", { id: user.id });
    if (previous) await ports.avatars.delete(previous);
    return undefined;
  });

  const avatarGet = implementer.avatars.get.handler(async ({ input, context }) => {
    const ports = context.authPorts;
    userOf(context);
    if (!new RegExp(`^${AVATAR_VERSION_PATTERN}$`).test(input.version)) fail(404, "not_found");
    const object = await ports.avatars.get(avatarKeyOf(input.userId, input.version));
    if (!object) fail(404, "not_found");
    context.resHeaders.set("Content-Type", "image/jpeg");
    context.resHeaders.set("Cache-Control", AVATAR_CACHE_CONTROL);
    context.resHeaders.set("ETag", object.httpEtag);
    return object.body;
  });

  const mePassword = implementer.me.password.handler(async ({ input, context }) => {
    const ports = context.authPorts;
    const user = userOf(context);
    const row = await one<{ name: string; email: string | null; password_hash: string | null }>(
      ports.db,
      "SELECT name, email, password_hash FROM users WHERE id = $id",
      { id: user.id },
    );
    if (!row) fail(404, "not_found");
    if (!row.password_hash) fail(409, "password_not_set");
    if (!(await verifyPassword(input.currentPassword, row.password_hash))) fail(401, "invalid_credentials");
    await enforcePasswordPolicy({ password: input.newPassword, email: row.email, name: row.name });
    const updated = await run(
      ports.db,
      `UPDATE users SET password_hash = $next, ${CLEAR_PENDING_EMAIL}, session_version = session_version + 1
       WHERE id = $id AND password_hash = $current`,
      { id: user.id, next: await hashPassword(input.newPassword), current: row.password_hash },
    );
    if (!updated.meta.changes) fail(409, "conflict");
    await ports.revokeUserSessions(user.id);
    const state = await requireAccountState(ports.db, user.id);
    const sink = sinkOf(context);
    await resumeSession(cookieScopeOf(ports, context), sink, user, state.version);
    endReauth(sink);
    return undefined;
  });

  const meDelete = implementer.me.delete.handler(async ({ context }) => {
    const ports = context.authPorts;
    const user = userOf(context);
    if (!user.isAnonymous) await requireReauthIn(context, ports);
    const [runningResult, chatResult, soloResult, classroomResult, deleteResult] = await batch(ports.db, [
      {
        sql: `SELECT 1 FROM activities a JOIN classrooms c ON c.id = a.classroom_id
              WHERE c.teacher_id = $id AND a.finished_at IS NULL LIMIT 1`,
        params: { id: user.id },
      },
      {
        sql: `SELECT p.activity_id, p.id FROM activity_participants p
              JOIN activities a ON a.id = p.activity_id
              JOIN classrooms c ON c.id = a.classroom_id
              WHERE p.user_id = $id OR c.teacher_id = $id`,
        params: { id: user.id },
      },
      {
        sql: "SELECT id FROM solo_threads WHERE user_id = $id",
        params: { id: user.id },
      },
      {
        sql: `SELECT id FROM classrooms WHERE teacher_id = $id OR EXISTS (
                SELECT 1 FROM members m WHERE m.classroom_id = classrooms.id AND m.user_id = $id
              )`,
        params: { id: user.id },
      },
      {
        sql: `DELETE FROM users WHERE id = $id
              ${user.isAnonymous ? "AND is_anonymous = 1" : ""}
              AND NOT EXISTS (
                SELECT 1 FROM activities a JOIN classrooms c ON c.id = a.classroom_id
                WHERE c.teacher_id = $id AND a.finished_at IS NULL
              )
              AND (is_admin = 0
                   OR disabled_at IS NOT NULL
                   OR EXISTS (
                     SELECT 1 FROM users AS other
                     WHERE other.is_admin = 1 AND other.disabled_at IS NULL AND other.id IS NOT $id
                   ))`,
        params: { id: user.id },
      },
    ]);
    if (runningResult?.results?.length) fail(409, "activity_running");
    if ((deleteResult?.meta.changes ?? 0) === 0) fail(409, user.isAnonymous ? "conflict" : "last_admin");
    const chatThreads = (chatResult?.results ?? []).flatMap((row) =>
      typeof row.activity_id === "string" && typeof row.id === "string"
        ? [{ activityId: row.activity_id, participantId: row.id }]
        : [],
    );
    const soloThreads = (soloResult?.results ?? []).flatMap((row) => (typeof row.id === "string" ? [row.id] : []));
    const classrooms = (classroomResult?.results ?? []).flatMap((row) => (typeof row.id === "string" ? [row.id] : []));
    await ports.deleteUserData(user.id, { chatThreads, soloThreads, classrooms });
    const sink = sinkOf(context);
    endSession(sink);
    endReauth(sink);
    return undefined;
  });

  const emailChange = implementer.me.emailChange.handler(async ({ input, context }) => {
    const ports = context.authPorts;
    const user = userOf(context);
    const row = await userProfileOf(ports.db, user.id);
    if (!row) fail(404, "not_found");
    if (row.email === null) fail(409, "email_not_set");
    await requireReauthIn(context, ports);
    if (input.email === row.email) return undefined;
    await releaseStaleLinkedEmail(ports.db, input.email, user.id);
    if (await emailOwnedByAnother(ports.db, input.email, user.id)) fail(409, "email_taken");
    await run(
      ports.db,
      "UPDATE users SET pending_email = $email, pending_email_at = $at, pending_password_hash = NULL WHERE id = $id",
      { email: input.email, at: nowIso(), id: user.id },
    );
    const token = await sealAccountToken(
      { env: ports.llm },
      "email_change_verify",
      user.id,
      emailVerifyBinding(input.email),
    );
    const cancelToken = await sealAccountToken(
      { env: ports.llm },
      "email_change_cancel",
      user.id,
      emailChangeCancelBinding(row.email, input.email),
    );
    const base = publicBaseOf(ports, context);
    context.waitUntil?.(
      Promise.all([
        sendEmailChangeVerifyEmail(ports.llm, {
          to: input.email,
          lang: coerceLang(row.lang),
          name: row.name,
          link: `${base}/verify-email#change=${token}`,
          minutes: EMAIL_CHANGE_TTL_MINUTES,
        }),
        sendEmailChangeNoticeEmail(ports.llm, {
          to: row.email,
          lang: coerceLang(row.lang),
          newEmail: input.email,
          cancelLink: `${base}/verify-email#cancel=${cancelToken}`,
        }),
      ]).catch((error: unknown) => {
        console.warn("[auth] email change mail failed:", error instanceof Error ? error.message : typeof error);
      }),
    );
    return undefined;
  });

  const emailChangeCancel = implementer.me.emailChangeCancel.handler(async ({ input, context }) => {
    const ports = context.authPorts;
    if (input.token) {
      const claims = await openAccountToken({ env: ports.llm }, "email_change_cancel", input.token, async (uid) => {
        const row = await one<{ email: string | null; pending_email: string | null }>(
          ports.db,
          "SELECT email, pending_email FROM users WHERE id = $id",
          { id: uid },
        );
        return [row?.email && row.pending_email ? emailChangeCancelBinding(row.email, row.pending_email) : null, row];
      });
      const row = claims?.context;
      if (!claims || !row?.email || !row.pending_email) fail(400, "cancel_token_invalid");
      const cleared = await run(
        ports.db,
        `UPDATE users SET ${CLEAR_PENDING_EMAIL} WHERE id = $id AND pending_email = $pending`,
        { id: claims.uid, pending: row.pending_email },
      );
      if (!cleared.meta.changes) fail(400, "cancel_token_invalid");
      return undefined;
    }
    const user = userOf(context);
    if (user.isAnonymous) {
      const cleared = await run(
        ports.db,
        `UPDATE users SET ${CLEAR_PENDING_EMAIL} WHERE id = $id AND is_anonymous = 1`,
        {
          id: user.id,
        },
      );
      if (!cleared.meta.changes) fail(409, "conflict");
      return undefined;
    }
    await requireReauthIn(context, ports);
    await run(ports.db, `UPDATE users SET ${CLEAR_PENDING_EMAIL} WHERE id = $id`, { id: user.id });
    return undefined;
  });

  const emailChangeVerify = implementer.auth.emailChangeVerify.handler(async ({ input, context }) => {
    const ports = context.authPorts;
    const claims = await openAccountToken({ env: ports.llm }, "email_change_verify", input.token, async (uid) => {
      const row = await one<{
        email: string | null;
        pending_email: string | null;
        pending_email_at: string | null;
      }>(ports.db, "SELECT email, pending_email, pending_email_at FROM users WHERE id = $id", { id: uid });
      const pending = row ? pendingEmailOf(row) : null;
      return [pending === null ? null : emailVerifyBinding(pending), row];
    });
    const row = claims?.context;
    const pending = row ? pendingEmailOf(row) : null;
    if (!claims || pending === null) fail(400, "verify_token_invalid");
    const promoted = await run(
      ports.db,
      `UPDATE users
       SET email = pending_email, password_hash = COALESCE(password_hash, pending_password_hash),
           ${CLEAR_PENDING_EMAIL}, email_verified_at = $at,
           is_anonymous = 0, anonymous_expires_at = NULL
       WHERE id = $id AND pending_email = $pending AND pending_email_at > $cutoff AND ${PENDING_EMAIL_PROMOTABLE}
         AND (is_anonymous = 0 OR (anonymous_expires_at IS NOT NULL AND anonymous_expires_at > $now))`,
      { id: claims.uid, pending, at: nowIso(), cutoff: pendingEmailCutoff(), now: Date.now() },
    ).catch((error: unknown) => {
      if (uniqueViolationColumns(error).some(([table, column]) => table === "users" && column === "email")) {
        fail(409, "email_taken");
      }
      throw error;
    });
    if (!promoted.meta.changes) fail(400, "verify_token_invalid");
    return undefined;
  });

  const login = implementer.auth.login.handler(async ({ input, context }) => {
    const ports = context.authPorts;
    return failLimitedByEnv(
      ports.rateLimiter,
      async () => {
        const row = await one<UserRow>(
          ports.db,
          `SELECT *, EXISTS(SELECT 1 FROM user_identities WHERE user_id = users.id) AS has_identity
           FROM users WHERE email = $email`,
          { email: input.email },
        );
        const ok = await verifyPassword(input.password, row?.password_hash ?? DUMMY_HASH);
        if (!row || !ok) fail(401, "unauthorized");
        if (row.disabled_at !== null) fail(403, "account_disabled");
        if (emailMethodOf(row).kind === "unverified" && row.has_identity === 1) fail(403, "email_unverified");
        const user = toUser(row);
        const start = await startSession(ports.db, cookieScopeOf(ports, context), sinkOf(context), user);
        if (start.kind === "user_missing") fail(401, "unauthorized");
        return user;
      },
      (error) => error instanceof ApiError && error.status === 401,
      LOGIN_FAIL_SCOPE,
      input.email,
      LOGIN_FAIL_LIMIT,
      LOGIN_FAIL_WINDOW_MS,
    );
  });

  const register = implementer.auth.register.handler(async ({ input, context }) => {
    const ports = context.authPorts;
    if (!input.tosAccepted) fail(422, "tos_required");
    await enforcePasswordPolicy(input);
    const activityCode = await one<{ id: string; classroom_id: string; finished_at: string | null }>(
      ports.db,
      "SELECT id, classroom_id, finished_at FROM activities WHERE join_code = $code AND mode = 'live'",
      { code: input.code },
    );
    if (activityCode) {
      if (activityCode.finished_at) fail(409, "activity_finished");
      if (input.activityId !== undefined && input.activityId !== activityCode.id) fail(404, "not_found");
    }
    const classroom = activityCode
      ? await one<{ id: string; teacher_id: string }>(
          ports.db,
          "SELECT id, teacher_id FROM classrooms WHERE id = $id",
          { id: activityCode.classroom_id },
        )
      : await one<{ id: string; teacher_id: string }>(
          ports.db,
          "SELECT id, teacher_id FROM classrooms WHERE join_code = $code AND join_code_enabled = 1",
          { code: input.code },
        );
    if (!classroom) fail(404, "join_code_invalid");
    let activity: { id: string; finished_at: string | null } | null;
    if (activityCode) {
      activity = { id: activityCode.id, finished_at: activityCode.finished_at };
    } else if (input.activityId !== undefined) {
      activity = await one<{ id: string; finished_at: string | null }>(
        ports.db,
        "SELECT id, finished_at FROM activities WHERE classroom_id = $cid AND id = $id AND mode = 'live'",
        { cid: classroom.id, id: input.activityId },
      );
      if (!activity) fail(404, "not_found");
    } else {
      const active = await all<{ id: string; finished_at: string | null }>(
        ports.db,
        `SELECT id, finished_at FROM activities
         WHERE classroom_id = $cid AND mode = 'live' AND finished_at IS NULL
         ORDER BY created_at, id`,
        { cid: classroom.id },
      );
      if (active.length > 1) fail(422, "validation");
      activity =
        active[0] ??
        (await one<{ id: string; finished_at: string | null }>(
          ports.db,
          `SELECT id, finished_at FROM activities
           WHERE classroom_id = $cid AND mode = 'live'
           ORDER BY created_at DESC, id DESC LIMIT 1`,
          { cid: classroom.id },
        ));
    }
    if (activity?.finished_at) fail(409, "activity_finished");
    const hash = await hashPassword(input.password);
    await releaseStaleLinkedEmail(ports.db, input.email);
    const emailTaken = await one<EmailClaimRow>(
      ports.db,
      "SELECT id, email_verified_at, created_at FROM users WHERE email = $email",
      { email: input.email },
    );
    const reclaiming = emailTaken !== null && isStaleUnverified(emailTaken);
    const clash = await one<{ id: string }>(
      ports.db,
      "SELECT user_id AS id FROM members WHERE classroom_id = $cid AND name = $name AND ($exclude IS NULL OR user_id != $exclude)",
      { cid: classroom.id, name: input.name, exclude: reclaiming ? emailTaken.id : null },
    );
    if (clash) fail(409, "name_taken");
    if (emailTaken && !reclaiming) fail(409, "conflict");
    const teacherAccount =
      reclaiming && emailTaken !== null && emailTaken.id === classroom.teacher_id ? emailTaken : null;
    if (teacherAccount) fail(409, "conflict");
    const taken = reclaiming
      ? await takeoverStaleUnverified(ports.db, input.email, { name: input.name, hash, lang: context.lang })
      : null;
    if (reclaiming && !taken) fail(409, "conflict");
    if (taken !== null && taken === classroom.teacher_id) fail(409, "conflict");
    if (taken) await ports.revokeUserSessions(taken);
    const id = taken ?? newId("u_");
    const at = nowIso();
    try {
      const statements: Array<{ sql: string; params: Record<string, unknown> }> = [];
      if (!taken) {
        statements.push({
          sql: "INSERT INTO users (id, name, email, password_hash, lang, created_at) VALUES ($id, $name, $email, $hash, $lang, $at)",
          params: { id, name: input.name, email: input.email, hash, at, lang: context.lang },
        });
      }
      statements.push({
        sql: "INSERT INTO members (classroom_id, user_id, name, tos_accepted_at, joined_at) VALUES ($cid, $uid, $name, $at, $at)",
        params: { cid: classroom.id, uid: id, name: input.name, at },
      });
      await batch(ports.db, statements);
    } catch (error) {
      const pairs = uniqueViolationColumns(error);
      if (pairs.length === 0) throw error;
      if (taken && pairs.some(([table]) => table === "members")) {
        await run(
          ports.db,
          "UPDATE members SET name = $name, tos_accepted_at = $at WHERE classroom_id = $cid AND user_id = $uid",
          { cid: classroom.id, uid: id, name: input.name, at },
        );
      } else if (pairs.some(([table, column]) => table === "members" && column === "name")) {
        fail(409, "name_taken");
      } else {
        fail(409, "conflict");
      }
    }
    await ports.publishClassroom(classroom.id, "members");
    queueVerificationMail(ports, context, { id, email: input.email, lang: context.lang });
    const user: User = { id, name: input.name, isAdmin: false, emailVerified: false, isAnonymous: false };
    if (activity) await ports.ensureParticipant(activity.id, user, at);
    if ((await startSession(ports.db, cookieScopeOf(ports, context), sinkOf(context), user)).kind === "user_missing") {
      fail(500, "internal_error");
    }
    return user;
  });

  const signup = implementer.auth.signup.handler(async ({ input, context }) => {
    const ports = context.authPorts;
    if (!input.tosAccepted) fail(422, "tos_required");
    await enforcePasswordPolicy(input);
    const hash = await hashPassword(input.password);
    await releaseStaleLinkedEmail(ports.db, input.email);
    let id = newId("u_");
    try {
      await batch(ports.db, [
        {
          sql: "INSERT INTO users (id, name, email, password_hash, lang, created_at) VALUES ($id, $name, $email, $hash, $lang, $at)",
          params: { id, name: input.name, email: input.email, hash, lang: context.lang, at: nowIso() },
        },
      ]);
    } catch (error) {
      if (!uniqueViolationColumns(error).some(([table, column]) => table === "users" && column === "email")) {
        throw error;
      }
      const overtook = await takeoverStaleUnverified(ports.db, input.email, {
        name: input.name,
        hash,
        lang: context.lang,
      });
      if (!overtook) fail(409, "email_taken");
      await ports.revokeUserSessions(overtook);
      id = overtook;
    }
    const user: User = { id, name: input.name, isAdmin: false, emailVerified: false, isAnonymous: false };
    queueVerificationMail(ports, context, { id, email: input.email, lang: context.lang });
    const classroomId = await ports.enrollDefaultClassroom(ports.db, user, nowIso());
    if (classroomId) await ports.publishClassroom(classroomId, "members");
    if ((await startSession(ports.db, cookieScopeOf(ports, context), sinkOf(context), user)).kind === "user_missing") {
      fail(500, "internal_error");
    }
    return { ...user, classroomId } satisfies SignupResult;
  });

  interface VerifyTokenAccount {
    id: string;
    name: string;
    email: string;
    email_verified_at: string | null;
  }

  const verifyTokenAccountOf = async (ports: AuthPorts, token: string): Promise<VerifyTokenAccount> => {
    const claims = await openAccountToken({ env: ports.llm }, "email_verify", token, async (uid) => {
      const row = await one<{
        id: string;
        name: string;
        email: string | null;
        email_verified_at: string | null;
        disabled_at: string | null;
      }>(ports.db, "SELECT id, name, email, email_verified_at, disabled_at FROM users WHERE id = $id", { id: uid });
      return [row?.email ? emailVerifyBinding(row.email) : null, row];
    });
    const row = claims?.context;
    if (!claims || !row || row.email === null || row.disabled_at !== null) fail(400, "verify_token_invalid");
    return { id: row.id, name: row.name, email: row.email, email_verified_at: row.email_verified_at };
  };

  const emailVerify = implementer.auth.emailVerify.handler(async ({ input, context }) => {
    const ports = context.authPorts;
    const row = await verifyTokenAccountOf(ports, input.token);
    if (row.email_verified_at === null) {
      await run(
        ports.db,
        "UPDATE users SET email_verified_at = $at WHERE id = $id AND email = $email AND email_verified_at IS NULL",
        { id: row.id, email: row.email, at: nowIso() },
      );
    }
    return undefined;
  });

  const emailVerifyInfo = implementer.auth.emailVerifyInfo.handler(async ({ input, context }) => {
    const row = await verifyTokenAccountOf(context.authPorts, input.token);
    return { name: row.name, email: row.email };
  });

  const emailVerifyTarget = implementer.auth.emailVerifyTarget.handler(async ({ context }) => {
    const ports = context.authPorts;
    const user = userOf(context);
    const row = await one<{ email: string | null }>(ports.db, "SELECT email FROM users WHERE id = $id", {
      id: user.id,
    });
    return { email: row?.email ?? null };
  });

  const emailVerifyResend = implementer.auth.emailVerifyResend.handler(async ({ context }) => {
    const ports = context.authPorts;
    const user = userOf(context);
    const row = await one<{ email: string | null; lang: unknown; email_verified_at: string | null }>(
      ports.db,
      "SELECT email, lang, email_verified_at FROM users WHERE id = $id",
      { id: user.id },
    );
    if (!row?.email) fail(409, "email_not_set");
    if (row.email_verified_at === null) {
      queueVerificationMail(ports, context, { id: user.id, email: row.email, lang: coerceLang(row.lang) });
    }
    return undefined;
  });

  const logout = implementer.auth.logout.handler(async ({ context }) => {
    const sink = sinkOf(context);
    endSession(sink);
    endReauth(sink);
    return undefined;
  });

  const reauthPassword = implementer.auth.reauthPassword.handler(async ({ input, context }) => {
    const ports = context.authPorts;
    const user = userOf(context);
    const version = principalVersionOf(context);
    if (version === null) fail(401, "unauthorized");
    const row = await one<{ password_hash: string | null }>(
      ports.db,
      "SELECT password_hash FROM users WHERE id = $id",
      { id: user.id },
    );
    if (!row?.password_hash) fail(409, "password_not_set");
    if (!(await verifyPassword(input.password, row.password_hash))) fail(401, "invalid_credentials");
    const expiresAt = await startReauthIn(ports, context, user.id, version);
    return { expiresAt: new Date(expiresAt).toISOString() } satisfies ReauthResult;
  });

  const reauthOauthStart = implementer.auth.reauthOauthStart.handler(async ({ input, context }) => {
    const ports = context.authPorts;
    const user = userOf(context);
    const version = principalVersionOf(context);
    if (version === null) fail(401, "unauthorized");
    if (!isOAuthProvider(input.provider)) fail(404, "not_found");
    const bound = await one<{ email: string | null }>(
      ports.db,
      "SELECT email FROM user_identities WHERE user_id = $id AND provider = $provider",
      { id: user.id, provider: input.provider },
    );
    if (!bound) fail(404, "identity_not_found");
    const returnTo = safeReturnTo(input.returnTo);
    const url = await beginOAuth(ports, context, input.provider, {
      provider: input.provider,
      intent: "reauth",
      uid: user.id,
      ver: version,
      returnTo,
      hint: bound.email ?? undefined,
    });
    if (!url) fail(409, "oauth_unavailable");
    return { url };
  });

  const oauthStart = implementer.me.identities.oauthStart.handler(async ({ input, context }) => {
    const ports = context.authPorts;
    const user = userOf(context);
    let version: number;
    if (user.isAnonymous) {
      const principalVersion = principalVersionOf(context);
      if (principalVersion === null) fail(401, "unauthorized");
      version = principalVersion;
    } else {
      version = (await requireReauthIn(context, ports)).version;
    }
    if (!isOAuthProvider(input.provider)) fail(404, "not_found");
    if (await identityPresence(ports.db, user.id, input.provider)) fail(409, "provider_already_linked");
    const returnTo = safeReturnTo(input.returnTo);
    const url = await beginOAuth(ports, context, input.provider, {
      provider: input.provider,
      intent: "bind",
      uid: user.id,
      ver: version,
      returnTo,
    });
    if (!url) fail(409, "oauth_unavailable");
    return { url };
  });

  const identitiesGet = implementer.me.identities.get.handler(async ({ context }) => {
    const ports = context.authPorts;
    const user = userOf(context);
    const version = principalVersionOf(context);
    const row = await one<IdentityRow>(
      ports.db,
      "SELECT email, email_verified_at, password_hash, pending_email, pending_email_at FROM users WHERE id = $id",
      { id: user.id },
    );
    const linked = await all<{ provider: string; email: string | null; created_at: string }>(
      ports.db,
      "SELECT provider, email, created_at FROM user_identities WHERE user_id = $id ORDER BY created_at",
      { id: user.id },
    );
    const reauth = await readReauth(
      { env: { AUTH_SECRET: ports.authSecret } },
      cookieValue(context.cookieHeader, REAUTH_COOKIE),
    );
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
    return IdentitySummarySchema.parse({
      email:
        emailMethod && emailMethod.kind !== "none"
          ? { email: emailMethod.email, verified: emailMethod.kind === "verified" }
          : null,
      pendingEmail: row ? pendingEmailOf(row) : null,
      oauth: oauthLinks,
      methods: hasEmailMethod ? ["email", ...Object.keys(oauthLinks)] : Object.keys(oauthLinks),
      reauthExpiresAt: active ? new Date(reauth.exp).toISOString() : null,
    });
  });

  const bindEmail = implementer.me.identities.bindEmail.handler(async ({ input, context }) => {
    const ports = context.authPorts;
    const user = userOf(context);
    const row = await one<{
      email: string | null;
      password_hash: string | null;
      lang: unknown;
      is_anonymous: number;
    }>(ports.db, "SELECT email, password_hash, lang, is_anonymous FROM users WHERE id = $id", { id: user.id });
    if (!row) fail(404, "not_found");
    const anonymous = row.is_anonymous === 1;
    if (!anonymous) await requireReauthIn(context, ports);
    if (row.email !== null || row.password_hash !== null) fail(409, "email_already_linked");
    await releaseStaleLinkedEmail(ports.db, input.email, user.id);
    if (await emailOwnedByAnother(ports.db, input.email, user.id)) fail(409, "email_taken");
    await enforcePasswordPolicy({ password: input.password, email: input.email, name: user.name });
    const hash = await hashPassword(input.password);
    const updated = await run(
      ports.db,
      `UPDATE users SET pending_email = $email, pending_email_at = $at, pending_password_hash = $hash
       WHERE id = $id AND ${LACKS_EMAIL_LOGIN_METHOD}${anonymous ? " AND is_anonymous = 1" : ""}`,
      { id: user.id, email: input.email, at: nowIso(), hash },
    );
    if (!updated.meta.changes) fail(409, "email_already_linked");
    const token = await sealAccountToken(
      { env: ports.llm },
      "email_change_verify",
      user.id,
      emailVerifyBinding(input.email),
    );
    context.waitUntil?.(
      sendEmailBindVerifyEmail(ports.llm, {
        to: input.email,
        lang: coerceLang(row.lang),
        name: user.name,
        link: `${publicBaseOf(ports, context)}/verify-email#bind=${token}`,
        minutes: EMAIL_CHANGE_TTL_MINUTES,
      }).catch((error: unknown) => {
        console.warn("[auth] email bind mail failed:", error instanceof Error ? error.message : typeof error);
      }),
    );
    return { email: input.email, verified: false } satisfies BindEmailResult;
  });

  const unbind = implementer.me.identities.unbind.handler(async ({ input, context }) => {
    const ports = context.authPorts;
    const user = userOf(context);
    const { exp } = await requireReauthIn(context, ports);
    const method = input.method;
    if (method !== "email" && !isOAuthProvider(method)) fail(404, "not_found");
    if (method === "email") {
      const updated = await run(
        ports.db,
        `UPDATE users
         SET email = NULL, password_hash = NULL, email_verified_at = NULL, ${CLEAR_PENDING_EMAIL},
             session_version = session_version + 1
         WHERE id = $id
           AND ${HAS_EMAIL_LOGIN_METHOD}
           AND EXISTS (SELECT 1 FROM user_identities WHERE user_id = $id)`,
        { id: user.id },
      );
      if (!updated.meta.changes) await failUnbind(ports.db, user.id, method);
      else await ports.revokeUserSessions(user.id);
    } else {
      const results = await batch(ports.db, [
        {
          sql: `UPDATE users SET session_version = session_version + 1 WHERE id = $id AND ${OAUTH_UNBIND_ALLOWED}`,
          params: { id: user.id, provider: method },
        },
        {
          sql: `DELETE FROM user_identities WHERE user_id = $id AND provider = $provider AND ${OAUTH_UNBIND_ALLOWED}`,
          params: { id: user.id, provider: method },
        },
      ]);
      if (!results[0]?.meta.changes) await failUnbind(ports.db, user.id, method);
      else await ports.revokeUserSessions(user.id);
    }
    await resumeSessionWithReauth(ports, context, user, exp);
    return undefined;
  });

  const passwordForgot = implementer.auth.passwordForgot.handler(async ({ input, context }) => {
    const ports = context.authPorts;
    const row = await one<ResetAccountRow>(
      ports.db,
      "SELECT id, name, email, password_hash, lang, disabled_at FROM users WHERE email = $email",
      { email: input.email },
    );
    const account = row?.password_hash && row.email && row.disabled_at === null ? row : null;
    const token = await sealAccountToken(
      { env: ports.llm },
      "password_reset",
      account?.id ?? "",
      passwordResetBinding(account?.password_hash ?? DUMMY_HASH, account?.email ?? null),
    );
    if (account?.email) {
      const allowed = await allowIdentifierByEnv(
        ports.rateLimiter,
        FORGOT_EMAIL_SCOPE,
        account.email,
        1,
        FORGOT_EMAIL_COOLDOWN_MS,
      );
      if (allowed) {
        const mail = {
          to: account.email,
          lang: coerceLang(account.lang),
          link: `${publicBaseOf(ports, context)}/reset-password#token=${token}`,
        };
        context.waitUntil?.(
          sendPasswordResetEmail(ports.llm, { ...mail, minutes: PASSWORD_RESET_TTL_MINUTES }).catch(
            (error: unknown) => {
              console.warn("[auth] password reset mail failed:", error instanceof Error ? error.message : typeof error);
            },
          ),
        );
      }
    }
    return undefined;
  });

  const passwordReset = implementer.auth.passwordReset.handler(async ({ input, context }) => {
    const ports = context.authPorts;
    const claims = await openAccountToken({ env: ports.llm }, "password_reset", input.token, async (uid) => {
      const row = await one<ResetAccountRow>(
        ports.db,
        "SELECT id, name, email, password_hash, lang, disabled_at FROM users WHERE id = $id",
        { id: uid },
      );
      return [row?.password_hash && row.email ? passwordResetBinding(row.password_hash, row.email) : null, row];
    });
    const row = claims?.context;
    if (!claims || !row?.password_hash || !row.email || row.disabled_at !== null) fail(400, "reset_token_invalid");
    await enforcePasswordPolicy({ password: input.password, email: row.email, name: row.name });
    const result = await run(
      ports.db,
      `UPDATE users SET password_hash = $next, ${CLEAR_PENDING_EMAIL}, session_version = session_version + 1
       WHERE id = $id AND password_hash = $current AND email = $email`,
      { id: row.id, next: await hashPassword(input.password), current: row.password_hash, email: row.email },
    );
    if (!result.meta.changes) fail(400, "reset_token_invalid");
    await ports.revokeUserSessions(row.id);
    await clearIdentifierLimitByEnv(ports.rateLimiter, LOGIN_FAIL_SCOPE, row.email);
    return undefined;
  });

  return {
    auth: {
      login,
      register,
      signup,
      logout,
      providers,
      emailVerify,
      emailVerifyInfo,
      emailVerifyTarget,
      emailVerifyResend,
      passwordForgot,
      passwordReset,
      emailChangeVerify,
      reauthPassword,
      reauthOauthStart,
    },
    me: {
      get: meGet,
      update: meUpdate,
      delete: meDelete,
      profile: meProfile,
      preferences: { get: prefsGet, update: prefsUpdate },
      avatar: { upload: avatarUpload, remove: avatarRemove },
      password: mePassword,
      emailChange,
      emailChangeCancel,
      identities: { get: identitiesGet, oauthStart, bindEmail, unbind },
    },
    avatars: { get: avatarGet },
  };
}
