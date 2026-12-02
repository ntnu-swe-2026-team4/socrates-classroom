---
name: org-board
description: >-
  Manage GitHub issues and the ntnu-swe-team4-kanban (Project #2) board for
  ntnu-swe-2026-team4/socrates-classroom via scripts/board.ts. Use when
  creating, classifying, triaging, querying, auditing, or closing issues, or
  updating Type, Status, Team, Priority/Size, labels, or blocked-by relations.
compatibility: >-
  Requires Node.js >= 26.12 and authenticated GitHub CLI (gh) with repo and
  project scopes.
---

# Org Board Management (`ntnu-swe-team4-kanban`)

Authoritative runbook for managing issues and the organization kanban board for `ntnu-swe-2026-team4/socrates-classroom`. Human-facing contribution workflow (issue-first discussion, PRs, docs sync, releases) lives in `CONTRIBUTING.md`.

**Use the bundled CLI helper** [`scripts/board.ts`](./scripts/board.ts) (zero dependencies, runs on Node >= 26.12 via `gh`) for all board queries, mutations, and audits. Never hardcode GitHub GraphQL node, field, or option IDs — the script resolves live IDs dynamically by name and validates every option before mutating.

## 1. Board Identity & Built-in Automation

- **Organization**: `ntnu-swe-2026-team4`
- **Repository**: `ntnu-swe-2026-team4/socrates-classroom`
- **Project**: `ntnu-swe-team4-kanban` — Number `2`, URL `https://github.com/orgs/ntnu-swe-2026-team4/projects/2`
- **Enabled built-in workflows**:
  - `Auto-add sub-issues to project`
  - `Item added to project`
  - `Pull request linked to issue` (does **not** reliably transition items to `In review` — ready-for-review PRs frequently remain in `In progress`, and issues whose PR merged without closing them stay stuck in `In review`; explicitly sync `In review` / `Ready` when opening or merging PRs)
  - `Pull request merged` / `Item closed` / `Auto-close issue` → moves item to `Done` (requires closing keyword such as `Closes #NN` in PR body, not just the PR title)
- **Saved views**: `Backlog` (#1, board), `Priority board` (#2, board), `Team items` (#3, table), `Roadmap` (#4, roadmap), `My items` (#5, table `assignee:@me`), `Types` (#7, board), `Overview` (#8, table `-Status:Done`), `View 10` (#10, table `-Status:Done`).
- **Enforcement reality**: GitHub issue fields have no native `required` flag, and CI (`ci.yml`) does not enforce board fields. Run `board.ts audit` during triage to catch drift.

## 2. Issue Types (Org-Level)

Types are defined at the organization level (not per-repo). Never infer conventions from closed issues (renaming `Task` → `Chore` retroactively rewrote `#1–#29`).

| Type              | Definition                                               | Evidence when done                                                                     |
| ----------------- | -------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `Decision`        | 需要拍板定案的決策                                       | Decision recorded in `docs/decisions/README.md` or owning spec/architecture doc        |
| `Bug`             | 預期外的行為或實作缺陷                                   | Behavior restored to `docs/reference/features.md` / `docs/reference/api-contract.md`   |
| `Request`         | 尚未整理的需求                                           | Converted into a formal type (or closed) before leaving `Backlog`                      |
| `Feature`         | 新的產品能力                                             | New row added to `docs/reference/features.md`                                          |
| `User Story`      | 從使用者角度敘述的行為要求                               | Existing row behavior updated in `docs/reference/features.md`                          |
| `User Flow`       | 從使用者的一系列使用流程來敘述的要求                     | End-to-end flow traceable in `docs/reference/features.md` & `architecture/frontend.md` |
| `Technical Story` | 從程式碼或維運角度描述的行為要求                         | `docs/reference/api-contract.md`, `AGENTS.md` boundary, or behavior-preserving tests   |
| `Chore`           | 不改變使用者可見行為、也不改動程式邏輯的非決策型工作     | The fix itself (docs, config, VCS hygiene) without changing contracts                  |
| `Epic`            | 涉及多項任務的進度追蹤與安排                             | All child issues closed (or closing criteria met)                                      |

### Classification Order (First-Match)

Evaluate top-to-bottom and stop at the first match:

1. Needs a decision before implementation can start → `Decision`
2. Unexpected behavior or deviation from `docs/reference/features.md` / `docs/reference/api-contract.md` → `Bug`
3. Unrefined / raw requirement → `Request`
4. New product capability (new row in `docs/reference/features.md`) → `Feature`
5. User-observable behavior change within an existing capability → `User Story`
6. Cross-page or cross-role end-to-end flow acceptance → `User Flow`
7. Code-level or operational requirement (including new CI/deploy behaviors) → `Technical Story`
8. Non-decision maintenance with no behavior/logic change that the team needs visibility on (docs/SSOT fixes, dependency bumps) → `Chore`
9. Delivery-batch progress container for multiple tasks → `Epic`

### Type Rules

- Classify by **nature**, not size or hierarchy. Split mixed-nature items instead of forcing one type.
- Titles carry **no prefix** (`[Bug]`, `feat:`, etc.) — write a single clear sentence naming the page, module, or observable symptom.
- `Decision` produces no PR. Its resolution section feeds the PR's Design Review section directly. Before closing, record one landing path: docs link, follow-up issue(s), or No-go reason.
- `Request` is transient: convert it to a formal type before leaving `Backlog`.
- `Chore` threshold is "someone needs to know", not effort. Pure doc/CI/dep maintenance is `Chore`; new operational behavior is `Technical Story`; anything needing sign-off is `Decision`.
- Blank issues have no type; set it immediately via `board.ts set <N> --type "<Name>"`.
- Editing org type definitions requires `admin:org` (`PUT /orgs/ntnu-swe-2026-team4/issue-types/{id}`, resolving numeric `{id}` via `gh api /orgs/ntnu-swe-2026-team4/issue-types`) and keeping org settings, `.github/ISSUE_TEMPLATE/*.yml`, and this skill in sync.

## 3. Hierarchy & Dependencies (`parent` / `blocked-by`)

Only two parent patterns are valid:

1. **Verifiable acceptance parent**: `Feature`, `User Story`, `User Flow`, or `Technical Story` whose sub-issues are delivery slices.
2. **Delivery-batch container**: `Epic` with explicit goal, scope (in/out), and closing criteria. Epics hold delivery batches, never domain themes (use domain labels for themes) and never implementation details.

Rules:
- `Decision` MUST NOT be a parent issue. Follow-up implementation issues reference it with `refs #NN` and are tracked under an `Epic` or `Feature`.
- Never fabricate a parent issue solely to group items from the same domain.
- Use native GitHub `blocked-by` relationships (`board.ts block <N> <blockerN>`) when an implementation issue waits on a decision or prerequisite issue.

## 4. Fields: Org Issue Fields vs Project Item Fields

`Backlog` items may omit fields. Before moving an issue out of `Backlog`, populate:

| Field        | Storage layer    | Required when leaving `Backlog`                    |
| ------------ | ---------------- | -------------------------------------------------- |
| `Type`       | Org Issue Type   | Always                                             |
| `Team`       | Project #2 field | Always (`Frontend` / `Backend` / `LLM` / `Common`) |
| `Priority`   | Org Issue Field  | All except `Epic`                                  |
| `Size`       | Org Issue Field  | All except `Epic`, `Decision`, `Request`, `Chore`  |
| Domain label | Repo label       | At least one of the 7 domain labels                |
| Acceptance   | Issue body       | Verifiable acceptance criteria section             |

**API boundary (handled automatically by `scripts/board.ts`)**: `Priority` and `Size` are org-level issue fields surfaced on Project #2 (`options: []` on ProjectV2), so `gh project item-list` / `item-edit` cannot read or write them — `board.ts` routes them through GraphQL `issueFieldValues` / `setIssueFieldValue` automatically.

### Rubrics

- **`Priority`** (when uncertain, pick the lower one; never default to `Urgent`):
  - `Urgent` — production feature unusable or release-blocking
  - `High` — user-visible defect, or blocking other issues (`blocked-by` source)
  - `Medium` — UX improvement or workaround-able feature gap
  - `Low` — no user impact: cleanup, docs, internal refactor
- **`Size`** (unit: PR count; `Start date` / `Target date` currently unused):
  - `XS` — single file or text edit
  - `S` — 1 PR, single layer (one route or one component + tests)
  - `M` — 1 PR, one vertical slice (API + UI + tests)
  - `L` — 2–3 PRs (SHOULD split children)
  - `XL` — multi-wave split parent (SHOULD split children)
- **`Status`**:
  - `Backlog` — unscheduled; fields may be incomplete
  - `Needs Decision` — unresolved decision (`Decision` issues only); close with landing path once decided
  - `Ready` — scheduled, ready to pick up; required fields complete
  - `Pending` — waiting on another issue (`blocked-by` set); move back to `Ready` once unblocked
  - `In progress` — actively worked on; leaf work items must have an assignee (parent `Feature`/`Epic` containers reflect active children)
  - `In review` — PR open and ready for review (set explicitly when opening PR; return to `Ready` if PR merges with open follow-ups)
  - `Done` — delivered / closed (auto-set on close / PR merge with `Closes #NN`)
- **`Team`**: `Frontend` (前端 team), `Backend` (後端 team), `LLM` (LLM team), `Common` (共用).

Do not conflate the two "waiting on decision" layers: the decision itself (`Decision` type) goes in `Needs Decision`; an implementation story blocked by it goes in `Pending` with `blocked-by` pointing to that `Decision` issue.

## 5. Labels

| Category      | Labels                                                                                                           | Usage                                                                                        |
| ------------- | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Domain        | `教室`, `對話`, `查詢`, `防濫用`, `成本`, `報告`, `管理`                                                         | Product area (multi-select). Independent of `Epic`.                                          |
| Cross-cutting | `accessibility`                                                                                                  | Accessibility work (`apps/web/AGENTS.md` quality gate).                                      |
| Triage/state  | `good first issue`, `question`                                                                                   | Onboarding or open clarification.                                                            |
| Release / PR  | `release`, `changelog:{breaking-change,deprecated,security,feature,enhancement,bugfix,documentation,translation}` | PR labels only (`release` triggers `release.yml`; `changelog:*` feeds `.github/release.yml`). |

- Do NOT create type labels (`bug`, `enhancement`, `documentation`, `實作`, `設計決策`, `removal`) or workflow/status labels (`需要決策`, `in-progress`, etc.) — Org Issue Type and Project #2 `Status` own those dimensions.
- Close duplicate/obsolete issues with `gh issue close <N> --reason duplicate`, comment/body `Superseded by #NN`, and link both ways.

## 6. CLI Playbook ([`scripts/board.ts`](./scripts/board.ts))

Invoke [`scripts/board.ts`](./scripts/board.ts) relative to this skill directory (from the repo root, `.agents/skills/org-board/scripts/board.ts`). Every command supports `--help`, structured `--json` output, and non-destructive `--dry-run` on state-changing operations (`set`, `block`, `unblock`).

```bash
# Run from this skill directory (or prefix with .agents/skills/org-board/ from repo root)
node scripts/board.ts --help
node scripts/board.ts set --help

# Inspect live resolved IDs (Project #2, Issue Types, Priority/Size, Status/Team)
node scripts/board.ts meta

# Query open board items (with optional filters or --json)
node scripts/board.ts list
node scripts/board.ts list --status "Needs Decision"
node scripts/board.ts list --team Backend --json

# Audit full board hygiene (exits 1 if any drift is found; --json for machine output)
node scripts/board.ts audit

# Create an issue, then register on Project #2 & populate all fields by name
URL=$(gh issue create --repo ntnu-swe-2026-team4/socrates-classroom \
  --title "<concise title without prefix>" --type "Technical Story" --label "管理" --body-file /tmp/body.md)
NUM=${URL##*/}
node scripts/board.ts set "$NUM" --status Ready --team Backend --priority Medium --size S

# Preview or update fields, clear Size (e.g. when converting to Decision/Chore), or edit labels
node scripts/board.ts set 532 --type Decision --status "Needs Decision" --clear-size --dry-run
node scripts/board.ts set 612 --status Pending --add-label "管理"

# Link / unlink blocked-by dependencies (idempotent; supports --dry-run)
node scripts/board.ts block 569 516
node scripts/board.ts unblock 569 516

# Parent / sub-issue hierarchy uses native gh CLI directly
gh issue edit 569 --parent 556
gh issue edit 556 --add-sub-issue 569
```

## 7. Board Audit Checks (`board.ts audit`)

`board.ts audit` enforces all 9 hygiene checks automatically:
1. Open repo issues missing from Project #2.
2. Closed issues not in `Done`, or open issues stuck in `Done` / missing `Status`.
3. Issues outside `Backlog` missing `Type`, `Team`, domain label, `Priority` (non-`Epic`), or `Size` (non-`Epic`/`Decision`/`Request`/`Chore`), or carrying an unexpected `Size` / `Priority`.
4. `Decision` issues outside `Needs Decision` or illegally holding open sub-issues.
5. Non-`Decision` stories in `Needs Decision` (move to `Pending` + `board.ts block`).
6. `Pending` issues with no `OPEN` `blockedBy` target (move back to `Ready`), or non-`Pending` issues with an `OPEN` `blockedBy`.
7. Leaf work items in `In progress` with no assignee, or `In progress` issues that already have an open closing PR (move to `In review`).
8. `In review` issues with no open closing PR (close if completed, or move back to `Ready` if follow-ups remain).
9. `Request` issues outside `Backlog`.
