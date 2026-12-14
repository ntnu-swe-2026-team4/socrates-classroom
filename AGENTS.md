# AGENTS.md — Socrates Classroom

A classroom debate platform: Socratic one-on-one dialogue, teacher-run classrooms with per-student reports, and a stance star-map — running on **Cloudflare Workers** (Hono API + React SPA static assets + Durable Objects) with D1, R2, and a Pi Durable dialogue engine.

This root file holds workspace routing, global commands, and repo-wide workflow conventions. Layer-specific rules live in nested `AGENTS.md` files (nearest file wins).

## Workspace routing map

| Path              | Role                                                                                                           | Local instructions      |
| ----------------- | -------------------------------------------------------------------------------------------------------------- | ----------------------- |
| `apps/web`        | Deployable full-stack Vite + Cloudflare project (React 19 SPA + `cloudflare.config.ts`)                        | `apps/web/AGENTS.md`    |
| `apps/server`     | Thin Worker composition root, DO + Workflow exports, D1 migrations, `providers.config.yaml`, integration tests | `apps/server/AGENTS.md` |
| `packages/`       | 7-package strict DAG (`contract <- lib <- gateway <- { auth, agent <- { classroom, dialogue } }`)              | `packages/AGENTS.md`    |
| `docs/`           | Single-source-of-truth (SSOT) documentation tree and changelog fragments (`docs/changelog.d/`)                 | `docs/AGENTS.md`        |
| `.agents/skills/` | Agent Skills: third-party skills (`skills-lock.json`) and repo-local workflow skills                           | —                       |

## Global commands

```bash
pnpm install                        # pnpm >= 12, Node >= 26.12 (cf CLI does not support Bun)
prek install                        # optional git pre-commit hooks (biome / yamllint / whitespace)
pnpm dev                            # single full-stack dev server (SPA HMR + workerd + local D1) -> :5173
pnpm test:unit                      # all 7 packages' pure Node unit tests (turbo, no workerd) — seconds
pnpm --filter @socrates/<pkg> test  # single-package TDD loop
pnpm test                           # full test graph via Turborepo (packages unit + server workerd + web)
pnpm lint && pnpm typecheck         # Biome (incl. noImportCycles) + TS across workspace (turbo)
pnpm docs:check                     # SSOT map, internal links/anchors, retired-path ban, pure-English AGENTS.md
```

- Single server test: `pnpm --filter @socrates/server exec vitest run -t "<name>"`
- Use the **cf CLI** inside `apps/web` (`cloudflare.config.ts` lives there); never create wrangler config files (`wrangler` stays only as cf's build backend and for `wrangler tail`).
- **Test layering**: pure business-rule, parser, and state-machine unit tests live in their owning package's `packages/<pkg>/test/` (plain Node Vitest, no workerd); `apps/server/tests/` hosts Worker-runtime integration tests only (real DOs, D1, WebSocket). Task graph and cache live in `turbo.json` (cache inputs are scoped per task — e.g. gateway tasks hash `providers.config.yaml` via package-scoped `inputs`, workerd tests run uncached); CI caches `.turbo` per job and forces full reruns on `main`.

## Language & style

- **All `AGENTS.md` files are English-only** (agent-facing).
- **Docs (`docs/*.md`)**: Traditional Chinese (zh-TW) prose for product concepts and rationale, **English for all technical terms** (identifiers, mechanisms, config keys, RFC 2119 ALL CAPS keywords). Full policy: `docs/AGENTS.md`.
- **Commit messages**: English Conventional Commits (`type(scope): imperative summary`). Use zh-TW in subject or body only when content is inherently zh-TW; never mix languages on one line.
- **UI copy**: compiler-first i18n — catalog `apps/web/messages/{locale}.json` compiled by Paraglide and surfaced through `t()` (`apps/web/src/i18n/index.ts`); every new user-facing string needs every locale in `contract` `LANGUAGES` (adding one: `docs/guides/add-language.md`).
- **Comments are not allowed** anywhere: application code, CI, config files — MUST NOT contain comments. Record rationale in docs, PRs, or issues.
- **Formatting & linting**: Biome (`pnpm lint` / `pnpm format`) and `yamllint` (`.yamllint.yaml`) must pass before any PR.

## Engineering workflow

- **Root-cause fixes & illegal-state elimination**: solve problems at their root rather than patching symptoms or hacking around tests. Prefer structural and type-level guarantees — make illegal states unrepresentable (discriminated unions, parse-don't-validate at boundaries, single source of truth) — so an entire bug class cannot recur by construction. Refactor the owning module cleanly when the design is the flaw; if the true fix crosses unrelated boundaries outside the task scope, surface the root cause and propose a scoped refactor rather than silently landing a band-aid patch.
- Prioritize correctness and clarity over premature optimization; prefer extending existing modules over scattering tiny files.
- **Design research before implementing**: for any feature or non-trivial change, verify current industry best practices against live upstream sources (use the `staying-current` skill — never rely on training memory) and record the chosen design + rejected alternatives for the PR template's Design Review section.
- **Issues & PRs**: manage issues and the org board via the [`org-board` skill](.agents/skills/org-board/SKILL.md); follow [`CONTRIBUTING.md`](CONTRIBUTING.md) (issue-first discussion, PRs, docs sync, `docs/changelog.d/` fragments via `pnpm changelog:new`) and `.github/` templates.
- **Operational guardrails**: never place API keys or secrets under `apps/web` or `VITE_*` variables (browser bundle); keep deploys going through CI (`deploy.yml` / `release.yml`) rather than manual local deploys.
