# No-Comments 規則落地：legacy 註解清掃與防回歸閘門（#703）

- 日期：2026-12-14
- 狀態：Accepted
- 對應 issue：ntnu-swe-2026-team4/socrates-classroom#703

## 背景

`AGENTS.md` 明定 application code、CI 與 config files 一律不得包含 comments，rationale 應記錄於 docs、PRs 或 issues。但規則於 2026-12-04 擴大適用前，main 上已累積大量 legacy comments（PR #648 review 指出）。Biome 當時無內建的「禁註解」lint rule，`biome search`／GritQL 將 comments 視為 trivia 不予檢查，CI 無法把關，只能靠人工 review。

## 決策

1. **全樹清掃**：以 parser 級掃描（非 grep，避免字串內 `//`、URL 誤報）盤點 `apps/` 與 `packages/` 全部 `//`、`/* */`、SQL `--` 註解，共 391+ 條。實質 design rationale 移入本文件附錄留存，無資訊量殘留（banners、`/* retryable */`、重複的 `// Already closed.` 等）直接刪除。
2. **防回歸閘門採 Biome JS plugin**：升級 `@biomejs/biome` 2.6.8 → 2.6.10（patch upgrade），使用 2.6.9 起提供的 JS plugin trivia API（`leadingComments()` / `trailingComments()`，PR biomejs/biome#13195）新增自訂規則 `plugins/no-comments.ts`，併入 `pnpm lint`（`biome check .`）。拒絕的替代方案：
   - **CI grep step**：對字串內容、URL、regex 會大量誤報，且與 `pnpm lint` 分離、多一個 CI step。
   - **ESLint plugin**（如 `eslint-plugin-no-comments`）：為單一規則引入整個第二 linter toolchain，與全 repo Biome 標準衝突。
   - **等 Biome 內建規則**：`noComments` 截至 2026-11 仍只是 upstream idea discussion，無實作時程。
3. **唯一豁免**：`biome-ignore` suppression comments（機器指令、非 prose，且受 `apps/web/src/test/review/lint-suppressions.test.ts` 白名單凍結）。prompt assets（`src/prompts/*.md`）與 generated files（`routeTree.gen.ts` 等）不在範圍。
4. **非 Biome 射程的表面以 walk 測試補位**：Biome plugin 的 `JS_MODULE` query 結構上只覆蓋 JS/TS module（`.d.ts` 不在 Biome 檢查範圍；`.css`／`.json(c)`／`.yml`／`.yaml`／`.sql` 非 JS module，SQL 另被 `biome.jsonc` `files.includes` 排除），這些表面的零註解回歸由 `lint-suppressions.test.ts` 的行級 walk 斷言把關（同樣凍結於該測試，新增註解必須先改測試）。覆蓋邊界如實為：JS/TS module 走 parser 級 Biome gate，其餘表面走行級 walk，兩者併入同一 CI 測試圖。

## 移除 rationale 附錄

以下為自程式碼移除、但仍有參考價值的 design rationale 原文（按檔案分組，內容為移除當下的 verbatim 快照；若與現行 docs 衝突以 docs 為準）。

<details>
<summary>展開附錄（262 條，verbatim）</summary>

# gateway / agent / auth

### packages/agent/src/agents/profiles.ts:184

```ts
/** Decode a text-profile result for route shells: a failed or payload run is an error, never an empty string. */
```
### packages/agent/src/agents/profiles.ts:120

```ts
// The phase records only completed transitions: it moves on after the underlying
// call resolves, so a rejected call leaves the handle retryable and the guard
// never claims a transition that did not happen. `busy` is claimed synchronously
// before the first await, so a concurrent call on the same handle fails loud
// instead of racing past the phase check and double-driving the conversation.
```
### packages/agent/src/clef-prompt.ts:62

```ts
// One shared ClefScore union for every reported number: the [0, 1] range clamp stays single-sourced in
// clefScoreOf, so a finite but out-of-range probability cannot leak downstream as a raw number.
```
### packages/agent/src/clef-prompt.ts:15

```ts
// A model can report NaN, ±Infinity, or a value outside [0, 1]; decode to the fallback instead of leaking it.
```
### packages/agent/src/extensions/websearch/fetch.ts:52

```ts
// WHATWG normalization leaves no unparseable IPv6 on this path
```
### packages/agent/test/profiles.test.ts:169

```ts
// And the same handle can resubmit: the phase is back to "configured", not stuck.
```
### packages/agent/test/profiles.test.ts:161

```ts
// The rejected wait must not advance the phase to "settled": entries still fails loud on the phase,
// proving the handle did not get stuck past the submitAndWait gate.
```
### packages/agent/test/profiles.test.ts:80

```ts
// The concurrent loser is rejected, the winner completed the transition: a further configure
// fails loud on the phase (single-shot), not with a stale busy claim.
```
### packages/agent/test/profiles.test.ts:68

```ts
// Both calls pass the phase check before either resolves: without a synchronous busy claim,
// the conversation would be configured twice (the second silently winning).
```
### packages/agent/test/profiles.test.ts:48

```ts
// Runtime defense-in-depth: bypassing the typestate via a cast still fails loud.
```
### packages/agent/test/profiles.test.ts:43

```ts
// Type-level: the CreatedConversation handle has no submitAndWait or entries — an out-of-order call is a
// compile-time error, not just a runtime exception.
```
### packages/agent/test/profiles.test.ts:26

```ts
// Runtime-guard probes deliberately bypass the typestate profile handles via a
// cast — the whole point is that the guard still fails loud (#593).
```
### packages/agent/test/profiles.test.ts:14

```ts
// Local profile fixture: runProfile's handle mechanics are agent-owned; the
// faux-endpoint runs live next to the domain consumer (dialogue), and the
// production profile instances are pinned in their owning packages (#583).
```
### packages/agent/test/prompts.test.ts:75

```ts
// Every malformed number stays a reported ClefScore; the finite/range clamp is single-sourced in
// clefScoreOf, so it decodes to the fallback instead of leaking downstream as a raw number.
```
### packages/auth/src/identity-state.ts:61

```ts
/** SQL guard for unbinding one OAuth identity: the identity must be bound and
 * the method set must keep a login method after the removal (a verified email
 * method, or more than one OAuth identity). Shared by both statements of the
 * atomic unbind batch in routes/auth.ts, so the session-version bump and the
 * delete accept exactly the same pre-delete state. */
```
### packages/auth/src/identity-state.ts:43

```ts
/** Single source of truth for which identity methods may be unbound and why an
 * unbind is illegal. `providerBound` is only consulted for OAuth methods. */
```
### packages/auth/src/identity-state.ts:4

```ts
/** SQL predicates for the email login method. The email method exists iff
 * `email` and `password_hash` are both present (they are only ever written and
 * cleared together); it counts as a verified login method only with
 * `email_verified_at`. Every endpoint that reads or mutates the method set
 * MUST gate its SQL with one of these predicates so the legal transitions stay
 * defined in exactly one place. */
```
### packages/auth/src/oauth.ts:244

```ts
/** Concurrent misses share one in-flight fetch (singleflight); an expired
 * cache is never served except as a fallback when the refresh itself fails —
 * signature verification still rejects anything the stale key cannot sign. */
```
### packages/auth/src/oauth.ts:191

```ts
// Google issues a string `aud` for a single client; accept arrays only if we ever register multiple clients.
```
### packages/auth/src/patch.ts:1

```ts
/** Tri-state field patch: `undefined` keeps the current value, `null` clears
 * it, any other value replaces it. Going through this helper keeps "clear"
 * from silently degrading to "keep" (`x ?? current`) or vice versa. */
```
### packages/auth/src/rate-limiter.ts:91

```ts
/** Eviction contract: fully-expired buckets go first (they enforce nothing
 * anymore), then least-recently-stored live buckets — `#storeKey` refreshes
 * insertion order on every write, so Map order is the recency order. A live
 * bucket can therefore only be evicted by sustained newer traffic once every
 * expired bucket is gone, never silently by a single stale write. */
```
### packages/auth/src/rate-limiter.ts:48

```ts
/** Settle a gated attempt by withdrawing its reservation; leaving the hit in
 * place (no call) is what "this attempt counts" means. */
