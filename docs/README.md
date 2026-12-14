# 文件中心（Documentation）

歡迎來到 **Enji（詰問 · Socrates Classroom）** 的技術文件。文件採單一真實來源（SSOT）與四層結構組織（治理規則見 [`AGENTS.md`](./AGENTS.md)）。

## Guides（操作與維運指南）

適合正在搭建本地環境、設定部署或串接第三方服務的開發者與維運人員。

| 文件                                                 | 內容                                                                                                               |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| [`guides/development.md`](./guides/development.md)   | 本地開發：前置需求、`.env.local` secrets、常用指令、D1 migrations、示範資料 seed 與離線 mock                       |
| [`guides/deployment.md`](./guides/deployment.md)     | Cloudflare `cf` CLI、多環境資源對照（`development` / `dev` / `production`）、secrets、CI/CD 與 Cloudflare for SaaS |
| [`guides/sso.md`](./guides/sso.md)                   | Google 與 Facebook OAuth 2.0／OIDC 設定與金鑰輪替                                                                  |
| [`guides/ui-checklist.md`](./guides/ui-checklist.md) | UI 審查清單：關鍵路徑、RWD、i18n、a11y、互動邊界、效能與跨瀏覽器品質關卡（含對應 agent skills）                    |
| [`guides/add-language.md`](./guides/add-language.md) | 新增介面語言的操作流程：contract 語言清單、messages catalog、Paraglide 編譯與後端 codegen                          |

## Architecture（系統架構與設計）

說明現行系統如何運作、模組邊界與核心機制。

| 文件                                                         | 內容                                                                                   |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| [`architecture/overview.md`](./architecture/overview.md)     | 系統拓撲、7-package 嚴格 DAG、Durable Objects、Gateway、D1 資料層與 CI/CD 驗證閘門     |
| [`architecture/frontend.md`](./architecture/frontend.md)     | 前端產品形態、route map、技術棧、契約層（`hc<RpcApi>` + WS）與互動設計原則             |
| [`architecture/accounts.md`](./architecture/accounts.md)     | 帳號與權限模型（無 mode 關係模型、訪客轉化、email 驗證與換信語意）                     |
| [`architecture/pi-durable.md`](./architecture/pi-durable.md) | Pi Durable（`PiHarness`）整合、extensions、agent profiles、fallback members 與測試方法 |

## Reference（技術規格與查詢手冊）

客觀、可驗證的系統能力清單與介面契約。

| 文件                                                       | 內容                                                                                |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| [`reference/features.md`](./reference/features.md)         | 現行功能總覽（已實作且可測試的功能 ↔ 路由 ↔ 頁面）                                  |
| [`reference/api-contract.md`](./reference/api-contract.md) | REST API 與 WebSocket 對話契約、授權矩陣與錯誤碼                                    |
| [`reference/providers.md`](./reference/providers.md)       | LLM providers 規格、ZDR 政策、`createEndpoint` 契約、Teacher／Admin BYOK 與配置維運 |

## Decisions（架構決策與評測紀錄）

記錄不可變的重大技術決策（ADR）、未來擴展設計與獨立評測證據。

| 文件                                                                                       | 內容                                                        |
| ------------------------------------------------------------------------------------------ | ----------------------------------------------------------- |
| [`decisions/README.md`](./decisions/README.md)                                             | Architecture Decision Records（ADR）總覽                    |
| [`decisions/scale-design-v2.md`](./decisions/scale-design-v2.md)                           | 10k 併發擴展設計參考（D9–D13）                              |
| [`decisions/provider-benchmarks.md`](./decisions/provider-benchmarks.md)                   | 模型延遲、reasoning effort 盲測與 search provider 查證報告  |
| [`decisions/no-comments-rule-enforcement.md`](./decisions/no-comments-rule-enforcement.md) | No-Comments 規則落地：legacy 清掃與 Biome plugin 防回歸閘門 |

## Releases & Planning（版本與規劃）

- **版本變更紀錄**：[`changelog.md`](./changelog.md)（由 `docs/changelog.d/*.md` 於發版時彙整）
- **貢獻與協作規範**：[`CONTRIBUTING.md`](../CONTRIBUTING.md)
- **功能規劃與議題追蹤**：統一管理於 [GitHub Issues](https://github.com/ntnu-swe-2026-team4/socrates-classroom/issues) 與 [Project Kanban](https://github.com/orgs/ntnu-swe-2026-team4/projects/2)
