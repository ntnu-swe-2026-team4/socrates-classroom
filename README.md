# Enji（詰問）· 蘇格拉底對話教室

[![Live](https://img.shields.io/badge/Live-socrates.g36maid.dev-251f16)](https://socrates.g36maid.dev/)
[![操作指南](https://img.shields.io/badge/Guide-User%20Guide-3b82f6)](https://ntnu-swe-2026-team4.github.io/enji-info-site/)
[![CI](https://github.com/ntnu-swe-2026-team4/socrates-classroom/actions/workflows/ci.yml/badge.svg)](https://github.com/ntnu-swe-2026-team4/socrates-classroom/actions/workflows/ci.yml)
[![Deploy](https://github.com/ntnu-swe-2026-team4/socrates-classroom/actions/workflows/deploy.yml/badge.svg)](https://github.com/ntnu-swe-2026-team4/socrates-classroom/actions/workflows/deploy.yml)

以蘇格拉底式反詰問為核心的課堂思辨平台：讓大班課堂的每位學生都能與 AI 蘇格拉底一對一語音／文字對話，老師開班發議題、檢視逐人思辨分析與全班立場星圖。

**[線上體驗](https://socrates.g36maid.dev/)** · **[操作指南](https://ntnu-swe-2026-team4.github.io/enji-info-site/)** · **[文件地圖](#文件地圖)**

## 關於專案

在大班教學中，老師難以同時與每位學生一對一深談。**Enji（詰問 · Socrates Classroom）** 讓整班學生針對同一個課堂議題，各自與 AI 蘇格拉底展開即時追問對話；活動結束後自動彙整個人思辨表現與去識別化的全班觀點分布，協助老師把課堂討論聚焦在真正的分歧與盲點上。

> **為什麼叫 Enji？** 「詰」字拆開是「言」與「吉」，以台灣國語唸作 **Enji**；呼應平台「反詰式」對話的核心精神，品牌標誌概念也取「詰」字反過來寫成「吉言」的巧思。

- **老師**：任何登入帳號建班即成為該班老師——管理班級議題集與行事曆、以邀請碼或 QR code 開啟課堂活動（亦可在測試模式平行演練），並於活動結束後檢視全班立場星圖與逐人報告。
- **學生**：透過班級邀請加入多個教室，與 AI 蘇格拉底一對一對話、累積跨活動的個人思辨報告，也可隨時開啟單人自由提問。
- **訪客**：無須註冊帳號，掃描活動一次性邀請連結並輸入名字即可入場參與當次對話，活動結束後 session 自動失效。

## 核心功能

- **一對一蘇格拉底對話**：WebSocket 即時串流追問；內建選字名詞查詢與不干擾主對話的「順帶一問（BTW）」側欄，並支援單人自由提問。
- **語音互動與 3D 頭像陪伴**：支援語音輸入（STT）與單通道語音朗讀（TTS），搭配 three.js 蘇格拉底 3D 半身像，依情緒與語音振幅驅動表情與嘴型。
- **課堂社群與活動流程**：教室公告、討論串、行事曆排程、班級／活動 QR code 邀請、AI 議題候選生成，以及教師專用的多 slot 平行測試模式。
- **逐人思辨分析與立場星圖**：活動結束後非同步產出個人論點總結、六項思辨力指標（六角圖）與認真度評估；全班觀點投影為可互動展開（1D–3D）與分群的去識別化**立場星圖**。
- **三語介面與 Zero Data Retention（ZDR）路由**：介面支援繁體中文／English／Español 即時切換；平台對話模型走 Cloudflare Workers AI 全 ZDR 鏈路，老師亦可掛載自有 provider key（BYOK）並設定月配額警示。

## 架構摘要

整個系統打包為**單一 Cloudflare Worker**（oRPC REST API + React SPA Static Assets + Durable Objects）：應用資料存於 **D1**（SQLite）與 **R2**（頭像），每條對話執行緒各自跑在獨立的 **Durable Object** 上，由 **Pi Durable（`PiHarness`）** 託管 transcript、重試與崩潰恢復，並透過 WebSocket（view + chord ops）同步前端；報告生成由 `ReportRunner` Durable Object 以 alarm 非同步驅動，模型請求經 `providers.config.yaml` 定義的 ZDR gateway 路由。完整設計見 [`docs/architecture/overview.md`](docs/architecture/overview.md)。

## 技術棧

- **Runtime & Storage**：Cloudflare Workers、D1、R2、Durable Objects、Workers AI、`cf` CLI
- **Dialogue Engine**：Pi Durable (`@earendil-works/pi-durable`)、Cloudflare Agents SDK (`agents`)、Chord
- **Backend**：oRPC（contract-first OpenAPI）、Zod、TypeScript
- **Frontend**：React 19（React Compiler）、Vite 8、TanStack Router、TanStack Query、Tailwind CSS 4、three.js
- **Tooling & Testing**：pnpm workspaces、Vitest（`@cloudflare/vitest-plugin`）、Biome

## Quickstart

需要 **Node.js 26**（`devEngines` 會由 pnpm 自動下載）與 **pnpm ≥ 12**。

```bash
pnpm install
pnpm dev
```

啟動後開啟 `http://localhost:5173`（自動套用本地 D1 migrations，預設使用離線 `mock` LLM，不需要 Cloudflare 帳號或設定檔即可瀏覽 landing 與 UI）。若要測試登入、註冊或帳號切換，需先建立 `apps/web/.env.local` 並設定 `AUTH_SECRET`（未設定時所有發 session 的端點會回 500）。

完整的本地開發設定（`.env.local` secrets、示範資料 seed、常用指令、真實 LLM／語音、pre-commit hooks）見 [`docs/guides/development.md`](docs/guides/development.md)。

## 部署

專案以 Cloudflare `cf` CLI 建置單一產物並部署（`cf build` → `cf d1 migrations apply` → `cf deploy --prebuilt`）；推送 `main` 時由 GitHub Actions（[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)）自動部署至遠端 dev server，正式站由 Release PR（[`.github/workflows/release.yml`](.github/workflows/release.yml)）建立 SemVer tag 並經核准部署。詳細步驟、secrets 注入與自訂網域設定見 [`docs/guides/deployment.md`](docs/guides/deployment.md#建置與部署)。

## 文件地圖

完整文件導覽見 [`docs/README.md`](docs/README.md)（治理與 SSOT 規則見 [`docs/AGENTS.md`](docs/AGENTS.md)）：

| 分類                     | 入口與主要文件                                                                                                                                                                                                                 |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Guides（指南）**       | [`development.md`](docs/guides/development.md)（本地開發）・[`deployment.md`](docs/guides/deployment.md)（cf CLI 與 CI/CD）・[`sso.md`](docs/guides/sso.md)（Google／Facebook SSO）                                            |
| **Architecture（架構）** | [`overview.md`](docs/architecture/overview.md)（系統總覽與 7-package DAG）・[`frontend.md`](docs/architecture/frontend.md)・[`accounts.md`](docs/architecture/accounts.md)・[`pi-durable.md`](docs/architecture/pi-durable.md) |
| **Reference（規格）**    | [`features.md`](docs/reference/features.md)（功能總覽）・[`api-contract.md`](docs/reference/api-contract.md)（API／WS 契約）・[`providers.md`](docs/reference/providers.md)（LLM Providers 與 BYOK）                           |
| **Decisions（決策）**    | [`decisions/README.md`](docs/decisions/README.md)（ADR 總覽）・[`scale-design-v2.md`](docs/decisions/scale-design-v2.md)・[`provider-benchmarks.md`](docs/decisions/provider-benchmarks.md)                                    |
| **Releases & Planning**  | [`docs/changelog.md`](docs/changelog.md)（版本紀錄）・[GitHub Issues](https://github.com/ntnu-swe-2026-team4/socrates-classroom/issues)（規劃與追蹤）                                                                          |

## 參與貢獻

請先閱讀 [`CONTRIBUTING.md`](CONTRIBUTING.md)（issue-first 討論流程、issue 欄位與 PR 規範、文件同步義務）以及 [`docs/guides/development.md`](docs/guides/development.md)。
