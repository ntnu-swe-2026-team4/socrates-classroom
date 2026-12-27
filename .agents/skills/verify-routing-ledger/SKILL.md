---
name: verify-routing-ledger
description: "Formally verify the RoutingLedger lease/cooldown/tombstone protocol and groupStream settle attribution (leases end once and never leak, failure verdicts count at most once including the tombstone path, cooldown needs the full failure tail, caller aborts never poison the cooldown) with a TLA+ model checked by TLC. Use for /verify-routing-ledger, or whenever a change touches RoutingLedger reserve/release/settle/sweep, GatewayLedger cooldown transitions, Router.pick fail-open routing, or groupStream settle attribution."
---

# Verify the routing ledger

This skill model-checks how the AI gateway accounts for provider calls: leases
that bound concurrency, failure verdicts that arm cooldowns, tombstones that
keep late verdicts countable after a TTL sweep, and how a stream's outcome is
attributed to the provider. The model is a small TLA+ spec in `model/`; TLC
checks it. Read every result with the pstack **`/statechart`** skill — it turns
invariant violations into shortest bug paths in plain words and draws the
protocol chart when the check passes.

## What is covered (base sync commit `6fd34baa83`)

The shared baseline is `6fd34baa83`. The classifier chain in #989 changes
candidate selection before reservation. The lease transitions are unchanged.
For each later change below, compare the affected code against its own sync
commit before relying on the model.

The #983 named-chain resolution (`Router.#candidates` delegates platform
member selection to `platformChainOf(trafficClass)`) only changes which
candidates reach `pick`/`admit`/`budget`; the reserve/release/settle/sweep/
tombstone/cooldown transitions are unchanged and the model was re-run
unchanged and passes.

Keyed discovery fallback (#892, sync commit `5c033c5540`) only changes
the candidates passed to the router. TLC passed with the same model.

The #879 observability layer (`RoutingLedger.snapshot()`,
`GatewayLedger.knownKeys()`, `Router.ledgerHealth()`) adds no new protocol
transitions: the reserve/release/settle/sweep/tombstone/cooldown transition
bodies are unchanged, `GatewayLedger.#key` now also records seen keys for
`knownKeys()`, and `snapshot()` reuses the existing sweep on read. The model
was re-run unchanged and passes.

| Modeled behavior | Code |
| --- | --- |
| `reserve`: `hasRoom` gate (`inCooldown` + concurrency + per-leg rolling-60s rpm window + optional candidate key/leg USD headroom compared against the live reserve), `#ledger.begin` (records the minute start), `#ledger.reserveCost` stores the lease's estimated cost reserve, lease stored with a TTL, alarm scheduled | `packages/gateway/src/routing-ledger.ts` (`reserve`), `packages/gateway/src/gateway/ledger.ts` (`begin`, `hasRoom`, `reserveCost`, `releaseCost`) |
| `reservesOf`: read-only per-credential leg→reserve report (callers fail open to `{}` on error or after the 5s deadline; admin fan-out reads every key in parallel) | `packages/gateway/src/routing-ledger.ts` (`reservesOf`), `packages/gateway/src/gateway/ledger.ts` (`reserveReport`), `packages/gateway/src/credentials.ts` (`reservesOf`) |
| `release`: active leases only, `#ledger.end` + `#ledger.releaseCost`, no verdict (`ConversationBusy` path) | `packages/gateway/src/routing-ledger.ts` (`release`) |
| `settle`: active → end + `releaseCost` + `recordVerdict`; swept tombstone → `recordVerdict` only (already ended and un-reserved by the sweep), lease deleted afterwards | `packages/gateway/src/routing-ledger.ts` (`settle`) |
| `alarm`/`#sweep`: expired actives → end + `releaseCost` + tombstone; tombstones older than the TTL are dropped (verdict lost, not doubled) | `packages/gateway/src/routing-ledger.ts` (`alarm`, `#sweep`, `#tombstone`) |
| `transitionCooldown`: ok resets to `healthy(failures=0)`; a failure verdict enters cooling once `failures >= MAX_FAILURES_FOR_COOLDOWN` (5); duration `Math.min`-capped per class; `end()` floors counters at 0 | `packages/gateway/src/gateway/ledger.ts` (`transitionCooldown`, `cooldownDurationMs`, `end`, `settle`, `recordVerdict`) |
| rpm window: `begin` appends to a rolling 60s window per leg; `hasRoom` refuses reserve once the window holds `rpmLimit` begins (`rpmLimit` null = unlimited); end/settle/release never free an rpm slot — only time does | `packages/gateway/src/gateway/ledger.ts` (`RPM_WINDOW_MS`, `begin`, `hasRoom`) |
| `pick`: one `reserve` per shard group (candidates carry `rpmLimit`, `estimatedCostUsd` and optional key/leg headroom); `#call` failure or 5s deadline → `routed-untracked` while the shard may already hold the lease; missing-index path releases the reserved lease before returning `null` | `packages/gateway/src/gateway/router.ts` (`pick`, `#call`, `ledgerCandidate`) |
| `groupStream`: `settleOnce` exactly once; done / `error(reason="aborted")` settle `ok`; a `callerAborted` flag routes the `finally` block to `callerAborted ? "ok" : "general"`; stall timeout settles `general` only without a caller abort | `packages/gateway/src/endpoint/adapter.ts` (`groupStream`, `settleOnce`, `fireStall`) |

