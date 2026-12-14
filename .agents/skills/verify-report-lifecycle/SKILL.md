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

## What is covered (sync commit `4a3a2e20a`)

Last confirmed that the verification describes the code at commit
`4a3a2e20a` (origin/main). Diff these files against the sync commit before
trusting a result; see "When the code changes" below.

| Modeled behavior | Code |
| --- | --- |
| `finish` handler: no report-path guard on a finished activity, so a retry re-enters `startReport` | `packages/classroom/src/orpc/activity.ts` (`finish`) |
| `beginReportRun` atomic upsert: `status='pending'`, `run_episode+1`, guarded by `WHERE reports.status <> 'ready'`; `already_ready` no-op | `packages/classroom/src/report-store.ts` (`beginReportRun`) |
| CAS writes: `WHERE run_episode = $episode AND status IN ('pending','generating')`; `LEGAL_REPORT_TRANSITIONS` (`ready` has no outgoing transitions) | `packages/classroom/src/report-store.ts` (`markReportGenerating`, `completeReport`, `failPendingReport`) |
| `startReport`: terminate previous instance (awaited, errors swallowed in `catch {}`), then `REPORT_WORKFLOW.create` with **no compensation on failure** | `packages/classroom/src/report-launch.ts` (`startReport`) |
| Workflow steps: `verify-current` (`assertCurrentRun` throws `report_run_superseded`), `mark-generating`, `persist` (`completeReport` ready/partial), `mark-failed` (`failPendingReport`); a 0-row write ends the run via `assertCurrentRun` | `packages/classroom/src/report-workflow.ts` (`ReportWorkflow.run`) |

Each atomic model step is one indivisible D1 effect in the code: the
`beginReportRun` upsert, one CAS `UPDATE`, one superseded exit, or one
`startReport` outcome (terminate + `create` resolved together — between them
nothing else in the model can change `status` or `run_episode`).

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
- **EventuallyTerminal** (liveness): the report eventually reaches
  `ready`, `partial`, or `failed` instead of being stuck queued or generating.
  Harm: the teacher polls a 202 + `Retry-After` report that never arrives.

## Known finding on record (do not weaken the model to hide it)

**EventuallyTerminal is violated at the sync commit.** In `startReport`
(`packages/classroom/src/report-launch.ts`), `beginReportRun` commits
`status='pending'` + `run_episode+1` to D1 **before**
`REPORT_WORKFLOW.create(...)`; if `create()` throws there is no compensation —
the handler errors out, the row stays `pending`, and no workflow instance
exists to ever write a terminal status. The only escape is the teacher calling
`finish` again (the handler has no `finished_at` guard on the report path, so a
retry re-enters `startReport`). Shortest counterexample: teacher finishes the
activity → row queued → workflow fails to launch → teacher retries → workflow
fails to launch again → retries are exhausted and the row is queued forever.
If this is ever fixed (e.g. a compensating `failPendingReport` when `create()`
throws), the model should pass without any edit — that is the regression test.

## Bounds and assumptions

- One activity's single `reports` row; at most 3 episodes (`MaxEpisodes = 3` in
  `model/ReportLifecycle.cfg`). Enough to interleave a stale run with a newer
  one; not a proof about arbitrary episode counts.
- A created workflow eventually runs its steps to a CAS outcome (Cloudflare
  Workflows retries are assumed to make progress); steps are atomic, i.e. the
  model does not interleave *inside* a step's D1 statement.
- Weak fairness `WF_vars(Next)`: the environment eventually takes some enabled
  step. This rules out "nothing happens forever" as a spurious liveness
  counterexample — the stuck-pending finding appears as the retry-and-fail
  loop and the exhausted-retries path, not as pure stuttering.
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
   - `EventuallyTerminal` breaking is the **known finding above**, not a new
     regression, as long as the path goes through a failed workflow launch.
4. `chart.mmd` is the lifecycle chart (report row × whether a run is live);
   include it in the hand-off as a `mermaid` code block.

## Prove a property can fail (do this once after any model change)

Copy the model to scratch folders and break it; TLC must catch each break with
a short path. Restore the untouched model afterwards.

- *Remove the CAS guard*: delete the `e = episode /\` conjunct from
  `WfSucceed` (models dropping `AND run_episode = $episode` from
  `completeReport`). Expect `NoStaleWrite` violated in 3 steps: two finishes,
  then the superseded episode-1 run writes `ready` while episode is 2.
- *Remove the ready guard*: delete the `status # "ready" /\` conjunct from
  `TeacherFinish` (models dropping `WHERE reports.status <> 'ready'` from
  `beginReportRun`). Expect `ReadyTerminal` violated: ready is reset to
  `pending` by a regenerate.
- *Lose the terminal-write dedupe*: in `WfSucceed`, drop both the
  `status \in CasFrom` guard and the `wfAlive' = wfAlive \ {e}` line (models a
  retried persist whose WHERE clause was lost). Expect `OneTerminalWrite`
  violated with two terminal writes in episode 1 (drop `NoStaleWrite` from a
  scratch cfg copy if it fires first).
- *Fix the known finding in the model only*: in `TeacherFinish`, make
  `status'` `IF createOk THEN "pending" ELSE "failed"` (models a compensating
  mark-failed). Expect `EventuallyTerminal` to pass — proving the property
  discriminates the bug from correct behavior.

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
