# AGENTS.md — packages/gateway (Layer 1a AI Gateway)

De-businessified model gateway: `createEndpoint` single exit, YAML provider config (`config.gen.ts`), credential decryption (`secret-box.ts`), `RoutingLedger` DO, router/cooldown ledger, and keyed usage/quota alerts.

## Boundaries

- **De-businessified**: zero HTTP/oRPC handler imports and zero classroom/activity SQL. Callers pass `(teacherId, trafficClass)` — never `classroomId`.
- **Single exit (`src/endpoint/contract.ts`)**: call sites obtain a group model synchronously via `groupOf(teacherId, trafficClass)`, probe concurrency via `capacityOf`, or invoke `oneShot` / `faux`. Never leak routing or fallback logic up to callers.
- **Gateway vs. Pi responsibility**: gateway decides _which_ members, _whose_ credential, and _whose_ ledger admission; Pi natively owns member trial-and-error (`streamWithFallback`) and retry backoff. Never re-implement either side.
- **Provider policy & credentials**: provider routing, ZDR chain selection, admin BYOK `zdr_status` gating, and AI Gateway behavior follow the `providers` skill (`.agents/skills/providers/`). Never log or return plaintext API keys (`last4` only).
- **Judgment gateway (`src/judgment.ts`)**: classifier/judgment calls are stateless one-shot gateway calls over the `judgment` traffic class; models come only from `providers.config.yaml` `classifiers` and never fall back to the chat LLM.
- **Config codegen**: `src/gateway/config.gen.ts` is generated from `apps/server/providers.config.yaml` via `pnpm --filter @socrates/server run gen-config` (Biome-ignored; CI fails on drift). Never edit `config.gen.ts` by hand.
- **`RoutingLedger` & stateful lifecycles**: model lease, cooldown, and faux/live routing lifecycles as explicit state machines (ensuring swept or aborted runs still settle cleanly without hanging DOs or dropping failure counts), while preserving fail-open availability when the ledger is unavailable.
