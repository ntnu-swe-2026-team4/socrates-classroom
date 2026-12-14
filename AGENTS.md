# AGENTS.md — Socrates Classroom

A classroom debate platform: Socratic one-on-one dialogue, teacher-run classrooms with per-student reports, and a stance star-map — running on **Cloudflare Workers** (oRPC API + React SPA static assets + Durable Objects) with D1, R2, and a Pi Durable dialogue engine.

This root file holds workspace routing, global commands, and the Rule → Enforcer table. Layer-specific rules live in nested `AGENTS.md` files (nearest file wins); operational knowledge lives in `.agents/skills/`.

## Workspace routing map

| Path              | Role                                                                                                                                                             | Local instructions      |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| `apps/web`        | Deployable full-stack Vite + Cloudflare project (React 19 SPA + `cloudflare.config.ts`)                                                                          | `apps/web/AGENTS.md`    |
| `apps/server`     | Thin Worker composition root, DO + Workflow exports, D1 migrations, `providers.config.yaml`, integration tests                                                   | `apps/server/AGENTS.md` |
| `packages/`       | 7-package strict DAG (`contract <- lib <- gateway <- { auth, agent <- { classroom, dialogue } }`)                                                                | `packages/AGENTS.md`    |
| `docs/`           | Changelog pipeline only: `docs/changelog.md` + fragments in `docs/changelog.d/` (released by `pnpm changelog:release`)                                           | —                       |
| `.agents/skills/` | Agent skills: third-party vendored skills + repo-local runbooks (`pi-durable`, `providers`, `accounts`, `dev-deploy`, `scale-design`, `web-assets`, `org-board`) | —                       |

## Global commands

```bash
pnpm install                        # pnpm >= 12, Node >= 26.12 (cf CLI does not support Bun)
prek install                        # optional git pre-commit hooks (biome / yamllint / whitespace)
pnpm dev                            # single full-stack dev server (SPA HMR + workerd + local D1) -> :5173
pnpm test:unit                      # all 7 packages' pure Node unit tests (turbo, no workerd) — seconds
pnpm --filter @socrates/<pkg> test  # single-package TDD loop
pnpm test                           # full test graph via Turborepo (packages unit + server workerd + web)
pnpm lint && pnpm typecheck         # Biome (incl. noImportCycles) + TS across workspace (turbo)
pnpm docs:check                     # agent-context layout gate (see Rule table)
pnpm specs:check                    # generated OpenAPI/AsyncAPI in sync with the oRPC contract
pnpm changelog:check                # docs/changelog.d fragment hygiene
```

