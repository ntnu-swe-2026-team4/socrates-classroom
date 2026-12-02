# 貢獻指南（Contributing）

本文件定義團隊協作流程：issue 慣例、PR 前置討論（issue-first）與文件同步義務。開發環境與指令見 [docs/guides/development.md](docs/guides/development.md)；commit message 規範見 [AGENTS.md](AGENTS.md) § Language & style；文件維護規則（SSOT map）見 [docs/AGENTS.md](docs/AGENTS.md)。

## Issue

### Type（分類）

每個 issue 有一個 type，由 [issue form](.github/ISSUE_TEMPLATE/) 自動設定；**標題不加前綴**，標題就是一句話描述。

| type              | 定義                                                 | 完成時的證據                                                                    | template                                                      |
| ----------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `chore`           | 不改變使用者可見行為、也不改動程式邏輯的非決策型工作 | 修正本身（文件、設定、版控狀態），不動契約                                      | [Chore](.github/ISSUE_TEMPLATE/chore.yml)                     |
| `bug`             | 預期外的行為或實作缺陷                               | 程式回到 `docs/reference/features.md` 描述的行為                                | [Bug](.github/ISSUE_TEMPLATE/bug.yml)                         |
| `feature`         | 新的產品能力                                         | `docs/reference/features.md` 新增一列                                           | [Feature](.github/ISSUE_TEMPLATE/feature.yml)                 |
| `user story`      | 從使用者角度敘述的行為要求                           | `docs/reference/features.md` 既有那一列的行為改變                               | [User Story](.github/ISSUE_TEMPLATE/user-story.yml)           |
| `technical story` | 從程式碼或維運角度描述的行為要求                     | `docs/reference/api-contract.md`、`AGENTS.md` 邊界或行為不變的測試              | [Technical Story](.github/ISSUE_TEMPLATE/technical-story.yml) |
| `decision`        | 需要拍板定案的決策                                   | `docs/decisions/README.md` 或對應架構／規格文件的決議段落                       | [Decision](.github/ISSUE_TEMPLATE/decision.yml)               |
| `epic`            | 涉及多項任務的進度追蹤與安排                         | 子單全部關閉                                                                    | [Epic](.github/ISSUE_TEMPLATE/epic.yml)                       |
| `request`         | 尚未整理的需求                                       | 已換成正式 type（本單關閉）                                                     | [Request](.github/ISSUE_TEMPLATE/request.yml)                 |
| `user flow`       | 從使用者的一系列使用流程來敘述的要求                 | 整條流程可從 `docs/reference/features.md`／`docs/architecture/frontend.md` 追溯 | [User Flow](.github/ISSUE_TEMPLATE/user-flow.yml)             |

Type 在 organization 層定義，不能 per-repo 自訂；用 gh CLI 開單時加 `--type`。名稱與定義以 organization 上的設定為準（`Chore`、`Bug`、`Feature`、`User Story`、`Technical Story`、`Decision`、`Epic`、`Request`、`User Flow`），上表是它的鏡像：改定義時 MUST 同步 org 設定、template `description` 與本表三處。org 設定不進版控，用 `PUT /orgs/{org}/issue-types/{id}`（需要 `admin:org`）更新。

從 blank issue 開的單不經過 form，type 會是空的：這種情況要事後補 type（`gh issue edit <N> --type <name>`），否則它不屬於任何一類、也不會被 § Status 的必要欄位檢查涵蓋。

參考慣例時 MUST NOT 以 closed issue 為依據：type 在 organization 層改名會回溯改寫歷史（`Task` 併入 `Chore` 後，#1–#29 等早期實作單現在都顯示為 `chore`）。未關閉的 issue 反映現行慣例，文件沒寫到的情況 SHOULD 納入考量，但位階低於本文件與 `docs/` 的 SSOT。

