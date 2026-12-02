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

**Never hardcode GitHub GraphQL node/field/option IDs** — always resolve them dynamically from the live organization and Project #2 using the single-query lookup in [§ 6](#6-cli--graphql-playbook).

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
- **Enforcement reality**: GitHub issue fields have no native `required` flag, and CI (`ci.yml`) does not currently enforce board fields. Agents and humans maintain field completeness during creation and triage.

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
- Blank issues have no type; set it immediately via `gh issue edit <N> --type "<Name>"`.
- Editing org type definitions requires `admin:org` (`PUT /orgs/ntnu-swe-2026-team4/issue-types/{id}`, resolving numeric `{id}` via `gh api /orgs/ntnu-swe-2026-team4/issue-types`) and keeping org settings, `.github/ISSUE_TEMPLATE/*.yml`, and this skill in sync.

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

| Field        | Storage layer    | Required when leaving `Backlog`                                |
| ------------ | ---------------- | -------------------------------------------------------------- |
| `Type`       | Org Issue Type   | Always                                                         |
| `Team`       | Project #2 field | Always (`Frontend` / `Backend` / `LLM` / `Common`)             |
| `Priority`   | Org Issue Field  | All except `Epic`                                              |
| `Size`       | Org Issue Field  | All except `Epic`, `Decision`, `Request`, `Chore`              |
| Domain label | Repo label       | At least one of the 7 domain labels                            |
| Acceptance   | Issue body       | Verifiable acceptance criteria section                         |

### Critical API Boundary

`Priority` and `Size` are **organization-level issue fields** surfaced on Project #2 (their ProjectV2 field definitions show `options: []`).
- `gh project item-list` **cannot read** `Priority` or `Size` (returns empty — false signal).
- `gh project item-edit` **cannot write** `Priority` or `Size`.
- Always read them via GraphQL `issueFieldValues` and write them via GraphQL `setIssueFieldValue`.

### Org Issue Field Rubrics

**`Priority`**

| Option   | Rubric                                                             |
| -------- | ------------------------------------------------------------------ |
| `Urgent` | Production feature unusable or release-blocking                    |
| `High`   | User-visible defect, or blocking other issues (`blocked-by` source) |
| `Medium` | UX improvement or workaround-able feature gap                      |
| `Low`    | No user impact: cleanup, docs, internal refactor                   |

When uncertain between two levels, pick the lower one. Never default to `Urgent`.

**`Size`** (unit: PR count)

| Option | Definition                                              | Action                |
| ------ | ------------------------------------------------------- | --------------------- |
| `XS`   | Single file or text edit                                | —                     |
| `S`    | 1 PR, single layer (one route or one component + tests) | —                     |
| `M`    | 1 PR, one vertical slice (API + UI + tests)             | —                     |
| `L`    | 2–3 PRs                                                 | SHOULD split children |
| `XL`   | Multi-wave split parent                                 | SHOULD split children |

`Start date` and `Target date` exist at the org level but are currently unused.

### Project #2 Item Fields

**`Status`**

| Option           | Meaning                                                  | Entry / exit rules                                                                                |
| ---------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `Backlog`        | Unscheduled                                              | Fields may be incomplete                                                                          |
| `Needs Decision` | Unresolved decision (`Decision` issues only)             | Resolution pending; close with landing path once decided                                          |
| `Ready`          | Scheduled, ready to pick up                              | Required fields complete                                                                          |
| `Pending`        | Waiting on external input or another issue; cannot start | Must have `blocked-by`; move back to `Ready` once unblocked                                       |
| `In progress`    | Actively being worked on                                 | Leaf work items must have an assignee; parent `Feature`/`Epic` containers reflect active children |
| `In review`      | PR open and ready for review                             | Set explicitly when opening a ready PR; return to `Ready` if PR merges with open follow-ups       |
| `Done`           | Delivered / closed                                       | Auto-set on issue close / PR merge with `Closes #NN`                                              |

Do not conflate the two "waiting on decision" layers:
- The decision itself (`Decision` type) → `Needs Decision`.
- An implementation story blocked by a separate `Decision` issue → `Pending` + `blocked-by` pointing to that decision issue. When the decision lands, clear `blocked-by` and move the story to `Ready`.

**`Team`**: `Frontend` (前端 team), `Backend` (後端 team), `LLM` (LLM team), `Common` (共用).

## 5. Labels

| Category      | Labels                                                                                                           | Usage                                                                                        |
| ------------- | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Domain        | `教室`, `對話`, `查詢`, `防濫用`, `成本`, `報告`, `管理`                                                         | Product area (multi-select). Independent of `Epic`.                                          |
| Cross-cutting | `accessibility`                                                                                                  | Accessibility work (`apps/web/AGENTS.md` quality gate).                                      |
| Triage/state  | `good first issue`, `question`                                                                                   | Onboarding or open clarification.                                                            |
| Release / PR  | `release`, `changelog:{breaking-change,deprecated,security,feature,enhancement,bugfix,documentation,translation}` | PR labels only (`release` triggers `release.yml`; `changelog:*` feeds `.github/release.yml`). |

