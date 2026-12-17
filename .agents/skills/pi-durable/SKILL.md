---
name: pi-durable
description: >-
  Socrates Classroom dialogue engine (pi / PiHarness) runbook. Use when
  upgrading `agents` / `@earendil-works/pi-*` packages, or working on
  `packages/dialogue` (Chat/SoloChat DOs, ws transport, extensions, prompts),
  `packages/agent` (profiles, runProfile, runStructured), report generation, or
  apps/server WebSocket tests.
---

# Pi Durable（PiHarness）

pi owns the whole agent loop: transcript, input admission, model calls, tools, retries, crash recovery. This repo only writes transport glue and policy (extensions, gateway). Verify pi behavior against `packages/agent/node_modules/@earendil-works/pi-durable/dist/harness/types.d.ts` — never from memory. Verified 2026-12-14 against pi 1.9.1 / agents 0.36.2 (#657).

Version pairing lock and deep mechanics (extensions, fallback members, compaction, run deadlines, socket lifecycle, D1 turn projection, testing caveats): [`./references/internals.md`](./references/internals.md).

## Two governing rules

1. **pi handles everything.** Do not re-implement admission, retry, or recovery in server code.
2. **Pi Extension 4-category boundary (#498)**: only things intervening in a single dialogue turn (prompts / tools / hooks / custom entries / `fork`) are Pi extensions, and they MUST have zero `Env`, zero D1, zero HTTP — narrow injected ports only. Provider adapters (`packages/gateway`), standalone CRUD/one-shot features, and host/transport shells each stay in their own layer.

## Non-negotiable invariants (each bit us before)

- **One pi entity per process graph.** pi 1.6 keeps module-global state keyed by object identity; the workspace pins `overrides["openai>undici"]` so apps/server (miniflare tree) and jsdom trees cannot resolve two undici copies — two pi-durable instances fail with `Cannot read properties of undefined (reading 'add')` (#535). After any bump: `pnpm why undici` and exactly one copy under `node_modules/.pnpm`.
- **Watch before submit.** `watch()` first value is only the window attached at that moment: `const stream = await session.watch(); stream.start(listener); const receipt = await session.submit(text);` — submit-then-watch drops instantly-finished runs.
- **`whenBusy: "reject"` always** (#110): a second submit during a run gets `ConversationBusy`; there is no queue. Orphan runs keep running to completion after WS disconnect (≤3-sentence replies).
- **`PiOperationResult.text` exists only on the agents layer** (`harness.session(id)`); pi-durable `Conversation` settled submissions carry no text — read the answer via `conversation.entries({ maxEntryId: settled.answer })`.
- **Registry is a per-DO instance field.** pi subscribes to the registry until the harness closes and evicted objects never close; a module-scoped registry leaks across instances.
- **Custom entries, not model context.** `defineEntry("app.xxx")` (emotion, violation, conclusion events) rides the transcript without polluting conversation text.
- **afterRun has no `commit`.** To write entries from a hook, return `hookTask(Task, input)` (pi 1.6 renamed `runEndTask`) and write in the task phase via `runtime.commit`; dedupe with `runtime.memo()` plus a deterministic key scan from the run window's `minEntryId` upward (#598 — "recent N entries" scans miss duplicates on delayed retries).
- **Report profiles never open a harness** (#531): each profile is a `{instructions, tool, trafficClass, thinkingLevel}` table driven by `runStructured` (single structured call + Zod-validated submit tool). Profiles never hardcode models — `@socrates/gateway` resolves by traffic class from `apps/server/providers.config.yaml`.
- **`chord` ops are applied with `applyImmutable`** (`@earendil-works/chord/delta`) — never hand-roll a delta applier; WS adds `seq`/`cursor` frames on top for resync (#640).
