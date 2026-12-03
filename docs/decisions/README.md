# Architecture Decision Records（ADR）

本目錄保存專案重大架構決策的不可變紀錄與獨立評測證據。現行系統的實作規格請見 [`architecture/`](../architecture/overview.md) 與 [`reference/`](../reference/api-contract.md)。

## 關鍵架構決策總覽

| 日期       | 決策                                         | 結論與理由                                                                                                                                                                                   | 對應現行文件                                                                                  |
| ---------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| 2026-11-03 | 單一 Cloudflare Worker 部署（D1）            | Hono API + React SPA Static Assets + Durable Objects 同包部署，最小化維運與心智負擔，`/api` 同源免 CORS                                                                                      | [`architecture/overview.md`](../architecture/overview.md)                                     |
| 2026-11-03 | D1 與 DO SQLite 資料分層（D2）               | 產品關聯資料存 D1（SQL migrations、跨班查詢）；Pi 對話 transcript 留各 DO 私有 SQLite（`pi_*` 表），兩者解耦                                                                                 | [`architecture/overview.md`](../architecture/overview.md)                                     |
| 2026-11-06 | 對話傳輸採用 WebSocket（D4）                 | 以 `/agents/chat/:name`（view + chord ops）取代 SSE；Pi transcript 為唯一真相，重連快照恢復由原生協定覆蓋                                                                                    | [`architecture/pi-durable.md`](../architecture/pi-durable.md)                                 |
| 2026-11-06 | BYOK 採帳戶級一 provider 一把 key（D6/D7）   | 學生無 BYOK 入口，平台鏈全走 ZDR-reviewed 路徑；教師自帶 key（Teacher BYOK）流量之資料責任依條款移轉教師（2026-11-09 拍板），金鑰以 `BYOK_ENC_KEY` AES-GCM 加密存 D1、明文永不外露           | [`reference/providers.md`](../reference/providers.md)                                         |
| 2026-11-20 | Discord 式無 mode 帳號模型                   | 伺服器不記錄 teacher／student mode；任何登入 user 建班即為該班 teacher，student 與 guest 皆為加入產生的關係，admin 僅管理帳號層                                                              | [`architecture/accounts.md`](../architecture/accounts.md)                                     |
| 2026-11-21 | Apple SSO 退場                               | Sign in with Apple 設定僅限 Apple Developer Program 付費會員且要求原生 App ID，故 SSO 收斂為 Google 與 Facebook（未來若由學校法人申請 fee waiver 可重評）                                    | [`guides/sso.md`](../guides/sso.md)                                                           |
| 2026-11-30 | `createEndpoint` 單一出口契約                | 以 magpie 式 virtual group model 封裝三層 chain（teacher → admin → platform）、per-attempt `options.apiKey` 注入與 keyed usage 歸因，上層零 routing 程式碼                                   | [`reference/providers.md`](../reference/providers.md#9-createendpoint-契約)                   |
| 2026-12-01 | Trunk-Based 雙環境發佈與 Changelog Fragments | 合併 `main` 自動部署至隔離的遠端 dev server（Cloudflare Access 保護）；正式站經 Release PR 建立 SemVer tag 核准部署；日常 PR 以 `docs/changelog.d/` fragment 消除衝突                        | [`guides/deployment.md`](../guides/deployment.md#cicd)                                        |
| 2026-12-01 | 7-Package 嚴格三層 DAG 重構（Epic #498）     | 後端垂直拆分為 `contract <- lib <- gateway <- { auth, agent <- { classroom, dialogue } }`，搭配超薄 `apps/server` composition root 與 Biome `noImportCycles`／`noRestrictedImports` 邊界把關 | [`architecture/overview.md`](../architecture/overview.md#2-monorepo-7-package-dag-與目錄結構) |
| 2026-12-03 | 題目三語落庫與非同步翻譯（#384、#630）       | 同班學生共用題目身分。題目與翻譯工作在同一 D1 transaction 提交，由 Cron 處理。`waitUntil` 有執行期限，Queue 或 Durable Object alarm 需處理跨資源的投遞失敗                                   | [`architecture/overview.md`](../architecture/overview.md#題目翻譯)                            |

## 獨立設計提案與評測報告

| 文件                                                 | 性質                                     | 摘要                                                                                                                                             |
| ---------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| [`scale-design-v2.md`](./scale-design-v2.md)         | 擴展參考設計（2026-11-04）               | 針對 10,000 concurrent 對話 thread 的容量目標（D9–D13）：one-shot judgment plane、Queues + Workflows、parallel multi-provider gateway 與資料分層 |
| [`provider-benchmarks.md`](./provider-benchmarks.md) | 實測與查證報告（2026-11-08／2026-11-16） | Clef vs Jev 延遲比較、360 次 reasoning effort 盲測實驗結果與 Ceramic／Serper 中英文搜尋實測紀錄                                                  |
