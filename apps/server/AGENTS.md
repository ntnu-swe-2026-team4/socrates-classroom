# AGENTS.md — apps/server (Worker Composition Root & Integration Tests)

`apps/server` is the **thin composition root** for the Cloudflare Worker: it wires ports from `Env`, serves the oRPC contract through a plain fetch-handler shell, exports Durable Object classes, owns D1 SQL migrations and `providers.config.yaml`, and hosts Worker-runtime integration tests.

Domain logic, extensions, prompts, gateway internals, and DO implementations live in `packages/*` — read `packages/AGENTS.md` and the relevant package `AGENTS.md` before editing domain code.

## Composition root layout (`apps/server/src/`)

| File            | Responsibility                                                                                                                                                                                                                                                                                                        |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `index.ts`      | Worker `fetch` entry (`/api/*` & `/health` -> the fetch-handler shell, `/agents/*` -> `routeAgentRequest` with the edge principal hook; SPA static assets are served by the `assets` binding), DO class + `ReportWorkflow` (Cloudflare Workflow — the report execution host, #531) re-exports, and composition wiring |
| `app.ts`        | Fetch-handler shell: session lookup + lang, `/health`, `/api/dev/seed`, the ClassroomEvents WebSocket upgrade, then `handleOrpc`; unmatched `/api` paths get a localized 404 and thrown errors keep the ApiError envelope                                                                                             |
| `edge-auth.ts`  | Edge auth boundary (`principalConnectHook`): verifies session/guest cookies and D1 grants for `/agents/{chat,solo-chat}` WebSocket upgrades, injects the `Principal` header, refuses with accept-then-close 1008/1011; any other `/agents/*` class (the SDK exposes every DO binding) is refused with 404             |
| `demo-drive.ts` | Ports-injected demo driver core shared by `scripts/seed.mjs` (Node `ws`) and workerd tests (`routeAgentRequest` shim): scripted demo dialogues over the real chat pipeline plus the `pnpm verify` pre-demo walkthrough; zero business rules of its own                                                                |
| `revocation.ts` | Push-based session revocation: fans `revokeUserSessions(env, userId)` out to `Chat`/`SoloChat`/`ClassroomEvents` disconnect RPCs                                                                                                                                                                                      |
| `env.ts`        | Composed Worker `Env` interface aggregating package env slices                                                                                                                                                                                                                                                        |
| `seed.ts`       | Idempotent local/dev fixture SSOT (`pnpm seed`)                                                                                                                                                                                                                                                                       |

## Boundaries & invariants

- **Zero domain logic in `apps/server/src/`**: keep this package limited to wiring, transport entry, dev routes, and fixture seeding. Business rules belong in `packages/*`.
- **Version pairing lock**: `agents 0.36` pairs with pi `1.9` (`agents ^0.36.0` ↔ `@earendil-works/pi-durable` / `pi-ai` / `pi-schema` / `chord` `~1.9.0`, pinned in the root `pnpm-workspace.yaml` catalog). The pairing is set by upstream peerDependencies — verify it there before bumping either side. Upstream skipped a `~1.7.x` pairing entirely; pi minor upgrades are one-way (DO SQLite storage cannot roll back); upgrades move both sides in one change (#535, #657). See the `pi-durable` skill (`.agents/skills/pi-durable/`).
- **Edge auth & Principal injection (#533)**: WebSocket upgrades are verified ONLY at the edge — `edge-auth.ts` resolves cookies and D1 grants, then injects the `Principal` from `@socrates/lib/principal` (a types+codec leaf; no cookies, no D1) via the `x-socrates-principal` header, stripping any client-supplied value first; every non-chat `/agents/*` upgrade is refused so no DO is reachable without the hook (ClassroomEvents connects through its Hono route instead). Dialogue/classroom DOs MUST have zero identity-internal imports (`SESSION_COOKIE`/`PARTICIPANT_COOKIE`/`lookupSession` are banned in DO code); mid-connection revocation is push-only via `revokeUserSessions` — every new production revocation site MUST call that port.
- **Tests cross the auth boundary**: WebSocket tests MUST go through the worker entry (the `routeAgentRequest` shim in `tests/helpers.ts`), never the raw `agents` router — a direct-DO call bypasses the principal hook and is refused.
- **Single config point**: all model IDs and provider chains live in `apps/server/providers.config.yaml`. After any edit, run `pnpm --filter @socrates/server run gen-config` and commit `packages/gateway/src/gateway/config.gen.ts` together (CI enforces zero drift).
- **Migrations (`apps/server/migrations/`)**: production is live — schema changes are forward-only SQL migrations. One migration per schema change: never split across numbered files inside one PR just because an earlier file was pushed; only append a new file when the prior migration has already shipped on `main`. Remember D1 enforces foreign keys (`DROP TABLE` triggers `ON DELETE CASCADE` — back up, drop leaf-first, recreate, backfill; verified by `tests/migrations.test.ts`).

## Commands & testing layers

```bash
pnpm --filter @socrates/server test                   # vitest-pool-workers (real workerd + local D1 + real DOs)
pnpm --filter @socrates/server exec vitest run -t "<name>"
pnpm --filter @socrates/server run gen-config         # compile providers.config.yaml -> packages/gateway
```

- **Keep tests in the right layer**: place pure business-rule, parser, and state-machine unit tests alongside their owning package under `packages/<pkg>/test/` (fast, runtime-independent plain Node Vitest via `pnpm --filter @socrates/<pkg> test` or `pnpm test:unit`); reserve `apps/server/tests/` for Worker-runtime integration tests (real Durable Objects, real WebSocket upgrades via `routeAgentRequest`, local D1, and the pi-ai faux provider — no fetch interception and no mocked DOs). Regression-test need follows the test-coverage SSOT in the root `AGENTS.md`.
- **Workers craft references**: review Worker/DO code with the `workers-best-practices` (`.agents/skills/workers-best-practices/`) and `durable-objects` (`.agents/skills/durable-objects/`) skills; profile CPU/memory with `workers-profiling` (`.agents/skills/workers-profiling/`); Cloudflare CLI usage and deploy/build commands follow the `cf-cli` skill (`.agents/skills/cf-cli/`).
- Assertions verify protocol shape and invariants, never generated LLM prose. Follow `tests/chat.test.ts` for WebSocket tests; mechanics and caveats are documented in `.agents/skills/pi-durable/references/internals.md` (Testing section).
