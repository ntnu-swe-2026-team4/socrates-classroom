# AGENTS.md — packages/dialogue (Layer 2 Socratic Dialogue Engine)

Socratic conversation domain: `Chat` and `SoloChat` Durable Objects, `dialogue-core.ts`, `live-progress.ts`, WebSocket transport (`ws/`), dialogue Pi extensions (`socrates`, `avatar`, `judgment`, `btw`), dialogue prompts, profiles, and `solo`/`voice`/`lookup` routes.

## Boundaries

- **No horizontal domain imports**: MUST NOT import `@socrates/auth` or `@socrates/classroom`. Cross-domain data enters via ports injected by `apps/server/src/index.ts`.
- **Socket & run lifecycle invariants**: model WebSocket attachment, rejection, watch cleanup, and run settlement as explicit state transitions so rejected or disconnected sockets never leak watches, session bindings, or orphan deadline jobs. Current busy-thread behavior (`whenBusy: "reject"`) is documented in the `pi-durable` skill (`.agents/skills/pi-durable/`).
- **DO instance-scoped `registry`**: the Pi extension registry MUST be a per-DO instance field (module-scoped registries leak across evicted DOs). Keep `btw` excluded from the default root extension selection (`settings.extensions`).
- **True Pi extensions only**: `extensions/{socrates,avatar,judgment,btw}` consume narrow injected ports (`ClassifierRun`, etc.), never `Env`, D1, or HTTP. Custom metadata flows via `defineEntry("app.xxx")` (never polluting conversation text); `afterRun` writes entries through `hookTask` (pi 1.6 renamed `runEndTask`).
- **WebSocket protocol**: `ws/protocol.ts` (view + chord ops) is tested end-to-end by `apps/server/tests/chat.test.ts` and must stay compatible with `packages/contract/src/ws.ts` (wire shapes: `packages/contract/specs/asyncapi.json`).
- **Prompt assets (`src/prompts/*.md`)**: model inputs, not documentation — Biome formatting is disabled for them (`biome.jsonc`), and edits/moves MUST be byte-preserving.
