# AGENTS.md — packages/ (Backend Vertical Slices & Strict DAG)

Backend code is organized as a **7-package strict 3-layer DAG** (`apps/server` is the sole composition root at Layer 3):

- **Layer 0 (foundation)**: `contract` <- `lib`
- **Layer 1 (AI / Pi)**: `gateway` <- `agent`
- **Layer 2 (domains, zero horizontal imports)**: `auth` | `classroom` | `dialogue`
- **Layer 3 (composition root)**: `apps/server`

## Package directory & local instructions

| Package              | Layer | Scope                                                                                                                                                                            | Local `AGENTS.md`              |
| -------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| `packages/contract`  | 0     | Shared API & WebSocket schemas/types (`zod` + TS) consumed by server and `apps/web`                                                                                              | `packages/contract/AGENTS.md`  |
| `packages/lib`       | 0     | Stateless primitives: `d1.ts` (only D1 accessor: `one/all/run/batch`), `http.ts`, `session.ts`, `mail.ts`, `messages.ts`, `pagination.ts`, `audit.ts`, `crypto.ts`               | — (covered here)               |
| `packages/gateway`   | 1a    | De-businessified AI gateway (`createEndpoint`, `RoutingLedger` DO, YAML config/ledger/router/usage)                                                                              | `packages/gateway/AGENTS.md`   |
| `packages/agent`     | 1b    | Pi runtime helpers (`runProfile`, `AgentProfile`, `websearch` extension, `clef-prompt`, `faux-replay`)                                                                           | `packages/agent/AGENTS.md`     |
| `packages/auth`      | 2     | Account & identity domain: `oauth.ts`, `rate-limiter.ts` DO, routes (`auth`, `admin`, `notifications`, `teacher-keys`, `admin-keys`)                                             | — (covered here)               |
| `packages/classroom` | 2     | Classroom domain: `ClassroomEvents` DO, `ReportWorkflow` (Cloudflare Workflows) + report pipeline, services, routes, report prompts & structured submit tools                    | `packages/classroom/AGENTS.md` |
| `packages/dialogue`  | 2     | Socratic dialogue engine: `Chat` & `SoloChat` DOs, `dialogue-core.ts`, `ws/protocol.ts`, dialogue extensions & prompts, streaming language guard, `solo`/`voice`/`lookup` routes | `packages/dialogue/AGENTS.md`  |

## Cross-package invariants

- **Cross-package invariants & tests**: cross-package imports MUST go through declared `@socrates/*` `package.json` `exports` — relative filesystem escapes (`../../../`, `**/packages/**`, `**/apps/**`) and import cycles are Biome errors (`biome.jsonc`: `style/noRestrictedImports`, `suspicious/noImportCycles`, covering static and dynamic `import()` edges; empirically verified for cross-package cycles in #583).
- **Zero horizontal domain imports**: `auth`, `classroom`, and `dialogue` MUST NOT import each other. Cross-domain interactions are wired through narrow ports in `apps/server/src/index.ts`.
- **Functional Core + Imperative Shell**: separate pure business rules and state transitions from D1 (`@socrates/lib/d1`), oRPC handlers, and Durable Object shells. `packages/lib` stays stateless primitives (zero state machines).
- **Explicit state machines**: never encode lifecycle phases across multiple booleans, nullable timestamps, ad-hoc Maps, or undocumented method-call ordering. Model stateful lifecycles as tagged discriminated unions (`kind`) with pure `transition(state, event)` functions and exhaustive tests.
- **D1 access**: all D1 queries go through `@socrates/lib/d1` (`one`, `all`, `run`, `batch`). Atomicity is `batch()` only (D1 has no interactive transactions); `$named` params auto-convert to positional binds.
- **Pi Extension 4-category boundary**:
  1. **True Pi Extensions** (intervene in a single dialogue turn: prompts, dynamic tools, `afterRun`/`onYield`/`beforeTool` hooks, custom entries, `fork` — e.g. `socrates`, `btw`, `websearch`, `avatar`, `judgment`, `faux-replay`): MUST have zero `Env`, zero D1, zero HTTP; consume narrow injected ports only.
  2. **Infra & Provider Adapters** (`packages/gateway`, `mail`, D1 stores, Workers AI adapters): live in provider/port layers, never disguised as Pi extensions.
  3. **Standalone Capabilities** (pure CRUD, one-shot inference, batch structured output): do not spin up a `PiHarness` when not needed.
  4. **Host / Transport Shells** (`apps/server`, DO hosts, `ws/protocol.ts`): wiring and transport only, zero business rules.
- **Model resolution**: never hardcode model IDs in domain packages; resolve all dialogue, classification, voice, and report models through `@socrates/gateway` (`apps/server/providers.config.yaml`).
- **Auth & lib guardrails**: keep `packages/lib` free of domain business logic; keep rate limiting in `packages/auth` fail-open and free of persisted PII (regardless of backing primitive).
