# Pi Durable internals

Upstream: pi (https://pi.dev) by Earendil; the Durable Object host comes from the Cloudflare Agents SDK (`agents/harness/pi`). Verified 2026-12-14 (pi 1.9.1 / agents 0.36.2, against `node_modules` sources, during the #657 upgrade); upstream latest is agents 0.37.0 / pi-durable 1.10.0 (published 2026-12-11) — re-verify against `node_modules` before relying on any version-sensitive claim below.

## Version pairing lock

Upstream ended the one-minor pairing invariant at agents 0.36.0 (the last release whose peerDependencies pin the pi packages to a single minor): from 0.36.1 on (through latest 0.37.0) the peers widen to `~1.9.0 || ~1.10.0` and 0.36.2 adds an optional fifth peer, `@earendil-works/pi-telemetry` (same range) — an `agents` bump no longer forces one pi minor, so this repo picks the minor itself via the catalog anchor: `agents ^0.36.0` (resolves to 0.36.2) with `@earendil-works/pi-durable` / `pi-ai` / `chord` / `pi-schema` `~1.9.0` (resolves to 1.9.1 — `~1.9.0` allows patch drift; treat upstream releases, not memory, as the source). Note the pairing history skipped pi 1.7 and 1.8: no upstream `agents` release peer-pins `~1.7.x` (0.34.1→`~1.6`, 0.35.x→`~1.8`, 0.36.0→`~1.9`), so this repo jumped from 1.6.1 straight to 1.9.1 (#657).

- pi-durable is experimental; minor upgrades may change APIs.
- Storage format is incompatible across minors: conversations written by pi 1.9 (indexed strings stored as plain text, `SqliteStorage` self-migrates from schema version 3; `pi.tool` still v4, `pi.live` v4 since 1.9.0) cannot be read by a 1.6 Worker. Upgrades are a one-way door — roll forward only (since agents 0.35.0 the Pi session store auto-migrates on open, leaving no rollback path).
- Evaluate `agents` and `@earendil-works/pi-*` together, in one change (#535, #657). pi-ai 1.9.1 still depends on openai 7.59.0, so the `overrides["openai>undici"]` pin is unchanged; after upgrading, verify `pnpm why undici` shows a single undici (see SKILL.md; `pnpm pi:check` is in CI).

### pi 1.9 pairing primitives (agents 0.36.0, #657)

- **`pi.live` v4 and prompt delta resend** (pi-durable 1.9.0): generation-retry and compaction `retry` entries carry `from` (backoff scheduling point) beside `at` (expiry); stored backoffs from older versions get `from = at`. The WS layer forwards views only, semantics unchanged. From the same version, only changed prompt sections and tools are resent (a single `pi.system` entry), saving prompt cache across providers. `pi.tool` v4 and `pi.generation` v3 are unchanged in 1.9.1; v5 arrives with pi-durable 1.10.0's pending namespaces — this repo has no code mode and no MCP, so 1.10.0's `ToolNamespace.pending` does not apply.
- **Untagged prompt-section keys accept any non-empty text** (pi-durable 1.9.1); tagged-section keys still MUST match `^[a-z][a-z0-9_-]*$` — all our sections are tagged, not affected.
- **Running-task wake changed to every 10 seconds** (agents 0.36.0 #4047): long dialogue turns no longer re-arm alarms more than 10× per minute.
- **`routeAgentRequest()` rejects empty-segment paths** (agents 0.35.1 #4020): `//agents/...` returns `null`; clients (`AgentClient` / `useAgent`) sanitize leading slashes themselves. Neither our test helper nor the frontend client sets a slash-leading `basePath` / `prefix`, not affected.
- **cloudflare-workers-ai catalog trimmed** (pi-ai 1.9.x): `@cf/zai-org/glm-5.3-flash` was removed from the catalog (remaining: `@cf/zai-org/glm-5.3`, `@cf/zai-org/glm-4.7-flash`), so BYOK admin-key model whitelist validation (`keyableProvider().getModels()`) now rejects that id; platform routing via `providers.config.yaml` is unaffected and the test fixture moved to `@cf/zai-org/glm-5.3` (#657).

### pi 1.6.1 primitives (verified during the #535 upgrade)

- **Tools that park**: a tool's `execute()` may return a tagged park (`{ kind: "sleep", ... }` / `{ kind: "wait", checkpoint, on, policy }`) to yield; on wake it re-enters with `api.wake` / `api.checkpoint`. Unused here.
- **Signals**: `defineSignal` + `harness.signal(taskId, ...)` deliver typed JSON to a running task; `SignalState` is tagged (`{ kind: "value" }` / `{ kind: "expired" }`).
- **`onYield` / `afterTools` hooks can open tasks**: returning `{ tasks }` creates generation subtasks (`runEndTask` was renamed `hookTask`).
- **`init` cold start**: `harness.root()` / `sessions.create()` / `sessions.fork()` accept pi's `init` to seed a conversation from existing history.
- **`rawStopReason` and streaming-error retries**: when a chat-completions stream ends with `finish_reason: "error"`, pi-ai 1.6.1 converts it into a harness error retried per retry settings; `onResponse` also sees failed responses.
- **Upload behavior change (agents 0.34.0 #2829)**: when the DO or a request handler throws, Lifecycle no longer forwards error details — HTTP replies are plain 500 and WS upgrades close 1011 without an error frame; customize via `onFetchError(request, error)` (return `undefined` for the default). This repo does not override it; WS error semantics use our own protocol frames.
- **WS `close()` hibernation race fix (agents 0.34.0 #2867)**: host `close()` is recorded into socket attachment, survives hibernation, and later client messages are dropped.

## Architecture position

- One dialogue thread = one Chat DO instance (`/agents/chat/:name`); root session id is `"1"` (`ROOT_SESSION`).
- pi data lives in DO SQLite `pi_*` tables, separate from product data in D1 (decision D2). Cross-DO reads go through the #534 D1 Read Model projection (below).
- ReportWorkflow generates reports at activity level (Cloudflare Workflows step checkpointing; report LLM calls are single `runStructured` calls, never a PiHarness, #531).

## Two API layers — do not confuse them

| Layer | Obtained via | Methods | Purpose |
| --- | --- | --- | --- |
| `PiSession` (agents) | `harness.session(id)` | `submit` / `wait` / `watch` / `busy` / `messages` / `setModel` / `abort` | Everyday driving of a thread; `wait` result has `text` |
| `Conversation` (pi-durable) | `harness.createConversation` / `harness.conversation(id)` / `harness.root` | `submit` / `wait` / `watch` / `configure` / `entries` / `commit` | Creating conversations (with agent profile); `wait` result has **no** `text` — read the final answer from the answer entry |

### Reconnect

watch has no event cursor (official design: "Events have no cursor"); reconnect with `watch({ from: newestEntryId + 1 })`. The WS layer attaches `cursor` (latest entry id) and `seq` to every frame so clients detect loss and resync. In-flight reply cumulative text lives at `view.docs["pi.live"].generation.message`.

## Installed extensions (behavior carriers; official shapes: single-file `extensions/<name>.ts`, directory `extensions/<name>/index.ts`, or `pi.extensions` manifest)

- `socrates` (`packages/dialogue/src/extensions/socrates.ts`): preamble section per student interface language (`prompts/socrates.md` / `.en.md` / `.es.md`; language from the connection's `?lang=`). Followed by the `topic` section: the Chat DO loads the activity topic (title + statement) from D1 via `ctx.id.name` (typed parser `parseChatThreadName`) with an explicit three-state `TopicCache` (`empty` / `loaded(topic|null)` / `failed(retryAt)`): successful loads (and definitive "no topic") are cached; failures cache `failed` and allow retry after `TOPIC_RETRY_MS`, omitting the section meanwhile (#162, #598). Also a `beforeRequest` hook (`replyLanguageHook`): appends `REPLY_LANGUAGE_LINES[lang]` (`prompts/assemble.ts`) to the last user message per request — request-only, never written to the transcript — to override simplified-Chinese/other-language input and recency bias in old threads (#429). It goes on the user message, not a trailing `role: "system"`: pi-ai defaults `supportsMidConvoSystemMessages: false`, so trailing system messages get collapsed to the front by `collapseSystemMessages()`; a user-message suffix is stable across providers. The prompt line states the platform added it and it only sets reply language, not conflicting with anti-prompt-injection rules.
- `avatar` (`packages/dialogue/src/extensions/avatar/`, #111): afterRun hook → Clef choice classification via the injected `ClassifierRun` port → writes an `app.emotion` entry (`{emotion, probabilities, confidence}`).
- `judgment` (`packages/dialogue/src/extensions/judgment/`, #71): afterRun classification task + `report_violation` tool → writes `app.violation` entries. The seven mutually exclusive categories are `on_topic`, `off_topic`, `injection`, `profanity`, `harassment_hate`, `unsafe_content`, and `self_harm`; readers upcast legacy `math`/`coding`/`other` to `off_topic`. Clef `state` carries `topicBlock()`: `on_topic` = this activity's statement and philosophy extending from it; unrelated philosophy topics are `off_topic`; without a topic, fall back to generic philosophy definitions (#162).
- `socrates-mode` (`packages/dialogue/src/extensions/socrates-mode/`): loads socratic postures as skills via `set_mode` (#717) — posture prompts ride as `pi.extensions` skills rather than fixed prompt sections.
- `websearch` (`packages/agent/src/extensions/websearch/`, #112): `web_search` / `fetch_content` / `get_search_content` tools (modeled on pi-web-access, trimmed for Workers, injected via `WebsearchPort`).
- `conclusion` (`packages/dialogue/src/extensions/conclusion.ts`, #433): `propose_conclusion` tool (`replay: "safe"`, deduped via `api.memo`) → writes `app.conclusion_proposed` entry and, through the injected `onProposed` port, lets the DO set kv state to `proposed`; the extension never touches DO storage. State machine and locking live in `packages/dialogue/src/conclusion.ts`.
- `btw` (`packages/dialogue/src/extensions/btw.ts`, #121): side-session prompt section (`prompts/btw.md`) + its own copies of the `topic` section and `replyLanguageHook` (forks select only btw, so it cannot see socrates' sections, #162/#429) + `forkBtw`. **Not in the host default selection**: the Chat DO's `settings.extensions` getter returns "installed and not btw", so root stays as-is and newly installed extensions are picked up automatically; btw only takes effect on forks created via `root.fork(at, { agent: { extensions: [btw] } })`. A fork inherits entries up to the fork point; later entries belong only to the fork — that is the mechanism keeping side sessions from polluting root context.

The old `usage` extension was retired in #530 — keyed usage attribution and quota水位 checks are written by `packages/gateway/src/endpoint/adapter.ts` from group-stream `done` events via the `recordKeyedUsage` port.

### Extension authoring points

- afterRun hooks receive a `HookApi` **without `commit`**; write entries via `hookTask` (see SKILL.md). avatar/judgment spawn one task per `pi.user` entry in the run window (multiple user inputs per run are each classified); judgment dedupes via a deterministic-key scan (conversation + run window + text hash) from `minEntryId` upward — within that range the only possible duplicate is the task's own earlier write (#598).
- Tools use `defineTool` + `pi-schema` (`obj` / `str` / `oneOf`); `replay: "safe"` tools re-run after crashes, others return an interrupted result.

## Agent profiles

Every conversation carries an `AgentState`: `model` / `extensions` / `tools` / `instructions` / `maxTurns`. `createConversation` / `fork` / `root` accept `agent: AgentChange`. Profile executor: `packages/agent/src/agents/profiles.ts`; domain definitions in `packages/dialogue/src/profiles.ts` and `packages/classroom/src/profiles.ts`:

- `socrates`: student dialogue (root), all extensions on.
- `lookup` (#76): search, websearch tools, maxTurns 3. `topic-gen` (#77): topic generation, websearch tools, maxTurns 6. `topic-translate` (`packages/classroom/src/profiles.ts`): topic translation via `runProfile` on the topic author's chain.
- Report profiles (`student-report`, `class-report` #74, `student-indicators` #255, `student-engagement` #267, `class-report-axes` #159): since #531 no extensions and no harness — each is a table driven by `runStructured` with Zod-validated tool-call arguments.

Rule of thumb: features promoted to agents get a tool loop or long task; single-shot classification (violation/emotion) stays oneshot.

Driving (`runProfile`): `endpoint.groupOf(teacherId, trafficClass)` synchronously → `conversation.configure({ model })` → `submit` → `wait` → read text from the answer entry. The typestate handle (`CreatedConversation.configure` → `ConfiguredConversation.submitAndWait` → `SettledConversation.entries`) makes skipping `configure` or reading entries before settle a compile-time error; runtime phase guards are defense-in-depth. A rejected `configure` leaves the handle in `created` (retryable) — never silently fall back to the default model (ZDR compliance, #593). Return is a three-state discriminated union (`text` / `payload` / `failed`; empty assistant text settles as `failed` with `empty_answer`) decoded via `profileTextOf`. `models` and `registry` come from the caller and MUST be the same instances as the harness — registry subscriptions and faux state are per-instance.

## Fallback members

`createAI` model options support fallback chains natively: `const model = ai(head, { fallback: [leg1, leg2] })`. Behavior (from `agents/dist/models/pi-ai/models/fallback.js`):

- Members are tried in order with no cap.
- A member failing **before emitting any content** → next member; once content flowed, the member is committed and later errors propagate (no duplicate output). Content-less events (`start`, `text_start`) don't count as output.
- Abandoned members are recorded in the answer's `cloudflare-fallback` diagnostic.

Binding: options live on the model object under the `MODEL_OPTIONS` symbol; pi generation gets the provider catalog's original object (by reference) via `Models.getModel(ref)`, so the symbol survives and provider-level `streamWithFallback` works. `packages/gateway/src/endpoint/adapter.ts` (`modelsBundleOf`) wraps the provider's `getModels` to swap chain heads for fallback-equipped versions. Chain order comes from `providers.config.yaml`; no model ids in code.

## Settings & recovery

`Harness.open` settings: `retry: { enabled: true, maxRetries: 5, baseDelayMs: 1000 }` (exponential 1/2/4/8/16 s), `afterFailedRun: "continue"`, and `compaction` (below).

### Compaction (#680)

`settings.compaction` is `DIALOGUE_COMPACTION` (`packages/dialogue/src/dialogue-core.ts`): `reserveTokens` 8192, `keepRecentTokens` 8000, `backgroundTokens` 0 — compress only on context overflow.

- Group models report the availability head's window (platform default workers-ai glm-5.3, 1,048,576) so the blocking threshold `window - reserveTokens` is unreachable on-platform, but a turn can be routed to a smaller-window member (e.g. 131,072 glm-4.7-flash or a teacher BYOK model); when a member overflows, pi-durable compresses and resends once (overflow does not consume retry; at most one compression per generation).
- pi-durable's default `keepRecentTokens` is 20000: conversations estimated under 20000 tokens find no cut point and the failing turn simply fails. 8000 makes a cut point exist earlier; post-compression the last ~8000 tokens of verbatim text are kept and the summary uses at most 80% of `reserveTokens`.
- No background compression: compression removes pre-cut speech from active context (`session.messages()`) — the model only sees the summary — so compress only when not compressing would fail. Compression appends one `pi.compaction` entry and deletes nothing: report reads go through the D1 Read Model, compliance `app.violation` entries stay in the entry log, and the WS view uses `watch()`/`entries` RPC — none affected.
- The system prompt (socrates preamble + topic section) re-renders per request; summary input excludes system messages and the next request after compression sends the full system prompt again; `judgment` classifies from `entries()` (not the context view), unaffected.
- Token estimation is pi-ai's "chars / 3.5" — Chinese is underestimated, so actual retained text exceeds 8000 tokens. Very small BYOK windows (e.g. 24k) with long Chinese conversations can still overflow after compression; the Chinese system prompt is ~9,400 chars and never fits an 8k window.
- Compression relies on pi-ai's `isContextOverflow` recognizing the member's error text. z.ai / OpenAI / OpenRouter are covered; Workers AI has no dedicated pattern and glm-4.7-flash's actual overflow text is unverified — unrecognized text fails the turn as before.
- The setting is harness-wide `HarnessSettings.compaction` (`dialogueHarnessSettings`, shared by Chat and SoloChat via `createDialogueCore`). Policy resolution order: conversation model override → model overrides → conversation → harness-wide (last fallback). No conversation-level compaction exists today; adding one MUST re-examine this setting.
- Tests: `packages/dialogue/test/compaction.test.ts` (1M-window faux group model, member over-limit returns a z.ai overflow error, 40 turns); settings regression pin: `packages/dialogue/test/dialogue-core.test.ts`.

### Streaming language guard (#750)

`packages/dialogue/src/language-guard.ts` wraps `endpoint.models` in `createDialogueCore` (`withLanguageGuard`), intercepting only `streamSimple` — the streaming delta layer of student conversations (root and btw sessions); compaction's `completeSimple`, classifier `oneShot`, and voice all bypass it. DO and frontend untouched. Design borrowed from T3 socrates-chat's `lang_check.rs`: windowed passthrough (buffer one sentence or `windowUnits` judged units before judging; passing windows stream out normally, so streaming is delayed by only one sentence), fair judgment units (one per hanzi, one per alphabetic word), fail-open (when the retry budget is exhausted, pass through rather than block the student).

- The target language is the student's `Lang` (`config.getLang`). Before counting, quoted spans (CJK corner brackets, curly and straight quotes, guillemets) together with fenced code blocks and inline backtick spans are masked out of both judged and foreign counts, so verbatim quotations of the student's words and code examples never count as language drift. zh counts only simplified characters as foreign: the char set is generated by `scripts/gen-language-chars.mjs` from the OpenCC dictionaries (`STCharacters.txt` / `TSCharacters.txt`, pinned revision `ver.1.4.2`) — chars whose s2t mapping differs while t2s is stable and which are not s2t candidates themselves are simplified-only; chars that are correct in traditional (台／后／里／游／范) are excluded automatically. en/es classify the latin run with `franc-min` between eng and spa candidates; a score gap below `DETECTION_MARGIN` (0.2) is treated as uncertain and passed through — other languages (French, Portuguese, …) are not forced into a two-way pick.
- On rejection: abort the upstream stream → issue a continuation request (`continuationOf`) seeded with the already-sent text (synthesized assistant message) plus a continuation instruction; when nothing has been sent yet, the retry instruction is appended to the last user message. Repeated rejections with unchanged text do not duplicate retry or continuation scaffolding. If a new stream opens by repeating prior text, hold it back and deduplicate with `stripRepeat` first. A trailing window shorter than `MIN_UNITS` keeps the short-text tolerance: alphabetic text is skipped, and a hanzi-only tail is rejected only when at least two simplified-only hanzi exceed the threshold.
- A candidate sentence window that would be rejected below `MIN_DECIDE_UNITS` (16) judged units is not rejected: it is extended with following sentences until it is decidable (or hits the `windowUnits` cap / end of stream). Short quotations of the student's words (a zh reply quoting an English question) therefore do not trigger a false rejection; a long wrong-language stream still accumulates past the threshold.
- A rejected attempt's already-emitted text stays in the same text block; its toolcall blocks are removed from the final done message (rejected tool calls never execute); usage accumulates across completed attempts. If `langOf` fails or settings are invalid the whole guard fails open (forward directly, no interception).
- Settings (Worker env vars, all optional): `LANGUAGE_GUARD_WINDOW_UNITS` (default 40, integer 10–400), `LANGUAGE_GUARD_MAX_FOREIGN_SHARE` (default 0.3, 0–1 open interval), `LANGUAGE_GUARD_MAX_RETRIES` (default 2, 0–5); out-of-range or non-integer values invalidate the setting — the guard disables itself and `console.warn`s. `apps/web/cloudflare.config.ts` binds all three knobs from local or process env. See `apps/web/.env.example`.
- Tests: `packages/dialogue/test/language-guard.test.ts` (share computation, quoted/code masking, window splitting, dedup, idempotent continuation scaffolding, fail-open, and stream-wrapper delta rewriting / abort / continuation / toolcall / thinking / error paths).

### Run deadline (#148/#597)

Each accepted run pushes a deadline job only **after** successful submit (`RUN_TIMEOUT_MS` 120 s); the job exists only for `receipt.accepted`, so orphan jobs (never-submitted operationIds) are never created. Same-session submit and deadline adjudication serialize through a per-session gate: on deadline fire, `settleRun` awaits (outside the lock), then adjudicates inside the lock only if the job still exists — `done`/`aborted` clear failure records; timeout or other unanswered writes a failure and broadcasts `llm_unavailable`; `not_found` (run never submitted, e.g. pre-upgrade stale job format) cancels the job and does **not** emit a false failure. Adjudication is the pure function `settlementOf(result)`.

### Socket lifecycle (#595/#598)

`ws/sockets.ts` keeps a single in-memory `ConnectionState` (identity × `SessionBinding` × watch generation) instead of three parallel maps. `SessionBinding` is a tagged union: `unbound` / `root` / `btw(session)`; the only transition is `bindBtw` (any state may enter btw, never back). refuse / revoked / unavailable / close / error all take the same teardown: stop watch, delete record, clear persisted attachment. Each watch carries a monotonic generation; superseded listeners stop receiving ops and their natural end never triggers a re-watch. After a bound btw session disappears (verified via `sessions.list()` before dispatch), messages return `UnknownSession`, never rerouted to root; on hibernation wake (`reattach`) the same verification runs — dead bindings are kept and only the first watch is skipped.

Identity (#533): the DO reads no cookies and no identity D1 — the edge (`apps/server/src/edge-auth.ts`) verifies the upgrade and injects the `Principal` header; the DO does pure binding (`grantedFor === ctx.id.name`) and pure `canSubmit` (participant binding + `maySubmit` capability). Per-message D1 revalidation was removed in favor of push revocation: `disconnectUser` covers live and hibernated sockets via the `connectionsOf` port; member identity carries an edge-minted `expiresAt` the DO enforces by pure comparison at reattach and submit gates — a lost push survives at most until reconnect or expiry.

Sleeping tasks wake via `onWake`, wired to the DO alarm (`Lifecycle.install(this).use(this.harness)`); otherwise the object sleeps.

Recovery: DO eviction/crash → alarm restart → pi resumes from the last checkpoint. Interrupted model streams keep partial output and count toward retry. `replay: "safe"` tools re-run; others return interrupted results. After `restartLimit` (default 5) consecutive crashes the task parks and `onReport` receives `task_interrupted`.

## Cross-DO projection (#534)

pi's append-only entry log (DO SQLite, `pi_*`) is the conversation state's transactional outbox — entry writes share the conversation's transaction. `TurnProjection` (`packages/dialogue/src/turn-projection.ts`) drains the root conversation's entry log into the D1 Read Model (`chat_turn_events`: versioned turn/role/text/emotion/violation events plus lifecycle events `conclusion_proposed`/`concluded`, one row per entry; the latter map from `app.conclusion_proposed`/`app.concluded`, with `concluded.occurred_at` taken from the record's `at`, #666):

- **Scans eat the full log, not active context**: `entries({ minEntryId: checkpoint + 1 })` ascending pagination — auto-compaction truncating `messages()` cannot truncate the projection.
- **Atomic watermark**: events insert (PK `(activity_id, participant_id, entry_id)` idempotent) and checkpoint advance (`last_entry_id`, `projector_version` via `MAX`) in one D1 `batch()` — crash/eviction/concurrent-drain replay converges via PK + monotonic guard; duplicate events are unrepresentable.
- **Projector version (#704)**: checkpoints record the writing projector version (`CHAT_PROJECTOR_VERSION` in `@socrates/contract`). Increment when adding an event kind; older checkpoints rescan from the first entry (PK idempotent), tagging incomplete scans with `CHAT_PROJECTION_SCAN_INCOMPLETE` (0) for retry. Migration 040 stamped existing checkpoints as version 1, backfilling conversations concluded between #648 and #685 that lacked `concluded` events.
- **Turn continuity**: turn counters and annotation timestamps seed from the projected prefix (`projectionHeadOf`).
- **Trigger completeness**: submit acceptance, run settlement (`RunDeadlineTracker` notify), panel bucketed backfill on `unknown`/stale projector version (also fires after the activity ends), and `projectAll()` before report/slots reads (report is unconditional drain-before-read; slots only for missing/stale checkpoints); lifecycle jobs are durable (alarm-driven). Termination is two-phase confirm (`drain` → `confirm`): one dispatch observing quiet schedules one confirm pass; a second quiet pass stops it — emotion/violation task entries and terminal commits landing in the final D1 write window cannot be stranded behind the checkpoint.
- **Trade-offs**: eventual consistency (drain scheduled 2 s later, same cadence as the retired `LiveProgressProjection`; zero added work on interactive paths); reports are read-your-writes (backfill awaited); panels show `unknown` for activities older than the Read Model and converge via backfill.
- Retired: `LiveProgressProjection` alarm, `activity_live_progress` table, `Chat.transcript()` RPC (teacher panel / test-mode slots / report input all read D1 now).

## Testing

With `LLM_PROVIDER=mock` or no `AI` binding, a faux provider registers (test runner sets `FAUX_TOKENS_PER_SECOND=100`; see test-only vars below):

```ts
const faux = fauxProvider({ tokensPerSecond });
faux.setResponses([fauxAssistantMessage([fauxText("…")])]);
```

- Assertions verify shapes only (entry kind / role / non-empty text), never content.
- Test-only vars live in `apps/server/wrangler.vitest.jsonc` (fixture values, same names as production secrets but not real credentials): `FAUX_TOKENS_PER_SECOND=100` speeds streaming (production faux follows config; faux is a queue that re-appends the default reply via `appendResponses([script])` before each generation — tests needing a run to span timing windows MUST `setResponses([long response])` first, see the run-deadline test in chat.test.ts).
- Never `require()` inside a faux response factory — workerd module resolution fails; use top-level import.
- Exhausted responses make faux error (`No more faux responses queued`); set enough responses.
- WebSocket tests use real DOs + real upgrades; `tests/helpers.ts`'s `routeAgentRequest` shim always goes through the real Worker entry — the edge principal hook must not be bypassed (direct SDK router calls skip authorization). First frame is the SDK's `cf_agent_identity`; assert with `frames.some(...)`, not `frames[0]`.
- Upgrades MUST carry `Sec-WebSocket-Protocol: socrates.v2` (#639): without it the socket closes `4002 protocol_version_mismatch` and hello never arrives. The Worker entry echoes the subprotocol on 101 — browsers require the echo or the handshake fails.
- Turn-completion assertions use the `settled` event (the `operationId` doubles as the submit idempotency key); the response is only an admission receipt.
- Eviction tests: `evictDurableObject(stub)` — pass the stub, not `(namespace, id)`.

## Known limitations

| Item | Impact |
| --- | --- |
| watch has no event cursor | Reconnect uses `from` (window start); official design |
| Custom docs don't mount `view.docs` | view mounts only built-in docs (hardcoded `MOUNTED` list); custom state uses custom entries or `harness.watchDoc` (per-address watch) |
| doc / commit doesn't cross DOs | `Session` binds storage; `observeCommits` sees only this DO's conversations — cross-DO aggregation (e.g. teacher panel) cannot use pi docs (#73) |
| Storage incompatible across minors | Upgrades are a one-way door |
| DNS rebinding residue | websearch SSRF protection is URL-level (WHATWG normalization + private-net/protocol/NAT64 checks); Workers has no DNS pre-resolution hook, so we rely on per-hop `validateUrl` + same-site redirects + Workers egress isolation. Since 2026-11-10 search/fetch are open to the whole web (allowlist and search-hit gate removed); the DNS rebinding residue is an accepted boundary |
| Same student, multiple tabs | Two tabs share one Chat DO: an id-less failure broadcast from the other tab clears this tab's pending (single tab is the main case; accepted) |
| `SoloChat.transcript()` uses `messages()` | Report paths read the D1 Read Model since #534 (immune to compaction truncation); only `SoloChat.transcript()` still consumes `messages()` (no callers today); overflow-triggered compaction (#680) leaves it only post-compression speech. WS view uses `watch()` and the `entries` RPC |

## Sources

- Pi harness (Agents SDK): https://developers.cloudflare.com/agents/harnesses/pi/
- Models for pi-ai (fallback / byokAlias / sessionAffinity): https://developers.cloudflare.com/ai-gateway/integrations/pi-ai/
- Extensions / Packages: https://pi.dev/docs/latest/extensions , https://pi.dev/docs/latest/packages
- pi-durable README (hooks / tasks / docs authority): https://github.com/earendil-works/pi/tree/main/packages/durable
- pi-ai README (providers / classify / cross-provider handoffs): https://github.com/earendil-works/pi/tree/main/packages/ai
- Official examples (sockets / view / mirror): https://github.com/cloudflare/agents/tree/main/examples/next/harnesses/pi
- pi-router / pi-fallback-provider (gateway references): https://pi.dev/packages/pi-router , https://pi.dev/packages/pi-fallback-provider