- type 依議題本身的**內容特質**判定，不依顆粒度大小、也不依從屬層級。混合多種性質時拆成多張，不要挑「比較像的」硬塞。
- `decision` 不改程式（不產生 PR）。〈決議〉是 PR〈設計審查〉段的來源：決策不在 issue 與 PR 各寫一次。關單前必須填落地方式（docs 條目／後續 issue／No-go 理由）。
- `request` 是暫時的 type：離開 Backlog 前 MUST 換成正式 type，否則它會變成無人認領的池子。
- `chore` 的開單門檻是「有人需要知道」，不是工作量：沒人需要知道的雜事併進相關 PR 或直接做。改文件（含 SSOT 更正）、CI 與依賴版本的純維護屬 `chore`；需要新的維運行為（管線要產出什麼、部署要怎麼分流）屬 `technical story`。需要拍板的事 MUST 是 `decision`，即使它能靠改文件落地。
- `epic` 不填 `Size` 與 `Priority`；`decision`、`request`、`chore` 不填 `Size`（Size 的單位是 PR 數）。

#### 判定順序

first-match，由上而下第一個符合的就是它，不再往下找：

1. 需要拍板、拍板前不能動工 → `decision`
2. 預期外的行為或實作缺陷（含實作偏離 `docs/reference/features.md`／`docs/reference/api-contract.md` 的描述）→ `bug`
3. 還沒整理的需求 → `request`
4. 新增一項產品能力（`docs/reference/features.md` 要新增一列）→ `feature`
5. 既有能力內、使用者可觀察的行為要求 → `user story`
6. 驗收是一串跨頁面或跨角色的流程 → `user flow`
7. 程式碼或維運角度的行為要求 → `technical story`
8. 不改變使用者可見行為、不改動程式邏輯、非決策型，但需要團隊知道進度 → `chore`
9. 以上皆非，只是多項任務的進度追蹤與安排 → `epic`

`epic` 排在最後是刻意的：**大不是 epic 的理由**，先符合前面任一項定義就訂到那裡。

#### 母單與 parent

parent 的合法性只有兩種，第三種不算：

- **有自己的可驗證驗收** → `feature`／`user story`／`user flow`／`technical story` 當 parent，children 是它的切片。
- **有目標、範圍與關閉條件**（進度容器）→ `epic`。`epic` 不寫實作方案與工作項目的狀態，那些由 children 承載；`epic` 允許暫時沒有 children（盤點、排程前）。
- **只有同一領域的關聯** → 不成立。領域用 domain label 表達，不為了分組捏造母單。

`decision` MUST NOT 當 parent：children 是決策的後果，不是它的切片；後續工作以 `refs #NN` 連結，進度由 `epic` 或 `feature` 追蹤。

- `feature` 與 `user story` 的關係看語意：承諾在 feature（要不要做）、切法在 story（怎麼交付）。story 是否連到既有 feature、或另開一個 feature 當 parent，依內容決定，不看 story 數量；沒有自己的問題、提案與驗收的 feature 不能開。
- `epic` 是交付批次，不是大 feature；主題由 domain label 表達，epic 不承擔主題。

### 撰寫慣例

- 描述**觀察到的症狀**，不是猜測的成因：寫「切換議題後訊息未清空」，不寫「WebSocket state 沒清」。
- 一個 issue 一件事；多個症狀分開開。
- 標題要能不點開就懂範圍：寫出頁面或模組名，不寫「壞掉了」「不能動」。

### Fields

Backlog 的 issue 可以缺任何欄位；**離開 Backlog 時下列欄位要齊備**（填寫建議與語意檢查，不硬性阻擋）：

