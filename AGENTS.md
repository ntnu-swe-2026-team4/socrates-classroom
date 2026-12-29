# AGENTS.md — Socrates Classroom

A classroom debate platform: Socratic one-on-one dialogue, teacher-run classrooms with per-student reports, and a stance star-map — running on **Cloudflare Workers** (oRPC API + React SPA static assets + Durable Objects) with D1, R2, and a Pi Durable dialogue engine.

This root file holds workspace routing, global commands, and the Rule → Enforcer table. Layer-specific rules live in nested `AGENTS.md` files (nearest file wins); operational knowledge lives in `.agents/skills/`.

## Workspace routing map

| Path              | Role                                                                                                                                                                                                                              | Local instructions      |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| `apps/web`        | Deployable full-stack Vite + Cloudflare project (React 19 SPA + `cloudflare.config.ts`)                                                                                                                                           | `apps/web/AGENTS.md`    |
| `apps/server`     | Thin Worker composition root, DO + Workflow exports, D1 migrations, `providers.config.yaml`, integration tests                                                                                                                    | `apps/server/AGENTS.md` |
| `packages/`       | 7-package strict DAG (`contract <- lib <- gateway <- { auth, agent <- { classroom, dialogue } }`)                                                                                                                                 | `packages/AGENTS.md`    |
| `docs/`           | Changelog pipeline only: `docs/changelog.md` + fragments in `docs/changelog.d/` (released by `pnpm changelog:release`)                                                                                                            | —                       |
| `.agents/skills/` | Agent skills: third-party vendored skills + repo-local runbooks (`pi-durable`, `providers`, `accounts`, `dev-deploy`, `scale-design`, `web-assets`, `llm-evals`, `org-board`, `verify-report-lifecycle`, `verify-routing-ledger`) | —                       |

## Global commands

```bash
pnpm install                        # pnpm >= 12, Node >= 26.12 (cf CLI does not support Bun)
prek install                        # optional git pre-commit hooks (biome / yamllint / whitespace)
pnpm dev                            # single full-stack dev server (SPA HMR + workerd + local D1) -> :5173
pnpm seed                           # reset demo fixtures + generate demo dialogues/reports via the real pipeline
pnpm verify                         # pre-demo walkthrough (login -> classroom -> dialogue -> report -> dashboard)
pnpm test:unit                      # all 7 packages' pure Node unit tests (turbo, no workerd) — seconds
pnpm --filter @socrates/<pkg> test  # single-package TDD loop
pnpm test                           # full test graph via Turborepo (packages unit + server workerd + web)
pnpm --filter @socrates/web test:e2e # Playwright e2e across chromium/firefox/webkit (vite preview build, zero Cloudflare credentials, reuses a running pnpm dev locally); add -- --project=chromium for the fastest local loop
pnpm lint && pnpm typecheck         # Biome (incl. noImportCycles) + TS across workspace (turbo)
pnpm docs:check                     # agent-context layout gate (see Rule table)
pnpm specs:check                    # generated OpenAPI/AsyncAPI in sync with the oRPC contract
pnpm changelog:check                # docs/changelog.d fragment hygiene
```

