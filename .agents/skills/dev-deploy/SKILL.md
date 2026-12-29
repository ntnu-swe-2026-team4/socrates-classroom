---
name: dev-deploy
description: >-
  Local development and Cloudflare deploy runbook for Socrates Classroom:
  .env.local secrets, .dev.vars precedence, seed fixtures, D1 migrations, cf
  CLI build/deploy, GitHub Actions CI/CD topology, Cloudflare Access on the
  dev server, and Cloudflare for SaaS custom hostnames. Use when setting up a
  dev environment, debugging secrets/migrations, adding a binding or secret,
  changing deploy workflows, or touching custom domains.
---

# Local dev & deploy

Command SSOTs: root `AGENTS.md` (global commands), `apps/web/AGENTS.md` (web commands), `apps/web/cloudflare.config.ts` (bindings). CI topology SSOT: `.github/workflows/{ci,deploy,release}.yml`. D1 schema SSOT: `apps/server/migrations/*.sql`.

## Local dev essentials

- No config file is needed for UI/landing (default `LLM_PROVIDER=mock`, offline faux model). To test login or teacher keys you MUST create `apps/web/.env.local`: `cp apps/web/.env.example apps/web/.env.local` and fill `AUTH_SECRET` (`openssl rand -base64 32`).
  - Missing `AUTH_SECRET`: every session-issuing path 500s `internal_error` (server logs `AUTH_SECRET is not set`; `packages/lib/src/session.ts` `secretOf()` fails fast).
  - Missing `BYOK_ENC_KEY`: only `/settings/keys*` endpoints 500.