```
### packages/auth/src/rate-limiter.ts:34

```ts
/** Atomic check+record for the "gate the attempt, then settle the hit once
 * the outcome is known" protocol. `blocked` records nothing; `allowed`
 * reserves one hit that only `release` can remove, so the gate decision and
 * the reservation are a single DO operation. */
```
### packages/auth/src/rate-limiter.ts:9

```ts
/** `null`: permanently counted. A number: taken by `gate` and awaiting
 * `release`; a crashed caller's provisional hit still counts until the
 * window lapses. */
```
### packages/auth/src/routes/admin-keys.ts:556

```ts
// Only new legs are gated: a leg saved before #670 stays editable (and deletable).
```
### packages/auth/src/routes/admin-keys.ts:223

```ts
// Only a row whose parsed state exactly matches the request is a no-op;
// an orphan-author row falls through to the paired write below, which
// repairs it.
```
### packages/auth/src/routes/admin-keys.ts:74

```ts
/** Fail-closed projection for the admin console: an orphan-author row renders
 * as disabled (never as enabled), with `warnDisableCorruption` supplying the
 * observability the old throw gave — without letting one bad row take down
 * the whole key list or block healthy-key mutations. */
```
### packages/auth/src/routes/admin-keys.ts:60

```ts
/** Total parser for the managed-disable state. `disabled_at` is the state
 * carrier: a timestamp means the key is disabled, and `disabled_by` is author
 * metadata that `ON DELETE SET NULL` may clear independently when the author
 * account is deleted (the key must stay disabled — migration 028 aborts only
 * the one illegal shape, an author without a timestamp, and the gateway
 * enables a key on `disabled_at IS NULL`). The parser stays total (not a
 * throw) so a legacy orphan-author row degrades fail-closed instead of
 * failing every request that merely lists keys. */
```
### packages/auth/src/routes/auth.ts:1072

```ts
// One atomic batch, both statements gated by the same pre-delete
// guard: a refused unbind bumps nothing, and a successful one can
// never leave the session-version bump behind if the batch aborts.
```
### packages/auth/src/routes/auth.ts:780

```ts
// startSession reads the version fresh from the account row (after the
// takeover bump), so a concurrent bump can never invalidate the token.
```
### packages/auth/src/routes/auth.ts:349

```ts
/** Unbind must rotate the session to the bumped version before reissuing the
 * reauth window against that same version; this helper is the only way the
 * pair is issued, and the version always comes from the persisted account
 * row (requireAccountState), never a defaulted read. */
```
### packages/auth/src/routes/auth.ts:248

```ts
/** An unverified account older than the verification TTL never proved email
 * ownership, so the address is free to claim: re-registering overwrites the
 * credentials (and bumps session_version, killing the old sessions). */
```
### packages/auth/src/routes/auth.ts:218

```ts
/** Single cutoff judgment for the `pending_email` claim window: a pending
 * address older than `EMAIL_CHANGE_TTL_MINUTES` is released (signup may claim
 * it) and MUST be treated as absent everywhere it surfaces — identity
 * overview, claim checks, and the promote UPDATE guard. */
```
### packages/auth/src/routes/auth.ts:105

```ts
/** Structural slice the composition root fans out to close live sockets.
 * Optional: the auth env slice itself carries no DO bindings — the port is
 * implemented against the composition root's full Env. */
```
### packages/auth/src/routes/notifications.ts:27

```ts
/** Read-state contract: an item is unread iff it was created strictly after
 * the per-user watermark, compared as epochs (never as raw ISO strings, whose
 * ordering breaks if the stored format ever drifts). An unparseable or missing
 * watermark means "nothing seen yet"; an item stamped at the exact watermark
 * instant counts as read so the badge always clears after "seen". */
```
### packages/auth/src/routes/teacher-keys.ts:173

```ts
// Only new legs are gated: a leg saved before #670 stays editable (and deletable).
```
### packages/auth/src/routes/usage.ts:224

```ts
// Owner labels only matter for the credential ranking; other dimensions skip the per-row lookups.
```
### packages/auth/src/routes/usage.ts:158

```ts
/** Owner labels for the admin view (#626): the teacher's name, or `provider ····last4` for a platform key.
 * NULL once the owner row is gone; callers fall back to the raw credential. */
```
### packages/gateway/src/credentials.ts:63

```ts
/**
 * Admin BYOK legs of the platform pool. A key whose monthly quota is already
 * spent skips the chain until the UTC month window resets — the prepay
 * exposure cap of the middle tier (#355 拍板: skip, not manual disable).
 */
```
### packages/gateway/src/endpoint/adapter.ts:295

```ts
// The pick RPCs before the guard are deadline-bounded or fail-open at the router and are not
// the stall guard's concern.
```
### packages/gateway/src/endpoint/adapter.ts:281

```ts
/** One abort source for the provider request: the caller's signal plus the stall guard. */
```
### packages/gateway/src/endpoint/adapter.ts:248

```ts
/** Provider-silence ceiling, aligned with the lease TTL: the resource horizon, not an aggressive
 * short timeout that kills 65s thinking models. */
```
### packages/gateway/src/endpoint/adapter.ts:230

```ts
/**
 * Settle lifecycle of one group stream: `open` while events flow, then exactly one terminal
 * transition. Terminal events settle in event order; the
 * finally covers every other exit (throw, consumer `.return()`, stream ending without a
 * terminal event). One stall guard covers the remaining way a stream dies: no event — before
 * the first token (whose legitimate case is a thinking model's slow TTFT) or mid-stream — for
 * the stall window, which is lease-TTL-scale so slow thinking is never killed. Firing aborts
 * the provider request, so a consumer's pending `next()` unwinds
 * instead of hanging forever. A consumer abandoning iteration without `.return()` has no
 * pull-backpressure signal at this layer (pi's forwardStream pump drains this generator
 * eagerly — verified in pi-ai 1.5.0): it surfaces as the caller's `AbortSignal` (linked into
 * the same abort source, the explicit channel) or as provider silence above. Verdicts are
 * monotonic: first terminator wins, later settles of the opposite polarity are
 * attribution-only (the DO records the verdict without a slot and the other polarity only
 * resets/re-arms cooldown counters).
 */
```
### packages/gateway/src/endpoint/adapter.ts:177

```ts
/** How a group turn can start: routed through the ledger, on the faux/fallback leg, or not at all. */
```
### packages/gateway/src/endpoint/adapter.ts:90

```ts
/** Provider-silence ceiling for group streams: thinking TTFT included, lease-TTL-scale. */
```
### packages/gateway/src/endpoint/contract.ts:84

```ts
/** Ceiling on provider silence (thinking TTFT included); defaults to the ledger lease TTL. */
```
### packages/gateway/src/endpoint/contract.ts:82

```ts
/** Ceiling on one ledger RPC; a hang must never stall a terminal stream event. */
```
### packages/gateway/src/gateway/ledger.ts:168

```ts
/**
 * Verdict without a slot: the lease was already swept (its in-flight count reclaimed), so only
 * the ok/error accounting applies — a late error still counts toward cooldown (#590).
 */
```
### packages/gateway/src/gateway/ledger.ts:162

```ts
/** Terminal settle by the lease holder: frees the slot and records the verdict. */
```
### packages/gateway/src/gateway/ledger.ts:57

```ts
/**
 * Sole home of the cooldown entry/exit rules: ok resets the consecutive-failure count, the
 * threshold error opens a window, and errors inside an open window re-arm it (the leg stays
 * down under sustained failure instead of probing on every expiry).
 */
```
### packages/gateway/src/gateway/ledger.ts:17

```ts
/**
 * Twice the report alarm timeout (providers.config.yaml `report.alarmTimeoutMs` = 5 min), the
 * longest single LLM call the gateway admits: the sweeper must never reclaim a live slot.
 */
```
### packages/gateway/src/gateway/quota-alerts.ts:103

```ts
// Lost the insert race: re-read and apply the same rules to the winner's claim.
```
### packages/gateway/src/gateway/quota-alerts.ts:61

```ts
/** Announce under an owned claim; the `sent` write and the `failed` delete land only while
 * `claimed_at` still names us (the ownership check survives a mid-announce steal). */
