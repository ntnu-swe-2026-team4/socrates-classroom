--------------------------- MODULE ReportLifecycle ---------------------------
(***************************************************************************)
(* Model of the ReportWorkflow episode-CAS lifecycle for one activity.     *)
(*                                                                         *)
(*   packages/classroom/src/report-launch.ts     startReport, retryReport  *)
(*     - beginReportRun: atomic upsert, status='pending', episode+1,       *)
(*       guarded by WHERE reports.status <> 'ready'                        *)
(*     - previous.terminate() awaited, errors swallowed (catch {})         *)
(*     - REPORT_WORKFLOW.create() inside try: on throw, failReportLaunch   *)
(*       compensates (CAS write status='failed' WHERE status='pending' AND *)
(*       run_episode = episode) and rethrows; a lost acknowledgement (the  *)
(*       instance did start) is not compensated — the live run keeps the   *)
(*       row                                                               *)
(*   packages/classroom/src/report-workflow.ts   ReportWorkflow.run        *)
(*     - verify-current: assertCurrentRun throws report_run_superseded     *)
(*       when row.run_episode > episode (work steps also exit on a         *)
(*       terminal row; finalize steps replay idempotently)                 *)
(*     - mark-generating, persist, mark-failed: CAS writes                 *)
(*       WHERE run_episode = $episode AND status IN ('pending','generating')*)
(*   packages/classroom/src/report-store.ts      CAS queries +             *)
(*     LEGAL_REPORT_TRANSITIONS (ready is terminal: [] from "ready";       *)
(*     failed → pending via the retry CAS)                                 *)
(*   packages/classroom/src/orpc/activity.ts     finish + retry: a teacher *)
(*     reset re-enters startReport/retryReport; retry requires finished_at *)
(*                                                                         *)
(***************************************************************************)
EXTENDS Integers, Sequences, TLC

CONSTANT MaxEpisodes

Statuses == {"none", "pending", "generating", "ready", "partial", "failed", "unreadable"}
Terminal == {"ready", "partial", "failed", "unreadable"}
CasFrom == {"pending", "generating"}