- Restart `pnpm dev` after editing `.env.local` — the server loads it once at startup.
- **`.dev.vars` wholesale shadowing**: if `apps/web/.dev.vars` exists, dev reads vars/secrets from it INSTEAD of `.env.local`/process env, with no warning. Pick one channel and delete the other. `pnpm seed` and the vite missing-secrets warning follow the same precedence.
- Whole dev flow needs no Cloudflare account by default (D1/R2/DOs are local in `apps/web/.cloudflare/state/`). Only `CF_REMOTE_AI=true` (real Workers AI dialogue) needs `cf auth login`.
- Schema SSOT is `apps/server/migrations/*.sql`; `pnpm migrate` applies them locally (`--persist-to .cloudflare/state` must match the dev server's state dir). Changing `cloudflare.config.ts` makes local data "disappear" — persistence scope is keyed by config hash; restart dev (auto-migrates) or rerun `pnpm migrate`.
- Production has always run forward migrations (since 2026-11-10); never rewrite applied files. D1 enforces foreign keys — `DROP TABLE` on a referenced table cascades; back up, drop leaf-first, recreate, backfill (verified by `tests/migrations.test.ts`).
- Production preview: `pnpm exec vite build --mode development && pnpm exec vite preview` runs the built assets + worker in workerd with local bindings (mock LLM, no AI binding). The shell carries the strict CSP policy — the relaxed `LOCAL_DEV_SECURITY_HEADERS` applies only to the Vite dev shell (detected by its `/@vite/client` marker on localhost). `pnpm --filter @socrates/web run test:e2e:strict` drives this preview with Playwright.

## Demo fixtures & demo environment (#130, #796)

`pnpm seed` (dev server or production running; token-gated — header `x-seed-token` must match `SEED_TOKEN`, in ANY environment; leave `SEED_TOKEN` empty in production to disable, the endpoint 404s on an empty token) resets `apps/server/src/seed.ts`'s fixture: 8 fixed-id accounts (1 admin, 2 teachers, 5 students; shared password `demo-demo`), 2 classrooms. In non-dev environments the admin fixture is seeded disabled with a discarded random password — no usable admin credential exists outside dev; re-enable it (and set a fresh password) only via out-of-band SQL if production admin access is genuinely needed. Re-seed = reset-then-rebuild: fixture accounts upsert idempotently by id/email, while each demo classroom's activities, dialogue projections (`activity_participants` cascades `chat_turn_events`), pseudonyms, activity invites and report content are cleared and rebuilt; members and join codes are kept and corrected back to fixture values. Report rows only reset content and increment `run_episode`, so `reportInstanceId` (the workflow instance id) never collides on re-runs. Rerun to repair a broken fixture account or a wrecked demo classroom (ids unchanged; other classrooms and real users untouched).

After the D1 reset, `pnpm seed` drives `apps/server/src/demo-drive.ts` over the real pipeline: 2 fixture students (王小明／李美玲) plus their teacher 陳老師, all in「高二哲學選修 A」, converse turn-by-turn over WebSocket with scripted stances, and Socrates replies plus the post-finish argument-tree reports come from the configured LLM pipeline (faux content under `LLM_PROVIDER=mock`) — no hand-seeded fake data. Every scripted turn waits for a real Socrates reply (a `settled` event with a `done` outcome) before the next, so an LLM outage fails the seed instead of leaving the demo hollow; the script then waits for the report to settle (`ready` or `partial`).

- Reset D1 fixtures only (skip dialogue/report generation): `pnpm --filter @socrates/server seed -- --skip-dialogues`
- Pre-demo verification: `pnpm verify` walks login → classroom → dialogue (WebSocket transcript replay) → argument tree (report `ready` or `partial` + analysis + positions + axes) → dashboard (`/me/reports` + `/admin/overview`) against the same `SEED_BASE` (default `http://localhost:5173`); a non-local `SEED_BASE` (or `--production`) sets production mode, where a parked admin's failed login (401/403) is tolerated and the admin overview is skipped. It prints `OK` only when every step passes and exits non-zero otherwise. Demo account password is the public fixture password (`demo-demo`) — never point a demo environment at real user data.
- `/dev/accounts` lists fixture accounts with one-click login (`POST /api/dev/login` also repairs legacy rows' `is_admin`). `/api/dev/*` except `/api/dev/seed` exists only when `ENVIRONMENT=dev` (404 otherwise; production dry-run proves it).

### Production demo environment (#796)

To stage the 12/30 demo on production, set the `SEED_TOKEN` secret for production, then run:

```bash
SEED_BASE=https://<production-host> SEED_TOKEN=<token> pnpm seed
SEED_BASE=https://<production-host> pnpm verify
```

`pnpm seed` resets the demo classroom first, then generates the 2 students' (and their teacher's) dialogues and reports through the real pipeline (consumes that environment's LLM quota) and waits for the report to settle (`ready`/`partial`); `pnpm verify` must print all-green before the show. To keep production un-seedable, leave `SEED_TOKEN` empty (endpoint 404s on an empty token).

## Deploy flow (cf CLI)

All `cf` commands run inside `apps/web` (where `cloudflare.config.ts` lives). The repo pins `cf@1.0.0-beta.26` in `apps/web/package.json`; upstream `cf` 1.0 went GA 2026-12-08 (1.1.0 on 2026-12-10) and declares engines `^22.23.0 || ^24.22.0 || ^26.12.0` — Bun is unsupported either way. Credentials are independent of `wrangler login`; CI uses `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID`.

```bash
cf auth login
cf build                                        # one build → .cloudflare/output/v1/
cf d1 migrations apply $D1_DATABASE_ID --dir ../server/migrations
cf deploy --prebuilt --mode production --secrets-file .env.production.local
```

- `--secrets-file` (dotenv) is the ONLY secrets channel; cf expands `$VAR`/`${VAR}` — avoid `$` in secret values. It uploads secrets only, never text bindings (their production values come from config; empty = member skipped).
- Environments (`--mode`): dev server `socrates-classroom-dev` at `https://dev.socrates.g36maid.dev` (D1 `socrates-dev`), production `socrates-classroom` at `https://socrates.g36maid.dev` (D1 `socrates`); exact resource UUIDs live in `cloudflare.config.ts`.
- Dry-run needs no credentials (`cf deploy --prebuilt --mode production --dry-run`) — fork-PR safe.
- Retiring a DO class (#531): `exports` is declarative reconciliation — a provisioned namespace without an `exports` entry fails deploy with `orphaned_provisioned_namespace`; a `state: "deleted"` tombstone deletes the namespace **permanently** (storage destroyed, irreversible, no rollback across lifecycle changes). Remove the tombstone once reconciliation marks it stale.

## CI/CD topology (authoritative files: `.github/workflows/{ci,deploy,release}.yml` — read them, don't rely on paraphrase)

Non-obvious judgments the workflow files cannot state inline:

- **D1 migration IDs are read from the build artifact** (`worker.config.json` under the Build Output), never from env — this is what prevents cross-environment migration mistakes. The Build Output path is version-locked: `v0/` up to `cf@1.0.0-beta.26`, `v1/` from cf ≥ 1.0.0 (the repo pins `cf@1.4.0`) — bumping `cf` in `apps/web/package.json` across that boundary requires updating the path in `deploy.yml`, `ci.yml`, and `apps/web/dev/check-built-shell.ts` in the same change.
- **Conditional secrets surface only at deploy preflight**: PR CI checks bindings the built output actually declares, so a secret enabled only in a remote environment passes PR CI and fails at deploy (`::error` on missing values). Secrets live in the `dev`/`production` GitHub Environments; dev uses independent values.
- Release flow: Release PR titled `chore(release): vX.Y.Z` merged to main → `release.yml` tags + GitHub Release → `deploy.yml` production (Required Reviewers). Pushing a `v*` tag is the hotfix path.

## Dev server protection (Cloudflare Access)

The remote dev server keeps `ENVIRONMENT="dev"` (team `/dev` console + `SEED_TOKEN`-gated `/api/dev/seed`), so it MUST sit behind Cloudflare Zero Trust Access and send `X-Robots-Tag: noindex, nofollow` (see the demo-environment section above for the seeding flow):

1. GitHub OAuth App (org `ntnu-swe-2026-team4` → Developer settings): Homepage `https://g36maid.cloudflareaccess.com`; callback `https://g36maid.cloudflareaccess.com/cdn-cgi/access/callback`.
2. Register GitHub as a Zero Trust IdP (Zero Trust → Integrations → Identity providers; Free plan includes 50 seats, re-verified 2026-12-15).
3. Self-hosted Access application for `dev.socrates.g36maid.dev`: Policy 1 Allow → GitHub Organization `ntnu-swe-2026-team4`; Policy 2 Service Auth → `cf zero-trust access service-tokens create`, send `CF-Access-Client-Id`/`CF-Access-Client-Secret` headers for automation (`/health`, `/api/dev/seed`).
4. If someone logged in before joining the org, Cloudflare cached the rejection: revoke the Cloudflare OAuth app in their GitHub Settings → Applications, then sign in again.

Custom Domains auto-issue multi-level subdomain certificates (no paid ACM) and do not conflict with this zone's `*.g36maid.dev` tunnel wildcard — MUST NOT add a `*/*` Worker route.

## Third-party-zone domains (Cloudflare for SaaS)

Serving under someone else's zone (e.g. `socrates.ntnu.cc`) MUST use a SaaS custom hostname — a plain CNAME to `socrates.g36maid.dev` gives Error 1014 (proxied) or a TLS handshake failure (DNS-only). Current setup (verified 2026-11-24):

- This zone: `saas.g36maid.dev` `AAAA 100::` Proxied (originless fallback-origin shell — MUST NOT delete), fallback origin `saas.g36maid.dev`, custom hostname `socrates.ntnu.cc` (DV, `txt` DCV, Google Trust Services), redirect ruleset phase `http_request_dynamic_redirect`: `http.host eq "socrates.ntnu.cc"` → 301 `concat("https://socrates.g36maid.dev", http.request.uri.path)`, `preserve_query_string: true`.
- Third-party panel needs three records: `_cf-custom-hostname` TXT (ownership), `_acme-challenge` TXT (DCV), `CNAME @ → saas.g36maid.dev` **DNS-only**. TXT values are operational state — MUST NOT go into the repo; read current values from Custom Hostnames → `ownership_verification` / `ssl.validation_records`.
- Commands (run in `apps/web`):

```bash
cf dns records create --zone g36maid.dev --body '{"type":"AAAA","name":"saas","content":"100::","proxied":true}'
cf custom-hostnames fallback-origin update --zone g36maid.dev --origin saas.g36maid.dev
cf custom-hostnames create --zone g36maid.dev --hostname socrates.ntnu.cc --ssl-method txt --ssl-type dv
cf rulesets create --zone g36maid.dev --body '{"name":"Redirects","kind":"zone","phase":"http_request_dynamic_redirect","rules":[…]}'
```

- `cf rulesets create`/`entrypoint update` may demand `--id` when the entrypoint ruleset doesn't exist yet — use `--body` with raw JSON instead.
- Zone without SaaS enabled returns `[1456] Access to configure this resource has not been granted…` → Dashboard → SSL/TLS → Custom Hostnames → Enable (first 100 hostnames free).
- Why a 301 instead of serving directly: `PUBLIC_BASE_URL`, OAuth redirect URIs, and the host-only session cookie are all bound to `socrates.g36maid.dev` — serving the SPA on a third-party host would bounce logins to the canonical domain and break `OAUTH_COOKIE`. Changing the canonical requires swapping `PUBLIC_BASE_URL`, OAuth URIs, and deploy config together.
- Renewal: auto (Google Trust Services, expires 2027-02-22); `_acme-challenge` TXT may need a fresh token before renewal — update the panel from `ssl.validation_records`, or switch to delegated DCV (`CNAME _acme-challenge → <hostname>.<hash>.dcv.cloudflare.com`).
- Verify: `cf custom-hostnames get <id> --zone g36maid.dev` (both `status` active); `curl -sI "https://socrates.ntnu.cc/classrooms/abc?x=1"` → 301 preserving path+query; `curl -sI https://socrates.g36maid.dev/` → 200.

## Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| `cloudflare.config.ts loading is not supported on Bun` | run cf with Node ≥ 26.12 (`npx cf`, never `bun cf`) |
| `wrangler is declared … but is not installed` | `pnpm install` at repo root |
| `No lock file has been detected …` | workspace reminder; ignorable (lockfile at repo root) |
| `More than one account available …` | set `CLOUDFLARE_ACCOUNT_ID` or config `accountId` |
| No AI response after deploy | secrets not uploaded, or the whole pool 429ing |
| Safari 401 on localhost login | re-login via `/dev/accounts` or `/login` after confirming the dev server; Safari lacks the HTTP-localhost `Secure`-cookie exception (bugs.webkit.org #232088) |
| `Port 5173 is already in use` | kill the stale process — 5173 is a fixed contract (Google OAuth redirect URIs match it verbatim) |
| `pnpm dev` asks for Cloudflare auth | someone set `CF_REMOTE_AI=true` or shell env residue — unset it |
| Local report partially-successful becomes failed | legacy local DB with old CHECK constraints (cf tracks by filename; merged `001_init.sql` is skipped) — delete `apps/web/.cloudflare/state/` |

## Sources

- cf CLI: https://blog.cloudflare.com/cloudflare-cf-cli-launch/ , https://developers.cloudflare.com/cf/ , CI: https://developers.cloudflare.com/cf/ci/ , config reference: https://developers.cloudflare.com/cf/projects/cloudflare-config/ , wrangler migration: https://developers.cloudflare.com/cf/wrangler/
- Workers Custom Domains (verified 2026-12-01): https://developers.cloudflare.com/workers/configuration/routing/custom-domains/
- Zero Trust Access GitHub IdP (verified 2026-12-01): https://developers.cloudflare.com/cloudflare-one/identity/idp-integration/github/
- Send Email bindings (domain onboarding + Workers Paid required before arbitrary recipients): https://developers.cloudflare.com/email-service/configuration/send-bindings/ , pricing: https://developers.cloudflare.com/email-service/platform/pricing/ (verified 2026-11-21)

## Local tracing (#754)

Set `SOCRATES_LOCAL_TRACES=true` in the launching shell for this run only. The opt-in deliberately ignores `.env.local` so later sessions cannot silently capture data. Launch the local dev server with `ENVIRONMENT=dev`, `LLM_PROVIDER=mock` and remote AI disabled. Use synthetic data only. The option is ignored in preview, shared dev and production builds. Local mock traces redact query strings, sample every request and have no persistent export destination. Paths, Durable Object IDs, system instructions, input and output messages, tool arguments and tool results can appear in spans. Disable the opt-in before using any real accounts, keys or classroom content.

Run `pnpm --filter @socrates/server exec vitest run tests/tracing.test.ts` to check registration in workerd. Inspect [the span attributes](https://developers.cloudflare.com/workers/observability/traces/spans-and-attributes/) before using any wider environment.
