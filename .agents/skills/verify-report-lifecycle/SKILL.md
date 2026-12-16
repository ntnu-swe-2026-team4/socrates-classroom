---
name: verify-report-lifecycle
description: "Formally verify the ReportWorkflow episode-CAS lifecycle (run_episode compare-and-set writes, ready-is-terminal, one terminal write per episode, and the report eventually reaching a terminal status) with a TLA+ model checked by TLC. Use for /verify-report-lifecycle, or whenever a change touches report status transitions, run_episode CAS queries, startReport/REPORT_WORKFLOW.create wiring, or the ReportWorkflow step pipeline."
---

# Verify the report lifecycle

This skill model-checks the lifecycle every class report goes through after a
teacher finishes an activity. The model is a small TLA+ spec in `model/`; TLC
checks it. Read every result with the pstack **`/statechart`** skill — it turns
invariant violations into shortest bug paths in plain words and draws the
lifecycle chart when the check passes.

## What is covered (sync commit `8158120809`)

The model covers the launch and retry paths at `8158120809`. Diff the files
below against that commit before relying on a previous run.

| Modeled behavior | Code |
| --- | --- |
| `finish` handler re-enters `startReport` on any non-ready report; `POST /activities/:id/report/retry` (`retryReport`) resets only a `failed` row (or inserts a missing row for a finished activity) — a strict subset of the finish reset, so one model action covers both | `packages/classroom/src/orpc/activity.ts` (`finish`, `retry`) |
| `beginReportRun` atomic upsert: `status='pending'`, `run_episode+1`, guarded by `WHERE reports.status <> 'ready'`; `already_ready` no-op | `packages/classroom/src/report-store.ts` (`beginReportRun`) |
| `beginReportRetry` single D1 `batch()`: CAS reset `WHERE status='failed'` (`run_episode+1`, `failure_code` cleared), conditional `INSERT … WHERE finished_at IS NOT NULL … ON CONFLICT DO NOTHING`, then read — only the writer launches the workflow; a non-failed row answers `generating`/settled with no second run | `packages/classroom/src/report-store.ts` (`beginReportRetry`) |
| CAS writes: `WHERE run_episode = $episode AND status IN ('pending','generating')`; `LEGAL_REPORT_TRANSITIONS` (`ready` has no outgoing transitions; `failed → pending` via the retry CAS) | `packages/classroom/src/report-store.ts` (`markReportGenerating`, `completeReport`, `failPendingReport`, `failReportLaunch`) |
| `startReport`/`retryReport`: terminate previous instance (awaited, errors swallowed in `catch {}`), then `REPORT_WORKFLOW.create` in a try — on throw, `failReportLaunch` compensates (terminal `failed` write `WHERE status='pending' AND run_episode=$episode`) and rethrows; a lost acknowledgement leaves the live run owning the row (no compensation) | `packages/classroom/src/report-launch.ts` (`launchEpisode`) |
| Workflow steps: `verify-current` (`assertCurrentRun` throws `report_run_superseded`; work steps also exit on a terminal row, finalize steps replay idempotently), `mark-generating`, `persist` (`completeReport` ready/partial), `mark-failed` (`failPendingReport`); a 0-row write ends the run via `assertCurrentRun` | `packages/classroom/src/report-workflow.ts` (`ReportWorkflow.run`) |
| The request can stop after reserving a run. An authorized read can fail a pending reservation once its full budget has elapsed. The update matches the activity, episode, pending status and reservation timestamp. | `packages/classroom/src/orpc/activity.ts` and `packages/classroom/src/report-store.ts` (`reclaimExpiredLaunch`) |

`TeacherFinish` covers both launch paths because a retry can reserve only a
subset of the rows that finish can reset. A workflow that took ownership
before its acknowledgement was lost has the same live-run outcome as a
successful launch. If creation fails while the same episode is pending,
`failReportLaunch` records `generation_failed`. A reservation abandoned
before creation or compensation has no live workflow.

`ReclaimExpired` represents an authorized read after the budget has elapsed.
The reader can also win a race with a slow workflow that is still pending.
The next workflow write must then lose its status check.

## Properties (plain English, with the harm if broken)

- **NoStaleWrite** (safety): only the current `run_episode`, while the row is
  `pending` or `generating`, may move `reports`. Harm: a superseded run
  overwrites the row and students see a stale report, or the current run's
  results vanish.
- **ReadyTerminal** (safety): once a report is `ready`, nothing resets or
  overwrites it. Harm: a finished class report silently disappears.
- **OneTerminalWrite** (safety): each episode writes a terminal status
  (`ready`/`partial`/`failed`) at most once, and a superseded run never writes
  terminal status. Harm: partial results clobber a finished report, or `failed`
  flips back and forth while students poll.
- **CreateFailureCompensated** (safety) requires a rejected workflow creation
  to leave its episode failed immediately. Otherwise a teacher would have to
  wait for the read timeout even when the launch rejection is known.
- **EventuallyTerminal** (liveness): the report eventually reaches
  `ready`, `partial`, or `failed` instead of being stuck queued or generating.
  Harm: the teacher polls a 202 + `Retry-After` report that never arrives.

## Fixed on record (was a finding at `4a3a2e20a`)

