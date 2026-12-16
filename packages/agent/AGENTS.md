# AGENTS.md — packages/agent (Layer 1b Pi Runtime)

Pi Durable execution primitives shared across domain packages: `runProfile` / `AgentProfile`, `websearch` extension, `clef-prompt` classifier helpers (`ClassifierRun`), and `faux-replay`.

## Boundaries

- **Runtime-agnostic Layer 1b**: zero HTTP/oRPC handler imports and zero `@cloudflare/workers-types` dependencies. Keep this package pure TypeScript + Pi/Chord packages + `@socrates/{contract,gateway}`.
- **Pi handles everything**: transcript, admission, runs, retries, crash recovery, streaming, and tasks live in `pi-durable`. Always verify against `packages/agent/node_modules/@earendil-works/pi-durable/dist/harness/types.d.ts`, never from memory.
- **Version-pair lock**: `agents` and `@earendil-works/pi-*` are tightly version-paired (storage format is incompatible across minor versions); treat `pnpm-workspace.yaml` and the `pi-durable` skill (`.agents/skills/pi-durable/`) as the SSOT before upgrading either side.
- **Narrow injected ports**: `websearch` and `clef-prompt` take narrow functional ports (`WebsearchPort`, `ClassifierRun`), never `Env` or `Ai`.
- **`runProfile` invariants**: always configure the target group model before submitting, and reuse the caller's `models` and `registry` instances (registry subscriptions and faux state are per-instance).
- **`websearch` security**: preserve WHATWG URL normalization, private-network/NAT64 blocking, and per-hop same-site redirect validation (`src/extensions/websearch/fetch.ts`).
