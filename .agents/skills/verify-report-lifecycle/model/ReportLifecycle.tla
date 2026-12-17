--------------------------- MODULE ReportLifecycle ---------------------------
(***************************************************************************)
(* Model of the ReportWorkflow episode-CAS lifecycle for one activity.     *)
(*                                                                         *)
(* Modeled from rebase-pr860 @ aebf9d01c (PR #860; fixes landed at         *)
(* fae86f3e1 / b2ab286b6 / aebf9d01c):                                     *)
(*   packages/classroom/src/report-launch.ts     startReport, retryReport  *)
(*     - beginReportRun: atomic upsert, status='pending', episode+1,       *)
(*       guarded by WHERE reports.status <> 'ready'                        *)
(*     - beginReportRetry: one D1 batch — CAS reset WHERE status='failed'  *)
(*       (episode+1, failure_code cleared), INSERT for a missing row on a  *)
(*       finished activity, then read the resulting episode; only the      *)
(*       writer launches, so a non-failed row answers 'generating' or its  *)
(*       settled status without a second run                               *)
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
(* One atomic model step = one indivisible D1 effect in the code:          *)
(* beginReportRun upsert, one CAS UPDATE, verify-current superseded exit,  *)
(* or one startReport/retryReport outcome (terminate + create resolved     *)
(* together; no property depends on interleaving inside startReport        *)
(* because between begin and create nothing else can change status or      *)
(* episode). TeacherFinish models both finish→startReport and the retry    *)
(* endpoint: the retry CAS (status='failed' or a missing row) enables a    *)
(* strict subset of the finish reset (any status <> 'ready'), so one       *)
(* action covers both entry points.                                        *)
(***************************************************************************)
EXTENDS Integers, Sequences, TLC

CONSTANT MaxEpisodes

Statuses == {"none", "pending", "generating", "ready", "partial", "failed"}
Terminal == {"ready", "partial", "failed"}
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
VARIABLES status, episode, writerEp, readyEp, termWrites, wfAlive, progress, progressEp

vars == <<status, episode, writerEp, readyEp, termWrites, wfAlive, progress, progressEp>>

TypeOK ==
  /\ status \in Statuses
  /\ episode \in 0..MaxEpisodes
  /\ writerEp \in 0..MaxEpisodes
  /\ readyEp \in 0..MaxEpisodes
  /\ termWrites \in 0..MaxEpisodes
  /\ wfAlive \subseteq 1..MaxEpisodes
  /\ \A e \in wfAlive : e <= episode
  /\ progress \in 0..100
  /\ progressEp \in 0..MaxEpisodes

(***************************************************************************)
(* finish -> startReport and POST retry -> retryReport (report-launch.ts). *)
(* beginReportRun upsert: only when status <> 'ready' (WHERE clause);      *)
(* beginReportRetry: only when status = 'failed' or the row is missing —   *)
(* both set 'pending' and bump run_episode atomically (retry via one D1    *)
(* batch that also inserts a missing row for a finished activity).         *)
(* previous.terminate() may succeed or fail with a swallowed error.        *)
(* REPORT_WORKFLOW.create() may succeed, throw with the row still pending  *)
(* (failReportLaunch compensates: terminal 'failed' write at the new       *)
(* episode, then rethrow), or lose its acknowledgement — the instance      *)
(* did start, so nothing is compensated and the live run owns the row.     *)
(***************************************************************************)
TeacherFinish(killOk, createOk, ackLost) ==
  /\ status # "ready"
  /\ episode < MaxEpisodes
  /\ episode' = episode + 1
  /\ status' = IF createOk \/ ackLost THEN "pending" ELSE "failed"
  /\ writerEp' = episode + 1
  /\ readyEp' = readyEp
  /\ termWrites' = termWrites + (IF createOk \/ ackLost THEN 0 ELSE 1)
  /\ progress' = 0
  /\ progressEp' = episode + 1
  /\ wfAlive' =
       ((IF killOk THEN wfAlive ELSE wfAlive \ {episode}) \ {episode + 1})
         \cup (IF createOk \/ ackLost THEN {episode + 1} ELSE {})

StartReport == \E killOk \in BOOLEAN, createOk \in BOOLEAN, ackLost \in BOOLEAN :
  TeacherFinish(killOk, createOk, createOk /\ ~ackLost)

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
  /\ UNCHANGED <<episode, readyEp, termWrites, wfAlive, progress, progressEp>>

WfProgress(e, value) ==
  /\ e \in wfAlive
  /\ e = episode
  /\ status = "generating"
  /\ value \in 0..99
  /\ progress < value
  /\ progress' = value
  /\ progressEp' = e
  /\ UNCHANGED <<status, episode, writerEp, readyEp, termWrites, wfAlive>>

WfSucceed(e, outcome) ==
  /\ e \in wfAlive
  /\ e = episode
  /\ status \in CasFrom
  /\ status' = outcome
  /\ writerEp' = e
  /\ readyEp' = IF outcome = "ready" THEN e ELSE readyEp
  /\ termWrites' = termWrites + 1
  /\ progress' = 0
  /\ progressEp' = e
  /\ wfAlive' = wfAlive \ {e}
  /\ UNCHANGED <<episode>>

WfFail(e) ==
  /\ e \in wfAlive
  /\ e = episode
  /\ status \in CasFrom
  /\ status' = "failed"
  /\ writerEp' = e
  /\ termWrites' = termWrites + 1
  /\ progress' = 0
  /\ progressEp' = e
  /\ wfAlive' = wfAlive \ {e}
  /\ UNCHANGED <<episode, readyEp>>

WfSuperseded(e) ==
  /\ e \in wfAlive
  /\ e < episode
  /\ wfAlive' = wfAlive \ {e}
  /\ UNCHANGED <<status, episode, writerEp, readyEp, termWrites, progress, progressEp>>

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
  /\ status = "none"
  /\ episode = 0
  /\ writerEp = 0
  /\ readyEp = 0
  /\ termWrites = 0
  /\ wfAlive = {}
  /\ progress = 0
  /\ progressEp = 0

Next ==
  \/ StartReport
  \/ \E e \in 1..MaxEpisodes :
        \/ WfMarkGenerating(e)
        \/ \E value \in 0..99 : WfProgress(e, value)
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

ProgressOK ==
  /\ progress \in 0..100
  /\ (status = "generating" => progress <= 99)
  /\ (status # "generating" => progress = 0)

ProgressCurrent == progress = 0 \/ (status = "generating" /\ progressEp = episode)

ProgressStep == (status = "generating" /\ status' = "generating" /\ episode' = episode) => progress' >= progress

ProgressMonotonic == [][ProgressStep]_vars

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
