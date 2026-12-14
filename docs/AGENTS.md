# AGENTS.md — docs/ (Documentation Governance & SSOT Map)

Every fact lives in **one** document. `docs/` follows an open-source **Diataxis + ADR** tree (`guides/`, `architecture/`, `reference/`, `decisions/`, plus `changelog.md` / `changelog.d/`). Planning, sprint status, and backlog live in GitHub Issues and Projects — never inside `docs/`.

## SSOT map

### 1. Guides (`docs/guides/`) — task-oriented

| Domain                                                            | Single source            | Update when                                                        |
| ----------------------------------------------------------------- | ------------------------ | ------------------------------------------------------------------ |
| Local development (setup, secrets, commands, DB, mock)            | `guides/development.md`  | when dev commands, prerequisites, or local behavior changes        |
| Cloudflare `cf` CLI, multi-env deploy, secrets & CI/CD            | `guides/deployment.md`   | when the `cf` workflow, environments, or CI/CD changes             |
| Third-party SSO setup (Google / Facebook OAuth)                   | `guides/sso.md`          | when OAuth providers, redirect URIs, or secret rotation changes    |
| Product overview, quickstart & entry portal                       | `../README.md`           | when product positioning, top-level stack, or entry links change   |
| Contribution workflow (issue-first, PR, docs sync & release flow) | `../CONTRIBUTING.md`     | when the contribution or release workflow changes                  |
| UI review checklist (critical paths, RWD, i18n, a11y, perf)       | `guides/ui-checklist.md` | when UI quality gates, route paths, or tooling expectations change |
| Adding a UI language (catalog, contract list, Paraglide, codegen) | `guides/add-language.md` | when the i18n architecture, catalog layout, or tooling changes     |

### 2. Architecture (`docs/architecture/`) — understanding-oriented

| Domain                                                                | Single source                | Update when                                                         |
| --------------------------------------------------------------------- | ---------------------------- | ------------------------------------------------------------------- |
| System topology, 7-package DAG, DOs, Gateway, data layer & CI gates   | `architecture/overview.md`   | when packages, bindings, DOs, services, or system boundaries change |
| Frontend architecture (route map, stack, contract channel)            | `architecture/frontend.md`   | when routes, frontend stack, or contract wiring changes             |
| Account & permission model (roles, relationships, email verification) | `architecture/accounts.md`   | when the account model or verification semantics change             |
| Pi Durable / PiHarness integration & testing pitfalls                 | `architecture/pi-durable.md` | on pi/agents version bumps or harness/extension changes             |

### 3. Reference (`docs/reference/`) — information-oriented

| Domain                                                              | Single source               | Update when                                                |
| ------------------------------------------------------------------- | --------------------------- | ---------------------------------------------------------- |
| Feature inventory (current state: feature <-> route <-> page)       | `reference/features.md`     | when a feature merges to `main` (existing & testable only) |
| REST API & WebSocket contract shapes                                | `reference/api-contract.md` | when any route's input/output or WS frame changes          |
| LLM providers (endpoints, quotas, ZDR, `createEndpoint`, BYOK, ops) | `reference/providers.md`    | on provider/quota/terms changes or new verifications       |

### 4. Decisions (`docs/decisions/`) — immutable ADRs & benchmarks