(***************************************************************************)
(* Variables                                                               *)
(*   status    : reports.status for the activity's single reports row      *)
(*   episode   : reports.run_episode                                       *)
(*   writerEp  : episode that performed the last successful status write   *)
(*   readyEp   : episode that wrote 'ready'; 0 sentinel = never            *)
(*   termWrites: how many terminal writes have landed (one per episode)    *)
(*   wfAlive   : episodes whose workflow instance is live (create succeeded*)
(***************************************************************************)
VARIABLES status, episode, writerEp, readyEp, termWrites, wfAlive, retryEp

vars == <<status, episode, writerEp, readyEp, termWrites, wfAlive, retryEp>>

TypeOK ==
  /\ status \in Statuses
  /\ retryEp \in 0..episode
  /\ episode \in 0..MaxEpisodes
  /\ writerEp \in 0..MaxEpisodes
  /\ readyEp \in 0..MaxEpisodes
  /\ termWrites \in 0..MaxEpisodes
  /\ wfAlive \subseteq 1..MaxEpisodes
  /\ \A e \in wfAlive : e <= episode

(***************************************************************************)
(* finish -> startReport and POST retry -> retryReport (report-launch.ts). *)
(* beginReportRun upsert: only when status <> 'ready' (WHERE clause);      *)
(* previous.terminate() may succeed or fail with a swallowed error.        *)
(* REPORT_WORKFLOW.create() may succeed, throw with the row still pending  *)
(* (failReportLaunch compensates: terminal 'failed' write at the new       *)
(* episode, then rethrow), or lose its acknowledgement — the instance      *)
(* did start, so nothing is compensated and the live run owns the row.     *)
(***************************************************************************)
BeginEpisode(killOk, createOk, ackLost) ==
  /\ ~(createOk /\ ackLost)
  /\ UNCHANGED retryEp
  /\ episode < MaxEpisodes
  /\ episode' = episode + 1
  /\ status' = IF createOk \/ ackLost THEN "pending" ELSE "failed"
  /\ writerEp' = episode + 1
  /\ readyEp' = readyEp
  /\ termWrites' = termWrites + (IF createOk \/ ackLost THEN 0 ELSE 1)
  /\ wfAlive' =
       (IF killOk THEN wfAlive \ {episode} ELSE wfAlive)
         \cup (IF createOk \/ ackLost THEN {episode + 1} ELSE {})

TeacherFinish(killOk, createOk, ackLost) ==
  /\ status # "ready"
  /\ status # "unreadable"
  /\ BeginEpisode(killOk, createOk, ackLost)

ObserveUnreadable ==
  /\ status = "unreadable"
  /\ retryEp = 0
  /\ retryEp' = episode
  /\ UNCHANGED <<status, episode, writerEp, readyEp, termWrites, wfAlive>>

RepairUnreadable ==
  /\ status = "unreadable"
  /\ status' = "ready"
  /\ readyEp' = episode
  /\ UNCHANGED <<episode, writerEp, termWrites, wfAlive, retryEp>>

RetryUnreadable(killOk, createOk, ackLost) ==
  /\ retryEp > 0
  /\ retryEp = episode
  /\ status = "unreadable"
  /\ BeginEpisode(killOk, createOk, ackLost)

StartReport == \E killOk \in BOOLEAN, createOk \in BOOLEAN, ackLost \in BOOLEAN :
  \/ TeacherFinish(killOk, createOk, ackLost)
  \/ RetryUnreadable(killOk, createOk, ackLost)

(***************************************************************************)
(* ReportWorkflow.run steps for episode e (report-workflow.ts).            *)
(* Every write repeats the CAS: WHERE run_episode = $episode AND           *)
(* status IN ('pending','generating'). A write with written = 0 is not a   *)
(* write at all; the run then exits via assertCurrentRun (superseded).     *)
(***************************************************************************)
WfMarkGenerating(e) ==
  /\ e \in wfAlive
  /\ e = episode
  /\ status \in CasFrom
  /\ status' = "generating"
  /\ writerEp' = e
  /\ UNCHANGED <<episode, readyEp, termWrites, wfAlive, retryEp>>

WfSucceed(e, outcome) ==
  /\ e \in wfAlive
  /\ e = episode
  /\ status \in CasFrom
  /\ status' = outcome
  /\ writerEp' = e
  /\ readyEp' = IF outcome = "ready" THEN e ELSE readyEp
  /\ termWrites' = termWrites + 1
  /\ wfAlive' = wfAlive \ {e}
  /\ UNCHANGED <<episode, retryEp>>

WfFail(e) ==
  /\ e \in wfAlive
  /\ e = episode
  /\ status \in CasFrom
  /\ status' = "failed"
  /\ writerEp' = e
  /\ termWrites' = termWrites + 1
  /\ wfAlive' = wfAlive \ {e}
  /\ UNCHANGED <<episode, readyEp, retryEp>>

WfSuperseded(e) ==
  /\ e \in wfAlive
  /\ e < episode
  /\ wfAlive' = wfAlive \ {e}
  /\ UNCHANGED <<status, episode, writerEp, readyEp, termWrites, retryEp>>

(***************************************************************************)
(* End-state no-ops so completed lifecycles are not reported as deadlock.  *)
(* NoRetry is unreachable since the create-failure compensation landed     *)
(* (fae86f3e1): a 'pending' row always has a live workflow. It stays as a  *)
(* guard for future model edits.                                           *)
(***************************************************************************)
Done ==
  /\ status \in Terminal
  /\ wfAlive = {}
  /\ UNCHANGED vars

NoRetry ==
  /\ status = "pending"
  /\ wfAlive = {}
  /\ UNCHANGED vars

Init ==
  /\ status \in {"none", "unreadable"}
  /\ episode = IF status = "none" THEN 0 ELSE 1
  /\ writerEp = episode
  /\ readyEp = 0
  /\ termWrites = episode
  /\ retryEp = 0
  /\ wfAlive = {}

Next ==
  \/ StartReport
  \/ ObserveUnreadable
  \/ RepairUnreadable
  \/ \E e \in 1..MaxEpisodes :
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