```
### packages/gateway/src/gateway/quota-alerts.ts:21

```ts
/**
 * Claim-and-announce for the 60/80/100% quota watermarks, shared by the
 * teacher and admin credential pools. The alerts table dedupes one announce
 * per (scope, window, threshold); a claim younger than the lease is left
 * alone, an orphaned stale claim is stolen, and a `failed` announce re-arms
 * the threshold by deleting its claim. `sent` writes the terminal `sent_at`;
 * `undeliverable` keeps a pending claim but must never mark the threshold
 * sent — a missing email path is not a delivered alert (#591). The `sent`
 * write and the `failed` delete are guarded by `claimed_at` ownership: if the
 * claim lease expired mid-announce and another recorder stole the claim, a
 * late announcer must neither overwrite the new owner's terminal `sent_at`
 * nor delete a claim that is being announced right now.
 *
 * The pending-claim check is read-first: a fresh pending claim (the steady
 * state while the email path stays unconfigured) must cost zero D1 writes per
 * request — claim-by-blind-INSERT would make every keyed turn pay a doomed
 * `INSERT OR IGNORE` plus a steal `UPDATE` per crossed threshold forever.
 */
```
### packages/gateway/src/gateway/quota-alerts.ts:15

```ts
/** Outcome of one announce attempt: only `sent` may close a threshold out for the window. */
```
### packages/gateway/src/gateway/router.ts:291

```ts
/** Priority order survives sharding: only consecutive candidates can share a shard call. */
```
### packages/gateway/src/gateway/router.ts:268

```ts
/** Per-Router-instance de-duplication: module-level state leaked across Env/endpoint instances. */
```
### packages/gateway/src/gateway/router.ts:181

```ts
/** One ledger RPC bounded by a deadline; the deadline's timer is always cleared, never leaked. */
```
### packages/gateway/src/gateway/router.ts:170

```ts
/** ConversationBusy must not count as a failure: release the slot without a verdict. */
```
### packages/gateway/src/gateway/router.ts:157

```ts
/**
 * Discharges the lease with a verdict. Returns whether the ledger durably recorded it: `true`
 * for untracked routes (nothing owed) and confirmed RPCs, `false` when the outcome is unknown
 * (binding vanished, rejection, deadline) and the TTL sweep + late-verdict path takes over.
 */
```
### packages/gateway/src/gateway/router.ts:151

```ts
/** Drops the reservation without a verdict — the run never reached the provider. */
```
### packages/gateway/src/gateway/router.ts:29

```ts
/**
 * Ceiling on one ledger RPC. A hang must never delay a terminal stream event: settle calls that
 * blow it report "outcome unknown" and lean on the lease TTL sweep + late-verdict attribution.
 */
```
### packages/gateway/src/gateway/router.ts:22

```ts
/**
 * Routing outcome of `Router.pick`: `leased` holds a DO lease that a settle/release discharges;
 * `routed-untracked` is the fail-open path (no ledger binding, or the shard RPC failed or blew
 * its deadline) — nothing is owed to the ledger, by construction instead of by nullability.
 */
```
### packages/gateway/src/gateway/usage.ts:152

```ts
/**
 * Attribution gate for keyed legs: the router decision's credential decides
 * which pool a turn bills — teacher:<uid> → the teacher's quota, admin:<id> →
 * the platform pool. Platform binding legs record nothing here; their meter
 * shape rides on #211/#80.
 */
```
### packages/gateway/src/gateway/usage.ts:20

```ts
/**
 * Shared announce scaffolding: the unconfigured email path is a configuration gap, not a
 * delivery — log-and-park as `undeliverable` keeps the pending claim without ever marking the
 * threshold sent (#591); a thrown send is a `failed` attempt that re-arms the threshold.
 */
```
### packages/gateway/src/gateway/usage.ts:13

```ts
/** Pi usage as streamed. A missing `cost` object marks the sample unpriced (#474): persisted as
 *  `cost_usd` NULL — never as 0, which is a legitimate priced-free value. */
```
### packages/gateway/src/keyable-providers.ts:10

```ts
/** The provider's catalog minus models that cannot call tools (#670): what a BYOK key may add as a model leg. */
```
### packages/gateway/src/routing-ledger.ts:208

```ts
/**
 * Sole home of the armed ⇔ setAlarm invariant: schedule at the earliest active expiry, keep the
 * current alarm while it is not later than that, and delete it once no active lease survives.
 * A discharge can only ever find `armed.at <= earliest` (the armed time was a minimum that
 * included the discharged lease), so it here reduces to a pure disarm-on-idle. The fired alarm
 * marks itself disarmed before scheduling — a consumed alarm must re-arm even when the
 * surviving earliest expiry equals the fired time.
 */
```
### packages/gateway/src/routing-ledger.ts:156

```ts
/** Sweep a dead lease into a bounded tombstone: the late-verdict attribution window (#590). */
```
### packages/gateway/src/routing-ledger.ts:138

```ts
// The fired alarm consumed itself: re-arm from the surviving active leases.
```
### packages/gateway/src/routing-ledger.ts:84

```ts
/** Read-only: unlike reserve/admit it never sweeps, so an expired slot is visible until the alarm. */
```
### packages/gateway/src/routing-ledger.ts:53

```ts
/**
 * One instance per credential (`teacher:<id>`, `platform`): in-flight counters and cooldowns are
 * only meaningful inside a single shard, and the shard key is what makes them globally exact.
 * Accounting lives in memory; a lost instance is a looser limit, never a stuck one.
 */
```
### packages/gateway/src/routing-ledger.ts:46

```ts
/**
 * Alarm lifecycle: `armed` while a storage alarm is scheduled (at the earliest active expiry),
 * `disarmed` otherwise — the tagged union keeps the armed ⇔ setAlarm invariant explicit instead
 * of inferring it from `#alarmAt === null`.
 */
```
### packages/gateway/src/routing-ledger.ts:29

```ts
/** How long a swept lease stays attributable, and how many tombstones may exist at once. */
```
### packages/gateway/src/routing-ledger.ts:15

```ts
/**
 * Lease lifecycle: `active` holds an in-flight slot until its holder discharges it — release
 * (no verdict; the run never reached the provider) or settle (frees the slot and records the
 * verdict) — or the TTL alarm sweeps it. A discharge deletes the entry at once: DO calls are
 * serialized, so a second settle finding nothing is exactly the first-verdict-wins guarantee,
 * and normally-completed leases never linger in the map. Only a sweep leaves a tombstone, the
 * sole terminal state that survives: a late `settle` after the sweep still attributes its
 * verdict to cooldown (#590). Tombstones are consumed by the first late verdict, purged by
 * age, and hard-capped so sustained sweep traffic cannot bloat DO state.
 */
```
### packages/gateway/src/tool-support.ts:11

```ts
// pi's AI Gateway provider serves the same Workers AI models through the gateway's unified API as `workers-ai/<id>`.
```
### packages/gateway/src/tool-support.ts:1

```ts
// Models that cannot call tools (#670). Every dialogue and report feature that relies on a tool (propose_conclusion,
// report_violation, web search, the report submit_* tools) silently stops working on these, so they are kept out of
// BYOK catalogs and the platform chain.
//
// Workers AI: a model is listed only after a live test showed it failing to call a tool. A missing `tool_choice` in
// the model page's input schema is not evidence: gpt-oss-120b and llama-4-scout have none and still return
// `tool_calls`. Test method and results: docs/reference/providers.md, section "不支援 tool 的模型". pi's catalog has no
// tool-capability field, so every model not listed here is assumed to support tools.
```
### packages/gateway/test/ai-run.test.ts:5

```ts
// Same proxy fixture as the workerd suite's fakeAiOf: fixtures declare only the
// capability under test and the rest stays undefined.
```
# apps/server

### apps/server/tests/cloudflare-test.d.ts:4

```ts
// The vitest plugin's namespace type loses the DO generic; test code passes
// the worker env straight into src functions typed on ServerEnv, so pin it.
```

### apps/server/scripts/seed.mjs:2

```ts
/**
 * Seeds demo data into the local dev server (pnpm dev, http://localhost:5173
 * by default). SEED_TOKEN resolution mirrors the dev server's local bindings
 * (loadDevVars): apps/web/.dev.vars when present — in that mode env and the
 * .env files are not read at all; otherwise env var, then apps/web/.env.local,
 * then apps/web/.env.
 */