Platform usage (#894, sync commit `5471461ece`) passed the same TLC model.
Platform streams record usage alongside settlement. Classifiers use the
accounted one-shot call before the judgment gateway settles. Keyed streams
record first to keep the lease's cost reserve during the write.
The model omits accounting. Neither path changes the lease owner, settlement
category, cooldown or expiry rules.

One atomic model step is one indivisible ledger effect: one reserve, one
release, one settle (with its verdict), one sweep, one tombstone expiry, one
cooldown tick, or one rpm-window slide (60s passing).

## Properties (plain English, with the harm if broken)

- **NoLeaseLeak** (liveness): every begun lease leaves the active set within
  bounded time — released, settled, or TTL-swept — and ends at most once.
  Harm: leaked leases hold concurrency slots and starve the provider for every
  caller.
- **NoDoubleFailureCount** (safety): verdicts are recorded at most once per
  lease, including the tombstone path (a late settle on a swept lease counts;
  a settle after the tombstone expires records nothing). Harm: one bad response
  cools the provider twice as long.
- **NoAbortCooldownPoisoning** (safety): a cooldown is never reachable through
  caller-abort traffic alone — the provider must have failed at least once.
  Harm: five user cancels cool the credential platform-wide for 60s+ and every
  other caller sees `NoAvailableModelError`.
- **CooldownBounds** (safety): the failures counter only reaches the cooldown
  threshold through real verdicts, and cooling requires the full
  `MAX_FAILURES_FOR_COOLDOWN` tail of failures.
- **InFlightNonNegative** (safety): end/settle/release/sweep never drive a
  counter below zero.
- **ReserveAccounting** (safety): an in-flight cost reserve is held only by an
  active lease (`reservedCount <= activeCount`) and drains with the last
  lease — a credential with nothing in flight never reports a phantom reserve
  to `adminMembersOf`'s quota check. Harm if broken: reserves never returned
  shrink quota headroom until the DO restarts, and a reserve freed twice lets
  concurrent legs oversell past the window quota.
- **NoReserveLeak** (liveness): a held reserve is eventually returned — its
  lease leaves the active set within bounded time (NoLeaseLeak) and every
  leaving path (release, settle, sweep) releases the reserve exactly once.
  Harm if broken: the phantom reserve permanently shrinks the credential's
  usable quota until the DO restarts.
- **RpmWindowBounded** (safety): the per-leg rolling 60s window never accepts
  more than `rpmLimit` reserves, and only time (`MinutePasses`) frees window
  slots — settling or releasing a lease does not. Harm if broken: provider
  rate limits get hit, wasting attempts and burning failure verdicts on 429s.

## Fixed on record (was a finding at `4a3a2e20a`)

**NoAbortCooldownPoisoning used to be violated**: `groupStream`'s `finally`
block settled `"general"` as a catch-all, so a caller abort that made the
delegate **throw** (instead of yielding an `aborted` error event) was recorded
as a provider failure — five user cancels armed a 60s+ platform-wide cooldown
with zero real provider failures. Commit `fae86f3e1` fixed it: a
`callerAborted` flag routes the `finally` settle to `"ok"`, and the same
routing covers a late tombstone verdict for an aborted stream. The model's
`CallerAbort` (and the removal of a separate abort-counts-failure tombstone
action) mirrors that; the property now passes untouched. This is the
regression test: if the `callerAborted` routing is ever dropped, the property
breaks again with the five-cancels path (see the first recipe below).

Still bounded, not eliminated: if `Router.pick`'s `#call` loses the 5s
deadline race after the shard executed `reserve`, the client proceeds
`routed-untracked` while the shard holds the lease. `NoLeaseLeak` shows the
TTL sweep bounds that hold at one lease TTL (600s). The missing-index path
now releases immediately (also `fae86f3e1`).

## Bounds and assumptions

Key discovery can fall back to platform candidates before a reservation.
The selected candidate still follows the same reserve, settle and expiry
rules. The model starts at reservation and omits candidate discovery.

- One `LedgerKey` (provider|model|credential) on one shard; shard fan-out and
  cross-key aggregation are out of scope.
- At most 5 leases per behavior (`MaxLeases = 5`), concurrency 2
  (`MaxConcurrency = 2`), tombstone capacity abstracted to one slot (real cap
  is 64), failures counter capped at 5 — the bounds needed to reach the
  5-failure cooldown through any verdict mix.
- Each lease reserves 0 or 1 abstract cost unit (`reservedCount` counts active
  leases holding a reserve; `estimatedCostUsd = 0` reserves nothing) — the
  model checks the reserve bookkeeping (held only by actives, released exactly
  once), not USD arithmetic.
- `RpmLimit = 2` abstracts the per-leg rolling 60s window; `MinutePasses`
  models the window sliding (real window `RPM_WINDOW_MS = 60_000` in
  `ledger.ts`), and rpm accounting is deliberately independent of
  end/settle/release.
- Lease ids are never reused, mirroring `crypto.randomUUID()`.
- Weak fairness on the DO's own duties (`WF_vars` on `Sweep`, `TombExpire`,
  `CooldownPasses`, `MinutePasses`): the DO eventually runs its scheduled alarm
  work and time passes, so a leaked lease or reserve shows up as bounded, not
  eternal. Caller actions (settle, release, abort) are not assumed fair.
