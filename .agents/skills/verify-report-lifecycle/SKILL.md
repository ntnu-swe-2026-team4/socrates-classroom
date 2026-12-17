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

## What is covered (sync commit `384669d3db`)

Last confirmed that the verification describes the code at commit
`384669d3db` (PR #893 on PR #860). Diff these files against the
sync commit before trusting a result; see "When the code changes" below.

| Modeled behavior | Code |
| --- | --- |
| `finish` re-enters `startReport` on any non-ready row. The teacher can retry a missing, failed or unreadable report after an activity ends. The report handler and retry use the same saved-data codecs. | `packages/classroom/src/orpc/activity.ts` (`finish`, `report`, `retry`) |
| `beginReportRun` atomic upsert: `status='pending'`, `run_episode+1`, guarded by `WHERE reports.status <> 'ready'`; `already_ready` no-op | `packages/classroom/src/report-store.ts` (`beginReportRun`) |
| `beginReportRetry` decodes a saved `ready` or `partial` row before retry. A D1 `batch()` resets a failed row or the exact unreadable snapshot, inserts a missing row for a finished activity and reads the resulting episode. Only the writer launches a workflow. | `packages/classroom/src/report-store.ts` (`storedReportsOf`, `beginReportRetry`) |
| CAS writes: `WHERE run_episode = $episode AND status IN ('pending','generating')`; `LEGAL_REPORT_TRANSITIONS` (`ready` has no outgoing transitions; `failed → pending` via the retry CAS) | `packages/classroom/src/report-store.ts` (`markReportGenerating`, `completeReport`, `failPendingReport`, `failReportLaunch`) |
| `startReport`/`retryReport`: terminate previous instance (awaited, errors swallowed in `catch {}`), then `REPORT_WORKFLOW.create` in a try — on throw, `failReportLaunch` compensates (terminal `failed` write `WHERE status='pending' AND run_episode=$episode`) and rethrows; a lost acknowledgement leaves the live run owning the row (no compensation) | `packages/classroom/src/report-launch.ts` (`launchEpisode`) |
| Workflow steps: `verify-current` (`assertCurrentRun` throws `report_run_superseded`; work steps also exit on a terminal row, finalize steps replay idempotently), `mark-generating`, `persist` (`completeReport` ready/partial), `mark-failed` (`failPendingReport`); a 0-row write ends the run via `assertCurrentRun` | `packages/classroom/src/report-workflow.ts` (`ReportWorkflow.run`) |

The model labels a saved row `unreadable` when the teacher or student
payload fails to decode. This is a logical state only. A valid
`classReport: null` still decodes. `ObserveUnreadable` records the episode
before the write. `RepairUnreadable` models a competing repair that preserves
the episode. `RetryUnreadable` requires the same episode and an unchanged
unreadable row. D1 checks the status, episode, timestamp and both nullable
payloads in the same update. The Worker tests exercise these comparisons
against concurrent retries and a repair within the same timestamp.

`TeacherFinish` covers normal starts and missing or failed retries.
`BeginEpisode` models the winning D1 write and launch outcome together.
An unsuccessful CAS leaves the current report unchanged.

## Properties (plain English, with the harm if broken)

- **NoStaleWrite** (safety): only the current `run_episode`, while the row is
  `pending` or `generating`, may move `reports`. Harm: a superseded run
  overwrites the row and students see a stale report, or the current run's
  results vanish.
- **ReadyTerminal** (safety): once a report is readable and `ready`, nothing resets or
  overwrites it. Harm: a finished class report silently disappears.
- **OneTerminalWrite** (safety): each episode writes a terminal status
  (`ready`/`partial`/`failed`) at most once, and a superseded run never writes
  terminal status. Harm: partial results clobber a finished report, or `failed`
  flips back and forth while students poll.
- **EventuallyTerminal** (liveness): a started episode eventually reaches
  `ready`, `partial`, or `failed`. A pre-existing unreadable row is already
  terminal until a teacher requests recovery or a competing repair wins.
  Harm: the teacher polls a 202 + `Retry-After` report that never arrives.

## Fixed on record (was a finding at `4a3a2e20a`)

**EventuallyTerminal used to be violated**: `startReport` committed
`status='pending'` + `run_episode+1` before `REPORT_WORKFLOW.create(...)`, so a
`create()` throw left the row `pending` forever with no workflow and no
compensation — the teacher's only escape was calling `finish` again. The
shortest counterexample was: finish → workflow fails to launch → retry →
fails to launch → retries exhausted, queued forever. Commit `fae86f3e1` fixed
it by rolling the row back with `failPendingReport` when `create()` throws;
the model's `BeginEpisode` mirrors that compensation and the property now
passes untouched. This is the regression test: if the compensation is ever
removed, the property breaks again with the same path (see the
create-failure recipe below).

## Bounds and assumptions

- One activity's single `reports` row and at most 3 episodes (`MaxEpisodes = 3`
  in `model/ReportLifecycle.cfg`). The initial state is either an empty row
  slot or a pre-existing unreadable report at logical episode 1. Legacy
  rows stored at episode 0 have no live run and map to the same initial
  unreadable state. The bound allows overlapping runs and excludes new
  storage corruption during a run.