```
### apps/server/src/edge-auth.ts:25

```ts
/**
 * Edge auth boundary: cookies and all identity/membership D1 lookups happen
 * here, once, before a WebSocket upgrade reaches a DO. On success the verified
 * principal rides a header the DO trusts; on refusal the upgrade completes and
 * immediately closes with the protocol close code, so the client observes the
 * same 1008/1011 close as before the lift. The chat upgrades are the only
 * client endpoints: the agents SDK exposes every DO binding under
 * `/agents/<class>/<name>`, so every other class (ClassroomEvents, ReportRunner,
 * …) is refused here — an unverified request can never reach a DO, and the
 * injected header is trustworthy because no other path reaches the objects.
 * Non-upgrade `/agents/*` requests get the strip hook (`principalStripHook`),
 * so a client-supplied principal header is never forwarded to any DO.
 */
```
### apps/server/src/edge-auth.ts:55

```ts
/**
 * Non-upgrade /agents/* requests never carry a principal: strip any
 * client-supplied header so the injected-header invariant is unconditional —
 * a future DO-side consumer can never read an unverified identity.
 */
```
### apps/server/src/index.ts:43

```ts
// RFC 6455 subprotocol negotiation: the browser fails any handshake whose requested subprotocols go
// unacknowledged, so the 101 MUST echo socrates.v2 back when the client offered it.
```
### apps/server/src/revocation.ts:5

```ts
/**
 * Push-based session revocation: every account-level revocation (disable,
 * password change/reset, unbind, signup takeover) calls this so live sockets
 * close instantly instead of relying on an in-DO identity re-verification,
 * which the DOs no longer perform. The pushes are the last line of defense:
 * they are best-effort (a failed lookup or push is logged, never fails the
 * primary request), and a lost push leaves the socket connected until it
 * reconnects — accepted residual risk, recorded in docs §10.
 */
```
### apps/server/src/revocation.ts:14

```ts
/** Best-effort lookup: a failed read skips its pushes instead of failing the revocation. */
```
### apps/server/tests/admin-actions.test.ts:129

```ts
// The newly audited mutations roll back the same way: a duplicate-email
// user create must leave no admin_user.create row behind.
```
### apps/server/tests/admin-actions.test.ts:206

```ts
// Second-precision bounds are rejected, not mis-compared: rows store
// ms-precision ISO and the feed compares lexicographically, so a bare
// "...:00Z" would sort before "...:00.500Z" and cut the boundary second.
```
### apps/server/tests/admin-actions.test.ts:215

```ts
// %, _ and \ in the target are matched literally, not as wildcards.
```
### apps/server/tests/admin-keys.test.ts:161

```ts
// #670: same tool-capability gate as teacher keys
```
### apps/server/tests/admin-keys.test.ts:271

```ts
// Simulate a legacy half-write: the orphan-author trigger is dropped only
// for the corruption write, then restored.
```
### apps/server/tests/admin-keys.test.ts:284

```ts
// One corrupted row must not 500 the whole list nor block healthy-key
// mutations; the corrupted key itself renders as disabled, never enabled.
```
### apps/server/tests/admin-keys.test.ts:295

```ts
// The corrupted key also reads as disabled to the toggle (fail-closed), so
// a re-enable is a real mutation, not a "no change" no-op.
```
### apps/server/tests/admin-keys.test.ts:314

```ts
// The only illegal shape is an author without a disable timestamp.
```
### apps/server/tests/admin-keys.test.ts:333

```ts
// Clearing only the author is legal: that is what ON DELETE SET NULL does
// when the author account is deleted, and the key must stay disabled —
// which is why the gateway enables a key on disabled_at IS NULL.
```
### apps/server/tests/chat.test.ts:1178

```ts
// A bare upgrade (no subprotocol) still reaches the DO, which closes it with 4002.
```
### apps/server/tests/conclusion.test.ts:33

```ts
/** WS tests go through the real worker entry so the edge principal hook runs, as in production. */
```
### apps/server/tests/email-verify.test.ts:382

```ts
// the squatter's session is dead (session_version bumped)
```
### apps/server/tests/email-verify.test.ts:386

```ts
// the reclaimed account is still unverified with a fresh created_at:
// the address is claimed again and blocks further signups
```
### apps/server/tests/gateway.test.ts:141

```ts
// expiry only affects reads (inCooldownState), never the stored state: the machine has no timer
```
### apps/server/tests/gateway.test.ts:155

```ts
// lease swept by the TTL alarm: the slot is reclaimed without a settle call
```
### apps/server/tests/gateway.test.ts:763

```ts
// agents' MODEL_OPTIONS symbol: fallback members are bound on the model object
```
### apps/server/tests/gateway.test.ts:1124

```ts
// tombstone age purge is lazy housekeeping: no alarm of its own, it runs on the next RPC
```
### apps/server/tests/helpers.ts:130

```ts
// The worker entry's fetch signature (env injected by the vitest pool) behind
// one cast for every test-side harness.
```
### apps/server/tests/helpers.ts:152

```ts
/**
 * Test-side stand-in for the agents SDK router: /agents/* requests go through
 * the real worker entry, so the edge principal hook runs exactly as in
 * production and a direct-DO call can never bypass the auth boundary.
 */
```
### apps/server/tests/helpers.ts:161

```ts
/** WebSocket upgrade through the real worker entry, so the edge auth boundary is exercised. */
```
### apps/server/tests/helpers.ts:232

```ts
/** Tests exercise data routes, so fixture accounts skip the verification gate (#437). */
```
### apps/server/tests/helpers.ts:349

```ts
// agents' MODEL_OPTIONS symbol: fallback legs are bound on the model object
```
### apps/server/tests/helpers.ts:360

```ts
// Memory-only EntryRecord fixture for pure-function tests: pi's branded ids
// mint through the protocol helpers so the fixture carries no assertions.
```
### apps/server/tests/helpers.ts:391

```ts
// Narrow executor for tools whose execute() reads neither the api nor the
// context (websearch family): ToolRegistration<Record<string, unknown>> types execute.s args as
// unknown, so the call carries the tool's own args contract without assertions.
```
### apps/server/tests/helpers.ts:401

```ts
// pi sections render against a full PromptInput (agent, registry reads); unit
// probes exercise the section's own closure, which reads none of it.
```
### apps/server/tests/helpers.ts:407

```ts
// Runtime-guard probes deliberately bypass the typestate profile handles via a
// cast — the whole point is that the guard still fails loud (#593).
```
### apps/server/tests/helpers.ts:447

```ts
// Tests only ever touch the fields a case exercises; a Proxy Env keeps the
// partial-object shape without per-case `as never` on the full Env contract.
```
### apps/server/tests/helpers.ts:461

```ts
// Same proxying for the workers Ai binding: fixtures declare only the
// capability under test (websearch, run, …) and the rest stays undefined.
```
### apps/server/tests/helpers.ts:506

```ts
// Deterministic join/finish interleave: the finish commits the instant the
// statement under test tries to insert a participant, so only an atomic
// `finished_at IS NULL` guard can keep the roster clean.
```
### apps/server/tests/helpers.ts:546

```ts
// Deterministic episode-CAS interleave: the rerun (DO episode bump + D1 reset
// to pending under the new run_episode) commits at the exact moment a stale
// episode's completion write reaches D1, so only the run_episode guard can
// reject it — the status guard alone still matches 'pending'.
```
### apps/server/tests/helpers.ts:584

```ts
// The purpose-mismatch probe signs a claim outside the AccountTokenPurpose
// union — the whole point is that no legitimate caller can mint it.
```
### apps/server/tests/helpers.ts:591

```ts
/** Hand-sealed account token with an explicit `exp` — for states the sealing
 * API refuses to mint, such as an already-expired link. Signs with the
 * purpose key exactly as `sealAccountToken` does. */
