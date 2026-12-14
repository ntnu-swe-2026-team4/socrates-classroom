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

## What is covered (sync commit `e2b8bb6b5`)

Last confirmed that the verification describes the code at commit
`e2b8bb6b5` (rebase-pr879, PR #879). Diff these files against the
sync commit before trusting a result; see "When the code changes" below.

The #879 observability layer (`RoutingLedger.snapshot()`,
`GatewayLedger.knownKeys()`, `Router.health()`) is a read-only add-on: it
introduces no new protocol transitions (reserve/release/settle/sweep/
tombstone/cooldown are byte-identical to the previously synced commit), so the
model was re-run unchanged and passes.

| Modeled behavior | Code |
| --- | --- |
| `reserve`: `hasRoom` gate (`inCooldown` + concurrency), `#ledger.begin`, lease stored with a TTL, alarm scheduled | `packages/gateway/src/routing-ledger.ts` (`reserve`) |
| `release`: active leases only, `#ledger.end`, no verdict (`ConversationBusy` path) | `packages/gateway/src/routing-ledger.ts` (`release`) |
| `settle`: active → end + `recordVerdict`; swept tombstone → `recordVerdict` only (already ended by the sweep), lease deleted afterwards | `packages/gateway/src/routing-ledger.ts` (`settle`) |
| `alarm`/`#sweep`: expired actives → end + tombstone; tombstones older than the TTL are dropped (verdict lost, not doubled) | `packages/gateway/src/routing-ledger.ts` (`alarm`, `#sweep`, `#tombstone`) |
| `transitionCooldown`: ok resets to `healthy(failures=0)`; a failure verdict enters cooling once `failures >= MAX_FAILURES_FOR_COOLDOWN` (5); duration `Math.min`-capped per class; `end()` floors counters at 0 | `packages/gateway/src/gateway/ledger.ts` (`transitionCooldown`, `cooldownDurationMs`, `end`, `settle`, `recordVerdict`) |
| `pick`: one `reserve` per shard group; `#call` failure or 5s deadline → `routed-untracked` while the shard may already hold the lease; missing-index path releases the reserved lease before returning `null` | `packages/gateway/src/gateway/router.ts` (`pick`, `#call`) |
| `groupStream`: `settleOnce` exactly once; done / `error(reason="aborted")` settle `ok`; a `callerAborted` flag routes the `finally` block to `callerAborted ? "ok" : "general"`; stall timeout settles `general` only without a caller abort | `packages/gateway/src/endpoint/adapter.ts` (`groupStream`, `settleOnce`, `fireStall`) |

One atomic model step is one indivisible ledger effect: one reserve, one
release, one settle (with its verdict), one sweep, one tombstone expiry, or one
cooldown tick.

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

- One `LedgerKey` (provider|model|credential) on one shard; shard fan-out and
  cross-key aggregation are out of scope.
- At most 5 leases per behavior (`MaxLeases = 5`), concurrency 2
  (`MaxConcurrency = 2`), tombstone capacity abstracted to one slot (real cap
  is 64), failures counter capped at 5 — the bounds needed to reach the
  5-failure cooldown through any verdict mix.
- Lease ids are never reused, mirroring `crypto.randomUUID()`.
- Weak fairness on the DO's own duties (`WF_vars` on `Sweep`, `TombExpire`,
  `CooldownPasses`): the DO eventually runs its scheduled alarm work, so a
  leaked lease shows up as bounded, not eternal. Caller actions (settle,
  release, abort) are not assumed fair.
- Cooldown durations are abstract: the model checks the 5-failure threshold
  rule, not the `Math.min(retryAfterMs|doubled, cap)` duration arithmetic —
  read `cooldownDurationMs` directly for that.
- Fail-open (`Router` with `ledger = null`, or a lost reserve response)
  proceeds untracked by construction in the code; the model covers the
  lost-response leak's bookkeeping, not HTTP-level availability.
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
  `InFlightNonNegative` violated with a negative in-flight count.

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