| field        | 規則                                                                          |
| ------------ | ----------------------------------------------------------------------------- |
| `Type`       | 必填，由 template 帶入                                                        |
| `Team`       | 必填 — `Frontend` / `Backend` / `LLM` / `Common`                              |
| `Size`       | 必填（`epic`／`decision`／`request`／`chore` 除外），單位是 PR 數，見下表     |
| domain label | 必填 — `教室` / `對話` / `查詢` / `防濫用` / `成本` / `報告` / `管理`，可多重 |
| 驗收段       | 必填，body 要有可驗證的驗收條件                                               |
| `Priority`   | 必填（`epic` 除外）— `Urgent` / `High` / `Medium` / `Low`；判定準則見下       |

`Priority` 與 `Size` 都是 organization 層的 **issue field**，不是 project item field：值存在 issue 上、建立 issue 時就看得到、可經 REST／GraphQL 讀寫（`gh api /orgs/{org}/issue-fields`、`setIssueFieldValue`），因此 CI 驗得動。代價是 pinning 只能在組織設定（Planning → Issue fields）操作，沒有 API，所以設定不可版控。兩種欄位的完整差異與取捨見 #436 的附錄。

`Priority` 的判定（值是開發者的責任；判定成立時 agent 可以代填，見 [§ 寫入方法](#issue-field-的寫入方法)）：

| 選項     | 判定                                                      | 例                                                   |
| -------- | --------------------------------------------------------- | ---------------------------------------------------- |
| `Urgent` | 正式站功能不可用，或阻塞上線                              | TTS／STT 全數失效、對話 WebSocket 全掛、上線前置缺漏 |
| `High`   | 使用者可感知的錯誤，或擋住其他 issue（blocked-by 的來源） | 邀請碼入口消失；某個決策擋住數張實作單               |
| `Medium` | 體驗改進，或可繞過的功能缺口                              | thinking 動畫、PDF 匯出、語音試聽                    |
| `Low`    | 不影響使用者：清理、文件、內部重構                        | docs 修正、tech debt 收斂                            |

判定不了就往下一個選項放，不要預設 `Urgent`。

issue fields 沒有 required 屬性（官方 [Managing issue fields](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/managing-issue-fields) 只提供 pinning 與 visibility），所以「必填」靠三層落實：

1. **Pin 到對應的 type 加「Issues without a type」**：建立畫面與 issue 側欄才看得到（pinning 無 API）
2. **saved view**：`Status != Backlog AND <field> is empty` 當作每日 triage 清單；Backlog 的單不計入
3. **CI**：用 issue field 的 API 驗證——`gh project item-list` 讀不到 issue field 的值，用錯來源會得到「全部為空」的假訊號

`Size` 的錨點是「幾個 PR」：

| Size | 定義                                                | 對應動作              |
| ---- | --------------------------------------------------- | --------------------- |
| `XS` | 單檔或單段文字                                      | —                     |
| `S`  | 1 個 PR，單層（一條 route 或一個 component 加測試） | —                     |
| `M`  | 1 個 PR，一個 vertical slice（API + UI + 測試）     | —                     |
| `L`  | 需要拆 2–3 個 PR                                    | SHOULD 拆成 sub-issue |
| `XL` | 拆分波母單                                          | SHOULD 拆成 sub-issue |

`Estimate` 已移除（與 `Size` 重複計量）；`Start date` / `Target date` 目前不使用。

### issue field 的寫入方法

`Size` 與 `Priority` 是 issue field，**`gh project item-edit` 改不到**（那是 project item field 的路徑）。寫入走 GraphQL `setIssueFieldValue`，需要 issue 的 node id：

```bash
# 1. issue node id
gh api graphql -q '.data.repository.issue.id' \
  -f query='query{repository(owner:"ntnu-swe-2026-team4",name:"socrates-classroom"){issue(number:436){id}}}'

# 2. 欄位與選項 id（Priority／Size）
gh api graphql -q '.data.organization.issueFields.nodes[] | "\(.name)\t\(.id)\t\([.options[]?|.name+":"+.id]|join(" "))"' \
  -f query='query{organization(login:"ntnu-swe-2026-team4"){issueFields(first:30){nodes{... on IssueFieldSingleSelect{name id options{name id}}}}}}'

# 3. 寫入（issueFields 是陣列，可一次寫多個欄位）
gh api graphql -f query='mutation($i:ID!){setIssueFieldValue(input:{issueId:$i,issueFields:[
  {fieldId:"IFSS_kgDOAsu2bg",singleSelectOptionId:"IFSSO_kgDOBOTVKw"}]}){clientMutationId}}' -f i="<issue node id>"

# 4. 清除
gh api graphql -f query='mutation($i:ID!){setIssueFieldValue(input:{issueId:$i,issueFields:[
  {fieldId:"IFSS_kgDOAsu2bg",delete:true}]}){clientMutationId}}' -f i="<issue node id>"
```

寫 issue field 只需 `repo` + `project`；改 org 的 type 定義另需 `admin:org`（見 [§ Type](#type分類)）。

### Labels

- **domain label**（產品面，可多重）：`教室` / `對話` / `查詢` / `防濫用` / `成本` / `報告` / `管理`。不必與 epic 對齊——epic 是交付批次，domain 是領域。
- **跨領域**：`accessibility`（對應 `apps/web/AGENTS.md` 的 quality gate 4）。
- **狀態類**：`good first issue`、`question`。
- type 不再用 label 表達：`實作` / `設計決策` / `bug` / `enhancement` / `removal` / `documentation` 已由 Issue Type 取代，不要再新增。
- 重複或作廢的 issue 用 `gh issue close --reason duplicate` 關閉，body 寫 `Superseded by #NN` 並雙向連結，不要靠 label。

### Status

| 狀態             | 語意                                     | 進入條件          |
| ---------------- | ---------------------------------------- | ----------------- |
| `Backlog`        | 尚未排程                                 | 任何欄位可缺      |
| `Needs Decision` | 這張單本身是尚未拍板的決策（`decision`） | 決議未定          |
| `Ready`          | 已排定、可開工                           | 必要欄位齊備      |
| `Pending`        | 在等別人，不可開工                       | 已建立 blocked-by |
| `In progress`    | 有人在做                                 | 有 assignee       |
| `In review`      | PR 已開                                  | PR 已連結         |
| `Done`           | 已交付                                   | issue 已關閉      |

「needs decision」分兩層，不要混用：**決策本身的單**用 `Needs Decision`；**在等決策的實作單**用 `Pending` 加 blocked-by 關係。決策拍板後，被它擋住的 issue 要解除 blocked-by 並回到 `Ready`，否則等待會無聲延續。

### 加入 Project

issue 開完後必須加入 GitHub Project [`ntnu-swe-team4-kanban`](https://github.com/orgs/ntnu-swe-2026-team4/projects/2)，properties 不留空（在 issue 側欄填寫，或用 gh CLI 設定）：

- `Status`：轉移規則見 [§ Status](#status)。
- `Team`：負責模組 — `Frontend` / `Backend` / `LLM` / `Common`。
- `Size` 與 assignee 的填寫時機見 [§ Fields](#fields)；欄位與 option 以 project 上的定義為準。

用 gh CLI 時分兩步：`gh project item-add 2 --owner ntnu-swe-2026-team4 --url <issue-url>` 把 issue 加進板，再用 `gh project item-edit` 設定 `Status` 與 `Team`（欄位與 option id 用 `gh project field-list 2 --owner ntnu-swe-2026-team4` 查詢）。

## PR 前置討論（issue-first）

借鏡 Next.js（新功能先開 discussion 收 feedback 再實作）與 Django（除 docs／tests 外，PR 需先有 accepted ticket）的慣例：**預計實作的新功能或重大變更，先開 issue 與團隊討論、達成共識後才開始實作**。

- 需要 issue-first 的變更：新功能、既有行為變更、API 契約（`packages/contract`）變更、D1 schema migration、新增 Cloudflare binding 或 LLM provider。
- 流程：開 `feature` 或 `User Story` issue → 在 issue 內討論並留下決議 → 團隊同意後實作 → PR 連結該 issue（`Closes #NN`）。
- bug fix 與 docs 可直接開 PR（有對應 issue 就連結）；拿不準算不算「重大」時，先開 issue 問。

## Pull Request

1. Branch 從最新 `main` 切出。
2. PR 標題依 Conventional Commits（例：`feat(web): add stance map export`）；merge 採 squash，PR 標題即最終 commit message。
3. 描述填齊 [PR template](.github/PULL_REQUEST_TEMPLATE.md) 每個 section：「關聯 Issue」附上討論過的 issue；「文件更新」列出本次更新了哪些文件（沒有就寫「無」）。
4. PR body 必須含 closing keyword（`Closes #NN`）：`In review` 與 `Done` 的狀態轉移、issue 的自動關閉都靠這個連結，只把編號寫進標題不算。
5. CI（`pnpm lint`、`pnpm docs:check`、`pnpm typecheck`、`pnpm test`）綠燈後請隊友 review；CODEOWNERS 見 [.github/CODEOWNERS](.github/CODEOWNERS)。
6. Review 意見處理完，由 reviewer merge。

## 文件同步

文件是 SSOT 制：一個事實只寫在一個地方（規則與 SSOT map 見 [docs/AGENTS.md](docs/AGENTS.md)）。改程式時同時問：哪份文件的哪個事實變了？

- 功能合併進 `main` 後兩步驟：於 `docs/changelog.d/` 新增獨立 fragment 檔（`pnpm changelog:new <category> <slug> "<摘要>"`）→ `docs/reference/features.md` 加功能列（規劃與進度統一由 GitHub Issues / Project Kanban 追蹤，不另維護 roadmap 檔）。**日常 PR 不得直接編輯 `docs/changelog.md`**，該檔由發版時執行 `pnpm changelog:release <version>` 統一彙整並刪除已消費 fragment（零 merge conflict）。
- Issue Type 決定變更落在哪份文件：見 [§ Type](#type分類) 的「完成時的證據」欄，不在此重複。
- API 請求／回覆變更 → `docs/reference/api-contract.md`；系統架構變更 → `docs/architecture/overview.md`；重大決策紀錄 → `docs/decisions/README.md`。
- 文件與程式矛盾時先判定錯在哪一側：程式錯開 `bug`，文件錯開 `chore`（修文件本身）。兩者都併入相關 PR，或另開一個 `docs: …` 標題的 PR。
- PR template 的「文件更新」填寫與 self-review 的「文件無偏移」checkbox 就是在驗證這件事。

## 發佈流程（Release）

1. **日常合併（自動進遠端 dev server）**：PR 合併進 `main` 後，[deploy.yml](.github/workflows/deploy.yml) 自動執行 dev D1 migrations 並部署至 `dev.socrates.g36maid.dev`（Cloudflare Access 限 `ntnu-swe-2026-team4` org 成員存取）。
2. **正式站發佈（Release PR → SemVer tag）**：於 `dev.socrates.g36maid.dev` 驗收通過後，切分支 `release/vX.Y.Z` 執行切版並開 PR（標題 `chore(release): vX.Y.Z` 或加上 `release` label）；合併進 `main` 後，[release.yml](.github/workflows/release.yml) 自動建立 annotated tag `vX.Y.Z` 與 GitHub Release，並經 GitHub Environment `production` 核准後部署至 `socrates.g36maid.dev`（亦可手動從 Actions 執行 `workflow_dispatch`）。
3. **緊急 hotfix**：若 `main` 上已有未驗完改動但正式站需急修，從線上 tag 切一次性分支 `hotfix/vX.Y.Z+1`，修完打 `vX.Y.Z+1` tag 推送即可觸發正式站部署，隨後將修正 cherry-pick 回 `main` 並刪除該分支。
