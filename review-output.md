# Review: feat/678-account-preferences @ b9ab83d4d (PR #719, round-5 state)

Scope: full current branch state vs `main` (merge-base `bee4cd4a8`), with focus on the two newest
commits — `80e355ee3` (canonical single-pass preferences architecture) and `b9ab83d4d`
(sanitizePreferences dirty flag / single schema source) — which rewrite the code reviewed in
earlier rounds. Verified by reading all changed files, running `@socrates/contract` (29/29 pass),
`apps/server tests/me-preferences.test.ts` (12/12 pass), `apps/web account-preferences.test.ts`
(14/14 pass), `pnpm typecheck` (10/10 green), and an RFC 7396 merge-patch probe replicating the
committed sanitize + merge logic.

<verdict>FAIL</verdict>
<confidence>HIGH</confidence>
<summary>The architecture rewrite genuinely fixes the poison classes from rounds 1–4 (Map-based
entries, single canonicalization function, dirty flag instead of string comparison), but it broke
term-history clearing: PATCH `{termHistory:[]}` is now a silent 200 no-op, contradicting the
documented whole-array merge-patch semantics, and both heal write-backs lost their CAS guard,
reintroducing a lost-update race the previous round had closed.</summary>

<goal_breakdown>
- [ACHIEVED] Account-backed typed preferences blob (GET/PATCH /api/me/preferences) — auth.ts:375-437; tests cover read, merge, validation, rate limit, fail-open, verification gate.
- [ACHIEVED] Prototype-key / poison-blob immunity — Map-based entries (contract/src/index.ts:481), unknown-key dirty detection (485), poison matrix in contract tests and "healed by next read and next write" integration test.
- [ACHIEVED] Single canonicalization shared by read and write paths — PATCH canonicalizes the client patch before json_patch (auth.ts:404-414), so raw client JSON never reaches the SQL merge.
- [ACHIEVED] Single declaration site for termHistory entry schema — TermQueryWriteSchema derives from TermQuerySchema (contract/src/index.ts:447), PreferencesPatchSchema extends PreferenceValuesSchema.
- [PARTIAL] Self-heal convergence with concurrency safety — heals fire and converge for a single actor, but the write-backs are unguarded (see finding 2); round-4's `AND preferences = $raw` CAS was dropped.
- [PARTIAL] Whole-array termHistory LWW per docs §2.7 — clearing via `[]` is silently dropped (finding 1).
</goal_breakdown>