**EventuallyTerminal used to be violated**: `startReport` committed
`status='pending'` + `run_episode+1` before `REPORT_WORKFLOW.create(...)`, so a
`create()` throw left the row `pending` forever with no workflow and no
compensation — the teacher's only escape was calling `finish` again. The
shortest counterexample was: finish → workflow fails to launch → retry →
fails to launch → retries exhausted, queued forever. Commit `fae86f3e1` fixed
it by rolling the row back with `failPendingReport` when `create()` throws;
`CreateFailureCompensated` checks this immediate recovery. An interruption
that prevents the compensating write instead relies on a later authorized
read. Disabling that read breaks `EventuallyTerminal`.

## Bounds and assumptions

- One activity's single `reports` row; at most 3 episodes (`MaxEpisodes = 3` in
  `model/ReportLifecycle.cfg`). Enough to interleave a stale run with a newer
  one; not a proof about arbitrary episode counts.
- A created workflow eventually runs its steps to a CAS outcome (Cloudflare
  Workflows retries are assumed to make progress); steps are atomic, i.e. the
  model does not interleave *inside* a step's D1 statement.
- Weak fairness `WF_vars(Next)`: the environment eventually takes some enabled
  step. This rules out "nothing happens forever" as a spurious liveness
  counterexample without assuming fairness for any specific action.
- After a lost launch, liveness assumes an authorized reader eventually
  observes the expired reservation. Without a later read or retry, there
  is no background cleanup. Elapsed time is abstracted by enabling
  `ReclaimExpired`. The model explores every ordering of expiry and workflow
  writes. It treats the episode as a reservation identity.
- The model starts before the first reservation. A missing row on a finished
  activity reports failure after the budget expires without creating a row.
  Worker tests cover the missing row, timestamp
  and status guards. `packages/classroom/test/report-launch-expiry.test.ts`
  checks the precise timeout boundary and invalid dates.
- D1 is not modeled failing mid-write; the model covers ordering and CAS
  logic, not storage unavailability.
- Generation AI calls, retries/backoff timing, deadlines (`ReportExecution`),
  pseudonymization, and which students get judged are out of scope.

## How to run

1. Copy the whole `model/` folder to a scratch folder **outside this repo**
   (charts and TLC logs must not land in the checkout).
2. Read the **`/statechart`** skill and follow its TLA+ workflow on the copied
   `ReportLifecycle.tla` with its `ReportLifecycle.cfg` and `view.mjs`, into a
   fresh output folder.
3. Read the report with `/statechart`:
   - Every rule listed under "Rules that hold" is verified over the whole
     bounded model.
   - A broken rule comes with its shortest path in plain words. Before acting
     on it, replay the path against the real code one step per action, in the
     code's terms. If the bug does not occur in the code, the model is wrong —
     fix the model, not the code.
   - If `EventuallyTerminal` fails, check whether an authorized read can
     reclaim an interrupted launch. If `CreateFailureCompensated` fails,
     inspect the immediate `failReportLaunch` write on rejection.
4. `chart.mmd` is the lifecycle chart (report row × whether a run is live);
   include it in the hand-off as a `mermaid` code block.

## Prove a property can fail (do this once after any model change)

Copy the model to scratch folders and break it; TLC must catch each break with
a short path. Restore the untouched model afterwards.

- *Remove the create-failure compensation*. Make `TeacherFinish` always
  write `pending`. A rejected launch violates `CreateFailureCompensated`.
- *Lose the expiry path*. Remove the `ReclaimExpired(e)` alternative from
  `Next`. An interrupted reservation can remain pending forever, violating
  `EventuallyTerminal`.
- *Remove the episode check from expiry*. Delete `e = episode` from
  `ReclaimExpired`. A stale poll can now fail a new run and violate
  `NoStaleWrite`.
- *Remove the pending check from expiry*. A second terminal write or an
  overwrite of a ready report violates `OneTerminalWrite` or `ReadyTerminal`.
- *Remove the CAS guard*: delete the `e = episode /\` conjunct from
  `WfSucceed` (models dropping `AND run_episode = $episode` from
  `completeReport`). Expect `NoStaleWrite` violated in 3 steps: two finishes,
  then the superseded episode-1 run writes `ready` while episode is 2.
- *Remove the ready guard*: delete the `status # "ready" /\` conjunct from
  `TeacherFinish` (models dropping `WHERE reports.status <> 'ready'` from
  `beginReportRun`). Expect `ReadyTerminal` violated: ready is reset to
  `pending` by a regenerate.
- *Lose the terminal-write dedupe*. Remove the status guard from
  `WfSucceed` and set `wfAlive' = wfAlive`. A repeated completion violates
  `OneTerminalWrite`.

## When the code changes

The sync commit in "What is covered" says which commit the model was last
confirmed against. If a change touches the files above:

1. Diff the covered files against the sync commit.
2. If the change is *intended* to alter the lifecycle, update the model to
   describe the new behavior, re-run "Prove a property can fail", then move the
   sync commit forward **only after** the check passes (or fails only on a
   finding you have reported in the property section).
3. If the change should not affect the lifecycle, re-run the check; a new
   violation is either a real regression or a model that no longer describes
   the code — decide which before touching anything.
4. Use `/maintain-formal-verification-skill` for bringing the verification
   back in line after changes that did not recheck it.