- Do NOT create type labels (`bug`, `enhancement`, `documentation`, `實作`, `設計決策`, `removal`) or workflow/status labels (`需要決策`, `in-progress`, etc.) — Org Issue Type and Project #2 `Status` own those dimensions.
- Close duplicate/obsolete issues with `gh issue close <N> --reason duplicate`, comment/body `Superseded by #NN`, and link both ways.

## 6. CLI & GraphQL Playbook

### Step 0: Resolve Live Project, Field, Option, and Type IDs (Single Query)

Run this once per session/script to resolve all IDs by name — avoids stale hardcoded IDs and automatically filters out ProjectV2's empty shell columns (`Priority`/`Size` with `options: []`):

```bash
META=$(gh api graphql -f org=ntnu-swe-2026-team4 -F num=2 -f query='
query($org: String!, $num: Int!) {
  organization(login: $org) {
    issueTypes(first: 20) { nodes { id name } }
    issueFields(first: 30) {
      nodes { ... on IssueFieldSingleSelect { id name options { id name } } }
    }
    projectV2(number: $num) {
      id
      fields(first: 30) {
        nodes { ... on ProjectV2SingleSelectField { id name options { id name } } }
      }
    }
  }
}' | jq '{
  projectId: .data.organization.projectV2.id,
  issueTypes: (.data.organization.issueTypes.nodes | map({(.name): .id}) | add),
  issueFields: (.data.organization.issueFields.nodes | map(select(.id) | {(.name): {id, options: (.options | map({(.name): .id}) | add)}}) | add),
  projectFields: (.data.organization.projectV2.fields.nodes | map(select(.id and (.options | length > 0)) | {(.name): {id, options: (.options | map({(.name): .id}) | add)}}) | add)
}')
```

Helper accessors on `$META`:
- Project ID: `jq -r '.projectId' <<< "$META"`
- Project field / option ID: `jq -r '.projectFields.Status.id'` / `.projectFields.Status.options["Ready"]` (same for `Team`)
- Org issue field / option ID: `jq -r '.issueFields.Priority.id'` / `.issueFields.Priority.options["Medium"]` (same for `Size`)
- REST numeric org issue type IDs (for `PUT /orgs/.../issue-types/{id}`): `gh api /orgs/ntnu-swe-2026-team4/issue-types`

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

# 3. Set Project #2 Status and Team using resolved IDs from $META (example: Ready + Backend)
PROJECT_ID=$(jq -r '.projectId' <<< "$META")
gh project item-edit --id "$ITEM_ID" --project-id "$PROJECT_ID" \
  --field-id "$(jq -r '.projectFields.Status.id' <<< "$META")" \
  --single-select-option-id "$(jq -r '.projectFields.Status.options["Ready"]' <<< "$META")"
gh project item-edit --id "$ITEM_ID" --project-id "$PROJECT_ID" \
  --field-id "$(jq -r '.projectFields.Team.id' <<< "$META")" \
  --single-select-option-id "$(jq -r '.projectFields.Team.options["Backend"]' <<< "$META")"

# 4. Resolve issue node ID and set Org Issue Fields (Priority + Size) via GraphQL (example: Medium + S)
ISSUE_ID=$(gh api graphql -F num="$NUM" -q '.data.repository.issue.id' -f query='
  query($num: Int!) { repository(owner: "ntnu-swe-2026-team4", name: "socrates-classroom") { issue(number: $num) { id } } }')

gh api graphql \
  -f i="$ISSUE_ID" \
  -f pf="$(jq -r '.issueFields.Priority.id' <<< "$META")" \
  -f po="$(jq -r '.issueFields.Priority.options["Medium"]' <<< "$META")" \
  -f sf="$(jq -r '.issueFields.Size.id' <<< "$META")" \
  -f so="$(jq -r '.issueFields.Size.options["S"]' <<< "$META")" \
  -f query='mutation($i:ID!,$pf:ID!,$po:ID!,$sf:ID!,$so:ID!) {
    setIssueFieldValue(input:{issueId:$i,issueFields:[
      {fieldId:$pf,singleSelectOptionId:$po},
      {fieldId:$sf,singleSelectOptionId:$so}
    ]}){clientMutationId}
  }'
```

To clear an org issue field, pass `{fieldId:$fieldId,delete:true}`. Writing org issue fields requires `repo` + `project` scopes. When batching `setIssueFieldValue` mutations across many issues, keep batch size ≤ 5 to avoid GitHub GraphQL 502 timeouts.

### Link / Unlink `blocked-by` Dependencies

Resolve both `ISSUE_ID` and `BLOCKER_ID` via `repository.issue(number: ...){ id }`, then:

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

### Query Full Board State (Including Org Issue Fields, Blockers & Linked PRs)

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
              subIssuesSummary { total completed }
              closedByPullRequestsReferences(first: 10) { nodes { number state } }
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