- Single server test: `pnpm --filter @socrates/server exec vitest run -t "<name>"`
- Use the **cf CLI** inside `apps/web` (`cloudflare.config.ts` lives there); never create wrangler config files (`wrangler` stays only as cf's build backend and for `wrangler tail`).
- **Test layering**: pure business-rule, parser, and state-machine unit tests live in their owning package's `packages/<pkg>/test/` (plain Node Vitest, no workerd); `apps/server/tests/` hosts Worker-runtime integration tests only (real DOs, D1, WebSocket). Task graph and cache live in `turbo.json` (cache inputs are scoped per task — e.g. gateway tasks hash `providers.config.yaml` via package-scoped `inputs`, workerd tests run uncached); CI caches `.turbo` per job and forces full reruns on `main`.
- **Test coverage SSOT**: every feature or bug-fix PR adds owning-layer unit/integration tests (`packages/<pkg>/test/` or `apps/server/tests/`); user-visible flows, routes, and UI bug fixes also add Playwright E2E in `apps/web/e2e/*.spec.ts` (red → green).

## Rule → Enforcer table

Every rule below names the mechanism that fails when the rule is broken. If a mistake has no enforcer, that is a bug in this repo — fix it at the highest possible level (architecture → types → lint/CI whose error names the fix → behavioral test), and only write prose for true judgment calls.

| Rule                                                                                                                         | Enforcer                                                                                                                                                                                                                   |
| ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No comments in code/tests/config/SQL/YAML                                                                                    | Biome plugin `plugins/no-comments.ts` + `apps/web/src/test/review/lint-suppressions.test.ts` walk                                                                                                                          |
| Cross-package imports only via `@socrates/*` exports; no import cycles                                                       | Biome `noRestrictedImports` + `noImportCycles` (`biome.jsonc`)                                                                                                                                                             |
| Frontend imports only `@socrates/contract`; no `useEffect`; no `rehype-raw`; no `console`                                    | Biome `noRestrictedImports`/`noConsole` + GritQL `plugins/no-use-effect.grit` + ratchet tests (`use-effect.test.ts`, `query-keys.test.ts`)                                                                                 |
| Query keys via `queryOptions` factories                                                                                      | `biome-plugin-tanstack-query` + `query-keys.test.ts`                                                                                                                                                                       |
| i18n: every user-facing string in every `contract` `LANGUAGES` locale                                                        | Compiler-first catalog (`apps/web/messages/{locale}.json` via Paraglide, surfaced through `apps/web/src/i18n/index.ts`) + `i18n.test.ts` key-set equality; adding a language: [`i18n` skill](.agents/skills/i18n/SKILL.md) |
| Secrets never under `apps/web` or `VITE_*`; deploys only via CI                                                              | `apps/web/dev/check-secret-drift.ts` + CI dry-runs; `deploy.yml`/`release.yml` are the only deploy paths                                                                                                                   |
| Model ids only in `providers.config.yaml`; `config.gen.ts` never hand-edited                                                 | `gen-config` drift gate in CI                                                                                                                                                                                              |
| Contract shapes change ⇒ regenerate specs                                                                                    | `pnpm specs:check` drift gate (openapi/asyncapi under `packages/contract/specs/`)                                                                                                                                          |
| Changelog fragments via `pnpm changelog:new`; `docs/changelog.md` only via release                                           | `pnpm changelog:check`                                                                                                                                                                                                     |
| `docs/` holds only the changelog pipeline                                                                                    | `pnpm docs:check` structure gate                                                                                                                                                                                           |
| No references to retired `docs/*` paths anywhere (markdown or not)                                                           | `pnpm docs:check` retired-path ban (all tracked text files)                                                                                                                                                                |
| Skills: valid frontmatter, resolving links, existing referenced files; no orphan skills (every skill has an inbound mention) | `pnpm docs:check` skill validation + link walk + orphan-skill gate over `.agents/skills/`                                                                                                                                  |
| No duplicate headings in non-history markdown                                                                                | `pnpm docs:check` duplicate-heading gate                                                                                                                                                                                   |
| `AGENTS.md` files English-only and ≤ 120 lines                                                                               | `pnpm docs:check`                                                                                                                                                                                                          |
| Repo-local knowledge layout: structural truth in code/specs, runbooks in skills, no parallel docs tree                       | `pnpm docs:check` (whole layout gate)                                                                                                                                                                                      |
| Migrations forward-only, one schema change per file, unique `NNN_snake_case.sql` numbering, zero SQL comments                | `pnpm migrations:check` + `tests/migrations.test.ts`                                                                                                                                                                       |
| Every oRPC procedure declares its `rateLimit` via a `RestMeta` builder; enforcement survives endpoint rewrites               | `RestMeta` builder signatures + `noRestrictedImports` + Biome GritQL `plugins/no-scattered-rate-limit-enforcers.grit` + `rate-limit-coverage.test.ts`                                                                      |
| D1 access via `@socrates/lib/d1` (`one`/`all`/`run`/`batch`); atomicity = `batch()` only; no NULL-unsafe binds               | `pnpm d1:check` (single-exit `.prepare(` ban + NULL `<>`/`!=` guard); reader-family columns still tracked in #869                                                                                                          |
| Routing uniqueness writes use `ON CONFLICT` / `NOT EXISTS`, never check-then-act                                             | `routing-atomic-writes.test.ts` SQL-literal ratchet over every `.ts` under `packages/auth/src/orpc` + teacher-key upsert guard                                                                                             |
| Stored JSON blobs read via versioned codecs (`packages/contract/src/stored.ts`)                                              | codec property tests (column-coverage gate: pending)                                                                                                                                                                       |
| Prompt assets (`packages/*/src/prompts/*.md`) byte-preserving, all `LANGUAGES` parity                                        | `prompt-parity.test.ts` (language completeness); byte-preserving edits stay review                                                                                                                                         |
| API errors render through `API_ERROR_KEYS`, never raw server `message`                                                       | `API_ERROR_KEYS satisfies Record<ErrorCode, MessageKey>` + `api-errors.test.ts` + `raw-error-message.test.ts` oxc-AST ratchet over `apps/web/src` (excluding `src/test`)                                                   |
| E2E tests use web-first Playwright assertions (no `waitForTimeout` / `page.pause` / `networkidle`)                           | Biome built-in Playwright rules (`noPlaywrightWaitForTimeout`/`noPlaywrightNetworkidle`/`noPlaywrightPagePause`, scoped to `apps/web/e2e/**`) + `e2e-hygiene.test.ts` (setTimeout / CSS selectors / testid)                |
| E2E account creation uses the single SSOT strong password constant                                                           | `apps/web/src/test/review/e2e-passwords.test.ts` (AST ratchet via `vite` `parseSync` over `apps/web/e2e/**/*.ts`) + `STRONG_E2E_PASSWORD` exported from `apps/web/e2e/utils/api.ts`                                        |
| Formal verification models (`.agents/skills/verify-*/model`) pass TLC on modeled-file changes and every `main` push          | `pnpm formal:check` (auto-discovers `verify-*/model/*.tla`, runs TLC with `/statechart`-pinned flags) + the `formal` CI job path-gated on PRs and always on `main`, gated by `CI gate`                                     |
| Root-cause fixes; make illegal states unrepresentable; test discrimination                                                   | judgment — enforced by review and the PR template's Design Review section                                                                                                                                                  |

Stored-JSON codec column coverage remains the only pending row (tracked in #869); everything else above fails CI or a typed boundary when broken.

## Language & style

- **All `AGENTS.md` files are English-only** (agent-facing).
- **Skill reference archives** (`.agents/skills/*/references/*.md`) may keep zh-TW prose from their pre-retirement docs; technical terms stay English.
- **Commit messages**: English Conventional Commits (`type(scope): imperative summary`). Use zh-TW in subject or body only when content is inherently zh-TW; never mix languages on one line.
- **Formatting & linting**: Biome (`pnpm lint` / `pnpm format`) and `yamllint` (`.yamllint.yaml`) must pass before any PR.

## Engineering workflow

- **Root-cause fixes & illegal-state elimination**: solve problems at their root rather than patching symptoms or hacking around tests. Prefer structural and type-level guarantees — make illegal states unrepresentable (discriminated unions, parse-don't-validate at boundaries, single source of truth) — so an entire bug class cannot recur by construction. Refactor the owning module cleanly when the design is the flaw; if the true fix crosses unrelated boundaries outside the task scope, surface the root cause and propose a scoped refactor rather than silently landing a band-aid patch.
- Prioritize correctness and clarity over premature optimization; prefer extending existing modules over scattering tiny files.
- **Design research before implementing**: for any feature or non-trivial change, verify current industry best practices against live upstream sources (use the `staying-current` skill — never rely on training memory) and record the chosen design + rejected alternatives for the PR template's Design Review section.
- **Workflow skills**: drive features bug-first with `test-driven-development`, debug with `systematic-debugging`, prove completion with `verification-before-completion`, and manage layered PRs with `gh-stack`.
- **Issues & PRs**: manage issues and the org board via the [`org-board` skill](.agents/skills/org-board/SKILL.md); follow [`CONTRIBUTING.md`](CONTRIBUTING.md) (issue-first discussion, PRs, `docs/changelog.d/` fragments) and `.github/` templates.
- **When the operator corrects you**: fix the mistake at the highest enforcer level that works, add or update its row in the Rule table, and prove the enforcer fails on the mistake before landing.