<constraint_compliance>
- [ACHIEVED] No comments in code — clean.
- [ACHIEVED] Typed i18n / UI copy — not touched by these commits.
- [ACHIEVED] No secrets in apps/web; parameterized D1 statements only; rate limiting per user with fail-open (#721).
- [ACHIEVED] Tests layered correctly (contract unit, server workerd integration).
- [ACHIEVED] docs:check passes; §2.7/§9/§12 consistent on account-backed termHistory.
</constraint_compliance>

<findings>
- [MAJOR] Correctness: PATCH `{termHistory:[]}` is accepted with 200 but does nothing — the user
  cannot clear term history. sanitizePreferences drops the empty array (`kept.length > 0` guard,
  contract/src/index.ts:493-495), so the canonical patch becomes `{}`, and `json_patch(stored, '{}')`
  (RFC 7396) is a no-op; the response then returns the OLD history. Verified by probe: seeded
  `{theme:"dark", termHistory:[正義]}` + PATCH `{termHistory:[]}` → storage and response keep 正義.
  This contradicts docs §2.7 ("合併以整個陣列為單位（JSON merge patch 語意）" — `[]` is exactly how
  merge patch overwrites an array) and is a regression vs round-4 code, which merged the raw patch
  so `[]` reached storage.
  File: packages/contract/src/index.ts (493-495) + packages/auth/src/routes/auth.ts (404-414) |
  Repro: seed non-empty termHistory; PATCH `{termHistory:[]}`; response and D1 keep the old array |
  Fix: emit `termHistory` when the array is schema-valid (drop only the `kept.length > 0` condition
  for empty-but-valid arrays), or special-case empty arrays in the canonical patch.
- [MAJOR] Correctness/race: both heal write-backs are unguarded read-modify-write. GET
  (auth.ts:389-394) and the PATCH tail (auth.ts:427-432) run
  `UPDATE users SET preferences = $p WHERE id = $id` with no `AND preferences = $raw` guard, based
  on a blob read across an await boundary. A concurrent PATCH that commits between the read and the
  heal write is silently overwritten while its client already received a success response. Round 4
  had the CAS guard; commit b9ab83d4d's message lists "had no concurrency guard" as a fixed problem,
  but no guard exists anywhere (grep: zero `AND preferences` in auth.ts).
  File: packages/auth/src/routes/auth.ts (389-394, 427-432) | Repro: poison a row, issue GET and a
  valid PATCH concurrently; the heal overwrites the PATCH result | Fix: restore
  `AND preferences = $raw` with the read bytes as `$raw` and treat changes=0 as skip.
- [MINOR] Correctness: dirty flag under-reports — `sanitizePreferences({termHistory:[]})` returns
  `{preferences:{}, dirty:false}` although the key was dropped from output, violating the function's
  stated contract ("the function knows what it dropped or changed"). Consequence: a stored
  `{"termHistory":[]}` is never healed and GET permanently omits a schema-valid key. Same root
  cause as finding 1. File: packages/contract/src/index.ts (493-495) | Repro:
  `sanitizePreferences({termHistory:[]})` → dirty:false | Fix: together with finding 1.
- [MINOR] Testing/claims: commit 80e355ee3 claims "malformed JSON - read heals", but on
  JSON.parse failure the handler sets `stored = {}` → dirty:false → the malformed blob is never
  healed by GET (only the PATCH CASE statement fixes it). The test "malformed and non-object stored
  columns behave as empty" asserts only the response, never storage. File:
  packages/auth/src/routes/auth.ts (378-386) | Repro: store `'{"theme":"dark"'`; GET twice; column
  unchanged | Fix: either heal on parse failure (write `{}`) or correct the commit message/test to
  assert actual behavior.
- [MINOR] Consistency: heal write-backs change `preferences` without stamping
  `preferences_updated_at`, while the main PATCH statement stamps it and the test
  "stamps preferences_updated_at on every write" encodes that intent. A healed row's timestamp
  stops reflecting its content. File: packages/auth/src/routes/auth.ts (389-394, 427-432) | Fix:
  include `preferences_updated_at = $now` in the heal statements.
- [NITPICK] Correctness: entry filtering keeps raw entries, not parsed ones
  (`value.filter((entry) => entrySchema.safeParse(entry).success)`, contract/src/index.ts:491), so a
  legacy untrimmed `term` or extra entry keys flow into the response unchanged and `dirty` stays
  false, so storage never converges. Defensible as forward-compat leniency, but asymmetric with
  top-level unknown keys being dropped + healed — worth a deliberate comment-in-docs decision.
- [NITPICK] Maintainability: `JSON.stringify(parsed.data) !== JSON.stringify(value)`
  (contract/src/index.ts:497) is safe today only because parsed.data for non-array preferences is
  always scalar; it is the same stringify-comparison pattern round 3 punished and will silently
  misfire if an object-valued preference is ever added. Prefer a zod `.pipe`/transform-free equality
  check or a documented invariant.
</findings>

<security_findings>
- [MEDIUM] Integrity: the unguarded heal write-backs (finding 2) are a lost-update/integrity issue
  in a concurrency context — a user's just-saved preference can be silently reverted by a
  concurrent GET/POST heal. File: packages/auth/src/routes/auth.ts (389-394, 427-432) | Risk:
  silent loss of a user's write; client sees success then stale data | Remediation: CAS guard
  (`AND preferences = $raw`).
- [NONE] Everything else checked: no SQL injection (all statements parameterized through
  lib/d1 prepare), no auth gaps (requireUser + verification gate on both methods, tested), no
  secret exposure, prototype-pollution class closed (Map entries + poison tests), rate limiting
  per user with fail-open preserved and tested, no new dependencies.
</security_findings>

<discovered_context>
- Source: docs/reference/api-contract.md §2.7 (line 203) — "合併以整個陣列為單位（JSON merge patch
  語意）" — Finding: whole-array merge-patch semantics are the documented contract; `[]`-clearing
  breaking makes finding 1 a contract violation, not a design choice. Impact: BLOCKING.
- Source: commit 72f7b3c63 / round-4 code — the CAS guard `AND preferences = $raw` existed on this
  exact branch and was removed by 80e355ee3. Impact: BLOCKING (regression).
- Source: commit b9ab83d4d message vs diff — claims "no concurrency guard" was fixed and PATCH
  "double-sanitize" removed; neither happened (second sanitize remains, now legitimately needed for
  legacy-poison merges; no guard added). Impact: IMPORTANT (message/reality drift misleads future
  reviewers).
- Source: git history rounds 1–4 — each round found one new leak in the layered design; the rewrite
  addresses the structural cause and the poison test matrix is genuinely comprehensive. Impact: FYI.
</discovered_context>

<missed_requirements>
- Clearing term history via the documented whole-array merge patch (`termHistory: []`) — the patch
  schema explicitly accepts `[]`, so the API promises an operation it silently drops.
- Concurrency-safe self-heal — the invariant "healing converges" holds only for a single actor;
  with concurrent writers it can revert user data.
</missed_requirements>

<blocking_issues>
1. MAJOR — PATCH `{termHistory:[]}` silent no-op (contract/src/index.ts:493-495 +
   auth.ts:404-414): violates docs §2.7 merge-patch contract; fix by preserving valid empty arrays
   in canonical output.
2. MAJOR — unguarded heal write-backs in GET and PATCH (auth.ts:389-394, 427-432): restore the
   `AND preferences = $raw` CAS the branch itself introduced in round 4.
</blocking_issues>

Non-blocking suggestions: correct the two commit-message overclaims ("read heals malformed JSON",
"concurrency guard") in the eventual squash message or a follow-up test; decide and document the
entry-level leniency vs top-level strictness asymmetry; add `preferences_updated_at` to heal
writes for timestamp consistency.