- Cooldown durations are abstract: the model checks the 5-failure threshold
  rule, not the `Math.min(retryAfterMs|doubled, cap)` duration arithmetic —
  read `cooldownDurationMs` directly for that.
- Fail-open (`Router` with `ledger = null`, a lost reserve response, or
  `reservesOf` failing in `credentials.ts`) proceeds untracked by construction
  in the code; the model covers the lost-response leak's bookkeeping, not
  HTTP-level availability.
- Quota-window label/start math (`quota-window.ts`), the D1-side window spend
  sums and candidate headroom derivation in `credentials.ts`, and the
  60/80/100% alert claim machinery are out of scope (pure functions over D1
  rows, no protocol state). The optional USD headroom guard in `hasRoom` is
  omitted from the model, so `Reserve` remains an over-approximation; the
  reserve bookkeeping it depends on is checked.
- Retry/backoff in Pi, `budget`/`admit` aggregation, usage recording, and
  credential decryption are out of scope.

## How to run

1. Copy the whole `model/` folder to a scratch folder **outside this repo**
   (charts and TLC logs must not land in the checkout).
2. Read the **`/statechart`** skill and follow its TLA+ workflow on the copied
   `RoutingLedger.tla` with its `RoutingLedger.cfg` and `view.mjs`, into a
   fresh output folder.