```
### apps/server/tests/notifications.test.ts:90

```ts
// The watermark comparison is ms-resolution and an item stamped at the
// watermark counts as read (#603); keep the compose strictly after it so
// the boundary instant itself cannot flake the assertion under load.
```
### apps/server/tests/rate-limit.test.ts:343

```ts
// Seed one prior failure directly, then let the gated attempt clear it.
```
### apps/server/tests/rest.test.ts:527

```ts
// #670: a Workers AI model that failed the live tool-call test is neither listed nor accepted as a leg
```
### apps/server/tests/rest.test.ts:547

```ts
// no tool_choice in its schema, but it returns tool_calls in the live test, so it stays allowed
```
### apps/server/tests/rest.test.ts:554

```ts
// a tool-less leg saved before the gate existed can still have its concurrency edited
```
### apps/server/tests/rest.test.ts:580

```ts
// AI Gateway's unified API serves the same Workers AI models as `workers-ai/<id>`
```
### apps/server/tests/session-state.test.ts:170

```ts
// non-canonical base64url: padding in the payload, `+` in the signature
```
### apps/server/tests/session-state.test.ts:177

```ts
// uid beyond the bounded-id ceiling
```
### apps/server/tests/session-state.test.ts:186

```ts
// exp beyond the TTL ceiling even with a perfect signature
```
### apps/server/tests/usage-attribution.test.ts:944

```ts
// the provider keeps "generating" until the caller's abort unwinds it
```
### apps/server/tests/usage-attribution.test.ts:1024

```ts
// the consumer never calls iterator.return(): the AbortSignal is the abandonment channel
```
### apps/server/tests/usage-attribution.test.ts:1034

```ts
// Characterization: pi's lazyStream/forwardStream pump drains groupStream eagerly, so the
// generator's finally runs even when the consumer stops after the terminal event — a shared
// (long-lived) caller AbortSignal is never pinned by an abandoned stream.
```
### apps/server/tests/usage-attribution.test.ts:1041

```ts
// A real signal wrapped to record (de)registrations: groupStream only reads `aborted` and
// (de)registers the abort listener, so this observes both without private listener APIs.
```
### apps/server/tests/usage-attribution.test.ts:1158

```ts
// the consumer never resumes the generator again and never calls iterator.return():
// the groupStream finally never runs, yet its listener must already be gone (detached at settle).
// pi's own auth path registers a transient listener on the same signal, so assert on the
// groupStream listener specifically (the last one attached).
```
### apps/server/tests/usage-attribution.test.ts:1396

```ts
// silent TTFT far beyond any aggressive short guard
```
### apps/server/tests/usage.test.ts:240

```ts
// A pending (undeliverable) claim is the steady state while the email path stays unconfigured:
// the claim check must be read-first, or every keyed turn pays a doomed INSERT OR IGNORE plus
// a steal UPDATE per crossed threshold forever (#591 hot loop).
```
### apps/server/tests/usage.test.ts:324

```ts
// The claim lease can expire while an announce is still in flight (slow send, D1 hiccup);
// the stolen claim must stay the winner: a late announcer owns nothing anymore.
```
# apps/web

# Rationale comments removed from apps/web (verbatim copies)

### apps/web/src/api/http.ts:315

```ts
// same-origin API — R is the Hono-typed response whose json() the generic carries
```
### apps/web/src/api/http.ts:348

```ts
// Safari legacy prefix — same constructor shape under the vendor name
```
### apps/web/src/components/AppShell.tsx:84

```ts
/** Routes that must stay reachable while the email is unverified. */
```
### apps/web/src/hooks/useBtw.ts:63

```ts
/* storage unavailable: the side session simply restarts on the next open */
```
### apps/web/src/hooks/useBtw.ts:108

```ts
// The open event's target is the only sender that exists before the first
// layout effect; later rebinding (UnknownSession fallback) rides the live socket.
```
### apps/web/src/hooks/useBtw.ts:235

```ts
// A rebind rides the btw call, whose response follows a fresh full view: never resume the old
// session's window, so the FSM restarts from connecting and the commands stay unexercised.
```
### apps/web/src/hooks/useDialogue.ts:93

```ts
// pi answers a toolUse message that carries no tool calls (malformed provider output ends the run)
```
### apps/web/src/hooks/useDialogue.ts:290

```ts
// The server's settled event carries the authoritative final text of this round;
// view-derived text is only a fallback (arbitration paths predate settled events).
```
### apps/web/src/hooks/useDialogue.ts:394

```ts
// The settled event may arrive before this round's entries stream in, so speak the
// event's authoritative text rather than whatever the view currently holds.
```
### apps/web/src/hooks/useDialogue.ts:420

```ts
// The socket reference lands in socketRef one layout effect after mount; the open
// event's own target is the only sender guaranteed to exist at this moment.
```
### apps/web/src/hooks/useDialogue.ts:423

```ts
// A retained view resumes incrementally from its cursor; a first connect watches the full window.
```
### apps/web/src/hooks/useDialogue.ts:505

```ts
// A close-driven rejection (failAll on reconnect) is transient: the re-established
// watch re-arbitrates the run, so only surface errors delivered on an open socket.
```
### apps/web/src/hooks/useDialogue.ts:587

```ts
/* retryable — the transcript clears its in-flight load when the loader settles */
```
### apps/web/src/hooks/useSortableOrder.ts:66

```ts
/**
 * magpie dragRows geometry: the pressed row follows the pointer as a
 * transform while passed rows shift by one row height; the destination comes
 * from midpoint crossing with endpoint overrides at the clamped top/bottom.
 */
```
### apps/web/src/hooks/useSortableOrder.ts:124

```ts
/**
 * Shared pointer-capture row sorter ported from magpie's `dragRows`
 * (yetone/magpie, internal/gui/assets/app.js). Commit happens exactly once on
 * pointerup and only when the destination differs from the origin; saves are
 * optimistic, roll back on failure, and a sequence counter keeps an older
 * in-flight save from clobbering a newer move.
 */
```
### apps/web/src/hooks/useSortableOrder.ts:182

```ts
// synthetic or inactive pointers have nothing to capture; the drag
// then only tracks while the pointer stays over the handle
```
### apps/web/src/hooks/useSubscription.ts:24

```ts
// E is the caller-declared DOM event type for this target+type pair
```
### apps/web/src/lib/sound.ts:73

```ts
// 新增：記錄目前畫面是否應該播放 BGM (trailing on: let desiredBgmVolume: number | null = null;)
```
### apps/web/src/lib/sound.ts:256

```ts
// 傳入 false，按靜音時保留 desiredBgmVolume，重新打開才會恢復 (trailing on: fadeOutBgm(150, false);)
```
### apps/web/src/lib/viewpoint.ts:37

```ts
// Per-device preference: private-mode quota errors are fine to drop.
```
### apps/web/src/routes/index.tsx:1620

```ts
// 離開首頁卸載時淡出並清除 BGM 需求 (trailing on: fadeOutBgm(800);)
```
### apps/web/src/test/helpers.ts:5

```ts
// Web tests cannot import the server's runtime id minters (dist/types carries
// declarations only), so fixtures mint the branded ids locally.
```
### apps/web/src/test/helpers.ts:15

```ts
// Vendor DOM interfaces (MediaStream, …) have no constructible shape in jsdom;
// fake streams mint a structural object once, at this seam.
```
### apps/web/src/test/helpers.ts:22

```ts
// Client frames come back parsed and schema-verified through the contract's
// own request parser, so a test only ever sees frames the server would accept.
```
### apps/web/src/test/review/dialogue.test.tsx:51

```ts
// The FSM treats a view before hello as a protocol violation, so the first frame of every
// connection greets first.
```
### apps/web/src/test/solo-chat.test.tsx:43

```ts
// Like the real partysocket: onOpen fires once per connection, not per render.
```
### apps/web/src/test/solo-chat.test.tsx:207

```ts
// the server greets on every new connection (trailing on: greeted = false;)
```
### apps/web/src/test/useBtw.test.tsx:36

```ts
// The FSM treats a view before hello as a protocol violation, so the first frame of every
// connection greets first.
```
### apps/web/src/test/useDialogue.test.tsx:63

```ts
// The FSM treats a view or ops before hello as a protocol violation, so the first
// frame of every connection greets first; ops frames are renumbered into the
// contiguous per-watch sequence the server would emit.
```
### apps/web/src/test/useDialogue.test.tsx:151

```ts
// The submit response the server sends once the run is admitted.
```
### apps/web/src/test/useDialogue.test.tsx:167

```ts
// The operationId the hook minted for its in-flight submit.
```
### apps/web/src/test/useDialogue.test.tsx:732

```ts
// No ops for the new round have arrived yet when the settlement lands.
```
### apps/web/src/test/ws-seq-sync.test.ts:75

```ts
// A raw ops frame with an explicit range, bypassing the auto-renumbering emit.
```
### apps/web/src/test/ws-seq-sync.test.ts:91

```ts
// A raw view frame with an explicit seq/cursor (an incremental resync window).
```
### apps/web/src/test/ws-seq-sync.test.ts:153

```ts
// The resync view covers only entries >= 3; the merged view must keep 1 and 2.
```
### apps/web/src/test/ws-seq-sync.test.ts:169

```ts
// The same from arrives again after it was applied: a duplicate, not a contiguous batch.
```
# lib / contract

### packages/contract/src/index.ts:1014

```ts
// Millisecond precision is required, not stylistic: rows store
// strftime('%Y-%m-%dT%H:%M:%fZ') (always .mmmZ) and the feed compares
// bounds lexicographically, which is only order-correct when both sides
// carry the same fixed precision (a bare "...:00Z" would sort before
// "...:00.500Z").
```
### packages/contract/src/index.ts:953

```ts
/** Admin `credential` dimension only: the teacher's name, or `provider ····last4` for a platform key (#626).
 * Absent when the owner no longer exists. */
