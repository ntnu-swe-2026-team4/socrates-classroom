---
name: accounts
description: >-
  Account & permission model for Socrates Classroom: Discord-style no-mode
  relationship model (user/teacher/student/guest), guest lifecycle and BYOK
  guardrail, email-verification gates, session revocation, per-role capability
  matrix, password hashing parameter trade-offs, and third-party SSO
  (Google/Facebook) setup. Use when touching auth, identities, sessions,
  invitations, guests, password hashing, or OAuth providers.
---

# Accounts & permissions

Code SSOTs: `packages/auth/src/orpc/*` (handlers), `packages/lib/src/session.ts` (HMAC cookie + PBKDF2), `packages/lib/src/principal.ts` (edge↔DO identity contract), `packages/contract` schemas (authorization shapes). API shapes live in the generated specs (`packages/contract/specs/openapi.json`); authorization semantics live in the handlers. SSO console setup: [`./references/sso.md`](./references/sso.md). Password hashing parameters (PBKDF2 100k vs the OWASP baseline, anti-timing dummy hash): [`./references/password-hashing.md`](./references/password-hashing.md). Per-role capability matrix (admin/teacher/student/guest, verified against the oRPC contract): [`./references/role-matrix.md`](./references/role-matrix.md).

## Relationship model (Discord-style, no modes)

