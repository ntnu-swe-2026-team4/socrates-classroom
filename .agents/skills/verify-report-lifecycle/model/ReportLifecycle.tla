--------------------------- MODULE ReportLifecycle ---------------------------

EXTENDS Integers, Sequences, TLC

CONSTANT MaxEpisodes

Statuses == {"none", "pending", "generating", "ready", "partial", "failed", "unreadable"}
Terminal == {"ready", "partial", "failed", "unreadable"}
CasFrom == {"pending", "generating"}

LaunchOutcomes == {"started", "interrupted", "rejected", "lostAck"}

VARIABLES progress, progressEp, status, episode, writerEp, readyEp, termWrites, wfAlive, retryEp, compensating, launch

vars == <<progress, progressEp, status, episode, writerEp, readyEp, termWrites, wfAlive, retryEp, compensating, launch>>

TypeOK ==
  /\ status \in Statuses
  /\ retryEp \in 0..episode
  /\ launch \in LaunchOutcomes \cup {"none"}
  /\ episode \in 0..MaxEpisodes
  /\ writerEp \in 0..MaxEpisodes
  /\ readyEp \in 0..MaxEpisodes
  /\ termWrites \in 0..MaxEpisodes
  /\ compensating \subseteq 1..episode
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
  /\ status' = "pending"
  /\ compensating' = compensating \cup (IF result \in {"rejected", "lostAck"} THEN {episode + 1} ELSE {})
  /\ writerEp' = episode + 1
  /\ wfAlive' = (IF killOk THEN wfAlive \ {episode} ELSE wfAlive)
                \cup (IF result \in {"started", "lostAck"} THEN {episode + 1} ELSE {})
  /\ UNCHANGED <<readyEp, termWrites, retryEp>>

TeacherFinish(killOk, result) ==
  /\ status # "ready"
  /\ status # "unreadable"
  /\ BeginEpisode(killOk, result)

ObserveUnreadable ==
  /\ status = "unreadable"
  /\ retryEp = 0
  /\ retryEp' = episode
  /\ UNCHANGED <<progress, progressEp, status, episode, writerEp, readyEp, termWrites, wfAlive, compensating, launch>>

RepairUnreadable ==
  /\ status = "unreadable"
  /\ status' = "ready"
  /\ readyEp' = episode
  /\ UNCHANGED <<progress, progressEp, episode, writerEp, termWrites, wfAlive, retryEp, compensating, launch>>

RetryUnreadable(killOk, result) ==
  /\ retryEp > 0
  /\ retryEp = episode
  /\ status = "unreadable"
  /\ BeginEpisode(killOk, result)

StartReport == \E killOk \in BOOLEAN, result \in LaunchOutcomes :
  \/ TeacherFinish(killOk, result)
  \/ RetryUnreadable(killOk, result)

CompensateLaunch(e) ==
  /\ e \in compensating
  /\ compensating' = compensating \ {e}
  /\ IF e = episode /\ status = "pending"
        THEN /\ status' = "failed"
             /\ writerEp' = e
             /\ termWrites' = termWrites + 1
        ELSE UNCHANGED <<status, writerEp, termWrites>>
  /\ UNCHANGED <<progress, progressEp, episode, readyEp, wfAlive, retryEp, launch>>

ReclaimExpired(e) ==
  /\ e \in 1..episode
  /\ e = episode
  /\ status = "pending"
  /\ status' = "failed"
  /\ writerEp' = e
  /\ termWrites' = termWrites + 1
  /\ UNCHANGED <<progress, progressEp, episode, readyEp, wfAlive, retryEp, compensating, launch>>

WfMarkGenerating(e) ==
  /\ e \in wfAlive
  /\ e = episode
  /\ status \in CasFrom
  /\ status' = "generating"
  /\ writerEp' = e
  /\ UNCHANGED <<progress, progressEp, episode, readyEp, termWrites, wfAlive, retryEp, compensating, launch>>

WfProgress(e, value) ==
  /\ e \in wfAlive
  /\ e = episode
  /\ status = "generating"
  /\ value \in 0..99
  /\ progress < value
  /\ progress' = value
  /\ progressEp' = e
  /\ UNCHANGED <<status, episode, writerEp, readyEp, termWrites, wfAlive, retryEp, compensating, launch>>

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
  /\ UNCHANGED <<episode, retryEp, compensating, launch>>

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
  /\ UNCHANGED <<episode, readyEp, retryEp, compensating, launch>>

WfSuperseded(e) ==
  /\ e \in wfAlive
  /\ (e < episode \/ (e = episode /\ status \in Terminal))
  /\ wfAlive' = wfAlive \ {e}
  /\ UNCHANGED <<progress, progressEp, status, episode, writerEp, readyEp, termWrites, retryEp, compensating, launch>>

Done ==
  /\ status \in Terminal
  /\ wfAlive = {}
  /\ UNCHANGED vars

NoRetry ==
  /\ status = "pending"
  /\ wfAlive = {}
  /\ UNCHANGED vars

Init ==
  /\ compensating = {}
  /\ launch = "none"
  /\ status \in {"none", "unreadable"}
  /\ episode = IF status = "none" THEN 0 ELSE 1
  /\ writerEp = episode
  /\ readyEp = 0
  /\ termWrites = episode
  /\ retryEp = 0
  /\ wfAlive = {}
  /\ progress = 0
  /\ progressEp = episode

Next ==
  \/ StartReport
  \/ ObserveUnreadable
  \/ RepairUnreadable
  \/ \E e \in 1..MaxEpisodes :
        \/ CompensateLaunch(e)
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

CompensationTracked == (launch \in {"rejected", "lostAck"} /\ status = "pending") => episode \in compensating

CompensationStep ==
  \A e \in (compensating \ compensating') :
    IF e = episode /\ status = "pending"
    THEN status' = "failed"
    ELSE UNCHANGED <<status, writerEp, termWrites, progress, progressEp, readyEp>>

CreateFailureCompensated == [][CompensationStep]_vars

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

EventuallyCompensated == []<>(compensating = {})

EventuallyTerminal == []<>(status \in Terminal)

=============================================================================