```
### packages/contract/src/index.ts:984

```ts
/** Present on rows written after migration 038; absent on legacy rows. See api-contract §9.5. */
```
### packages/contract/src/index.ts:987

```ts
/** Present only when the provider reported a reasoning breakdown. See api-contract §9.5. */
```
### packages/contract/src/index.ts:989

```ts
/** True when `cost_usd` is NULL (no recorded cost): callers must not render the row as $0. */
```
### packages/contract/src/ws-client-fsm.ts:24

```ts
/**
 * Merges an incremental view (a window that starts at or after what the client already holds) into the retained view
 * so a resync `watch { from }` never wipes earlier entries: the retained prefix below the incremental window stays,
 * the incremental entries follow, and the `before` marker keeps pointing at what precedes the oldest held entry.
 */
```
### packages/contract/src/ws-client-fsm.ts:42

```ts
/** Applies one `ops` batch to a view; the applier is injected so the FSM stays dependency-free and pure. */
```
### packages/contract/src/ws-client-fsm.ts:54

```ts
/** Per-watch frame sequence: the `from` the next `ops` batch MUST carry. */
```
### packages/contract/src/ws-client-fsm.ts:65

```ts
/** Carried through resync so a bound btw session survives a seq-gap re-watch. */
```
### packages/contract/src/ws-client-fsm.ts:95

```ts
/** Frames rejected as protocol violations; the FSM never applies them. */
```
### packages/contract/src/ws-client-fsm.ts:107

```ts
/**
 * Pure client-side connection FSM for the dialogue WebSocket. `apply` must be the chord `applyImmutable` (or an
 * equivalent), injected to keep this module dependency-free; a throw marks the local state corrupt and forces a full
 * re-watch. A `closed` state keeps the last view and cursor so an `opened { resume: true }` reconnect continues the
 * stream incrementally instead of refetching the whole window.
 */
```
### packages/contract/src/ws-client-fsm.ts:116

```ts
// Defensive: an open without a preceding close (socket swap, HMR double-open) must never leave a live socket
// watchless. A watch is (re-)emitted on every open; it is superseding server-side, and the fresh view it
// triggers (seq 0) re-syncs the FSM whether the socket is the same or a replacement.
```
### packages/contract/src/ws-client-fsm.ts:146

```ts
// Fail loud instead of stalling in connecting: the hook's mismatch path renders the reload prompt.
```
### packages/contract/src/ws-client-fsm.ts:210

```ts
// Self-healing: a watch command that failed to transmit (or a watch error response) would otherwise strand the
// FSM in resyncing forever, silently dropping every later ops. Re-emit the pending watch — server-side watch
// is superseding, so repeats are safe — until the resync view arrives.
```
### packages/contract/test/ws-client-fsm.test.ts:400

```ts
// The server fallback case drops nothing here: the incremental window starts after the
// retained window's start, from a gap the client missed.
```
### packages/lib/src/audit.ts:5

```ts
/** Closed vocabulary of audit action names. The feed API stays `string` (the
 * DB is the SSOT and old rows must stay readable), but every write goes
 * through this union, so a mistyped action name cannot compile. Adding an
 * action kind is a deliberate, reviewable schema event. */
```
### packages/lib/src/audit.ts:43

```ts
/**
 * Sole entry point for audited admin writes: the action and its audit row
 * commit or roll back together in one `batch()`, so a half-committed action
 * cannot be constructed through this API.
 */
```
### packages/lib/src/audit.ts:67

```ts
/**
 * Batch-composable audit row. Summaries MUST be plain JSON without key
 * material — last4 only.
 */
```
### packages/lib/src/http.ts:166

```ts
/** Limiter unavailability must fail open rather than block legitimate
 * traffic; a deliberate `ApiError` (e.g. the 429 raised by a gate) is never
 * swallowed. */
```
### packages/lib/src/http.ts:226

```ts
/** Gates one identifier-scoped attempt atomically: the gate decision and the
 * hit reservation are a single RateLimiter operation. Returns the reserved
 * attempt, or null when the limiter is unavailable (fail-open) and there is
 * nothing to settle. Callers keep the reservation for outcomes that must
 * count (failed login) and discard it via `discardIdentifierAttempt` for
 * outcomes that must not. */
```
### packages/lib/src/http.ts:260

```ts
/** How a gated attempt settles its reservation: `count_failure` keeps it (the
 * attempt counts toward the lockout), `release` withdraws it, `clear` wipes
 * the whole key (the attempt succeeded and resets prior failures). */
```
### packages/lib/src/http.ts:265

```ts
/** A gated attempt's verdict. Failure outcomes carry the response to fail with
 * after the reservation is settled; the `clear` outcome carries the success
 * value. Every exit path of the attempt MUST be one of these — that is what
 * makes an unsettled reservation unrepresentable. */
```
### packages/lib/src/http.ts:284

```ts
/** Runs `attempt` inside a settled gate: reserves one identifier-scoped hit up
 * front (failing 429 when blocked), requires the attempt to return an explicit
 * `GateVerdict`, and settles the reservation before returning or rethrowing —
 * a caller structurally cannot forget to settle. Exit-path defaults:
 * `count_failure`/`release`/`clear` verdicts settle as declared, then failure
 * verdicts fail with their carried response; an `ApiError` escaping the
 * attempt counts as the attempt's failure (the reservation stays); any
 * unexpected exception releases the reservation (fail-open — an internal
 * error must not push a user toward lockout) and rethrows. */
```
### packages/lib/src/http.ts:349

```ts
/**
 * One guarded attempt under a per-identifier failure limit, with the classic
 * callback contract (`isFailure` decides which throws count) expressed over
 * `withIdentifierGate`, so check and record are a single atomic RateLimiter
 * operation and every exit path settles through the gate. The guarded
 * callback comes first and the limiter config last, so the attempt reads as
 * the subject of the call. A failing `ApiError` is rethrown as-is (counted by
 * the gate); any other exit withdraws the reservation without touching prior
 * failures, and success clears the count.
 */
```
### packages/lib/src/pagination.ts:30

```ts
/**
 * Single pagination entry point: the loader receives the `limit + 1` bound and
 * the cursor bounds from this function, so the has-next derivation in `pageOf`
 * can only be correct — the query limit is never chosen by the caller.
 */