- The server records **no teacher/student mode**. Any signed-in `user` who creates a classroom is that classroom's `teacher` (`classrooms.teacher_id`); `student` is a relationship created by classroom invitation (`members`); `guest` is an activity-scoped participant (`activity_participants`, from activity invite links, session dies with the activity). Front-end "teacher/student view" is a client-side navigation preference (`localStorage`) with zero authorization meaning.
- `admin` is an account flag (`is_admin`), flat with no `super_admin`: an admin promotes/demotes other accounts through `PATCH /admin/users/{id}/admin` (`platform.users.setAdmin`, audit-logged as `admin_user.promote`/`admin_user.demote`, demotion bumps `session_version` and calls `revokeUserSessions`). The last active admin (`is_admin = 1 AND disabled_at IS NULL`) cannot be demoted, disabled, or deleted (`409 last_admin` atomic SQL guard). It only unlocks `/admin/*` account-level operations — no God Mode over private or classroom dialogues.
- One user can be student in many classrooms and teacher of many classrooms simultaneously. Removing a member deletes only the `members` row; the account, other classrooms, posts, and past `activity_participants` remain, but classroom-derived access is revoked.
- Personal reports authorize by the participant's account; class reports by `classrooms.teacher_id`.
- Test-mode activities (`activities.mode='test'`, teacher slots) are invisible to students; the retired per-classroom preview account (#169) must not return.

## Guest lifecycle & cost guardrail

- Guests need no account: one-click solo trial (`socrates_guest` cookie, 24 h, no `users` row) or activity participation (`socrates_participant` cookie, dies with the activity). Guests never reclaim history; becoming a member goes through the classroom-invite signup window (`POST /api/auth/register`). Signed-in users joining via activity invite get `kind='guest'` + recorded `user_id`; later classroom joining upgrades via `ensureParticipant`.
- **Guest BYOK guardrail (#743)**: all guest traffic — solo trial and `kind='guest'` participants — MUST NOT consume any `teacher_keys`/`admin_keys`; the gateway MUST scope to `platform:<trafficClass>` only (mock in test env).

## Password policy (#617)

Every password-**setting** entry point (`signup`, `register`, `auth/password/reset`, `me/password` `newPassword`, `me/identities/email` bind, admin user create) enforces, server-side in `packages/auth/src/password-policy.ts`:

- **Length 15–128** (`PASSWORD_MIN`/`PASSWORD_MAX` in `packages/contract` are the single source of truth; `LoginInputSchema` stays `min(8)` so existing short-password users can still log in — new rules apply only when setting a password, per NIST SP 800-63B; no periodic rotation, no forced resets).
- **Layer 1 — zxcvbn** (`@zxcvbn-ts/core` + `language-common`, lazy module singleton): reject when estimated score < 3 (covers passwords-common/diceware lists, keyboard patterns, l33t, repetition) or when any match comes from the `userInputs` dictionary (email full text + local part split on `._+-`, name full text + whitespace split; ≥3-character tokens only) — `422 weak_password`.
- **Layer 2 — HIBP** Pwned Passwords range API: SHA-1 prefix-5 k-anonymity lookup with `Add-Padding`; a matching suffix with count > 0 → `422 common_password` (padding rows have count 0). Runs only after zxcvbn passes; **fail-open** on timeout (3 s) / non-200 / fetch error (log only) so an external outage cannot block signups; zxcvbn is pure CPU and unaffected.
- **Length errors (#684)**: out-of-bound lengths return dedicated 422 codes — `password_too_short` / `password_too_long` — with `vars` carrying `min`/`max` interpolated into the localized message. `NewPasswordFieldSchema` (`packages/contract`) tags its custom issue with `{error, vars}`; the oRPC error shell (`apps/server/src/orpc.ts`) projects an unanimous set of declared issues into the dedicated localized 422 and falls back to generic `validation` when any other field (e.g. email) also fails. Login (`LoginInputSchema`) keeps its inline `min(8)` and stays generic `validation`.
- HTTP statuses and error codes are declared in `packages/contract/src/orpc/contract-base.ts` + `orpc/errors.ts`; user-facing strings come from `packages/lib/src/messages.ts` and the web `api_err_*` i18n keys (never raw server messages).

## Email verification & login-method gates

`users.email_verified_at` means "this email is verified by the account owner". Gate semantics live in `packages/auth/src/orpc/handlers.ts` / the session layer:

- **Account-level hard gate (#437)**: an account MUST have at least one verified method (any `user_identities`, or `email_verified_at IS NOT NULL`). Unverified email-only accounts get a session (for resend/logout) but every other REST API answers `403 email_unverified` and WebSocket upgrades are refused.
- **Method-level gate**: an unverified email+password MUST NOT authenticate. If the account has SSO bound and `email_verified_at IS NULL`, login returns `403 email_unverified` (no session).
- **Unbind protection**: removing a login method requires re-auth and MUST leave at least one verified method (`409 last_verified_method`); unbind/password change bumps `session_version` (other devices log out).
- **Stale takeover**: email-only accounts unverified for `EMAIL_VERIFY_TTL_HOURS` (24 h) count as unproven; the address can be re-registered by someone else (bumping `session_version`). Verified addresses never apply, and an account that holds any `user_identities` row is NEVER reused: a re-register must not land inside an account someone else can still open through SSO. A stale unverified address on such an account (legacy rows from before #942) is released instead — signup, register, email change and email bind clear its `email`/`password_hash` and the claimant proceeds on their own account (#942).
- **Email change & email bind (#942)**: an address MUST be proven before it reaches `users.email` on an existing account. Both flows stage it in `pending_email` (bind also stages `pending_password_hash`), mail a link to the new address, and promote atomically on verify (bind sets `email`, `password_hash` and `email_verified_at` together). No `session_version` bump. A pending address reserves nothing: it never blocks signup, register, or another account's pending claim (no UNIQUE on `pending_email`); the first to verify owns the address through UNIQUE `users.email`, and a late promote answers `409 email_taken`. The window uses one cutoff (`EMAIL_CHANGE_TTL_MINUTES`): expired pendings display as none and cannot promote, regardless of token TTL. Cancel, email unbind, password change and password reset all clear the pending columns, so a staged address never outlives a credential change.
- **Purpose-separated tokens**: verification, password reset, and email-change-cancel letters share the token machinery but use distinct purpose keys (`email_verify`, `email_change_verify`, `password_reset`, `email_change_cancel`); TTLs come from `ACCOUNT_TOKEN_TTL_MS` in `packages/lib` (issue and verification capped by the same source).
- **Revocation is push-based**: `revokeUserSessions(env, userId)` fans out to Chat/SoloChat/ClassroomEvents disconnect RPCs; every new production revocation site MUST call that port (`apps/server/src/revocation.ts`), including admin demotion.
