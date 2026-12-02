---
name: org-board
description: >-
  Manage GitHub issues, org issue types, org issue fields (Priority/Size),
  labels, hierarchy/dependencies, and Project #2 (ntnu-swe-team4-kanban) state
  for ntnu-swe-2026-team4/socrates-classroom. Use when creating, triaging,
  updating, querying, auditing, or closing issues, or managing the org board.
---

# Org Board Management (`ntnu-swe-team4-kanban`)

Authoritative runbook for managing issues and the organization kanban board for `ntnu-swe-2026-team4/socrates-classroom`. Human-facing contribution workflow (issue-first discussion, PRs, docs sync, releases) lives in `CONTRIBUTING.md`.

Verified against live GitHub org settings on `2026-12-02`.

## 1. Board Identity & Built-in Automation

- **Organization**: `ntnu-swe-2026-team4`
- **Repository**: `ntnu-swe-2026-team4/socrates-classroom`
- **Project**: `ntnu-swe-team4-kanban` — Number `2`, Node ID `PVT_kwDOE5qv384Bjep7`, URL `https://github.com/orgs/ntnu-swe-2026-team4/projects/2`
- **Enabled built-in workflows**:
  - `Auto-add sub-issues to project`
  - `Item added to project`
  - `Pull request linked to issue` (does **not** reliably transition items to `In review` — ready-for-review PRs frequently remain in `In progress`, and issues whose PR merged without closing them stay stuck in `In review`; explicitly sync `In review` / `Ready` when opening or merging PRs)
  - `Pull request merged` / `Item closed` / `Auto-close issue` → moves item to `Done` (requires closing keyword such as `Closes #NN` in PR body, not just the PR title)
