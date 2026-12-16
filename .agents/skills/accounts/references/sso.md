# Third-party SSO setup (Google & Facebook)

Apple sign-in is retired (2026-11-21): Sign in with Apple requires a paid Apple Developer Program membership and a native App ID; SSO converged to Google + Facebook (revisit only if the university legal entity applies for a fee waiver). `OAUTH_PROVIDERS` contains no `apple`.

Either credential pair left empty disables that provider (button redirects to `/login?error=oauth_unavailable`; `GET /api/auth/providers` omits it) without affecting anything else. Bindings: `GOOGLE_CLIENT_ID` / `FACEBOOK_APP_ID` are text bindings; `GOOGLE_CLIENT_SECRET` / `FACEBOOK_APP_SECRET` are secrets. The callback is `<PUBLIC_BASE_URL>/api/auth/oauth/<provider>/callback` and MUST match the console-registered redirect URI **character for character**.

## Google

Two values: `GOOGLE_CLIENT_ID` (text binding, public, ends `.apps.googleusercontent.com`) and `GOOGLE_CLIENT_SECRET` (secret, starts `GOCSPX-`).

### 1. Create the OAuth client

1. Google Cloud Console → create/select a project.
2. Google Auth Platform (legacy: "APIs & Services → OAuth consent screen"): brand setup — app name, support email, audience **External**.
3. Clients → Create client: type **Web application**; authorized redirect URIs:
   - local: `http://localhost:5173/api/auth/oauth/google/callback`
   - remote dev: `https://dev.socrates.g36maid.dev/api/auth/oauth/google/callback`
   - production: `https://socrates.g36maid.dev/api/auth/oauth/google/callback`
4. Copy the Client ID and secret immediately — the new console shows the secret **only once**.

> While in Testing mode, only accounts on the test-users list can sign in (max 100). For everyone else, publish the app as production (requires a privacy policy URL).

### 2. Local dev

`apps/web/.env.local` (gitignored; if `apps/web/.dev.vars` exists, dev reads that file instead — pick one channel):

```dotenv
PUBLIC_BASE_URL=http://localhost:5173
GOOGLE_CLIENT_ID=xxxxxxxx.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-xxxxxxxx
```

Restart `pnpm dev`, then test at `http://localhost:5173/login`.

### 3. Production

- `GOOGLE_CLIENT_SECRET`: GitHub Actions repo secret, injected by the Deploy workflow via `--secrets-file`.
- `GOOGLE_CLIENT_ID`: text binding — production reads no `.env*`; the value comes from the GitHub repo variable, brought in at build time. Empty = Google login disabled, deploy proceeds normally.
- `PUBLIC_BASE_URL`: defaults to the production domain; MUST match the console-registered redirect URI.

### 4. Rotate the client secret

1. Google Auth Platform → Clients → the client → **Add secret**; copy the new secret. Old and new are both valid during the transition.
2. Update everywhere: local `.env.local` (restart dev); production repo secret (rerun the Deploy workflow).
3. Sign in once with the new secret to confirm.
4. Disable the old secret in the console, verify sign-in still works, then delete it.

Rotating the secret alone never changes the Client ID or existing accounts: accounts bind to the Google user ID, not the secret.

### 5. Replace the whole OAuth client (new Client ID)

1. Create the client in the new project with identical redirect URIs.
2. Update `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` (local `.env.local`, production repo variable + secret).
3. Existing Google sign-ins are unaffected: the same Google account yields the same `sub` under different clients.
4. Confirm sign-in, then delete the old client.

## Facebook (#207)

### Keys

`FACEBOOK_APP_ID` (text binding) and `FACEBOOK_APP_SECRET` (secret, App Dashboard → Settings). Either empty = Facebook login disabled.

### Create the Meta App

1. https://developers.facebook.com/ → Create App (Business or Consumer; only Facebook Login is used).
2. Add the **Facebook Login** product → Settings → **Valid OAuth Redirect URIs**:
   - local: `http://localhost:5173/api/auth/oauth/facebook/callback`
   - remote dev: `https://dev.socrates.g36maid.dev/api/auth/oauth/facebook/callback`
   - production: `https://socrates.g36maid.dev/api/auth/oauth/facebook/callback`
3. Graph API version pinned **`v27.0`** (current latest; bumping means changing the three constants in `packages/auth/src/oauth.ts` + this line).
4. Production: `FACEBOOK_APP_ID` as a GitHub repo variable (build-time, same channel as `GOOGLE_CLIENT_ID`); `FACEBOOK_APP_SECRET` as the same-named repo secret.

### Flow & identity

- Standard web code flow: dialog (`scope=email`, state) → server-side token exchange → `GET /me?fields=id,name,email` with `appsecret_proof` (HMAC-SHA256 of the access token with the app secret — Meta's anti-token-forgery hardening). Meta has no nonce/PKCE; CSRF relies on the state cookie (same HMAC `socrates_oauth` as Google).
- Identity is always `(facebook, id)` — never email. Meta has no `email_verified` signal: email is informational (accounts are created even without email; `user_identities.email` NULL).
- The access token is used once and never persisted (only id/name/email are read, then discarded).

### Data-retention facts (verified 2026-11-21, #207 acceptance)

| Fact | Content |
| --- | --- |
| What we store | One `users` row (name, lang) + one `user_identities` row (`(provider, sub)`, email informational). **No** Meta access token, no Graph data beyond email, no content traffic — pure auth. |
| Meta-side retention | Meta retains app-activity records per its platform terms (we never touch them). Token lifetime is Meta-managed. |
| User deletion right | Meta's terms require a **Data Deletion Instructions URL** — set it in the Meta App Dashboard, pointing at the account-deletion instructions page. |
| Student data (ZDR) | Facebook login provides identity only; conversation content rides the ZDR-reviewed platform chain (see the `providers` skill), never the SSO path. |

## Common errors

| Symptom | Cause | Fix |
| --- | --- | --- |
| `/login?error=oauth_unavailable` | ID or secret unset | Fill in, restart dev or redeploy |
| Google shows `redirect_uri_mismatch` | `PUBLIC_BASE_URL` vs console URI mismatch, or console change not propagated | Check scheme/domain/port/path exactly; changes can take minutes |
| `/login?error=oauth_failed` | wrong/disabled secret, user cancelled, verification failed | Confirm the current secret; check server logs |
| `/login?error=oauth_state_invalid` | request older than 10 min, or cookie missing | Retry the sign-in |
| `/login?error=oauth_email_unverified` | the Google account's mailbox is unverified | User verifies their mailbox with Google first |
| "Access blocked: app not verified" | app still in Testing mode, user not on the test list | Add the test user, or publish as production |
