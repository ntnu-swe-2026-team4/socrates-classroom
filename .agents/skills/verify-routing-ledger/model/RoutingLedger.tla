----------------------------- MODULE RoutingLedger -----------------------------
(***************************************************************************)
(* Model of the RoutingLedger lease / cooldown / tombstone protocol for    *)
(* one LedgerKey (provider|model|credential) on one shard.                 *)
(*                                                                         *)
(* Modeled from the #476 quota-window / in-flight-reserve protocol (sync   *)
(* commit recorded in SKILL.md; abort fix landed at fae86f3e1):            *)
(*   packages/gateway/src/routing-ledger.ts                                *)
(*     - reserve: hasRoom gate (inCooldown + concurrency + per-leg rpm     *)
(*       rolling-60s window), #ledger.begin, cost reserve stored on the    *)
(*       lease (#ledger.reserveCost), lease kept with expiresAt = now +    *)
(*       ttl, alarm scheduled                              *)
(*     - reservesOf: read-only per-credential leg reserve report (used by  *)
(*       adminMembersOf; fail-open {} when the shard is unreachable)       *)
(*     - release: only active leases, #ledger.end + #ledger.releaseCost,   *)
(*       no verdict                     *)
(*     - settle: active -> end + releaseCost + recordVerdict; swept        *)
(*       tombstone -> recordVerdict only (already ended and un-reserved    *)
(*       by the sweep), lease deleted afterwards                           *)
(*     - alarm/#sweep: expired actives -> #ledger.end + #ledger.releaseCost*)
(*       + tombstone; tombstones older than the TTL are dropped            *)
(*     - #persistCooldown/#restore: cooldown state survives restarts       *)
(*   packages/gateway/src/gateway/ledger.ts                                *)
(*     - transitionCooldown: ok resets to healthy(failures=0); a failure   *)
(*       verdict enters cooling once failures >= MAX_FAILURES_FOR_COOLDOWN *)
(*       (5) or the entry was already cooling; duration is capped          *)
(*     - end(): inFlight floors at 0                                       *)
(*     - begin(): appends the begin time to a rolling 60s minute window    *)
(*       per leg; hasRoom refuses reserve when the window already holds    *)
(*       rpmLimit begins (rpmLimit null = unlimited)                       *)
(*     - reserveCost/releaseCost: per-credential, per-leg in-flight cost   *)
(*       reserve; releaseCost floors at 0; released exactly once when the  *)
(*       lease leaves the active set (release, settle or sweep)            *)
(*   packages/gateway/src/gateway/router.ts                                *)
(*     - pick: reserve per shard group (candidates carry rpmLimit and      *)
(*       estimatedCostUsd); on #call failure or 5s deadline the decision   *)
(*       is routed-untracked while the shard may already hold the lease    *)
(*       (the response was lost, not the reservation)                      *)
(*     - pick: if group[outcome.value.index] is missing it releases the    *)
(*       reserved lease before returning null (defensive path; unreachable *)
(*       today because the shard returns an index into the same array it   *)
(*       received; the release since fae86f3e1)                            *)
(*   packages/gateway/src/endpoint/adapter.ts  groupStream                 *)
(*     - settleOnce guards exactly one settle per stream                   *)
(*     - done / error(reason=aborted) settle "ok"                          *)
(*     - a callerAborted flag is set at init and in abortFromCaller; the   *)
(*       finally block settles callerAborted ? "ok" : "general", so a      *)
(*       caller abort that makes the delegate throw is never counted       *)
(*       against the provider                                              *)
(*     - stall timeout settles "general" only when the caller has not      *)
(*       aborted, and counts as a real provider failure                    *)
(*                                                                         *)
(* One atomic model step = one indivisible ledger effect in the code: one  *)
(* reserve, one release, one settle (with its verdict), one sweep, one     *)
(* tombstone expiry, one cooldown tick, or one rpm-window slide (60s       *)
(* passing).                                                               *)
(***************************************************************************)
EXTENDS Integers, TLC

CONSTANT MaxLeases
CONSTANT MaxConcurrency
CONSTANT MaxFailures
CONSTANT FailuresCap
CONSTANT RpmLimit

(***************************************************************************)
(* Variables                                                               *)
(*   used         : leases begun so far (ids are never reused)             *)
(*   activeCount  : leases in flight (#ledger.begin without end)           *)
(*   tombCount    : swept leases kept as tombstones awaiting a verdict     *)
(*   cool         : "healthy" or "cooling" (inCooldown gate for reserve)   *)
(*   failures     : LedgerEntry.cooldown.failures; ok verdicts reset it    *)
(*   verdicts     : verdicts recorded so far (ok or failure)               *)
(*   providerFails: failure verdicts attributed to the provider            *)
(*   reservedCount: active leases holding an in-flight cost reserve        *)
(*   rpmCount     : begins inside the current rolling 60s window           *)
(***************************************************************************)
VARIABLES used, activeCount, tombCount, cool, failures, verdicts, providerFails, reservedCount, rpmCount

vars == <<used, activeCount, tombCount, cool, failures, verdicts, providerFails,
          reservedCount, rpmCount>>

TypeOK ==
  /\ used \in 0..MaxLeases
  /\ activeCount \in 0..MaxConcurrency
  /\ tombCount \in {0, 1}
  /\ cool \in {"healthy", "cooling"}
  /\ failures \in 0..FailuresCap
  /\ verdicts \in 0..MaxLeases
  /\ providerFails \in 0..MaxLeases
  /\ reservedCount \in 0..MaxLeases
  /\ rpmCount \in 0..RpmLimit
  /\ activeCount + tombCount <= used

(***************************************************************************)
(* Router.pick -> stub.reserve (routing-ledger.ts reserve).                *)
(* hasRoom: not cooling, concurrency has room, and the per-leg rolling     *)
(* 60s rpm window has room (rpmCount < RpmLimit). The lease is begun, its  *)
(* minute start is recorded, and when the leg carries a positive estimated *)
(* cost the lease reserves one abstract cost unit (reservedCount counts    *)
(* active leases holding a reserve; estimatedCostUsd = 0 reserves nothing).*)
(* A caller that loses the 5s deadline race proceeds routed-untracked and  *)
(* never settles; only the TTL sweep clears that lease (bounded leak).     *)
(***************************************************************************)
Reserve ==
  /\ used < MaxLeases
  /\ activeCount < MaxConcurrency
  /\ cool # "cooling"
  /\ rpmCount < RpmLimit
  /\ used' = used + 1
  /\ activeCount' = activeCount + 1
  /\ rpmCount' = rpmCount + 1
  /\ reservedCount' \in {reservedCount, reservedCount + 1}
  /\ reservedCount' <= activeCount'
  /\ UNCHANGED <<tombCount, cool, failures, verdicts, providerFails>>

(***************************************************************************)
(* adapter.ts groupStream settle paths. settleOnce lands exactly one       *)
(* verdict per stream; Router.settle forwards it to the shard.             *)
(* CallerAbort covers both abort paths - the error event with reason       *)
(* "aborted" and the finally-block fallback now that callerAborted routes  *)
(* it to "ok" (fae86f3e1). Neither counts against the provider.            *)
(***************************************************************************)
(***************************************************************************)
(* A reserved lease leaves the active set exactly once and its reserve     *)
(* leaves with it (routing-ledger.ts release/settle/sweep each call        *)
(* #ledger.releaseCost; a tombstone settle does not release again).        *)
(* The leaving lease may or may not be one of the reserved ones; at most   *)
(* its own reserve is freed, and when every active lease holds a reserve   *)
(* the leaving one must free it.                                          *)
(***************************************************************************)
LeaveReserve ==
  /\ reservedCount' \in {reservedCount - 1, reservedCount}
  /\ reservedCount' >= 0
  /\ reservedCount' <= activeCount - 1

SettleOk ==
  /\ activeCount > 0
  /\ activeCount' = activeCount - 1
  /\ LeaveReserve
  /\ cool' = "healthy"
  /\ failures' = 0
  /\ verdicts' = verdicts + 1
  /\ UNCHANGED <<used, tombCount, providerFails, rpmCount>>

CallerAbort ==
  /\ activeCount > 0
  /\ activeCount' = activeCount - 1
  /\ LeaveReserve
  /\ cool' = "healthy"
  /\ failures' = 0
  /\ verdicts' = verdicts + 1
  /\ UNCHANGED <<used, tombCount, providerFails, rpmCount>>

SettleFailProvider ==
  /\ activeCount > 0
  /\ activeCount' = activeCount - 1
  /\ LeaveReserve
  /\ verdicts' = verdicts + 1
  /\ providerFails' = providerFails + 1
  /\ failures' = failures + 1
  /\ cool' = IF failures + 1 >= MaxFailures THEN "cooling" ELSE cool
  /\ UNCHANGED <<used, tombCount, rpmCount>>

(***************************************************************************)
(* Router.release -> stub.release (ConversationBusy / caller cleanup):     *)
(* end without a verdict.                                                  *)
(***************************************************************************)
Release ==
  /\ activeCount > 0
  /\ activeCount' = activeCount - 1
  /\ LeaveReserve
  /\ UNCHANGED <<used, tombCount, cool, failures, verdicts, providerFails, rpmCount>>

(***************************************************************************)
(* alarm/#sweep: an expired active lease is ended and tombstoned so a      *)
(* late settle still records its verdict exactly once. The tombstone cap   *)
(* is abstracted to one slot.                                              *)
(***************************************************************************)
Sweep ==
  /\ activeCount > 0
  /\ tombCount = 0
  /\ activeCount' = activeCount - 1
  /\ tombCount' = 1
  /\ LeaveReserve
  /\ UNCHANGED <<used, cool, failures, verdicts, providerFails, rpmCount>>

(***************************************************************************)
(* settle on a swept tombstone (routing-ledger.ts settle, entry.kind =     *)
(* "swept"): recordVerdict only, the lease is deleted afterwards.          *)
(***************************************************************************)
TombSettleOk ==
  /\ tombCount = 1
  /\ tombCount' = 0
  /\ cool' = "healthy"
  /\ failures' = 0
  /\ verdicts' = verdicts + 1
  /\ UNCHANGED <<used, activeCount, providerFails, reservedCount, rpmCount>>

TombSettleFailProvider ==
  /\ tombCount = 1
  /\ tombCount' = 0
  /\ verdicts' = verdicts + 1
  /\ providerFails' = providerFails + 1
  /\ failures' = failures + 1
  /\ cool' = IF failures + 1 >= MaxFailures THEN "cooling" ELSE cool
  /\ UNCHANGED <<used, activeCount, reservedCount, rpmCount>>

(***************************************************************************)
(* #sweep drops tombstones older than the TTL; a settle arriving after     *)
(* that finds no entry and records nothing (the verdict is lost, not       *)
(* doubled).                                                               *)
(***************************************************************************)
TombExpire ==
  /\ tombCount = 1
  /\ tombCount' = 0
  /\ UNCHANGED <<used, activeCount, cool, failures, verdicts, providerFails, reservedCount, rpmCount>>

(***************************************************************************)
(* At least 60s pass: every begin inside the rolling rpm window slides     *)
(* out (GatewayLedger.hasRoom filters minute starts older than             *)
(* RPM_WINDOW_MS). End/settle/release never free an rpm slot - only time   *)
(* does.                                                                  *)
(***************************************************************************)
MinutePasses ==
  /\ rpmCount > 0
  /\ rpmCount' = 0
  /\ UNCHANGED <<used, activeCount, tombCount, cool, failures, verdicts, providerFails, reservedCount>>

(***************************************************************************)
(* Time passes: a cooling entry stops gating reserve (inCooldownState is   *)
(* now < until). The failures counter is kept, matching restoreCooldown.   *)
(***************************************************************************)
CooldownPasses ==
  /\ cool = "cooling"
  /\ cool' = "healthy"
  /\ UNCHANGED <<used, activeCount, tombCount, failures, verdicts, providerFails, reservedCount, rpmCount>>

(***************************************************************************)
(* End-state no-op: nothing in flight, no tombstone, and either cooling    *)
(* or the lease budget is spent.                                           *)
(***************************************************************************)
Done ==
  /\ activeCount = 0
  /\ tombCount = 0
  /\ (cool = "cooling" \/ used = MaxLeases)
  /\ UNCHANGED vars

Init ==
  /\ used = 0
  /\ activeCount = 0
  /\ tombCount = 0
  /\ cool = "healthy"
  /\ failures = 0
  /\ verdicts = 0
  /\ providerFails = 0
  /\ reservedCount = 0
  /\ rpmCount = 0

Next ==
  \/ Reserve
  \/ SettleOk
  \/ CallerAbort
  \/ SettleFailProvider
  \/ Release
  \/ Sweep
  \/ TombSettleOk
  \/ TombSettleFailProvider
  \/ TombExpire
  \/ MinutePasses
  \/ CooldownPasses
  \/ Done

Spec == Init /\ [][Next]_vars /\ WF_vars(Sweep) /\ WF_vars(TombExpire) /\ WF_vars(CooldownPasses) /\ WF_vars(MinutePasses)

(***************************************************************************)
(* S4 NoLeaseLeak: every begun lease leaves the active set within bounded  *)
(* time - released, settled, or TTL-swept - and ends at most once.         *)
(* Harm if broken: leaked leases hold concurrency slots and starve the     *)
(* provider for every caller.                                              *)
(***************************************************************************)
NoLeaseLeak == activeCount > 0 ~> activeCount = 0

(***************************************************************************)
(* S5 NoDoubleFailureCount: verdicts are recorded at most once per lease,  *)
(* including the tombstone path (a late settle on a swept lease counts,    *)
(* a settle after the tombstone expires records nothing).                  *)
(* Harm if broken: one bad response cools the provider twice as long.      *)
(***************************************************************************)
NoDoubleFailureCount == verdicts <= used - activeCount

(***************************************************************************)
(* Caller aborts are the user's doing, not the provider's: a cooldown      *)
(* must never be reachable through abort-only traffic. The finally block   *)
(* settles callerAborted ? "ok" : "general" since fae86f3e1, which closed  *)
(* the poisoning path that existed at 4a3a2e20a.                           *)
(* Harm if broken: five user cancels cool the credential platform-wide     *)
(* for 60s+ and every other caller sees NoAvailableModelError.             *)
(***************************************************************************)
NoAbortCooldownPoisoning == cool = "cooling" => providerFails >= 1

(***************************************************************************)
(* S6 CooldownBounds: the failures counter only passes the cooldown        *)
(* threshold through real verdicts, and cooling requires the full          *)
(* MAX_FAILURES_FOR_COOLDOWN tail of failures.                             *)
(***************************************************************************)
CooldownBounds ==
  /\ failures <= FailuresCap
  /\ (cool = "cooling") => failures >= MaxFailures

(***************************************************************************)
(* InFlightNonNegative: end() floors the counters at zero, so no settle,   *)
(* release or sweep can drive a counter below zero.                        *)
(***************************************************************************)
InFlightNonNegative == activeCount >= 0 /\ tombCount >= 0 /\ used >= activeCount + tombCount

(***************************************************************************)
(* S7 ReserveAccounting: in-flight cost reserves are held only by active   *)
(* leases (reservedCount <= activeCount) and drain with the last lease, so *)
(* a credential with nothing in flight never reports a phantom reserve to  *)
(* adminMembersOf's quota check.                                           *)
(* Harm if broken: spent reserves never returned shrink quota headroom      *)
(* until the DO restarts; a reserve freed twice lets concurrent legs        *)
(* oversell past the window quota.                                        *)
(***************************************************************************)
ReserveAccounting ==
  /\ reservedCount <= activeCount
  /\ (activeCount = 0) => (reservedCount = 0)

(***************************************************************************)
(* NoReserveLeak (liveness): a held in-flight reserve is eventually        *)
(* returned - its lease leaves the active set within bounded time          *)
(* (NoLeaseLeak) and every leaving path releases the reserve.              *)
(* Harm if broken: the phantom reserve permanently shrinks the credential's *)
(* usable quota until the DO restarts.                                     *)
(***************************************************************************)
NoReserveLeak == reservedCount > 0 ~> reservedCount = 0

(***************************************************************************)
(* S8 RpmWindowBounded: the per-leg rolling 60s window never accepts more  *)
(* than rpmLimit reserves, and only time (MinutePasses) frees window slots *)
(* - settling or releasing a lease does not.                               *)
(* Harm if broken: provider rate limits get hit, wasting attempts and       *)
(* burning failure verdicts on 429s.                                       *)
(***************************************************************************)
RpmWindowBounded == rpmCount <= RpmLimit

=============================================================================