- **Saved views**: `Backlog` (#1, board), `Priority board` (#2, board), `Team items` (#3, table), `Roadmap` (#4, roadmap), `My items` (#5, table `assignee:@me`), `Types` (#7, board), `Overview` (#8, table `-Status:Done`), `View 10` (#10, table `-Status:Done`).
- **Enforcement reality**: GitHub issue fields have no native `required` flag, and CI (`ci.yml`) does not currently enforce board fields. Agents and humans maintain field completeness during creation and triage.

## 2. Issue Types (Org-Level)

Types are defined at the organization level (not per-repo). Never infer conventions from closed issues (renaming `Task` → `Chore` retroactively rewrote `#1–#29`).

| Type              | Node ID               | Definition                                               | Evidence when done                                                                    |
| ----------------- | --------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `Decision`        | `IT_kwDOE5qv3844mXWh` | 需要拍板定案的決策                                       | Decision recorded in `docs/decisions/README.md` or owning spec/architecture doc       |
| `Bug`             | `IT_kwDOE5qv384zzrSB` | 預期外的行為或實作缺陷                                   | Behavior restored to `docs/reference/features.md` / `docs/reference/api-contract.md`  |
| `Request`         | `IT_kwDOE5qv3844-v5y` | 尚未整理的需求                                           | Converted into a formal type (or closed) before leaving `Backlog`                     |
| `Feature`         | `IT_kwDOE5qv384zzrSC` | 新的產品能力                                             | New row added to `docs/reference/features.md`                                         |
| `User Story`      | `IT_kwDOE5qv3844mXPL` | 從使用者角度敘述的行為要求                               | Existing row behavior updated in `docs/reference/features.md`                         |
| `User Flow`       | `IT_kwDOE5qv3844_5_a` | 從使用者的一系列使用流程來敘述的要求                     | End-to-end flow traceable in `docs/reference/features.md` & `architecture/frontend.md`|
| `Technical Story` | `IT_kwDOE5qv3844mXTj` | 從程式碼或維運角度描述的行為要求                         | `docs/reference/api-contract.md`, `AGENTS.md` boundary, or behavior-preserving tests  |
| `Chore`           | `IT_kwDOE5qv384zzrSA` | 不改變使用者可見行為、也不改動程式邏輯的非決策型工作     | The fix itself (docs, config, VCS hygiene) without changing contracts                 |
| `Epic`            | `IT_kwDOE5qv3844mXkg` | 涉及多項任務的進度追蹤與安排                             | All child issues closed (or closing criteria met)                                     |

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
- Blank issues have no type; set it immediately via `gh issue edit <N> --type "<Name>"`.
- Editing org type definitions requires `admin:org` (`PUT /orgs/ntnu-swe-2026-team4/issue-types/{id}`) and keeping org settings, `.github/ISSUE_TEMPLATE/*.yml`, and this skill in sync.

## 3. Hierarchy & Dependencies (`parent` / `blocked-by`)

Only two parent patterns are valid:

1. **Verifiable acceptance parent**: `Feature`, `User Story`, `User Flow`, or `Technical Story` whose sub-issues are delivery slices.
2. **Delivery-batch container**: `Epic` with explicit goal, scope (in/out), and closing criteria. Epics hold delivery batches, never domain themes (use domain labels for themes) and never implementation details.

Rules:
- `Decision` MUST NOT be a parent issue. Follow-up implementation issues reference it with `refs #NN` and are tracked under an `Epic` or `Feature`.
- Never fabricate a parent issue solely to group items from the same domain.
- Use native GitHub `blocked-by` relationships when an implementation issue waits on a decision or prerequisite issue.

## 4. Fields: Org Issue Fields vs Project Item Fields

`Backlog` items may omit fields. Before moving an issue out of `Backlog`, populate:

| Field        | Storage layer      | Required when leaving `Backlog`                                |
| ------------ | ------------------ | -------------------------------------------------------------- |
| `Type`       | Org Issue Type     | Always                                                         |
| `Team`       | Project #2 field   | Always (`Frontend` / `Backend` / `LLM` / `Common`)             |
| `Priority`   | Org Issue Field    | All except `Epic`                                              |
| `Size`       | Org Issue Field    | All except `Epic`, `Decision`, `Request`, `Chore`              |
| Domain label | Repo label         | At least one of the 7 domain labels                            |
| Acceptance   | Issue body         | Verifiable acceptance criteria section                         |

### Critical API Boundary

`Priority` and `Size` are **organization-level issue fields** surfaced on Project #2 (their ProjectV2 field definitions show `options: []`).
- `gh project item-list` **cannot read** `Priority` or `Size` (returns empty — false signal).
- `gh project item-edit` **cannot write** `Priority` or `Size`.
- Always read them via GraphQL `issueFieldValues` and write them via GraphQL `setIssueFieldValue`.

### Org Issue Field IDs & Rubrics

**`Priority`** — Field ID: `IFSS_kgDOAsu2bg`

| Option   | Option ID          | Rubric                                                                |
| -------- | ------------------ | --------------------------------------------------------------------- |
| `Urgent` | `IFSSO_kgDOBOTVKA` | Production feature unusable or release-blocking                       |
| `High`   | `IFSSO_kgDOBOTVKQ` | User-visible defect, or blocking other issues (`blocked-by` source)   |
| `Medium` | `IFSSO_kgDOBOTVKg` | UX improvement or workaround-able feature gap                         |
| `Low`    | `IFSSO_kgDOBOTVKw` | No user impact: cleanup, docs, internal refactor                      |

When uncertain between two levels, pick the lower one. Never default to `Urgent`.

**`Size`** — Field ID: `IFSS_kgDOAsu2cQ` (unit: PR count)

| Option | Option ID          | Definition                                               | Action                |
| ------ | ------------------ | -------------------------------------------------------- | --------------------- |
| `XS`   | `IFSSO_kgDOBUMilg` | Single file or text edit                                 | —                     |
| `S`    | `IFSSO_kgDOBOTVLg` | 1 PR, single layer (one route or one component + tests)  | —                     |
| `M`    | `IFSSO_kgDOBOTVLQ` | 1 PR, one vertical slice (API + UI + tests)              | —                     |
| `L`    | `IFSSO_kgDOBOTVLA` | 2–3 PRs                                                  | SHOULD split children |
| `XL`   | `IFSSO_kgDOBUMilQ` | Multi-wave split parent                                  | SHOULD split children |

`Start date` (`IFD_kgDOAsu2bw`) and `Target date` (`IFD_kgDOAsu2cA`) exist at the org level but are currently unused.

### Project #2 Item Field IDs

**`Status`** — Field ID: `PVTSSF_lADOE5qv384Bjep7zhiSz6Q`

| Option           | Option ID  | Meaning                                                            | Entry / exit rules                                                |
| ---------------- | ---------- | ------------------------------------------------------------------ | ----------------------------------------------------------------- |
| `Backlog`        | `f75ad846` | Unscheduled                                                        | Fields may be incomplete                                          |
| `Needs Decision` | `5b1c058c` | Unresolved decision (primarily `Decision` issues)                  | Resolution pending; close with landing path once decided          |
| `Ready`          | `61e4505c` | Scheduled, ready to pick up                                        | Required fields complete                                          |
| `Pending`        | `6959eee5` | Waiting on external input or another issue; cannot start           | Must have `blocked-by`; move back to `Ready` once unblocked       |
| `In progress`    | `47fc9ee4` | Actively being worked on                                           | Leaf work items must have an assignee; parent `Feature`/`Epic` containers reflect active children |
| `In review`      | `df73e18b` | PR open and ready for review                                       | Set explicitly when opening a ready PR; return to `Ready` if PR merges with open follow-ups       |
| `Done`           | `98236657` | Delivered / closed                                                 | Auto-set on issue close / PR merge with `Closes #NN`                                              |

Do not conflate the two "waiting on decision" layers:
- The decision itself (`Decision` type) → `Needs Decision`.
- An implementation story blocked by a separate `Decision` issue → `Pending` + `blocked-by` pointing to that decision issue. When the decision lands, clear `blocked-by` and move the story to `Ready`.

**`Team`** — Field ID: `PVTSSF_lADOE5qv384Bjep7zhjvqy4`

| Option     | Option ID  | Scope        |
| ---------- | ---------- | ------------ |
| `Frontend` | `46c5c6a5` | 前端 team    |
| `Backend`  | `e8629a7c` | 後端 team    |
| `LLM`      | `325dd6af` | LLM team     |
| `Common`   | `d773122b` | 共用         |

## 5. Labels

| Category      | Labels                                                                                                                                              | Usage                                                                          |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Domain        | `教室`, `對話`, `查詢`, `防濫用`, `成本`, `報告`, `管理`                                                                                              | Product area (multi-select). Independent of `Epic`.                            |
| Cross-cutting | `accessibility`                                                                                                                                     | Accessibility work (`apps/web/AGENTS.md` quality gate).                        |
| Triage/state  | `good first issue`, `question`                                                                                                                      | Onboarding or open clarification.                                              |
| Release / PR  | `release`, `changelog:{breaking-change,deprecated,security,feature,enhancement,bugfix,documentation,translation}`                                     | PR labels only (`release` triggers `release.yml`; `changelog:*` feeds `.github/release.yml`). |

- Do NOT create type labels (`bug`, `enhancement`, `documentation`, `實作`, `設計決策`, `removal`) or workflow/status labels (`需要決策`, `in-progress`, etc.) — Org Issue Type and Project #2 `Status` own those dimensions.
- Close duplicate/obsolete issues with `gh issue close <N> --reason duplicate`, comment/body `Superseded by #NN`, and link both ways.

## 6. CLI & GraphQL Playbook

### Create Issue, Add to Board, and Populate All Fields

```bash
# 1. Create issue with org type and domain label
URL=$(gh issue create \
  --repo ntnu-swe-2026-team4/socrates-classroom \
  --title "<concise title without prefix>" \
  --type "Technical Story" \
  --label "管理" \
  --body-file /tmp/body.md)
NUM=${URL##*/}

# 2. Add to Project #2 and capture item ID
ITEM_ID=$(gh project item-add 2 --owner ntnu-swe-2026-team4 --url "$URL" --format json | jq -r '.id')

# 3. Set Project #2 Status and Team (example: Ready + Backend)
gh project item-edit --id "$ITEM_ID" --project-id PVT_kwDOE5qv384Bjep7 \
  --field-id PVTSSF_lADOE5qv384Bjep7zhiSz6Q --single-select-option-id 61e4505c
gh project item-edit --id "$ITEM_ID" --project-id PVT_kwDOE5qv384Bjep7 \
  --field-id PVTSSF_lADOE5qv384Bjep7zhjvqy4 --single-select-option-id e8629a7c

# 4. Set Org Issue Fields (Priority + Size) via GraphQL (example: Medium + S)
ISSUE_ID=$(gh api graphql -q '.data.repository.issue.id' \
  -f query="query{repository(owner:\"ntnu-swe-2026-team4\",name:\"socrates-classroom\"){issue(number:$NUM){id}}}")

gh api graphql -f i="$ISSUE_ID" -f query='mutation($i:ID!){
  setIssueFieldValue(input:{issueId:$i,issueFields:[
    {fieldId:"IFSS_kgDOAsu2bg",singleSelectOptionId:"IFSSO_kgDOBOTVKg"},
    {fieldId:"IFSS_kgDOAsu2cQ",singleSelectOptionId:"IFSSO_kgDOBOTVLg"}
  ]}){clientMutationId}
}'
```

To clear an org issue field, pass `{fieldId:"<fieldId>",delete:true}`. Writing org issue fields requires `repo` + `project` scopes.

### Link / Unlink `blocked-by` Dependencies

```bash
# Add blocked-by (ISSUE_ID is blocked by BLOCKER_ID)
gh api graphql -f i="$ISSUE_ID" -f b="$BLOCKER_ID" -f query='
mutation($i:ID!, $b:ID!) {
  addBlockedBy(input: {issueId: $i, blockingIssueId: $b}) { issue { number } }
}'

# Remove blocked-by once resolved
gh api graphql -f i="$ISSUE_ID" -f b="$BLOCKER_ID" -f query='
mutation($i:ID!, $b:ID!) {
  removeBlockedBy(input: {issueId: $i, blockingIssueId: $b}) { issue { number } }
}'
```

### Query Full Board State (Including Org Issue Fields & Blockers)

```bash
gh api graphql --paginate -f query='
query($endCursor: String) {
  organization(login: "ntnu-swe-2026-team4") {
    projectV2(number: 2) {
      items(first: 100, after: $endCursor) {
        pageInfo { hasNextPage endCursor }
        nodes {
          id
          isArchived
          fieldValues(first: 20) {
            nodes {
              ... on ProjectV2ItemFieldSingleSelectValue {
                name
                field { ... on ProjectV2SingleSelectField { name } }
              }
            }
          }
          content {
            ... on Issue {
              number title state url updatedAt
              issueType { name }
              labels(first: 20) { nodes { name } }
              assignees(first: 10) { nodes { login } }
              blockedBy(first: 20) { nodes { number state title } }
              blocking(first: 20) { nodes { number state title } }
              issueFieldValues(first: 20) {
                nodes {
                  ... on IssueFieldSingleSelectValue {
                    name
                    field { ... on IssueFieldSingleSelect { name } }
                  }
                }
              }
            }
          }
        }
      }
    }
  }
}'
```

### Refresh Live Field / Type IDs (If Org Settings Change)

```bash
gh api /orgs/ntnu-swe-2026-team4/issue-types
gh project field-list 2 --owner ntnu-swe-2026-team4 --format json
gh api graphql -f query='query{organization(login:"ntnu-swe-2026-team4"){issueFields(first:30){nodes{... on IssueFieldSingleSelect{name id options{name id}}}}}}'
```

## 7. Board Audit Checklist

When auditing or triaging the board, check for:
1. Open repo issues missing from Project #2.
2. Closed issues not in `Done`, or open issues stuck in `Done` / missing `Status`.
3. Issues outside `Backlog` missing `Type`, `Team`, domain label, `Priority` (non-`Epic`), or `Size` (non-`Epic`/`Decision`/`Request`/`Chore`), or carrying an unexpected `Size` (`Epic`/`Decision`/`Request`/`Chore`) or `Priority` (`Epic`).
4. `Decision` issues outside `Needs Decision` (or already decided with all landing paths complete and ready to close), or `Decision` issues illegally holding open sub-issues.
5. Non-`Decision` stories in `Needs Decision` — move them to `Pending` + `addBlockedBy` pointing to the owning `Decision` issue.
6. `Pending` issues with no `OPEN` `blockedBy` target — move back to `Ready`.
7. Leaf work items in `In progress` with no assignee, or `In progress` issues that already have an open ready-for-review closing PR (move to `In review`).
8. `In review` issues with no open PR — either close as completed if all AC landed, or move back to `Ready` if documented follow-up work remains.
9. `Request` issues that left `Backlog` without being converted to a formal type.
