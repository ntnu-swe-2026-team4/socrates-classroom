----------------------------- MODULE RoutingLedger -----------------------------
(***************************************************************************)
(* Model of the RoutingLedger lease / cooldown / tombstone protocol for    *)
(* one LedgerKey (provider|model|credential) on one shard.                 *)
(*                                                                         *)
(* Modeled from feat/correct-repo-ratchets @ e0ded328 (fix landed at        *)
(* ea42b37d2):                                                             *)
(*   packages/gateway/src/routing-ledger.ts                                *)
(*     - reserve: hasRoom gate (inCooldown + concurrency), #ledger.begin,  *)
(*       lease stored with expiresAt = now + ttl, alarm scheduled          *)
(*     - release: only active leases, #ledger.end, no verdict              *)
(*     - settle: active -> end + recordVerdict; swept tombstone ->         *)
(*       recordVerdict only (already ended by the sweep), lease deleted    *)
(*     - alarm/#sweep: expired actives -> #ledger.end + tombstone;         *)
(*       tombstones older than the TTL are dropped                         *)
(*     - #persistCooldown/#restore: cooldown state survives restarts       *)
(*   packages/gateway/src/gateway/ledger.ts                                *)
(*     - transitionCooldown: ok resets to healthy(failures=0); a failure   *)
(*       verdict enters cooling once failures >= MAX_FAILURES_FOR_COOLDOWN *)
(*       (5) or the entry was already cooling; duration is capped          *)
(*     - end(): inFlight floors at 0                                       *)
(*   packages/gateway/src/gateway/router.ts                                *)
(*     - pick: reserve per shard group; on #call failure or 5s deadline    *)
(*       the decision is routed-untracked while the shard may already      *)
(*       hold the lease (the response was lost, not the reservation)       *)
(*     - pick: if group[outcome.value.index] is missing it releases the    *)
(*       reserved lease before returning null (defensive path; unreachable *)
(*       today because the shard returns an index into the same array it   *)
(*       received; the release since ea42b37d2)                            *)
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
(* tombstone expiry, or one cooldown tick.                                 *)
(***************************************************************************)
EXTENDS Integers, TLC

CONSTANT MaxLeases
CONSTANT MaxConcurrency
CONSTANT MaxFailures
CONSTANT FailuresCap

(***************************************************************************)
(* Variables                                                               *)
(*   used         : leases begun so far (ids are never reused)             *)
(*   activeCount  : leases in flight (#ledger.begin without end)           *)
(*   tombCount    : swept leases kept as tombstones awaiting a verdict     *)
(*   cool         : "healthy" or "cooling" (inCooldown gate for reserve)   *)
(*   failures     : LedgerEntry.cooldown.failures; ok verdicts reset it    *)
(*   verdicts     : verdicts recorded so far (ok or failure)               *)
(*   providerFails: failure verdicts attributed to the provider            *)
(***************************************************************************)
VARIABLES used, activeCount, tombCount, cool, failures, verdicts, providerFails

vars == <<used, activeCount, tombCount, cool, failures, verdicts, providerFails>>

TypeOK ==
  /\ used \in 0..MaxLeases
  /\ activeCount \in 0..MaxConcurrency
  /\ tombCount \in {0, 1}
  /\ cool \in {"healthy", "cooling"}
  /\ failures \in 0..FailuresCap
  /\ verdicts \in 0..MaxLeases
  /\ providerFails \in 0..MaxLeases
  /\ activeCount + tombCount <= used

(***************************************************************************)
(* Router.pick -> stub.reserve (routing-ledger.ts reserve).                *)
(* hasRoom: not cooling and concurrency has room. The lease is begun.      *)
(* A caller that loses the 5s deadline race proceeds routed-untracked and  *)
(* never settles; only the TTL sweep clears that lease (bounded leak).     *)
(***************************************************************************)
Reserve ==
  /\ used < MaxLeases
  /\ activeCount < MaxConcurrency
  /\ cool # "cooling"
  /\ used' = used + 1
  /\ activeCount' = activeCount + 1
  /\ UNCHANGED <<tombCount, cool, failures, verdicts, providerFails>>

(***************************************************************************)
(* adapter.ts groupStream settle paths. settleOnce lands exactly one       *)
(* verdict per stream; Router.settle forwards it to the shard.             *)
(* CallerAbort covers both abort paths - the error event with reason       *)
(* "aborted" and the finally-block fallback now that callerAborted routes  *)
(* it to "ok" (ea42b37d2). Neither counts against the provider.            *)
(***************************************************************************)
SettleOk ==
  /\ activeCount > 0
  /\ activeCount' = activeCount - 1
  /\ cool' = "healthy"
  /\ failures' = 0
  /\ verdicts' = verdicts + 1
  /\ UNCHANGED <<used, tombCount, providerFails>>

CallerAbort ==
  /\ activeCount > 0
  /\ activeCount' = activeCount - 1
  /\ cool' = "healthy"
  /\ failures' = 0
  /\ verdicts' = verdicts + 1
  /\ UNCHANGED <<used, tombCount, providerFails>>

SettleFailProvider ==
  /\ activeCount > 0
  /\ activeCount' = activeCount - 1
  /\ verdicts' = verdicts + 1
  /\ providerFails' = providerFails + 1
  /\ failures' = failures + 1
  /\ cool' = IF failures + 1 >= MaxFailures THEN "cooling" ELSE cool
  /\ UNCHANGED <<used, tombCount>>

(***************************************************************************)
(* Router.release -> stub.release (ConversationBusy / caller cleanup):     *)
(* end without a verdict.                                                  *)
(***************************************************************************)
Release ==
  /\ activeCount > 0
  /\ activeCount' = activeCount - 1
  /\ UNCHANGED <<used, tombCount, cool, failures, verdicts, providerFails>>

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
  /\ UNCHANGED <<used, cool, failures, verdicts, providerFails>>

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
  /\ UNCHANGED <<used, activeCount, providerFails>>

TombSettleFailProvider ==
  /\ tombCount = 1
  /\ tombCount' = 0
  /\ verdicts' = verdicts + 1
  /\ providerFails' = providerFails + 1
  /\ failures' = failures + 1
  /\ cool' = IF failures + 1 >= MaxFailures THEN "cooling" ELSE cool
  /\ UNCHANGED <<used, activeCount>>

(***************************************************************************)
(* #sweep drops tombstones older than the TTL; a settle arriving after     *)
(* that finds no entry and records nothing (the verdict is lost, not       *)
(* doubled).                                                               *)
(***************************************************************************)
TombExpire ==
  /\ tombCount = 1
  /\ tombCount' = 0
  /\ UNCHANGED <<used, activeCount, cool, failures, verdicts, providerFails>>

(***************************************************************************)
(* Time passes: a cooling entry stops gating reserve (inCooldownState is   *)
(* now < until). The failures counter is kept, matching restoreCooldown.   *)
(***************************************************************************)
CooldownPasses ==
  /\ cool = "cooling"
  /\ cool' = "healthy"
  /\ UNCHANGED <<used, activeCount, tombCount, failures, verdicts, providerFails>>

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
  \/ CooldownPasses
  \/ Done

Spec == Init /\ [][Next]_vars /\ WF_vars(Sweep) /\ WF_vars(TombExpire) /\ WF_vars(CooldownPasses)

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
(* settles callerAborted ? "ok" : "general" since ea42b37d2, which closed  *)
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

=============================================================================
