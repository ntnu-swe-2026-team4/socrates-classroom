# 貢獻指南（Contributing）

本文件說明團隊日常協作方式：開 issue、PR 前置討論（issue-first）、提 PR、文件同步與發佈流程。

- 開發環境與指令：[AGENTS.md](AGENTS.md) 與 [`dev-deploy` skill](.agents/skills/dev-deploy/SKILL.md)
- Commit message 與程式風格：[AGENTS.md](AGENTS.md)
- 組織看板（[`ntnu-swe-team4-kanban`](https://github.com/orgs/ntnu-swe-2026-team4/projects/2)）完整欄位規格、triage 與 CLI／GraphQL 操作：[`org-board` skill](.agents/skills/org-board/SKILL.md)

## 開 Issue

透過 GitHub [Issue Form](.github/ISSUE_TEMPLATE/) 開單，表單會自動帶入對應的 org Issue Type。

- **標題不加前綴**：直接一句話寫出頁面、模組或觀察到的症狀（例如「切換議題後訊息未清空」，不寫 `[Bug]` 或猜測成因）。
- **一張單只寫一件事**：混合多種性質或多個症狀請拆單。

| Type              | 何時使用                                               | Template                                                      |
| ----------------- | ------------------------------------------------------ | ------------------------------------------------------------- |
| `Decision`        | 需要先拍板定案，拍板前不能動工（不產生 PR）            | [Decision](.github/ISSUE_TEMPLATE/decision.yml)               |
| `Bug`             | 預期外的行為或偏離現行實作描述的缺陷                   | [Bug](.github/ISSUE_TEMPLATE/bug.yml)                         |
| `Feature`         | 新的產品能力                                           | [Feature](.github/ISSUE_TEMPLATE/feature.yml)                 |
| `User Story`      | 既有能力內、從使用者角度可觀察的行為要求               | [User Story](.github/ISSUE_TEMPLATE/user-story.yml)           |
| `User Flow`       | 跨頁面或跨角色的完整使用流程要求                       | [User Flow](.github/ISSUE_TEMPLATE/user-flow.yml)             |
| `Technical Story` | 程式碼、架構或維運管線的行為要求                       | [Technical Story](.github/ISSUE_TEMPLATE/technical-story.yml) |
| `Chore`           | 不動程式邏輯與契約、但需要團隊知道的維護（文件／設定） | [Chore](.github/ISSUE_TEMPLATE/chore.yml)                     |
| `Request`         | 尚未整理的原始需求（進排程前改為正式 type）            | [Request](.github/ISSUE_TEMPLATE/request.yml)                 |
| `Epic`            | 交付批次的進度追蹤容器（由子單承載實作）               | [Epic](.github/ISSUE_TEMPLATE/epic.yml)                       |

### 加入看板

開單後請在右側欄將 issue 加入 [`ntnu-swe-team4-kanban`](https://github.com/orgs/ntnu-swe-2026-team4/projects/2)，離開 `Backlog` 前補齊：

- **Domain label**（可複選）：`教室` / `對話` / `查詢` / `防濫用` / `成本` / `報告` / `管理`（無障礙相關另加 `accessibility`）
- **Team**：`Frontend` / `Backend` / `LLM` / `Common`
- **Priority**：`Urgent`（正式站不可用／阻塞上線）→ `High`（使用者有感錯誤／擋住他單）→ `Medium`（體驗改善／可繞過缺口）→ `Low`（清理／文件／重構）；`Epic` 免填
- **Size**（以 PR 數估算）：`XS` / `S` / `M` / `L` / `XL`（`L` 以上建議拆子單）；`Epic`、`Decision`、`Request`、`Chore` 免填
- **Status**：`Backlog`（未排程）→ `Needs Decision`（待拍板決策）或 `Ready`（可開工）→ `Pending`（被他單阻塞，設 `blocked-by`）→ `In progress`（認領開發）→ `In review`（PR 已連結）→ `Done`（已關閉）

> 決策本身放 `Needs Decision`；等待決策的實作單放 `Pending` 並設定 `blocked-by`。完整判定順序、欄位細節與自動化規則見 [`org-board` skill](.agents/skills/org-board/SKILL.md)。

## PR 前置討論（issue-first）

新功能與重大變更須先開 issue 討論並達成共識再動工：

- **需要 issue-first**：新功能、既有行為變更、API 契約（`packages/contract`）變更、D1 schema migration、新增 Cloudflare binding 或 LLM provider。
- **流程**：開 `Feature` / `User Story` / `Decision` issue → 討論並留下決議 → 實作並開 PR 以 `Closes #NN` 連結。
- **例外**：bug fix 與純文件修訂可直接開 PR（若有對應 issue 仍須連結）；拿不準是否重大時，先開 issue 問。

## Pull Request

1. Branch 從最新 `main` 切出。
2. PR 標題採英文 Conventional Commits（例：`feat(web): add stance map export`）；merge 採 squash，PR 標題即最終 commit message。
3. 填寫 [PR template](.github/PULL_REQUEST_TEMPLATE.md) 各區段：「關聯 Issue」附上討論單，「文件更新」列出本次同步的文件（無則填「無」）。
4. PR body MUST 包含 closing keyword（如 `Closes #NN`）：merge 後看板會據此自動關單並轉 `Done`（僅寫在標題無效）；開 PR 送審時請同步將對應 issue 移至 `In review`。
5. 新功能與 bug fix MUST 附對應層級的測試：單元／整合測試放 `packages/<pkg>/test/` 或 `apps/server/tests/`，使用者可見流程、路由或 UI 修復另須新增／更新 Playwright E2E（`apps/web/e2e/`）——細節見 [AGENTS.md](AGENTS.md) 與 [apps/web/AGENTS.md](apps/web/AGENTS.md)。
6. 確認 CI gate 綠燈後指派 review：`pnpm lint`、`pnpm docs:check`、`pnpm migrations:check`、`pnpm d1:check`、`pnpm formal:check`、`pnpm typecheck`、`pnpm test` 與 Playwright E2E（完整 Rule→Enforcer 對照表見 [AGENTS.md](AGENTS.md)）；CODEOWNERS 見 [.github/CODEOWNERS](.github/CODEOWNERS)。
7. Review 意見處理完畢後，由 reviewer merge。

## 文件同步

本 repo 不維護獨立的 `docs/` 樹（結構性真相在程式碼、巢狀 `AGENTS.md` 與生成的 specs）。每次改動請確認上下文是否同步：

- **Changelog fragment**：有使用者或維運可見變更的 PR，執行 `pnpm changelog:new <category> <slug> "<摘要>"` 在 `docs/changelog.d/` 新增獨立檔。**日常 PR MUST NOT 直接編輯 `docs/changelog.md`**，發版時由 `pnpm changelog:release <version>` 統一彙整。
- **API 契約**：oRPC contract（`packages/contract/src/orpc/`）是唯一 SSOT；形狀變更後執行 `pnpm specs:gen` 並一起 commit `packages/contract/specs/{openapi,asyncapi}.json`（CI 有 drift check）。
- **Agent 上下文**：機制知識寫進對應的 `.agents/skills/<name>/`（先讀該 skill 的 SKILL.md 再擴充）；巢狀 `AGENTS.md` 只放一行式慣例與邊界。
- **文件與程式矛盾**：先判定錯在哪一側——程式錯開 `Bug`，skill/AGENTS 錯開 `Chore`（或直接以 `docs: …` PR 修正）。

## 發佈流程（Release）

1. **日常合併（遠端 dev server）**：PR 合併進 `main` 後，[deploy.yml](.github/workflows/deploy.yml) 自動執行 dev D1 migrations 並部署至 `dev.socrates.g36maid.dev`（Cloudflare Access 限 `ntnu-swe-2026-team4` org 成員存取）。
2. **正式站發佈（Release PR → SemVer tag）**：於 dev 站驗收通過後，切 `release/vX.Y.Z` 執行切版並開 PR（標題 MUST 以 `chore(release): vX.Y.Z` 開頭）；合併進 `main` 後，[release.yml](.github/workflows/release.yml) 依 `main` push 觸發自動建立 tag `vX.Y.Z` 與 GitHub Release，經 `production` environment 核准後部署至 `socrates.g36maid.dev`（既有的 SemVer tag 亦可透過 [deploy.yml](.github/workflows/deploy.yml) 的 `workflow_dispatch` 重新部署）。
3. **緊急 hotfix**：若 `main` 已有未驗收改動但正式站需急修，從線上 tag 切一次性分支 `hotfix/vX.Y.Z+1`，修完推 `vX.Y.Z+1` tag 觸發部署，再將修正 cherry-pick 回 `main` 並刪除該分支。
