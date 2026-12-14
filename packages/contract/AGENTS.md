# AGENTS.md — packages/contract (Shared API & WebSocket Contract)

Layer 0 single source of truth for request/response Zod schemas, error codes, language enums, report structures, and WebSocket message parsing (`src/ws.ts` -> `parseServerMessage`).

## Boundaries

- **Zero server/Workers dependencies**: this package is imported directly by `apps/web` (browser bundle) and all backend packages. Only `zod` and `@orpc/{contract,openapi}` are runtime dependencies; never import `@orpc/server`, `@cloudflare/workers-types`, or backend packages.
- **Sync docs**: when changing shapes covered by `docs/reference/api-contract.md`, update `docs/reference/api-contract.md` and `docs/reference/features.md` in the same PR.
- **Explicit invariants**: represent variant payloads and WebSocket results as tagged discriminated unions (`kind` / `type`) with Zod schemas enforcing cross-field invariants at the boundary.
- **Verification**: `pnpm --filter @socrates/contract typecheck` (plus root `pnpm typecheck` to verify `apps/web` and all backend consumers).