3. Read the report with `/statechart`:
   - Every rule listed under "Rules that hold" is verified over the whole
     bounded model.
   - A broken rule comes with its shortest path in plain words. Before acting
     on it, replay the path against the real code one step per action, in the
     code's terms. If the bug does not occur in the code, the model is wrong —
     fix the model, not the code.
   - `NoAbortCooldownPoisoning` passing is expected at the sync commit. If it
     breaks on abort-only traffic reaching cooling, the `callerAborted`
     routing was lost — a real regression.
4. `chart.mmd` is the protocol chart (leases × cooldown); include it in the
   hand-off as a `mermaid` code block.

## Prove a property can fail (do this once after any model change)

Copy the model to scratch folders and break it; TLC must catch each break with
a short path. Restore the untouched model afterwards.

- *Remove the `callerAborted` routing*: in `CallerAbort`, drop the
  `cool' = "healthy"` and `failures' = 0` lines and add
  `failures' = failures + 1` plus the `cool' = IF failures + 1 >= MaxFailures
  THEN "cooling" ELSE cool` line (models the old catch-all
  `settleOnce("general")` that blamed the provider for a caller abort).
  Expect `NoAbortCooldownPoisoning` violated after five abort-only cycles.
- *Break the tombstone dedupe*: in both `TombSettle*` actions, change
  `tombCount' = 0` to `tombCount' = tombCount` (models a settle that records
  the verdict but never deletes the tombstone). Expect `NoDoubleFailureCount`
  violated in 4 steps: reserve → sweep → two verdicts on the same tombstone.
- *Lower the cooldown threshold*: change the `failures + 1 >= MaxFailures`
  tests in the settle actions to `>= 3` (models shrinking
  `MAX_FAILURES_FOR_COOLDOWN`). Expect `CooldownBounds` violated once cooling
  arms with fewer than the configured failures.
- *Break the sweep*: remove `\/ Sweep` from `Next` and `WF_vars(Sweep)` from
  `Spec` (models losing the alarm/TTL sweep). Expect `NoLeaseLeak` violated:
  a lease reserved and never settled stays active forever.
- *Break the floor*: remove the `activeCount > 0 /\` guard from `Release`
  (models an `end()` without a matching `begin()`). `TypeOK` fires first —
  drop `INVARIANT TypeOK` from a scratch cfg copy — then expect
  `InFlightNonNegative` violated with a negative in-flight count. When also
  dropping the `reservedCount' <= activeCount - 1` conjunct from
  `LeaveReserve` (otherwise that bound re-enforces the floor).
- *Forget the sweep's reserve release*: in `Sweep`, replace the `LeaveReserve`
  conjunct with `UNCHANGED reservedCount` (add it to the UNCHANGED tuple;
  models losing `#ledger.releaseCost` in `#sweep`). Expect
  `ReserveAccounting` violated in 2 steps: reserve → sweep (lease leaves
  active, reserve stays held).
- *Forget settle's reserve release*: in `SettleOk`, replace `LeaveReserve`
  with `reservedCount' = reservedCount` (models a settle path that ends the
  lease but never calls `#ledger.releaseCost`). Expect `ReserveAccounting`
  violated once the last active lease settles with a reserve still held.
- *Drop the rpm gate*: in `Reserve`, remove the `rpmCount < RpmLimit` conjunct
  (models `hasRoom` losing the rolling-window check). `TypeOK` fires first —
  drop `INVARIANT TypeOK` from a scratch cfg copy — then expect
  `RpmWindowBounded` violated once more than `RpmLimit` reserves land in one
  window.

## When the code changes

The sync commit in "What is covered" says which commit the model was last
confirmed against. If a change touches the files above:

1. Diff the covered files against the sync commit.
2. If the change is *intended* to alter the protocol, update the model to
   describe the new behavior, re-run "Prove a property can fail", then move the
   sync commit forward **only after** the check passes (or fails only on a
   finding you have reported in the property section).
3. If the change should not affect the protocol, re-run the check; a new
   violation is either a real regression or a model that no longer describes
   the code — decide which before touching anything.
4. Use `/maintain-formal-verification-skill` for bringing the verification
   back in line after changes that did not recheck it.