| Domain                                                        | Single source                               | Update when                                                        |
| ------------------------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------ |
| Architecture Decision Records (ADR) index                     | `decisions/README.md`                       | when a major architectural decision is accepted or superseded      |
| 10k concurrency scale reference design (D9–D13)               | `decisions/scale-design-v2.md`              | when long-term scaling assumptions or target architecture change   |
| No-comments rule enforcement gate (#703)                      | `decisions/no-comments-rule-enforcement.md` | when the no-comments lint gate or the comment sweep policy changes |
| Provider latency, reasoning effort & search benchmark reports | `decisions/provider-benchmarks.md`          | when new formal benchmark runs are recorded                        |

### 5. Releases (`docs/changelog.md`, `docs/changelog.d/`)

| Domain                                                                  | Single source      | Update when                                                                  |
| ----------------------------------------------------------------------- | ------------------ | ---------------------------------------------------------------------------- |
| Released changelog (compiled history, read by `apps/web` at build time) | `changelog.md`     | compiled from `docs/changelog.d/*.md` via `pnpm changelog:release <version>` |
| Unreleased change fragments                                             | `changelog.d/*.md` | added in regular PRs via `pnpm changelog:new <category> <slug> "<summary>"`  |

## Governance & lifecycle rules

- **No project-management residue**: `docs/` describes the living system and immutable technical decisions. Do NOT store sprint deadlines, P0/P1 backlogs, PR status trackers, meeting minutes, or open TODO checklists in `docs/` — track planning and backlog in GitHub Issues and Projects.
- **Adding a document**: MUST place it in the matching directory (`guides/`, `architecture/`, `reference/`, or `decisions/`), register its unique domain in this SSOT map, AND link it in `docs/README.md` in the same PR. Unregistered files under `docs/` fail `pnpm docs:check`.
- **Retiring or moving a document**: MUST update or remove all incoming links before deleting/moving the file and updating this SSOT map. Never leave orphan `.md` files in `docs/`.
- **Single source**: MUST NOT state the same fact in two documents — write it in one and link from others (anchors welcome).
- **Current state vs. releases**: `reference/features.md` MUST list only features that **exist and are testable** (listing an unwired capability there is a bug). On shipping a feature, add a fragment under `docs/changelog.d/` (`pnpm changelog:new`) and update `reference/features.md`. MUST NOT edit `docs/changelog.md` directly in regular PRs.
- **No stale content**: a doc contradicting code or verified facts is a bug — fix or delete it on sight.
- **API changes**: when changing an API, you MUST read `reference/api-contract.md` and `reference/features.md` together — the contract owns formats, `reference/features.md` owns existence.
- **Provider & ZDR policy**: `reference/providers.md` is the sole SSOT for provider, ZDR, and AI Gateway behavior; link to it rather than restating policy in `AGENTS.md`.
- **Formatting**: Biome formats Markdown — after `pnpm format`, you MUST verify tables and semantics survived.
- **Dates**: MUST NOT write ambiguous dates. Doc dates, verification stamps, and changelog entries MUST use `YYYY-MM-DD`; a year-month alone is unverifiable, and "recently"/"lately" is not a date.
- **Diagrams**: MUST use Mermaid (`flowchart` / `sequenceDiagram` / `stateDiagram`, etc.) and MUST NOT use ASCII art.
- **Images**: docs MUST NOT contain image assets or committed screenshots. Review evidence media (screenshots, recordings, GIFs of verification runs) MUST NOT be committed to the repository — paste them directly into the PR (GitHub attachment upload), and reference them only by that hosted URL when needed. MUST NOT add evidence image files (`*.png` / `*.jpg` / `*.gif` / `*.webp` used as PR screenshots or verification artifacts) under `docs/` or any other tracked directory; the `docs/assets/` directory MUST NOT be recreated. This does NOT exempt or remove legitimate application assets that ship to users (e.g. `public/story/`, `apps/web/src/assets/`) — those follow their owning module's rules.
- **Automated check**: run `pnpm docs:check` (enforced in CI `.github/workflows/ci.yml`, reused by `deploy.yml` via `workflow_call`) to verify recursive SSOT map coverage, `docs/README.md` index parity, relative link/anchor validity, retired path bans, and pure-English `AGENTS.md` files.

## Language

- Docs prose in `docs/**/*.md` is **zh-TW**, while **all technical details stay English**: component names, mechanism and architecture terms (failover, affinity, circuit breaker, ledger, projection, tiering, traffic class, sliding window, hibernation), identifiers, config keys, CLI flags, HTTP semantics. MUST NOT coin Chinese translations for technical terms.
- Use zh-TW for product-level content: feature names, user-facing copy, business rationale, and product decisions.
- No gratuitous English in product prose, no gratuitous Chinese in technical description.
- This file and every `AGENTS.md` in the repository MUST be **English-only** (enforced by `pnpm docs:check`).

## Normative language

- Rule statements in `docs/**/*.md` use **RFC 2119 keywords as clarified by RFC 8174** (BCP 14): `MUST`, `MUST NOT`, `SHALL`, `SHALL NOT`, `SHOULD`, `SHOULD NOT`, `MAY` (`REQUIRED`, `RECOMMENDED`, `OPTIONAL` are synonyms). Keywords are normative **only in ALL CAPS** — avoid lowercase forms for normative rules.
- `MUST` marks a non-negotiable rule (violation = bug); `SHOULD` marks a strong default where a documented engineering deviation is acceptable; `MAY` marks a genuine option. MUST NOT attach keywords to plain descriptions or background.
- Keywords stay English inside zh-TW prose (per Language policy); never translate normative keywords into Chinese.
- Migrate existing prose opportunistically: when editing a rule statement, convert it to RFC 2119 keyword form in the same change.
