--------------------------- MODULE ReportLifecycle ---------------------------
EXTENDS Integers, Sequences, TLC

CONSTANT MaxEpisodes

Statuses == {"none", "pending", "generating", "ready", "partial", "failed"}
Terminal == {"ready", "partial", "failed"}
CasFrom == {"pending", "generating"}

VARIABLES status, episode, writerEp, readyEp, termWrites, wfAlive, launch

vars == <<status, episode, writerEp, readyEp, termWrites, wfAlive, launch>>

TypeOK ==
  /\ status \in Statuses
  /\ launch \in {"none", "started", "interrupted", "rejected"}
  /\ episode \in 0..MaxEpisodes
  /\ writerEp \in 0..MaxEpisodes
  /\ readyEp \in 0..MaxEpisodes
  /\ termWrites \in 0..MaxEpisodes
  /\ wfAlive \subseteq 1..MaxEpisodes
  /\ \A e \in wfAlive : e <= episode

TeacherFinish(killOk, createOk, interrupted) ==
  /\ status # "ready"
  /\ episode < MaxEpisodes
  /\ ~(createOk /\ interrupted)
  /\ episode' = episode + 1
  /\ launch' = IF createOk THEN "started" ELSE IF interrupted THEN "interrupted" ELSE "rejected"
  /\ status' = IF createOk \/ interrupted THEN "pending" ELSE "failed"
  /\ writerEp' = episode + 1
  /\ readyEp' = readyEp
  /\ termWrites' = termWrites + (IF createOk \/ interrupted THEN 0 ELSE 1)
  /\ wfAlive' = (IF killOk THEN wfAlive \ {episode} ELSE wfAlive)
                  \cup (IF createOk THEN {episode + 1} ELSE {})

StartReport ==
  \E killOk \in BOOLEAN, createOk \in BOOLEAN, interrupted \in BOOLEAN :
    TeacherFinish(killOk, createOk, interrupted)

ReclaimExpired(e) ==
  /\ e \in 1..episode
  /\ e = episode
  /\ status = "pending"
  /\ status' = "failed"
  /\ writerEp' = e
  /\ termWrites' = termWrites + 1
  /\ UNCHANGED <<episode, readyEp, wfAlive, launch>>

WfMarkGenerating(e) ==
  /\ e \in wfAlive
  /\ e = episode
  /\ status \in CasFrom
  /\ status' = "generating"
  /\ writerEp' = e
  /\ UNCHANGED <<episode, readyEp, termWrites, wfAlive, launch>>

WfSucceed(e, outcome) ==
  /\ e \in wfAlive
  /\ e = episode
  /\ status \in CasFrom
  /\ status' = outcome
  /\ writerEp' = e
  /\ readyEp' = IF outcome = "ready" THEN e ELSE readyEp
  /\ termWrites' = termWrites + 1
  /\ wfAlive' = wfAlive \ {e}
  /\ UNCHANGED <<episode, launch>>

WfFail(e) ==
  /\ e \in wfAlive
  /\ e = episode
  /\ status \in CasFrom
  /\ status' = "failed"
  /\ writerEp' = e
  /\ termWrites' = termWrites + 1
  /\ wfAlive' = wfAlive \ {e}
  /\ UNCHANGED <<episode, readyEp, launch>>

WfSuperseded(e) ==
  /\ e \in wfAlive
  /\ (e < episode \/ (e = episode /\ status \in Terminal))
  /\ wfAlive' = wfAlive \ {e}
  /\ UNCHANGED <<status, episode, writerEp, readyEp, termWrites, launch>>

Done ==
  /\ status \in Terminal
  /\ wfAlive = {}
  /\ UNCHANGED vars

NoRetry ==
  /\ status = "pending"
  /\ wfAlive = {}
  /\ UNCHANGED vars

Init ==
  /\ launch = "none"
  /\ status = "none"
  /\ episode = 0
  /\ writerEp = 0
  /\ readyEp = 0
  /\ termWrites = 0
  /\ wfAlive = {}

Next ==
  \/ StartReport
  \/ \E e \in 1..MaxEpisodes :
        \/ ReclaimExpired(e)
        \/ WfMarkGenerating(e)
        \/ \E outcome \in {"ready", "partial"} : WfSucceed(e, outcome)
        \/ WfFail(e)
        \/ WfSuperseded(e)
  \/ Done
  \/ NoRetry

Spec == Init /\ [][Next]_vars /\ WF_vars(Next)

(***************************************************************************)
(* S1 NoStaleWrite: only the current run_episode, while the row is in      *)
(* {pending, generating}, may transition reports. Every successful write   *)
(* in the model carries the CAS, so the last writer is always the current  *)
(* episode. Harm if broken: a superseded run overwrites the row and the    *)
(* teacher sees a report built from a stale episode (or the current run's  *)
(* results vanish).                                                        *)
(***************************************************************************)
NoStaleWrite == status = "none" \/ writerEp = episode

CreateFailureCompensated == launch = "rejected" => status = "failed"

(***************************************************************************)
(* S2 ReadyTerminal: once 'ready', the row is never reset or overwritten.  *)
(* beginReportRun's WHERE status <> 'ready' and LEGAL_REPORT_TRANSITIONS   *)
(* ("ready" has no outgoing transitions) make ready a frozen terminal.     *)
(* Harm if broken: a finished class report can silently disappear.         *)
(***************************************************************************)
ReadyTerminal ==
  /\ (readyEp = 0) => (status # "ready")
  /\ (readyEp > 0) => (status = "ready")

(***************************************************************************)
(* S3 OneTerminalWrite: at most one terminal write per episode; a          *)
(* superseded run never writes terminal status (covered by NoStaleWrite,   *)
(* which this model checks on the same actions).                           *)
(* Harm if broken: partial results clobber a finished report, or failed    *)
(* flips back and forth while students poll.                               *)
(***************************************************************************)
OneTerminalWrite == termWrites <= episode

(***************************************************************************)
(* L1 EventuallyTerminal: every started lifecycle reaches ready, partial   *)
(* or failed. Checked as temporal so a permanently stuck 'pending' or      *)
(* 'generating' row shows up as a counterexample.                          *)
(***************************************************************************)
EventuallyTerminal == []<>(status \in Terminal)

=============================================================================