- A created workflow eventually runs its steps to a CAS outcome (Cloudflare
  Workflows retries are assumed to make progress); steps are atomic, i.e. the
  model does not interleave *inside* a step's D1 statement.
- Weak fairness `WF_vars(Next)`: the environment eventually takes some enabled
  step. This rules out "nothing happens forever" as a spurious liveness
  counterexample without assuming fairness for any specific action.
- The `create()`-failure compensation is modeled as one atomic step with the
  failed launch: `failReportLaunch`'s CAS always succeeds there because
  nothing else in the model can act between the upsert and `create`. The
  lost-acknowledgement path (the instance did start) is modeled as a
  `pending` row with a live workflow and no terminal write.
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
   - `EventuallyTerminal` passing is expected at the sync commit. If it
     breaks, check the path: a failed workflow launch reaching a stuck
     `pending` row means the compensation was lost — a real regression.
4. `chart.mmd` is the lifecycle chart (report row × whether a run is live);
   include it in the hand-off as a `mermaid` code block.

## Prove a property can fail (do this once after any model change)

Copy the model to scratch folders and break it; TLC must catch each break with
a short path. Restore the untouched model afterwards.

- *Ignore a competing repair*: remove the `status = "unreadable"` guard from
  `RetryUnreadable`. Expect `ReadyTerminal` to fail after observation, repair
  and a stale retry.
- *Remove the create-failure compensation*: in `BeginEpisode`, change
  `status'` back to plain `"pending"` (models dropping the
  `failReportLaunch` catch from `launchEpisode`). Expect
  `EventuallyTerminal` violated: failed launches stack until retries are
  exhausted, then the row stutters in `pending` forever.
- *Remove the CAS guard*: delete the `/\ e = episode` conjunct from
  `WfSucceed` (models dropping `AND run_episode = $episode` from
  `completeReport`). Expect `NoStaleWrite` violated in 3 steps: two finishes,
  then the superseded episode-1 run writes `ready` while episode is 2.
- *Remove the ready guard*: delete the `/\ status # "ready"` conjunct from
  `TeacherFinish` (models dropping `WHERE reports.status <> 'ready'` from
  `beginReportRun`). Expect `ReadyTerminal` violated: ready is reset to
  `pending` by a regenerate.
- *Lose the terminal-write dedupe*: in `WfSucceed`, drop both the
  `status \in CasFrom` guard and the `wfAlive' = wfAlive \ {e}` line (models a
  retried persist whose WHERE clause was lost). Expect `OneTerminalWrite`
  violated with two terminal writes in episode 1 (drop `NoStaleWrite` from a
  scratch cfg copy if it fires first).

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
