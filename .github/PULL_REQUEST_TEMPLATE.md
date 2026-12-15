## 內容與動機（What/Why）

這個 PR 解決什麼問題、如何解決，以及為什麼需要這個變更？
每個被解決的 issue 請使用 "Closes #123" 標記。
如有 UI 變更，請附上測試時產出的成果：before/after 截圖、GIF或影片。截圖請直接拖曳貼進下方；素材不得 commit 進 repo。

（在此貼上截圖）

## 設計審查（Design Review）

逐項自問，並在項目下方寫下說明。

- [ ] API 設計是 best practice 嗎？
- [ ] 實作細節是 well-designed 嗎？有沒有更好的設計？
- [ ] 有沒有留下未完成事項，或能做到更完美、杜絕後患的設計？
- [ ] 上述沒有完成的，為何不實作？請給出真正工程上合理的理由。
- [ ] 此次實作中，是否有發現其他問題（包含原始設計就有問題者），但是沒有修復（fix in this PR）或沒有回報（open an issue）？

## 測試（Testing）

請手動測試你的變更並回報結果；必要時註明測試平台。
Reviewer 要如何快速驗證？請提供環境設定與操作步驟。

## 關聯 Issue

新功能與重大變更：請附上與團隊討論過的 issue 連結（流程見 [CONTRIBUTING.md](CONTRIBUTING.md) § issue-first）。
純 docs／chore PR 可寫 N/A。

## 文件更新（Docs）

列出本次同步的上下文：`docs/changelog.d/` fragment（`pnpm changelog:new`）、`packages/contract/specs/`（`pnpm specs:gen`）、巢狀 `AGENTS.md` 或 `.agents/skills/`；沒有就寫「無」。

## 自我審查（Self-review）

逐項填寫；條件不符的項目填 `N/A`，讓 reviewer 一眼看到檢查了什麼、什麼不適用。

- [ ] **測試與 E2E 覆蓋**（純文件／純內部重構填 `N/A`）：已於對應層級（`packages/*/test/` 或 `apps/server/tests/`）補齊單元／整合測試，且凡涉及使用者可見流程、路由或 UI 修復皆已新增或更新 `apps/web/e2e/*.spec.ts`（請於「測試」區段列出新增／更新的測試檔）
- [ ] **UI 變更**（動到 `apps/web/src`；未動填 `N/A`）：已依 [apps/web/AGENTS.md](apps/web/AGENTS.md) 與 [`a11y`](.agents/skills/a11y/SKILL.md)／[`web-design-guidelines`](.agents/skills/web-design-guidelines/SKILL.md)／[`web-perf`](.agents/skills/web-perf/SKILL.md) 審查並附截圖或錄影
- [ ] **報告／路由狀態機變更**（動到 `packages/classroom/src/report-*`、`packages/classroom/src/orpc/activity.ts` 或 `packages/gateway/src/`；未動填 `N/A`）：已依 [`verify-report-lifecycle`](.agents/skills/verify-report-lifecycle/SKILL.md)／[`verify-routing-ledger`](.agents/skills/verify-routing-ledger/SKILL.md) 核對程式碼與 `.tla` 模型一致並更新 `sync commit`（prevents spec drift!）
- [ ] **技術選型／版本相依變更**（新增依賴、升級工具或改外部整合；未動填 `N/A`）：已依 [`staying-current`](.agents/skills/staying-current/SKILL.md) 查證官方最新文件並於設計審查記錄取捨
- [ ] **Bug Fix／防再犯**（修 bug 時；非 bug fix 填 `N/A`）：已優先將根因鎖進型別／linter／測試或正式模型，而非只貼補丁
- [ ] **通用自查**：已檢視自己的 diff（品質、安全、可靠度與效能），且上下文／changelog fragment 無偏移

## Release Notes：

- N/A 或 Added/Fixed/Improved ...
