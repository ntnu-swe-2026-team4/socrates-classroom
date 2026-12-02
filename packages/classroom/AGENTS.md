# AGENTS.md — packages/classroom (Layer 2 Classroom & Reports Domain)

Classroom lifecycle domain: `ClassroomEvents` and `ReportRunner` Durable Objects, domain services (`members`, `topic-visibility`, `settings`, `activity-live`), classroom/topic/activity/invite/calendar/community routes, report prompts, and `report-submit` extension.

## Boundaries

- **No horizontal domain imports**: MUST NOT import `@socrates/auth` or `@socrates/dialogue`. Cross-domain reads (e.g., dialogue transcripts) enter via ports injected by `apps/server/src/index.ts`.
- **Single visibility SSOT**: topic visibility and SQL pool filtering live solely in `src/services/topic-visibility.ts` (`topicScope`, `topicPoolSql`, `topicVisibleTo`, `copyableTopic`) — never duplicate `WHERE` visibility rules in routes (locked by `apps/server/tests/topic-visibility.test.ts`).
- **D1 atomicity before events**: validate permissions and policies first, commit state changes in one D1 `batch()`, and emit `ClassroomEvents` RPC notifications only after the batch succeeds.
- **Report orchestration & lifecycle invariants**: keep report-generation logic decoupled from its scheduling host (DO alarms or future Workflows), and model activity/invite/report lifecycles as explicit state machines so concurrent reruns cannot overwrite in-flight runs and students cannot join finished activities.
- **Prompt assets (`src/prompts/*.md`)**: model inputs, not documentation — Biome formatting is disabled for them (`biome.jsonc`), and edits/moves MUST be byte-preserving.
