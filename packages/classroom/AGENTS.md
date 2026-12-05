# AGENTS.md — packages/classroom (Layer 2 Classroom & Reports Domain)

Classroom lifecycle domain: the `ClassroomEvents` Durable Object, the `ReportWorkflow` Cloudflare Workflow (`report-workflow.ts` thin shell over the dependency-injected pipeline in `report-pipeline.ts`, launched via `report-launch.ts`), domain services (`members`, `topic-visibility`, `settings`, `activity-live`), classroom/topic/activity/invite/calendar/community routes, report prompts, and `report-submit.ts` structured submit-tool declarations.

## Boundaries

- **No horizontal domain imports**: MUST NOT import `@socrates/auth` or `@socrates/dialogue`. Cross-domain reads (e.g., dialogue transcripts) enter via ports injected by `apps/server/src/index.ts`.
- **Single visibility SSOT**: topic visibility and SQL pool filtering live solely in `src/services/topic-visibility.ts` (`topicScope`, `topicPoolSql`, `topicVisibleTo`, `copyableTopic`) — never duplicate `WHERE` visibility rules in routes (locked by `apps/server/tests/topic-visibility.test.ts`).
- **D1 atomicity before events**: validate permissions and policies first, commit state changes in one D1 `batch()`, and emit `ClassroomEvents` RPC notifications only after the batch succeeds.
- **Report orchestration & lifecycle invariants**: keep report-generation logic decoupled from its scheduling host (`report-pipeline.ts` is a functional core with injected deps; `report-workflow.ts` only maps steps/retries), and model activity/invite/report lifecycles as explicit state machines so concurrent reruns cannot overwrite in-flight runs (D1 `run_episode` CAS) and students cannot join finished activities.
- **Prompt assets (`src/prompts/*.md`)**: model inputs, not documentation — Biome formatting is disabled for them (`biome.jsonc`), and edits/moves MUST be byte-preserving.