- Single server test: `pnpm --filter @socrates/server exec vitest run -t "<name>"`
- Use the **cf CLI** inside `apps/web` (`cloudflare.config.ts` lives there); never create wrangler config files (`wrangler` stays only as cf's build backend and for `wrangler tail`).
- **Test layering**: pure business-rule, parser, and state-machine unit tests live in their owning package's `packages/<pkg>/test/` (plain Node Vitest, no workerd); `apps/server/tests/` hosts Worker-runtime integration tests only (real DOs, D1, WebSocket). Task graph and cache live in `turbo.json` (cache inputs are scoped per task — e.g. gateway tasks hash `providers.config.yaml` via package-scoped `inputs`, workerd tests run uncached); CI caches `.turbo` per job and forces full reruns on `main`.

## Rule → Enforcer table

Every rule below names the mechanism that fails when the rule is broken. If a mistake has no enforcer, that is a bug in this repo — fix it at the highest possible level (architecture → types → lint/CI whose error names the fix → behavioral test), and only write prose for true judgment calls.

| Rule                                                                                                   | Enforcer                                                                                                 |
| ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| No comments in code/tests/config/SQL/YAML                                                              | Biome plugin `plugins/no-comments.ts` + `apps/web/src/test/review/lint-suppressions.test.ts` walk        |
| Cross-package imports only via `@socrates/*` exports; no import cycles                                 | Biome `noRestrictedImports` + `noImportCycles` (`biome.jsonc`)                                           |
| Frontend imports only `@socrates/contract`; no `useEffect`; no `rehype-raw`; no `console`              | Biome `noRestrictedImports`/`noConsole` + ratchet tests (`use-effect.test.ts`, `query-keys.test.ts`)     |
| Query keys via `queryOptions` factories                                                                | `biome-plugin-tanstack-query` + `query-keys.test.ts`                                                     |
| i18n: every user-facing string in zh-TW/en/es                                                          | Typed dictionary (`apps/web/src/i18n/index.ts`) + `i18n.test.ts` key-set equality                        |
| Secrets never under `apps/web` or `VITE_*`; deploys only via CI                                        | `apps/web/dev/check-secret-drift.ts` + CI dry-runs; `deploy.yml`/`release.yml` are the only deploy paths |
| Model ids only in `providers.config.yaml`; `config.gen.ts` never hand-edited                           | `gen-config` drift gate in CI                                                                            |
| Contract shapes change ⇒ regenerate specs                                                              | `pnpm specs:check` drift gate (openapi/asyncapi under `packages/contract/specs/`)                        |
| Changelog fragments via `pnpm changelog:new`; `docs/changelog.md` only via release                     | `pnpm changelog:check`                                                                                   |
| `docs/` holds only the changelog pipeline                                                              | `pnpm docs:check` structure gate                                                                         |
| No references to retired `docs/*` paths anywhere (markdown or not)                                     | `pnpm docs:check` retired-path ban (all tracked text files)                                              |
| Skills: valid frontmatter, resolving links, existing referenced files                                  | `pnpm docs:check` skill validation + link walk over `.agents/skills/`                                    |
| No duplicate headings in non-history markdown                                                          | `pnpm docs:check` duplicate-heading gate                                                                 |
| `AGENTS.md` files English-only and ≤ 120 lines                                                         | `pnpm docs:check`                                                                                        |
| Repo-local knowledge layout: structural truth in code/specs, runbooks in skills, no parallel docs tree | `pnpm docs:check` (whole layout gate)                                                                    |
| Migrations forward-only, one schema change per file, unique numbering                                  | `apps/server/AGENTS.md` convention + `tests/migrations.test.ts` (numbering-collision gate: pending)      |
| Every authed endpoint declares its rate limit; cross-cutting handler behavior survives rewrites        | `apps/server/AGENTS.md` convention + review (manifest coverage gate: pending, tracked in #827)           |
| D1 access via `@socrates/lib/d1`; atomicity = `batch()` only                                           | `packages/AGENTS.md` convention + review (reader-family gate: pending, tracked in #869)                  |
| Stored JSON blobs read via versioned codecs (`packages/contract/src/stored.ts`)                        | codec property tests (column-coverage gate: pending)                                                     |
| Prompt assets (`packages/*/src/prompts/*.md`) byte-preserving, trilingual parity                       | prompt file tests + review (parity gate: pending)                                                        |
| Root-cause fixes; make illegal states unrepresentable; test discrimination                             | judgment — enforced by review and the PR template's Design Review section                                |

Rows marked "pending" name the open issue tracking their gate; until it lands they stay honest judgment rows, not silent prose rules.

## Language & style

- **All `AGENTS.md` files are English-only** (agent-facing).
- **Skill reference archives** (`.agents/skills/*/references/*.md`) may keep zh-TW prose from their pre-retirement docs; technical terms stay English.
- **Commit messages**: English Conventional Commits (`type(scope): imperative summary`). Use zh-TW in subject or body only when content is inherently zh-TW; never mix languages on one line.
- **Formatting & linting**: Biome (`pnpm lint` / `pnpm format`) and `yamllint` (`.yamllint.yaml`) must pass before any PR.

## Rule → Enforcer table

Every repo-wide rule below is enforced by CI or a typed boundary; prose alone never carries a rule. Keep this table current: when a rule lands, land its enforcer in the same change.

| Rule                                                                                                                    | Enforcer                                                                                                                                              |
| ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| No comments in code, tests, config, CI, or SQL — record rationale in docs, PRs, or issues                               | Biome `plugins/no-comments.ts` + `lint-suppressions.test.ts`                                                                                          |
| Cross-package imports only via `@socrates/*` package exports                                                            | Biome `noRestrictedImports` + `noImportCycles`                                                                                                        |
| All D1 access through `@socrates/lib/d1` (`one`/`all`/`run`/`batch`)                                                    | `pnpm d1:check`                                                                                                                                       |
| SQL never compares a nullable bind with `<>`/`!=` — use `IS NOT` or an `IS NULL` guard                                  | `pnpm d1:check`                                                                                                                                       |
| Migrations: strict monotonic 3-digit numbering, `NNN_snake_case.sql`, zero SQL comments                                 | `pnpm migrations:check`                                                                                                                               |
| Every oRPC procedure declares `rateLimit` via a `RestMeta` builder; application goes through the single generic applier | `RestMeta` builder signatures + `noRestrictedImports` + Biome GritQL `plugins/no-scattered-rate-limit-enforcers.grit` + `rate-limit-coverage.test.ts` |
| UI copy ships in all three locales via the typed i18n dictionary                                                        | `i18n.test.ts` key-set parity                                                                                                                         |
| API errors render through `API_ERROR_KEYS`, never raw server `message`                                                  | `API_ERROR_KEYS satisfies Record<ErrorCode, MessageKey>` + `api-errors.test.ts`                                                                       |
| Prompt assets are `.md`/`.en.md`/`.es.md` triplets wherever any locale variant exists                                   | `prompt-parity.test.ts`                                                                                                                               |
| E2E tests use web-first Playwright assertions (no `waitForTimeout` / `page.pause` / `networkidle`)                      | Biome GritQL `plugins/no-e2e-anti-patterns.grit`                                                                                                      |
| No `useEffect` anywhere in the SPA — effects live in `useSubscription.ts` / `frameLoop.ts`                              | `noRestrictedImports` + Biome GritQL `plugins/no-use-effect.grit` + `use-effect.test.ts`                                                              |
| Model IDs only via `providers.config.yaml`                                                                              | `gen-config` drift gate + `specs:check`                                                                                                               |
| Secrets never under `apps/web` or `VITE_*`                                                                              | `secret-drift.test.ts`                                                                                                                                |
| Changelog fragments for user- or ops-visible changes; never edit `docs/changelog.md` directly                           | `pnpm changelog:check`                                                                                                                                |

## Engineering workflow

- **Root-cause fixes & illegal-state elimination**: solve problems at their root rather than patching symptoms or hacking around tests. Prefer structural and type-level guarantees — make illegal states unrepresentable (discriminated unions, parse-don't-validate at boundaries, single source of truth) — so an entire bug class cannot recur by construction. Refactor the owning module cleanly when the design is the flaw; if the true fix crosses unrelated boundaries outside the task scope, surface the root cause and propose a scoped refactor rather than silently landing a band-aid patch.
- Prioritize correctness and clarity over premature optimization; prefer extending existing modules over scattering tiny files.
- **Design research before implementing**: for any feature or non-trivial change, verify current industry best practices against live upstream sources (use the `staying-current` skill — never rely on training memory) and record the chosen design + rejected alternatives for the PR template's Design Review section.
- **Issues & PRs**: manage issues and the org board via the [`org-board` skill](.agents/skills/org-board/SKILL.md); follow [`CONTRIBUTING.md`](CONTRIBUTING.md) (issue-first discussion, PRs, `docs/changelog.d/` fragments) and `.github/` templates.
- **When the operator corrects you**: fix the mistake at the highest enforcer level that works, add or update its row in the Rule table, and prove the enforcer fails on the mistake before landing.