```
### packages/lib/src/principal.ts:5

```ts
/**
 * Edge-verified identity injected into Durable Objects over
 * ${PRINCIPAL_HEADER}. Only the Worker's fetch entry resolves cookies and
 * membership; DOs consume the parsed union below and nothing else from the
 * identity domain. The injected header from an external client is always
 * stripped before the edge value is set, so the only producer of a principal
 * is the Worker itself.
 *
 * Discriminated union invariants:
 * - a principal is granted for exactly one DO thread name (`grantedFor`); a DO
 *   accepts only a principal whose `grantedFor` equals its own instance name,
 * - a member always carries an account id and session version, a guest never
 *   does, so an anonymous visitor cannot claim an account identity and
 *   vice versa,
 * - the submit capability (`maySubmit`) is resolved once at the edge, where
 *   the classroom rows live; the DO consults it per message without I/O.
 */
```
### packages/lib/src/principal.ts:26

```ts
/** Session expiry (epoch ms), kept for pure client-side liveness checks. */
```
### packages/lib/src/principal.ts:41

```ts
/**
 * Forward a request to a DO with the principal attached. Any client-supplied
 * principal header is stripped first: only the edge may mint a principal.
 */
```
### packages/lib/src/principal.ts:56

```ts
/** Strict parse: anything that is not a well-shaped principal is anonymous. */
```
### packages/lib/src/session-types.ts:3

```ts
/**
 * Leaf module for session-domain value types, shared by `http.ts` (middleware
 * variables) and `session.ts` (lookup/state transitions) with no dependency
 * between the two.
 */
```
### packages/lib/src/session-types.ts:14

```ts
/** Result of resolving the session cookie: the current session, or exactly
 * why there is none. Consumers branch on `kind` instead of combining
 * nullable user/version/issue variables. */
```
### packages/lib/src/session-types.ts:23

```ts
/** Outcome of starting a session for a user object that may predate a DB
 * check: only an existing account gets a cookie minted. */
```
### packages/lib/src/session.ts:83

```ts
// emailVerified means "gate key present" (accounts.md §8): an SSO-only
// account, a verified email, or any SSO identity counts as verified.
```
### packages/lib/src/session.ts:164

```ts
/** Single source of truth for account-token lifetimes, keyed by purpose:
 * `sealAccountToken` derives `exp` from it and `openAccountToken` verifies the
 * `exp` ceiling against it, so a minted token can never outlive the ceiling
 * its purpose is checked against. Signup email verification gets the 24h
 * window; the email-change flow keeps its 30-minute one under a purpose of
 * its own, so the two links are not even signature-compatible. */
```
### packages/lib/src/session.ts:279

```ts
/** Account ids are bounded-length opaque strings (fixture ids included), so a
 * longer `uid` claim cannot be minted by `sealAccountToken` and must not reach
 * the binding resolver's DB lookup. Deliberately NOT a strict `u_<hex>` shape:
 * fixture accounts use other forms and tokens are only ever minted from real
 * account rows. */
```
### packages/lib/src/session.ts:286

```ts
/** Canonical base64url only — exactly what `b64url` emits. Anything else fails
 * before the DB lookup instead of inside it. */
```
### packages/lib/src/session.ts:292

```ts
/**
 * Verify-and-read: the returned claims are signature-verified against the
 * purpose key and the binding resolved from live account state, so no API
 * exists that reads claims without verification. The resolver returns the
 * binding together with the account row it was derived from; a null binding
 * (unknown account or unusable state) rejects the token.
 *
 * Everything decidable without account state — segment count, canonical
 * base64url, claim shape, exact purpose match, expiry, and the `exp` ceiling
 * (the purpose's own TTL, so a token cannot outlive the lifetime it was
 * sealed with) — is checked BEFORE the resolver runs, so `bindingOf` only
 * ever sees a syntactically valid uid. "Unknown account" and "bad signature" both return
 * plain null (callers render one shared 400 code), and the DB lookup result is
 * only ever consumed as verification material, so the residual timing
 * difference between the two rejections leaks nothing actionable.
 */
```
### packages/lib/src/session.ts:385

```ts
/** The account state is a precondition for issuing any session: a missing row
 * is an internal error, never a silent fallback to version 0 (which would mint
 * a token no lookup can accept and hide the real fault). Every session issuer
 * MUST take its version from here or from a guarded read-modify-write, never
 * from a defaulted read. */
```
### packages/lib/src/session.ts:540

```ts
// OWASP recommends 600k PBKDF2-SHA256 iterations; Workers CPU limits make
// that cost prohibitive per login. 100k with per-user salt is the deliberate
// compromise — revisit if Workers CPU budgets change.
```
# classroom / dialogue

# Removed legacy code comments with design rationale — packages/classroom + packages/dialogue

```ts
Verbatim copies of every removed comment carrying substantive design rationale (multi-line blocks and
mechanism explanations). Pure junk comments (`// Already closed.` ×2, `// The socket already went away.` ×3)
are not listed. Line numbers are pre-edit.
```
### packages/classroom/src/classroom-events.ts:21

```ts
/**
 * Pure fan-out engine: the edge Worker resolves the session and classroom
 * access, then injects the member principal. The DO only binds the grant to
 * its own instance name; revocation arrives as a push (`disconnectUser` /
 * `publish(..., removedUserId)`), never as an in-DO identity lookup.
 */
```
### packages/classroom/src/classroom-events.ts:64

```ts
/** Push revocation entry point: closes the account's sockets with 1008. */
```
### packages/classroom/src/services/members.ts:346

```ts
/** Account-level session revocation targets: classroom event sockets to close. */
```
### packages/classroom/src/services/members.ts:358

```ts
/**
 * Account-level session revocation targets: open chat threads to disconnect.
 * A superset of the edge grant predicate (`chatThreadPermits`) — teacher
 * observers, guest-kind participant rows, and finished activities included —
 * so every socket the edge could have granted is targeted; `disconnectMember`
 * is a no-op for threads the user never connected to.
 */
```
### packages/classroom/src/services/topic-translation-jobs.ts:12

```ts
// Outlast the scheduled invocation so another Worker cannot claim its live job.
```
### packages/dialogue/src/access.ts:4

```ts
/**
 * WebSocket-upgrade authorization for the dialogue DOs, consumed by the edge
 * Worker before a principal is injected. The DOs themselves never re-run these
 * queries: mid-connection revocation is pushed from the revocation sites via
 * `disconnectMember`.
 */
```
### packages/dialogue/src/access.ts:11

```ts
/** A member (or the classroom's teacher) may open the activity chat thread. */
```
### packages/dialogue/src/chat.ts:205

```ts
/**
 * The only identity source: the edge-injected principal, already verified
 * against cookies and classroom rows in the Worker. The DO just binds the
 * grant to its own thread name — a mismatched or missing principal is
 * anonymous, never trusted.
 */
```
### packages/dialogue/src/dialogue-core.ts:49

```ts
/**
 * Dialogue compaction (#680): compact only when the routed model reports a context overflow. Dialogue turns run on the
 * group model, which reports the availability head's window (1M for workers-ai glm-5.3), so the blocking threshold
 * `contextWindow - reserveTokens` is never reached on the platform; a turn routed to a smaller member (the
 * 131,072-token glm-4.7-flash leg, a BYOK model) that overflows is compacted and retried once instead of failing.
 * No background compaction: a compaction drops the turns before its cut from the active context the model sees
 * (`session.messages()`), so it runs only when the turn would otherwise fail. It only appends a `pi.compaction` entry:
 * reports, `app.violation` records and the WebSocket view read the entry log (the #534 read model, the judgment scan,
 * `watch()` and the `entries` RPC), which a compaction does not cut.
 * A cut exists only once the estimated conversation exceeds `keepRecentTokens`; pi-durable's 20000 default leaves
 * small BYOK windows overflowing with nothing to compact. The summary may use 80% of `reserveTokens`.
 */
```
### packages/dialogue/src/dialogue-core.ts:310

```ts
// An idempotent re-ack (operationId submitted before) also gets a deadline job: its settle waits on the
// stored or in-flight operation, so the re-acking client still receives exactly one settled event.
```
### packages/dialogue/src/dialogue-core.ts:317

```ts
// The accepted run is now tracked before any cleanup can fail: a canceled-with-error stale job stays in the
// list, but its own settle is the fallback that reaps it (it serializes behind this gate and decides only
// while its job still exists).
```
### packages/dialogue/src/extensions/avatar/index.ts:54

```ts
// Decode through clefScoreOf so the stored entry never carries out-of-range raw numbers toward the client.
```
### packages/dialogue/src/extensions/btw.ts:23

```ts
/**
 * The fork sees the root's transcript up to its newest entry, but its own entries live only in the fork, so nothing
 * said in the side window reaches the root's model context or the report transcript.
 */
