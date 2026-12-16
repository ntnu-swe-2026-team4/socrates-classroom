--------------------------- MODULE ReportLifecycle ---------------------------

EXTENDS Integers, Sequences, TLC

CONSTANT MaxEpisodes

Statuses == {"none", "pending", "generating", "ready", "partial", "failed"}
Terminal == {"ready", "partial", "failed"}
CasFrom == {"pending", "generating"}

LaunchOutcomes == {"started", "interrupted", "rejected", "lostAck"}

VARIABLES progress, progressEp, status, episode, writerEp, readyEp, termWrites, wfAlive, launch

vars == <<progress, progressEp, status, episode, writerEp, readyEp, termWrites, wfAlive, launch>>

TypeOK ==
  /\ status \in Statuses
  /\ launch \in LaunchOutcomes \cup {"none"}
  /\ episode \in 0..MaxEpisodes
  /\ writerEp \in 0..MaxEpisodes
  /\ readyEp \in 0..MaxEpisodes
  /\ termWrites \in 0..MaxEpisodes
  /\ wfAlive \subseteq 1..MaxEpisodes
  /\ \A e \in wfAlive : e <= episode
  /\ progress \in 0..100
  /\ progressEp \in 0..MaxEpisodes

BeginEpisode(killOk, result) ==
  /\ episode < MaxEpisodes
  /\ episode' = episode + 1
  /\ progress' = 0
  /\ progressEp' = episode + 1
  /\ launch' = result
  /\ status' = IF result = "rejected" THEN "failed" ELSE "pending"
  /\ writerEp' = episode + 1
  /\ termWrites' = termWrites + (IF result = "rejected" THEN 1 ELSE 0)
  /\ wfAlive' = (IF killOk THEN wfAlive \ {episode} ELSE wfAlive)
                \cup (IF result \in {"started", "lostAck"} THEN {episode + 1} ELSE {})
  /\ UNCHANGED <<readyEp>>

TeacherFinish(killOk, result) ==
  /\ status # "ready"
  /\ BeginEpisode(killOk, result)

StartReport == \E killOk \in BOOLEAN, result \in LaunchOutcomes :
  \/ TeacherFinish(killOk, result)

ReclaimExpired(e) ==
  /\ e \in 1..episode
  /\ e = episode
  /\ status = "pending"
  /\ status' = "failed"
  /\ writerEp' = e
  /\ termWrites' = termWrites + 1
  /\ UNCHANGED <<progress, progressEp, episode, readyEp, wfAlive, launch>>

WfMarkGenerating(e) ==
  /\ e \in wfAlive
  /\ e = episode
  /\ status \in CasFrom
  /\ status' = "generating"
  /\ writerEp' = e
  /\ UNCHANGED <<progress, progressEp, episode, readyEp, termWrites, wfAlive, launch>>

WfProgress(e, value) ==
  /\ e \in wfAlive
  /\ e = episode
  /\ status = "generating"
  /\ value \in 0..99
  /\ progress < value
  /\ progress' = value
  /\ progressEp' = e
  /\ UNCHANGED <<status, episode, writerEp, readyEp, termWrites, wfAlive, launch>>

WfSucceed(e, outcome) ==
  /\ e \in wfAlive
  /\ e = episode
  /\ status \in CasFrom
  /\ status' = outcome
  /\ writerEp' = e
  /\ progress' = 0
  /\ progressEp' = e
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
  /\ progress' = 0
  /\ progressEp' = e
  /\ termWrites' = termWrites + 1
  /\ wfAlive' = wfAlive \ {e}
  /\ UNCHANGED <<episode, readyEp, launch>>

WfSuperseded(e) ==
  /\ e \in wfAlive
  /\ (e < episode \/ (e = episode /\ status \in Terminal))
  /\ wfAlive' = wfAlive \ {e}
  /\ UNCHANGED <<progress, progressEp, status, episode, writerEp, readyEp, termWrites, launch>>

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
  /\ writerEp = episode
  /\ readyEp = 0
  /\ termWrites = episode
  /\ wfAlive = {}
  /\ progress = 0
  /\ progressEp = episode

Next ==
  \/ StartReport
  \/ \E e \in 1..MaxEpisodes :
        \/ ReclaimExpired(e)
        \/ WfMarkGenerating(e)
        \/ \E value \in 0..99 : WfProgress(e, value)
        \/ \E outcome \in {"ready", "partial"} : WfSucceed(e, outcome)
        \/ WfFail(e)
        \/ WfSuperseded(e)
  \/ Done
  \/ NoRetry

Spec == Init /\ [][Next]_vars /\ WF_vars(Next)

NoStaleWrite == status = "none" \/ writerEp = episode

CreateFailureCompensated == launch = "rejected" => status = "failed"

ProgressOK ==
  /\ progress \in 0..100
  /\ (status = "generating" => progress <= 99)
  /\ (status # "generating" => progress = 0)

ProgressCurrent == progress = 0 \/ (status = "generating" /\ progressEp = episode)

ProgressStep == (status = "generating" /\ status' = "generating" /\ episode' = episode) => progress' >= progress

ProgressMonotonic == [][ProgressStep]_vars

ReadyTerminal ==
  /\ (readyEp = 0) => (status # "ready")
  /\ (readyEp > 0) => (status = "ready")

OneTerminalWrite == termWrites <= episode

EventuallyTerminal == []<>(status \in Terminal)

=============================================================================