```
### packages/dialogue/src/extensions/judgment/index.ts:71

```ts
// A duplicate write for a key can only be the same task's own earlier write, which sits at or after its run window's
// first entry; an ascending scan bounded there stays exact no matter how many entries the conversation adds afterwards.
```
### packages/dialogue/src/solo-chat.ts:161

```ts
/** Push revocation entry point: closes every open socket of the account. */
```
### packages/dialogue/src/ws/connection-state.ts:13

```ts
/** Session expiry (epoch ms), minted at the edge — a hard ceiling on the identity's life. */
```
### packages/dialogue/src/ws/connection-state.ts:15

```ts
/** Submit capability, resolved once at the edge (teacher observers cannot submit). */
```
### packages/dialogue/src/ws/connection-state.ts:39

```ts
/** A member identity past its edge-minted expiry is dead: the DOs enforce this without I/O. */
```
### packages/dialogue/src/ws/connection-state.ts:44

```ts
/** The only binding transition: any state may enter a `btw` session, and none ever returns to `unbound` or `root`. */
```
### packages/dialogue/src/ws/protocol.ts:31

```ts
/** Newest entry id of a conversation view: the watch cursor a client resumes from (single source: contract). */
```
### packages/dialogue/src/ws/sockets.ts:58

```ts
/**
 * Every socket the host currently holds, live or hibernated. Revocation
 * pushes need it: the in-memory map alone misses sockets that outlived an
 * eviction, so a host that forgets this port cannot answer disconnects.
 */
```
### packages/dialogue/src/ws/sockets.ts:98

```ts
/** Highest watch generation requested on this record, tracked at request time because installs race. */
```
### packages/dialogue/src/ws/sockets.ts:112

```ts
// The socket closed between the state check and the send.
```
### packages/dialogue/src/ws/sockets.ts:116

```ts
/**
 * Watches live in memory, so the host calls `reattach()` from its `onStart`
 * for sockets that outlived the isolate.
 */
```
### packages/dialogue/src/ws/sockets.ts:320

```ts
// The socket was torn down while the watch was being created; the record we captured is detached.
```
### packages/dialogue/src/ws/sockets.ts:325

```ts
// Two concurrent watch creations resolved out of order: a newer watch was requested on this record —
// possibly on a session rebound in the meantime, and possibly already installed and streaming — so this
// stale handle stops instead of installing the superseded window. Requested, not installed, generation is
// the guard: an older creation resolving while the newer one is still awaiting must not stream either.
```
### packages/dialogue/src/ws/sockets.ts:336

```ts
// Each watch generation owns a frame sequence: the initial view restarts at 0, every ops batch advances it by
// one, and the cursor carries the view's newest entry id so a client can resume with watch { from: cursor + 1 }.
```
### packages/dialogue/src/ws/sockets.ts:349

```ts
// Superseded — a newer watch has been requested on this record, possibly on a session rebound in the
// meantime, so this handle must not keep streaming (and will be stopped on its next callback or end).
```
### packages/dialogue/src/ws/sockets.ts:374

```ts
// A newer watch was requested on this record while this one was installed — possibly on a session rebound
// in the meantime, or with a client-specified window. Re-watching here would create a duplicate that
// resumes the CURRENT binding from THIS watch's last view (another conversation's entry ids after a
// rebind) and would strip the in-flight request's generation, so leave the newer request to install.
```
### packages/dialogue/src/ws/sockets.ts:463

```ts
// A btw binding whose side session has since been deleted resolves to nothing: every request against it
// (submit, abort, entries, watch, and a re-btw) fails instead of silently targeting the root session.
```
### packages/dialogue/src/ws/sockets.ts:598

```ts
// Teardown (refuse, revoke, disconnect, close) can happen during the awaits above; submits and forks may only
// proceed while the record that revalidated is still attached.
```
### packages/dialogue/test/compaction.test.ts:17

```ts
// z.ai's overflow error, one of pi-ai's recognised overflow patterns.
```
### packages/dialogue/test/compaction.test.ts:46

```ts
// The group model reports the availability head's 1M window; the member a turn routes to is smaller and answers
// with an overflow error once the request outgrows it.
```
### packages/dialogue/test/compaction.test.ts:96

```ts
// Every compaction answers an overflow: none starts on a threshold.
```
### packages/dialogue/test/connection-state.test.ts:149

```ts
// Legacy flat member attachments (pre-maySubmit) are refused, never guessed.
```
### packages/dialogue/test/connection-state.test.ts:151

```ts
// A member without a session expiry is likewise refused: expiry is a hard ceiling, never guessed.
```
### packages/dialogue/test/faux-reply.test.ts:19

```ts
// fauxAssistantMessage stamps Date.now(); strip it so a millisecond boundary between building the expected message and
// the reply cannot flake the comparison.
```
### packages/dialogue/test/profiles.test.ts:25

```ts
// Fake ports stand in for portsOf(env): the faux endpoint needs no runtime env
// at all — mock mode routes everything to the faux provider (#583).
```
### packages/dialogue/test/profiles.test.ts:43

```ts
// Registry fixture for the payload path: pi-durable needs the submit tool
// registered, with the same terminate-on-submit control the production
// report-submit tools return (the real registry lives in classroom).
```
### packages/dialogue/test/profiles.test.ts:68

```ts
// Runtime-guard probes deliberately bypass the typestate profile handles via a
// cast — the whole point is that the guard still fails loud (#593).
```
### packages/dialogue/test/profiles.test.ts:177

```ts
// Runtime defense-in-depth: double-configure on a configured handle fails loud.
```
### packages/dialogue/test/sockets.test.ts:86

```ts
/** Consumed in creation order: the nth watch creation awaits the nth gate. */
```
### packages/dialogue/test/sockets.test.ts:338

```ts
// The newer creation's shorter gate resolves first, so creation order is [current, late].
```
### packages/dialogue/test/sockets.test.ts:364

```ts
// The stale root watch resolves while the rebinding watch is still being created: it must stop instead of
// installing session A's view on a socket the client already bound to "42".
```
### packages/dialogue/test/sockets.test.ts:401

```ts
// The root watch fails while the rebinding watch is still being created: its end must not spawn a duplicate
// re-watch (which would resume session "42" from the root session's entry ids and strip the in-flight
// request's generation), and nothing may install until the newer watch resolves.
```
### packages/dialogue/test/sockets.test.ts:412

```ts
// One install view from the original root watch, one from the rebinding watch.
```
### packages/dialogue/test/sockets.test.ts:439

```ts
// The installed root watch keeps streaming while the rebinding watch is being created: its ops must not reach
// a socket the client has already bound to "42" — the requested-generation guard stops it instead.
```
### packages/dialogue/test/sockets.test.ts:608

```ts
// Exactly one settled event per settle call, addressed to the bound session's sockets.
```
### packages/dialogue/test/sockets.test.ts:642

```ts
// Same for abort and entries against the dead binding.
```
### packages/dialogue/test/sockets.test.ts:647

```ts
// Re-btw without a session targets the root session again... but the dead btw binding still gates it.
```
### packages/dialogue/test/sockets.test.ts:711

```ts
// The resumed watch's own first value defines the cursor; its sequence restarts at 0.
```
# migrations

# apps/server/migrations/028_teacher_key_disable_state.sql

### :1-7 (block 1)

```ts
The managed-disable state of a teacher key lives in disabled_at alone;
disabled_by is author metadata and may be cleared independently by the
ON DELETE SET NULL foreign key when the author account is deleted (the key
must stay disabled, and the gateway enables a key on disabled_at IS NULL).
The only illegal shape is an author without a disable timestamp, so only
that shape aborts at the DB boundary; legitimate writes always set or clear
both columns in one statement.
```
### :22-24 (block 2)

```ts
An earlier form of this migration aborted every unpaired write, including
the FK ON DELETE SET NULL implicit write, which made any user who had ever
disabled a key undeletable; drop it where it was applied.
```
</details>
