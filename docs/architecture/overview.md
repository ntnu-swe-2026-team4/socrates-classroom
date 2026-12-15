# 系統架構總覽

> 更新日期：2026-12-12
> 相關文件：[`guides/deployment.md`](../guides/deployment.md)（Cloudflare CLI 與 CI/CD）、[`pi-durable.md`](./pi-durable.md)（Pi Durable）、[`reference/providers.md`](../reference/providers.md)（provider 規格）、[`reference/features.md`](../reference/features.md)（功能總覽）、[`decisions/README.md`](../decisions/README.md)（ADR 與擴展設計）

## 0. 已定決策（本文的約束條件）

| #   | 決策                                                                                                                                  | 理由                                                                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| D1  | 單一 Worker：Hono API + 前端 assets + 6 個 Durable Objects 同包                                                                       | 部署單位最小、DO 不跨 Worker、`/api` 同源免 CORS                                         |
| D2  | App 資料放 **D1**；Pi transcript 留在 DO 自己的 SQLite（`pi_*` 表）                                                                   | 共享關聯資料 vs agent 私有狀態，各放各的                                                 |
| D3  | 對話執行緒 = 一個 DO instance（`idFromName(scope:id)`）                                                                               | 天然序列化、互不干擾、Pi inbox 排隊                                                      |
| D4  | 對話走 WebSocket（`/agents/chat/:name`，view＋chord ops），SSE 已於 2026-11-06 重建時退役                                             | 單一真相在 pi transcript；前端 applyImmutable 套件                                       |
| D5  | 全 Node 化（pnpm workspaces + vitest）；cf 指令走 Node ≥26.12                                                                         | `cf` 載 `cloudflare.config.ts` 不支援 Bun；Node 版本對齊 root AGENTS.md 與 CI（node 26） |
| D6  | Platform chain（providers.config.yaml）：workers-ai（單 provider，全 CF）；teacher keys（任意 pi builtin provider）排鏈首，平台鏈墊底 | 平台鏈全 ZDR；teacher keyed 流量 ToS 移轉老師（2026-11-09）                              |
| D7  | BYOK 採帳戶級設定，每個 provider 一把 key，對話的 credential owner 見 [Gateway](#5-gateway)                                           | 單人對話由使用者管理，教室活動由教師管理                                                 |
| D8  | CI/CD：GitHub Actions 官方 cf 範本（build once → dry-run → `--prebuilt` deploy）                                                      | cf 無官方 action，純 steps 是欽定方式                                                    |

## 1. 系統拓撲

```mermaid
flowchart TD
    GH["GitHub（main / Release PR）"] -->|"cf build + deploy --prebuilt"| WORKER

    subgraph WORKER["Cloudflare Worker：socrates-classroom（apps/web/cloudflare.config.ts）"]
        REQ["request"] --> SPLIT{"path"}
        SPLIT -->|"/api/*"| HONO["Hono app（apps/server/src/app.ts）"]
        SPLIT -->|"/agents/*"| EDGE["edge-auth：principalConnectHook（驗 cookie＋D1 grants → Principal）"]
        EDGE -->|"x-socrates-principal header"| AGENT["routeAgentRequest（WebSocket）"]
        SPLIT -.-> SA["Static Assets（SPA）"]

        HONO --> AUTH["@socrates/auth + @socrates/lib/session（HMAC cookie + PBKDF2）"]
        HONO --> ROUTES["routes：@socrates/{auth,classroom,dialogue}"]
        ROUTES --> DB[("D1：users／classrooms／topics／activities／members／activity_participants／activity_invites／reports／pseudonyms／teacher_keys／admin_keys")]
        HONO --> VOICE["voice：whisper STT／grok-tts TTS（AI binding）"]
        HONO --> LOOKUP["lookup：runProfile(lookup)"]
        HONO --> GEN["topics/generate：runProfile(topic-gen)"]
        HONO -->|"WebSocket upgrade／commit 後 RPC"| EVENTS["ClassroomEvents DO（packages/classroom）"]
        EVENTS -->|"edge 注入的 member principal（零身份查詢）"| DB
        HONO --> FINISH["finish → REPORT_WORKFLOW（packages/classroom，ReportWorkflow）"]

        AGENT -->|"thread-per-DO"| CHAT["Chat / SoloChat DO（packages/dialogue）"]
        CHAT --> PH["PiHarness（pi-durable：transcript／admission／retry／crash recovery）"]
        PH --> REG["registry（extensions：socrates／avatar／judgment／websearch／conclusion／btw）"]
        PH --> MODELS["@socrates/gateway createEndpoint（group model + fallback members）"]
        CHAT -->|"app.emotion／app.violation entry"| VIEW["view + chord ops → WS"]
        CHAT -->|"settled turns 投影（chat_turn_events）"| DB

        LOOKUP --> RP["@socrates/agent runProfile（一次性 Harness）"]
        GEN --> RP
        RP --> ROUTER["@socrates/gateway（config.gen + RoutingLedger DO）"]
        ROUTER --> CFG[["apps/server/providers.config.yaml（build-time 編譯）"]]
        FINISH --> RR["ReportWorkflow：step 平行 per-student → classReport → D1"]
        RR --> ROUTER
    end

    MODELS -->|"createAI binding"| WAI["Workers AI（glm-5.3 → glm-4.7-flash members）"]

    ROUTER -->|"openrouter / BYOK"| OR["BYOK Providers（teacher / admin key）"]
    VOICE --> WAI
```

- TTS 保證路徑為 **server-side**：現行使用 `xai/grok-tts`（經 `AI` binding／AI Gateway，規格見 [`reference/providers.md`](../reference/providers.md) §4），原因為瀏覽器 `speechSynthesis` 依賴作業系統語音且跨平台不一。

非同步面：GitHub Actions 工作流程見 §8（詳見 [`guides/deployment.md`](../guides/deployment.md#cicd)）。

教室社群以 D1 為資料來源。每間教室的 `ClassroomEvents` DO 用 WebSocket Hibernation API 管理連線，保存 session metadata 並將 D1 commit 後的事件推送至該班當下的成員。事件契約見 [API contract](../reference/api-contract.md)。

教室行事曆使用獨立的 `classroom_calendar_events` D1 表。排程可以先關聯議題，`activities` 在老師確認開始時才建立，並承載 participant、transcript 與 report 的關係。D1 batch 檢查教室目前的活動與排程狀態，再一起寫入 live activity、排程關聯與目前活動。REST 契約見 [教室行事曆](../reference/api-contract.md)。

## 2. Monorepo 7-Package DAG 與目錄結構

Epic #498（#523–#528）將後端收斂為 **7-package 嚴格三層 DAG**，`apps/server` 退縮為極薄 composition root，跨層依賴由 `package.json` `exports` 與 Biome（`noImportCycles`、`noRestrictedImports`）強制把關：

```mermaid
flowchart BT
    CONTRACT["packages/contract（Layer 0：API/WS 契約）"]
    LIB["packages/lib（Layer 0：無狀態原語）"]
    GATEWAY["packages/gateway（Layer 1a：AI Gateway）"]
    AGENT["packages/agent（Layer 1b：Pi Runtime）"]
    AUTH["packages/auth（Layer 2：帳號域）"]
    CLASSROOM["packages/classroom（Layer 2：教室域）"]
    DIALOGUE["packages/dialogue（Layer 2：對話域）"]
    SERVER["apps/server（Layer 3：Composition Root）"]
    WEB["apps/web（Deployable SPA + cf config）"]

    LIB --> CONTRACT
    GATEWAY --> LIB
    GATEWAY --> CONTRACT
    AGENT --> GATEWAY
    AGENT --> CONTRACT
    AUTH --> GATEWAY
    AUTH --> LIB
    AUTH --> CONTRACT
    CLASSROOM --> AGENT
    CLASSROOM --> GATEWAY
    CLASSROOM --> LIB
    CLASSROOM --> CONTRACT
    DIALOGUE --> AGENT
    DIALOGUE --> GATEWAY
    DIALOGUE --> LIB
    DIALOGUE --> CONTRACT
    SERVER --> AUTH
    SERVER --> CLASSROOM
    SERVER --> DIALOGUE
    SERVER --> GATEWAY
    SERVER --> LIB
    SERVER --> CONTRACT
    WEB -. "import type RpcApi" .-> SERVER
    WEB --> CONTRACT
```

| 路徑                  | 職責                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `apps/web/`           | 唯一 deployable 全端 Vite + Cloudflare 專案（React SPA + `cloudflare.config.ts`，打包 `apps/server/src/index.ts`）                                                                                                                                                                                                                                                                                                             |
| `apps/server/`        | 超薄 composition root（`index.ts`、`app.ts`、`rpc.ts`、`env.ts`、`routes/dev.ts`、`seed.ts`）、`providers.config.yaml`、`migrations/` 與整合測試（`tests/`）                                                                                                                                                                                                                                                                   |
| `packages/contract/`  | 前後端共享契約（Zod schemas、`ErrorCode`、`Lang`、報告型別、WS 協定與 `parseServerMessage`）                                                                                                                                                                                                                                                                                                                                   |
| `packages/lib/`       | 無狀態原語：`d1.ts`（唯一 D1 介面）、`http.ts`、`session.ts`、`principal.ts`（edge↔DO 身份契約）、`mail.ts`、`messages.ts`、`pagination.ts`、`audit.ts`、`crypto.ts`                                                                                                                                                                                                                                                           |
| `packages/gateway/`   | 去業務化 AI gateway：`endpoint/`（`createEndpoint` 契約與 adapter）、`gateway/`（`gateway-schema`、`config.gen`、`ledger`、`router`、`usage`、`quota-alerts`）、`routing-ledger.ts` DO、`credentials.ts`、`secret-box.ts`、`ai-run.ts`                                                                                                                                                                                         |
| `packages/agent/`     | Pi runtime 執行層（零 Hono、零 Workers types）：`agents/profiles.ts`（`runProfile`）、`agents/structured.ts`（`runStructured`）、`extensions/websearch/`、`clef-prompt.ts`、`faux-replay.ts`                                                                                                                                                                                                                                   |
| `packages/auth/`      | 帳號與權限域：`oauth.ts`、`rate-limiter.ts` DO、`routes/{auth,admin,notifications,teacher-keys,admin-keys}.ts`                                                                                                                                                                                                                                                                                                                 |
| `packages/classroom/` | 教室與報告域：`classroom-events.ts` DO、`report-workflow.ts`（Cloudflare Workflow）＋`report-pipeline.ts`（管線核心）＋`report-launch.ts`＋`report-execution.ts`＋`report-submit.ts`（structured submit tools）、`services/`（`topic-visibility`、`activity-live`、`chat-transcripts`、`topic-translation-jobs`、`topic-translation-sql`、`members`、`settings`）、`prompts/`（`*.md`＋`inputs.ts`）、`profiles.ts`、`routes/` |
| `packages/dialogue/`  | 蘇格拉底對話引擎：`chat.ts`／`solo-chat.ts` DO、`dialogue-core.ts`、`turn-projection.ts`＋`read-model.ts`（對話紀錄 D1 Read Model 投影，#534）、`live-progress.ts`、`conclusion.ts`、`ws/`、`extensions/{socrates,avatar,judgment,conclusion,btw}`、`prompts/`（`*.md`＋`assemble.ts`）、`profiles.ts`、`routes/{solo,voice,lookup}.ts`                                                                                        |
| `.github/`            | `workflows/{ci,deploy,release}.yml`（`ci.yml` 為 reusable workflow，`deploy.yml` 以 `workflow_call` 強制全量驗證）                                                                                                                                                                                                                                                                                                             |
| `docs/`               | SSOT 文件樹與 `changelog.d/` fragments（治理規則見 [`docs/AGENTS.md`](../AGENTS.md)）                                                                                                                                                                                                                                                                                                                                          |

## 3. Worker 組裝與共用原語（`apps/server` + `packages/lib`）

**組裝**：`createApp()`（Hono，`apps/server/src/app.ts`）——bindings = D1、R2（`AVATARS`，bucket `socrates-avatars`：頭像物件儲存，契約 §2.5）、AI、`SEND_EMAIL`、vars/secrets（`apps/server/src/env.ts`）。prompt 與 provider 配置全走 build-time（`packages/dialogue/src/prompts/*.md?raw` 與 `packages/classroom/src/prompts/*.md?raw`、`apps/server/providers.config.yaml` → `packages/gateway/src/gateway/config.gen.ts`）。#161 已把 Clef 題目、web-content 外框、`report_violation` 回覆、lookup／topic-gen 的輸入收進各領域 `prompts/`；報告 transcript 的行首（`renderTranscript`）與 websearch 工具的其他回傳文字仍在程式碼裡；tool 的 description 與參數說明跟著 tool 的程式碼。

**topic 可見性（`packages/classroom/src/services/topic-visibility.ts`）**：topic 的身份是 `(owner_id, classroom_id)` 二維狀態機——`(NULL, NULL)`＝system、`(uid, NULL)`＝personal、`(*, cid)`＝classroom。這份定義只存在一處（`topicScope`），對外兩個消費形狀：列表查詢走 `topicPoolSql`（scope 集合 → SQL fragment ＋ `$named` params）、單列授權走 `topicVisibleTo` ／ `copyableTopic`。四個呼叫點（`GET /topics`、`GET /classrooms/:id/topics`、`POST /topics/:id/copy` 的來源檢查、`topicForActivity`）都消費它，不各自重寫 WHERE；`apps/server/tests/topic-visibility.test.ts` 以 truth table 鎖住狀態機，並斷言 SQL fragment 與 `topicVisibleTo` 選出的集合一致（#382）。

**寄信（`SEND_EMAIL`，`send_email` binding）**：額度提醒信（#146）、密碼重設信（#230）與 email 驗證信（#259）共用，寄件人為 `ALERT_FROM_EMAIL`，模板在 `packages/lib/src/mail.ts`。Cloudflare Email Service 在 sending domain 完成 onboarding 之前，只能寄給帳號內已驗證的收件地址；寄給任意收件人需要 onboard sending domain，且需要 Workers Paid（[Send bindings](https://developers.cloudflare.com/email-service/configuration/send-bindings/)、[Pricing](https://developers.cloudflare.com/email-service/platform/pricing/)，2026-11-21 查證）。production 是否已滿足這兩項，repo 內無紀錄。

**Worker 入口（`apps/server/src/index.ts`）**：`/api/*` → Hono（傳入 `ExecutionContext`，路由可用 `c.executionCtx.waitUntil` 在回應後執行背景工作）；`/agents/*` → `routeAgentRequest(request, env, { onBeforeConnect })`（WebSocket）；其餘 → SPA shell（見下）。

**Edge auth（#533，`apps/server/src/edge-auth.ts`）**：所有 WebSocket 升級在抵達 Durable Object **之前**於 edge 完成驗證——`principalConnectHook` 驗 session/participant cookie、查 D1 grants（chat：`chatThreadPermits`＋`participantOf` 得出 `maySubmit`；solo：`soloThreadOwned`），成功後把 `Principal`（`packages/lib/src/principal.ts` 的 tagged union：`member`／`guest`）以 `x-socrates-principal` header 注入（client-supplied 同名 header 先剝除，偽造無效），再交給 `routeAgentRequest`。agents SDK 會把每個 DO binding 都暴露成 `/agents/<class>/<name>` 路由，因此 hook 對 Chat/SoloChat 以外的所有 class 一律 404——除了 edge 沒有其他路徑能抵達 DO，header 才可信；非 upgrade 的 `/agents/*` 請求另經 strip hook 剝除 client-supplied principal header。拒絕一律 accept-then-close：未授權 1008 `unauthorized`、驗證基礎設施故障 1011 `verification unavailable`；1008 與 DO 時代完全相同，1011 則涵蓋過去的升級時 HTTP 500（現改為 101＋close 1011，同樣可重試）與連線中故障的 1011 close。ClassroomEvents 的升級不走 `/agents/*`：由 Hono 路由（`/api/classrooms/:id/events`）驗 session＋membership＋email-verified 後注入 principal 轉發。DO 只做純綁定（`principal.grantedFor === ctx.id.name`），零 `SESSION_COOKIE`/`lookupSession` 依賴。

**會話撤銷（`apps/server/src/revocation.ts`）**：撤銷是 push-based——`revokeUserSessions(env, userId)` 扇出至 `Chat.disconnectMember`／`SoloChat.disconnectMember`／`ClassroomEvents.disconnectUser`，當場 teardown 該使用者所有活著的 socket（含 hibernation 中的，經 `connectionsOf` port 取得全連線；lookup 是 edge grant 述語的超集，teacher observer／guest-kind participant／已結束活動都在內）。所有生產端撤銷點都接了 push：帳號層級（改密碼/重設、email 解綁、signup takeover、admin 停用）經 `revokeUserSessions` port，solo thread 刪除由路由直接推送 `SoloChat.disconnectMember`；直接寫 D1 繞過路由的撤銷不會推送（見 §10）。

**SPA shell bootstrap（#720，`apps/server/src/bootstrap-shell.ts`）**：HTML 導航一律過 Worker（`runWorkerFirst: ["/*", "!/assets/*", "!/sounds/*", "!/story/*", "!/@vite/*", "!/@react-refresh", "!/@id/*", "!/@fs/*"]`——hashed assets 與大型公開資產直達 static assets，免費不計費；`/@vite/*`、`/@react-refresh`、`/@id/*`、`/@fs/*` 為 Vite dev protocol 路徑，不得進 Worker，否則 dev server 的 JS 模組請求會被 `serveSpaShell` 回 HTML 殼而白畫面（#733）；`ASSETS` binding 必須在 `cloudflare.config.ts` 的 `env` 宣告，web 測試釘住接線）。已登入且 email 已驗證的請求（`lookupSession` ＋ #437 gate 語意）在讀取靜態殼的同時並行 D1 讀 `users.preferences` → `sanitizePreferences` canonicalize，經 `HTMLRewriter` 以 `script#theme-bootstrap` marker selector 把 `window.__PREFS__` 注在 theme inline script 之前（first paint 即正確主題）；payload 形狀由 `@socrates/contract` 的 `BootstrapPayload` 單一宣告（server 構造、`bootstrapPreferences.ts` 消費同型別；inline script 的重複是 pre-bundle 的內在約束，以「執行真 script」的 web 測試釘住）。`users.preferences` 的 D1 read 改經 per-isolate 的 short-TTL 快取（`@socrates/lib/ttl-cache`，10s TTL、上限 10k entries）攤銷，登入使用者沿用原本的 D1 查詢讀取 `preferences_updated_at`。快取版本與該欄位一致時，重複導航省去偏好查詢。透過 API 儲存新偏好後，下一次導航會讀取新版本，讓 first paint 和導覽設定保持一致；注入前以 `theme-bootstrap` marker regex 驗證真殼，marker 消失時 `console.warn` 一行（Workers observability 可見）並回原始殼，注入無聲 no-op 不再存在（CI 另以 `apps/web/dev/check-built-shell.ts` 對真 built shell 煙霧測試 marker 存在與注入可落地，接在 web job 的 `cf build` 後）。JSON 經 `<`/`>`/`&` 與全非 ASCII escape（`termHistory` 含使用者輸入，防 `</script>` 脫逸，且保住 `<meta charset>` prescan window）。隔離由 transport 保證（每請求注入、`private, no-store`、payload 只可能來自請求者自己的 session）；query 消費層（`preferencesQueryOptions`）另以 userId gate，且 payload 消費一次即刪（同分頁 re-login 不會重用舊 snapshot，改走 API）。inline theme script 與 theme store 不比 userId——它們讀的是「本文件載入時請求者本人」的 payload，優先序統一為帳號主題 > 瀏覽器暫存 > system。含點的路徑（根層檔案）直通 assets——注入靜默退回 client-side fetch，屬可接受的降級。未登入、session stale/disabled/unverified、或 bootstrap 任一環節失敗 → 回原始殼，SPA 退回 client-side fetch；HEAD/304 不改寫直接回傳；殼取得失敗（僅此一環逃出 fallback）→ HTML 重試頁 503（依 `Accept-Language` 切換 zh-Hant/en/es，帶 `Vary: Accept-Language`；pre-SPA 階段無法走 web i18n dictionary，屬已知豁免）；已登入的注入響應帶 `Cache-Control: private, no-store`。

**Db 介面（`packages/lib/src/d1.ts`）**：

```ts
export interface Db {
  one<T>(sql: string, params?: Record<string, unknown>): Promise<T | null>;
  all<T>(sql: string, params?: Record<string, unknown>): Promise<T[]>;
  run(sql: string, params?: Record<string, unknown>): Promise<void>;
  batch(sqls: Array<[string, Record<string, unknown>?]>): Promise<void>; // 取代 tx()
}
```

- SQL 字串與 `$named` 參數原樣保留（D1 就是 SQLite）；所有呼叫點加 `await`（Hono handler 本來就是 async）
- 現 12 處 `tx(db, () => {…})` 是「先讀後寫」的小交易 → 改寫成「先讀、`batch([INSERT,INSERT,UPDATE])` 原子寫」。讀寫之間無外部依賴，語意等價；若未來需要真互動式交易，再評估 DO SQLite
- `_migrations` 表退役 → `cf d1 migrations apply <DB_ID> --dir apps/server/migrations`（CI 執行）

**CORS**：同源部署，production 無 middleware（v3 的 CORS_ORIGINS 已退役）。

## 4. Durable Objects

五個 DO 與一個 Workflow（由 `apps/server/src/index.ts` 統一 re-export），各自歸屬對應領域套件：`Chat`／`SoloChat`（`packages/dialogue`）、`ClassroomEvents`（`packages/classroom`）、`RateLimiter`（`packages/auth`）、`RoutingLedger`（`packages/gateway`）；報告生成由 `ReportWorkflow`（`packages/classroom`，Cloudflare Workflows）執行，不再是一個 DO。

### Chat & SoloChat（`packages/dialogue/src/chat.ts`、`solo-chat.ts`）——thread 級

一個對話執行緒一個 instance（`/agents/chat/:name`、`/agents/solo-chat/:name`）。內部組成：

- `PiHarness`＋`Lifecycle`：pi-durable 的宿主（transcript／admission／retry／crash recovery 全在 pi，見 [`pi-durable.md`](./pi-durable.md)）
- `registry`（per-object field，官方要求）：裝對話 extensions（`socrates`／`avatar`／`judgment`／`websearch`／`conclusion`／`btw`）——均吃極窄 injected ports，零 `Env`/D1 耦合
- `models`（由 `@socrates/gateway` `createEndpoint` 提供）：group model 與 fallback members 綁在 model object 上（symbol 機制，[`pi-durable.md`](./pi-durable.md#fallback-members)）
- `packages/dialogue/src/ws/sockets.ts`：transport glue——`watch`(view+chord ops)／`submit`(whenBusy: reject)／`entries`；`onStart` reattach
- `packages/dialogue/src/turn-projection.ts`：以 pi entry log 為 outbox 的 D1 Read Model 投影（`chat_turn_events`＋`chat_projection_checkpoints`，#534；機制見 [`pi-durable.md`](./pi-durable.md#跨-do-投影534)）。每次 submit 受理與 run settlement 都 schedule drain；panel／report 讀取遇到 checkpoint 缺失時以 `projectAll()` 冪等 backfill

no queue：busy 時第二發被拒（`ConversationBusy` → error frame），不排隊（#110 設計決定）。

### ReportWorkflow（`packages/classroom/src/report-workflow.ts`）——activity 級

`finish` 觸發，Cloudflare Workflows 執行（per-student／per-stage checkpoint；#531）：

`finish` 依活動建立時儲存的 `activities.report_axes` 選擇 report profile。`teacher` 把活動題目的軸交給 `startReport`，並以題目的軸數為上限。`ai` 與未記錄模式的舊活動走 `class-report`，由模型定軸。roster 為空時直接儲存 ready report，跳過模型呼叫。

```mermaid
flowchart LR
    START["startReport（report-launch.ts）"] --> PEND["beginReportRun：D1 單一原子語句 upsert pending + run_episode+1"]
    PEND --> WF["REPORT_WORKFLOW.create（id = activityId-episode）"]
    WF --> TRANS["transcripts step（編號 + 假名冪等）"]
    TRANS --> SR["student-report 判斷 steps（batch 內平行）"]
    SR --> SI["student-indicators steps"]
    SI --> SE["student-engagement steps"]
    SE --> CR["class-report / class-report-axes step"]
    CR --> PERSIST["persist step：D1 CAS（pending/generating + run_episode）"]
    CR -.class report 非 timeout 失敗.-> PARTIAL["persist partial（terminal）"]
    PEND -.generation step 失敗或逾時.-> FAILED["mark-failed step（D1 CAS）"]
```

- **per-student 三階段**：`studentReport`（格式／內容驗證最多呼叫 2 次；語言＝老師的 `users.lang`；引用 turns MUST 為學生說過的行號，否則重試）→ `studentIndicators`（六項思辨力指標，#255；另查 level 0 不附 turns、1–3 至少附一個；格式／內容驗證耗盡則該生 `indicators = null`）→ `studentEngagement`（認真度三維度，#267；共用同套行號查核與重試；格式／內容驗證耗盡則該生 `engagement = null`）
- **`classReport`**：立場軸／落點／分群（落點由模型給 `side`＋`strength`，server 換算 `end`/`at`：`left→low`、`right→high`，`at = 50 ∓ 10 × strength`，`middle = 50`）；`startReport` 帶 `axes`（`{ count: 1–3, teacher }`）時改用 `class-report-axes`，老師軸在前並由 server 填入名稱與兩端、模型補軸在後（總數 ≤ `count`），任何名單不符全班各一次皆視同格式錯誤（見 [`reference/api-contract.md`](../reference/api-contract.md)）
- **persist**：寫入 D1 `reports`（`teacher_report = classReport`、`student_reports = analysis + indicators + engagement + violations-from-transcript`）；所有非 null JSON 欄位（`reports.teacher_report`／`student_reports`、`admin_actions.before_json`／`after_json`）以 versioned `{ "v": 1, "data": <payload> }` envelope 儲存（#637）：寫入經 `packages/contract/src/stored.ts` 的 `Stored*Codec` 驗證並封裝最新版，讀取按版本 upcast、未知版本 fail-loud（報告欄位讀取失敗以 #638 status union 的 `corrupted_report` 呈現），migration 035 冪等回填既有裸 JSON 列，legacy 學生報告條目同時 upcast 至嚴格 v1 形狀（`participantName` 回落 pseudonym、缺判斷為 `null`、缺 `positions` 為 `[]`）

模型呼叫經 `@socrates/agent` 的 `runStructured`（`packages/classroom/src/report-pipeline.ts`）：單次 pi-ai structured call＋submit tool 宣告（`constrainedSampling: json_schema, strict: "prefer"`）＋Zod 驗證，不再啟動 `PiHarness`／`MemoryStorage`、沒有 `report-submit-*` extensions——routing／ledger／BYOK 仍全走 `createEndpoint` 單一出口。落點不重算（`classReport` 為準）、違規切片與 transcript 讀 D1 Read Model（`chat_turn_events`，`services/chat-transcripts.ts`；讀取前先冪等 drain `Chat.projectAll()` 把未投影的對話寫進 read model，#534）。

**Batch 生命週期與安全診斷**：同一 judgment batch 內任一呼叫拋出例外時，`judgeBatch` 會透過共用 `AbortSignal` 取消其他學生的模型呼叫。每位學生、每個 judgment stage 使用獨立 step（例如 `analyses:<participantId>`），並行數仍受 batch size 限制。Generation steps 的 native retry limit 為 0，避免一位學生失敗就重新呼叫其他已完成學生的模型。已完成的 step 在同一 instance replay 時讀取 checkpoint；provider 完成到 checkpoint commit 之間仍有 crash window，沒有 provider idempotency 支援就不能保證 exactly-once billing。教師手動重跑建立新 episode，不跨 episode 重用 checkpoint。

`runStructured` 透過 endpoint 的 owned stream 等待 gateway completion；收到 abort 後仍消費 buffered events，並在 `finally` join gateway finalization。Gateway 的 settlement promise 涵蓋其 stream iteration、ledger settlement、timer／listener 清理；SDK 的 `stream.result()` 只表示 terminal message，MUST NOT 當作 gateway finalization acknowledgment。SDK／provider 內部未暴露的背景工作不在此 acknowledgment 的保證範圍。Silence guard 啟動的 in-flight ledger settlement 也 MUST 被 join，不因 verdict 已決定就提早回傳。

Report pipeline 的 failure log 僅包含 `stage`、`callAttempt`、`elapsedMs` 與 allowlisted `code`；`callAttempt` 計算該次 step callback 內的模型呼叫次數，不等同 Workflow step attempt。Step 前置檢查、callback failure 與 native timeout 共用同一個診斷邊界，提供 stage、Workflow attempt、elapsed time 與安全 code；尚未執行 callback 的 native failure 以 attempt 1、elapsed 0 記錄。正常的 `report_run_superseded` 使用 cancellation log。Caller 使用共用 execution signal 時，typed timeout 仍記錄該次 `callAttempt`；一般 batch cancellation 不記為另一筆模型失敗。Provider error message 與學生文字不會放入 structured failure reason 或這些 log。

#### Report timeout policy

`apps/server/providers.config.yaml` 的 `report` 區塊定義 generation、cleanup 與 finalization 預算（#671）：

| Setting             | 預設       | 行為                                                                                                                                                                                                                                                                                                                                       |
| ------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `callTimeoutMs`     | 600000 ms  | 每次 `runStructured` 的 hard cap，涵蓋 gateway routing 與 streaming；持續輸出不重設 timer。到期透過 caller `AbortSignal` 取消請求（預設與 `STREAM_PROVIDER_STALL_MS` 同為 600s；全程無首 token 時 caller timeout 通常略早於 stall guard 觸發，caller abort 後 gateway MUST disarm stall timer，避免將 caller 取消誤記為 provider stall）。 |
| `runTimeoutMs`      | 1800000 ms | 啟動時轉成 absolute generation `deadlineAt` 放入 Workflow params；新 generation step／模型呼叫只取得剩餘預算，replay 不重設期限。                                                                                                                                                                                                          |
| `stepTimeoutMs`     | 900000 ms  | 每個 generation step 的工作預算，涵蓋學生判斷的格式驗證重試；剩餘 run 預算較短時提早取消。                                                                                                                                                                                                                                                 |
| `cleanupGraceMs`    | 30000 ms   | Run-local cancellation 後等待已登記工作清理的上限。Native generation step timeout 為 `stepTimeoutMs + 2 × cleanupGraceMs`（目前 960000 ms）：工作之後保留一次 cleanup grace，再保留一次 orchestration margin。                                                                                                                             |
| `finalizeTimeoutMs` | 60000 ms   | 非付費 D1／DO 步驟（前置 `verify-current`／`mark-generating`／`load-context`／`transcripts`／`pseudonyms` 與收尾 `persist`／`mark-failed`）每次 attempt 的 native timeout；沿用既有有限 attempts／backoff，MUST NOT 發出模型呼叫。前置步驟仍檢查 generation deadline，收尾步驟不受 generation deadline 阻擋。                              |

Schema 驗證 `callTimeoutMs ≤ stepTimeoutMs ≤ runTimeoutMs`；實際呼叫仍使用各層剩餘預算的最小值。這個 ordering 不負責區分 silence timeout 與 caller cancellation：gateway 另以 typed completion outcome 保留 `provider_stall`，即使 call cap 較長，也不會把 silence timeout 當作格式錯誤再呼叫模型。

`ReportExecution` 以 `active → cancelling → settled` 管理模型工作。進入 `cancelling` 即拒絕新呼叫；正常清理完成回傳 `drained`，grace 用盡則回傳 `cleanup_timeout`，保留「清理未確認」的語義並記錄 `report_cleanup_timeout`，MUST NOT 宣稱所有背景工作已停止。Pending work 只在實際 operation settlement 後移除；cleanup deadline 不會刪除仍未完成的登記。Call、step、run 與 provider-stall timeout 均為 terminal，不會自動再次付費。Provider stream error／非 caller abort／缺少 terminal answer 也不自動再次呼叫；只有 response 格式／內容驗證失敗可做有限次內部重試：`studentAttempts` 與 `classAttempts` 分別控制學生判斷與 class-report 的最大呼叫次數，目前皆為 2。`class-report` 與 `class-report-axes` 共用此 policy，涵蓋 JSON／schema failure 與 planned axis roster mismatch；重試仍受同一 generation step／run 的剩餘預算限制，耗盡則沿用原本的 null／partial 行為。

Generation deadline MUST NOT 阻擋已完成結果的保存。`persist` 與 `mark-failed` 使用獨立 finalization steps，D1 `run_episode` CAS 讓重試安全，重試不重新執行已完成模型 steps。30 分鐘不是含清理、checkpoint commit、D1 finalization 在內的整體 wall-clock SLA。Class-report 的非 timeout failure 仍可產生 `partial`；generation timeout 或 cleanup 未確認則為 `failed`。

600／900／1800 秒及新增的 cleanup／finalization 預算都是初始產品設定，尚未以真實慢模型證明最大班級的完成率。[Cloudflare step retry 設定](https://developers.cloudflare.com/workflows/build/sleeping-and-retrying/)與 [granular／idempotent steps](https://developers.cloudflare.com/workflows/build/rules-of-workflows/)是 orchestration 依據；absolute deadline propagation 參照 [gRPC deadlines](https://grpc.io/docs/guides/deadlines/)。取消請求可停止本機繼續消費 stream，但不承諾 provider 在斷線瞬間停止計費。

**Run 生命週期**：run_episode 只住在 D1（`beginReportRun` 一條原子 `INSERT ... ON CONFLICT DO UPDATE ... RETURNING`），Workflow instance id 為 `<activityId>-<episode>`；啟動新 episode 時 `startReport` 會 best-effort terminate 前一個 episode 的 instance，且每個付費 generation step 開始前皆重查 `run_episode`，避免被取代的舊 run 繼續發起模型呼叫。完成／失敗寫入皆帶 `(status IN ('pending', 'generating'), run_episode)` CAS，過期 episode 的寫入被 D1 拒絕時，`persist`／`mark-failed` 以 `report_run_superseded` 結束而非靜默成功。`ready` 為 terminal，`startReport` 對 ready 回 `ready` 短路；instance 被取消（terminate）時列停在 pending 或 generating，再次 `finish` 即以新 episode 重驅動。缺少 `deadlineAt` 的舊 params 以 Workflow event timestamp 加 run 預算作為 fallback，不從 replay 當下重新計時。

### RateLimiter（`packages/auth/src/rate-limiter.ts`）——限流 key 級

單一 DO 承載三種模式，皆只存 DO 記憶體、不落 storage（DO 只在 idle 時 evict，而 idle 期間窗口本來就會過期，同時避免 IP 或 email 持久化）；DO 不可用時 caller MUST fail-open（放行 + `console.warn`）——限流是保護性上限而非硬安全邊界（同 #196 RoutingLedger 的取捨）：

- **per-IP 模式（#157）**：`idFromName("<scope>:<ip>")` 一 key 一個 instance，單一 actor 序列化 60 秒 sliding window；`packages/lib/src/http.ts` 的 `enforceIpLimit` 每次請求一次 RPC `allow(limit, windowMs)`（同 region 個位數 ms）。
- **per-identifier 模式（#393）**：`key = sha256Hex(lowercase(email))`、`shard = key.slice(0, 2)`，走 `idFromName("<scope>:<shard>")` 固定 256 shard/scope（DO 名不含 PII，且任意隨機 email 灑量不會無上限新增 DO instance）。DO 內以 `Map` 保存 per-key sliding window（超過 1024 entries 時先清除過期項，仍超限則依 LRU 驅逐最舊 key），提供 `check`/`record`/`allowKey`/`clear` RPC：`POST /auth/login` 在 DB lookup 與 PBKDF2 之前 `check`（`login-fail`，10 次/15 分鐘，存在與不存在的 email 同門檻防列舉，超限 `429 rate_limited` 不附 `Retry-After`），失敗 `record`、登入成功與 `POST /auth/password/reset` 成功 `clear`（作為 DoS 逃生口）；`POST /auth/password/forgot` 採原子 `allowKey`（`password-forgot-email`，5 分鐘 1 封，超限靜默回 204）。OAuth 路徑不共用此 bucket。
- **per-user 模式（#721）**：與 per-identifier 同一分片機制（`identifierTarget`），identifier 為 userId——`packages/lib/src/http.ts` 的 `enforceUserLimit` middleware 供 authed 寫入端點使用（鍵可歸責到帳號，IP 維度在校園 NAT 場景只會誤傷）；`preferences-update`（15/min）已採用，其餘 authed 寫入端點逐步遷移。未登入／無法歸責的端點（login、register、password-reset 等）維持 per-IP。

### RoutingLedger（`packages/gateway/src/routing-ledger.ts`）——credential 級

以 credential 為 shard key（`teacher:<id>` 一個老師一個 instance、platform pool 一個固定 instance），把 teacher 鏈與平台鏈的 in-flight／cooldown 從 isolate 內存搬到單點記帳（#196）：同一老師的 Chat DOs＋ReportWorkflow steps 散在多個 isolate 時，限額仍是 vendor 真正看到的那一份（先前 per-isolate 各自放行，overshoot ×isolate 數）。

- **協定**：`Router` 保留 env 相依判斷（`AI` binding、`baseUrlEnv`、`canServe`、build-time config），排序後的 candidate 清單一次 RPC 交給 DO——`reserve(candidates)` 原子 check-and-increment 回傳選中者＋lease；`admit(candidates)` 是 `chain()`／`budget()` 用的唯讀版本；跑完 `settle(lease, verdict)` 釋放並記成敗（verdict 為 `ok` 或分類後的 failure class，#473；cooldown 住 DO 內），`ConversationBusy` 走 `release(lease)`（不記失敗）。候選跨 shard 時依 priority 順序逐段 RPC：teacher 鏈吃滿才落到平台鏈。
- **lease**：reserve 帶 10 分鐘 lease（`report.alarmTimeoutMs` 5 分鐘的兩倍，目前與 report call cap 同級；其他流量的持續輸出不受此 call cap 限制）；DO alarm sweeper 收割過期未釋放的 slot，caller 崩潰不會永久吃掉額度。lease 生命週期在 DO 內是顯式狀態機（`active`＋`swept` tombstone）：`release`／`settle` 立即刪除 entry（DO 呼叫序列化，第二次 settle 找不到 lease 即第一次勝出的冪等保證，正常結案的 lease 不留記憶體痕跡）；只有 sweep 留下一個有界 tombstone——**sweep 後的遲到 verdict 仍計入 cooldown 計數**（`recordVerdict` 只落帳不復活 slot），tombstone 被第一個遲到 verdict 消耗、按齡 purge、並有硬上限（`LEDGER_TOMBSTONE_CAP`）防止高流量撐大 DO 狀態——長時間 run 的失敗不再漏出熔斷（#590）。
- **結算保底**：`Router` 對每次 ledger RPC 加 5 秒 deadline（`LEDGER_SETTLE_DEADLINE_MS`，deadline 計時器於 `finally` 清除）——DO hang（不丢錯）時 settle 回報「結果未知」（`settle` 回 `false`），terminal stream event 不被無限 await 卡住，交由 lease TTL sweep＋遲到 verdict 兜底。`groupStream` 另有 **provider stall guard**（預設＝lease TTL 600s，可設 `streamProviderStallMs`，每收到一個 event 重新計時）：涵蓋 provider 靜默——thinking 模型的慢 TTFT 是其常態合法案例，故用 lease 同級的長窗而非激進短窗（先前 60s 均一窗會誤殺 65s 才出首 token 的模型）；觸發時 settle `general`（stall 無錯誤面可分類，#473）並 abort provider 請求，consumer 的 pending `next()` 得以解開而非永久懸掛。**消費者放棄**不用 pull 訊號偵測——pi 的 `forwardStream` pump 會積極抽乾 groupStream（已查證 pi-ai 1.5.0），pull 洶退在 gateway 層不可見；可觀察的放棄通道是 caller 的 `AbortSignal`（併入同一 abort source，跟著請求傳到 provider）與 provider 靜默本身。guard 計時器於每個 event 或 finally 時 `clearTimeout`。verdict 單調：先到者勝，後到的反向 verdict 僅作歸因（落帳不復活 slot）。
- **fail-open**：DO 不可用（binding 缺失或 RPC 失敗）時照常路由、不計帳、log 一次——限額是保護性上限不是安全邊界，可用性優先；此時 `budget()` 回 0，report pipeline 退化為固定 8 併發的 batch。
- **狀態在記憶體**：計數與 lease 不落地，instance 重啟等同歸零（限額變鬆、不會卡死）；cooldown 例外——每次 settle write-through 一份 snapshot（`cooldown:` prefix、hydrate-once、24h read-time prune），重啟後接續 rest 期（#473，機制細節見 [`reference/providers.md`](../reference/providers.md)）。
- **binding**：`RoutingLedger`（`cloudflare.config.ts` 的 export＋sqlite storage；`wrangler.vitest.jsonc` 同步，測試直接打真 DO）。選 DO 而非 KV／D1：記帳要的是單點序列化（check-and-increment）與 alarm，兩者都是 DO 的原生能力，KV 最終一致、D1 每次寫入都是一次 round-trip 且無 alarm 可依附

## 5. Gateway

provider 政策層位於 `packages/gateway/src/`，對外單一出口為 `endpoint/`（`createEndpoint` 契約與 adapter，詳見 [`reference/providers.md`](../reference/providers.md#9-createendpoint-契約)）。**單一配置點**：`apps/server/providers.config.yaml`（build-time 編譯成 Zod 驗證的 `packages/gateway/src/gateway/config.gen.ts`）。

| 檔案                                           | 職責                                                                                                                                                                                                                                                                                                              |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `endpoint/contract.ts` & `endpoint/adapter.ts` | `createEndpoint` 單一出口：同步 `groupOf(teacherId, trafficClass)`、`capacityOf`、`oneShot`、`faux`，內化三層 chain、per-attempt API key 注入與 keyed usage 歸因                                                                                                                                                  |
| `gateway/gateway-schema.ts`                    | YAML 的 Zod schema：provider 實例（endpoint+model）×credential 分離；classifiers；availability（priority/maxConcurrency）；trafficClasses                                                                                                                                                                         |
| `gateway/config.gen.ts`                        | `apps/server/scripts/gen-config.mjs` 產出（Workers 無檔案系統）                                                                                                                                                                                                                                                   |
| `gateway/ledger.ts`                            | `(provider, model, credential)` 記帳＋cooldown 的狀態機（pi 無結構化錯誤狀態→由 `errorMessage` 分類 failure class，rate_limit／quota／credit／general 分級 rest、`Retry-After` 於上限內照用、ok 重置、過期自然回無 probe；進出規則集中於純函數 `transitionCooldown`，#473）；instances 由 `RoutingLedger` DO 持有 |
| `gateway/router.ts`                            | traffic class 鏈走訪（priority 排序＋teacher/admin 成員前置）→ candidate；交由 DO 做 `reserve`/`admit`（限額與 cooldown 過濾），依 credential 選 shard，DO 不可用或 RPC 超時時 fail-open 為 `routed-untracked`（`RouteDecision` 判別，不再是 `lease: null` nullability）                                          |

**請求層 vs 決策層**：fallback members 的試錯、retry 退避由 pi 原生（`streamWithFallback`／`settings.retry`）；gateway 只決定「誰該拿到哪組 members、誰的錢、記誰的帳」。調查過 LiteLLM Router／pi-router／pi-fallback-provider（#98 留言，2026-11-06）——結論：不引入，pi 原生＋三個小件已涵蓋。

**credential** 以 `platform`（env）或 `teacher:{user_id}`（D1 `teacher_keys`，每個 provider 一把 key，AES-GCM）識別。單人對話以 DO name 中的 thread 擁有者為 credential owner。教室對話以 activity 所屬 classroom 的教師為 credential owner。Model members、credential lookup 與 usage ledger 都使用同一個帳戶。帳戶的 model members 優先，沒有可用的帳戶 model member 時使用 ZDR platform chain。

**traffic class**：interactive（對話/lookup）／judgment（分類）／batch（報告/生成）——agent profile 只寫角色，model 全由這裡解析（#113）。

**ZDR 規則**：provider 的准入（0-day retention）由 `providers.config.yaml` 的 providers 節把關——加 provider 前讀 [`reference/providers.md`](../reference/providers.md)。判斷模型（Clef）走 Workers AI binding（ZDR 官方明文）。

## 6. 資料層

- **開活動的 transaction**：Worker 先確認題目權限與設軸 policy，再以同一個 D1 batch 寫入所有必要的變更。D1 回傳成功後才發送 classroom 事件。活動 API 的題目 snapshot 規則見 [`reference/api-contract.md`](../reference/api-contract.md) §4.1。
- **D1 schema**：users／classrooms／topics／activities／members／activity_participants／activity_invites／reports／pseudonyms／teacher_keys／user_identities／教室社群／settings（`migrations/`）。014 教室社群新增 `classroom_announcements`、`classroom_posts`、`classroom_content_requests` 與 `classroom_invites`；015（`015_topic_axes.sql`）為 `topics` 新增 `axes` 欄位並 backfill 系統題與 `copied_from` 複本（#159）；016（`016_settings.sql`）新增 `settings` key-value 表（deploy 後管理員可調整的執行期設定，未設定時 fallback 至 `providers.config.yaml`）與 `activities.report_axes`（開活動當下快照鎖定之設軸模式 `teacher`／`ai`，既有活動為 `NULL`）；018（`018_engagement_visibility.sql`）為 `activities` 新增 `engagement_to_class`／`engagement_to_student`（老師的認真度可見性勾選，預設 0，#267）。020（`020_topic_lifecycle.sql`）為 `topics` 新增 `deleted_at`（soft delete，#383）、把 `topics.axes` 正規化為固定 key 順序、合併既有重複題（含 `activities.topic_id` 與 `topics.copied_from` 重指），最後建 partial unique index `topics_classroom_content`／`topics_personal_content`（各池 `deleted_at IS NULL` 的 `(…, title, statement, axes)` 唯一）。032（`032_chat_turn_read_model.sql`）新增對話紀錄 Read Model：`chat_turn_events`（versioned turn events：turn／role／text／emotion／violation，一 entry 一 row、PK 冖等）與 `chat_projection_checkpoints`（watermark，與 events 同 batch 原子推進），並退役 `activity_live_progress`（含 #635 剛加入的 `tone` 欄——tone 改由 `chat_turn_events` 的 emotion rows 推導）；`activities.live_projection_legacy` 轉義為「早於 Read Model 上線」界線標記，投影機制見 [`pi-durable.md`](./pi-durable.md#跨-do-投影534)；033（`033_chat_turn_conclusion_events.sql`）擴充 `chat_turn_events.kind` 的 CHECK，新增 `conclusion_proposed`、`concluded`（SQLite 無法直接改 CHECK，故重建這張沒有被其他表引用的葉子表，既有列原樣複製，#666）；040（`040_chat_projection_version.sql`）為 `chat_projection_checkpoints` 新增 `projector_version`（既有列為 1），版本過舊的 checkpoint 由下次 drain 從頭重掃（#704）
- **對話資料所有權**：pi entry log（DO SQLite）是對話內容的唯一真相；`chat_turn_events` 是其 CQRS 唯讀投影（含對話結束與提議的生命週期事件，由 `TurnProjection` 單一 writer 寫入，讀端——老師面板、test-mode slots、報告輸入——一律走 D1，零跨 DO RPC 掃描）。跨域讀取以 D1 schema 為邊界：dialogue 擁有寫入路徑（`read-model.ts`），classroom 擁有查詢（`services/chat-transcripts.ts`、`services/activity-live.ts`），雙方不互相 import
- **teacher_keys**：`teacher_keys(user_id, provider_id)` 一對一（AES-GCM，金鑰為 Worker secret `BYOK_ENC_KEY`），`sort_order` 為 gateway 的 provider 鏈序（#82）
- **DO SQLite**：只有 pi 自己的 `pi_*` 表，應用程式不讀寫——agent 狀態與產品資料分離（D2）
- **保留政策**：AI Gateway log/cache 關閉；Worker 觀測 log 不含 prompt 內容（judgment sink 只記 type/source）

### 題目翻譯

Migration `031_topic_translation.sql` 為 `topics` 新增 `source_lang`、`axes_source_lang`，沿用原文與 #383 的 partial unique indexes。`topic_translations` 以 `(topic_id, lang)` 儲存完成的文字與軸譯文。`topic_translation_jobs` 記錄來源語言辨識及各語言翻譯的狀態，與新題在同一 D1 `batch()` 提交。

Worker 的 Cron Trigger 每分鐘處理一小批到期工作。D1 conditional update 取得有期限的 lease，寫入結果時依 token 確認工作仍由該次執行持有。暫時失敗經 backoff 重試。`packages/classroom` 的 `topic-translate` profile 使用 `runProfile` 與既有 [`createEndpoint` 契約](../reference/providers.md#9-createendpoint-契約)，依題目作者選擇 chain。無作者的系統題使用既有 admin BYOK 與 platform 路徑。管理端點將舊題排入同一流程。 [Cloudflare Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/)

Classroom 讀取題目時，僅對這次回傳且缺譯文的題目補排工作。若來源語言未知，先辨識再翻譯。HTTP request 透過 [`waitUntil`](https://developers.cloudflare.com/workers/runtime-apis/context/#waituntil) 優先認領至多四筆指定語言或來源辨識工作，讓使用者先看到原文。HTTP 工作使用 35 秒 lease，逾時後由下一次讀取或 Cron Trigger 接手。排程工作沿用 16 分鐘 lease。兩者共用 D1 工作與 token 檢查，避免同時重複翻譯。連續三次失敗後，下一次自動重排須等一小時再讀取，管理員仍可提前重試。

`apps/server` 以 port 注入 Dialogue，Socrates 在組裝 prompt 時依學生語言取得 `title` 與 `statement`。報告的題名跟隨檢視者語言。報告內文維持產生時的內容，立場軸使用 canonical 資料以維持位置對應。

## 7. 型別共享（`packages/contract` + Hono RPC）

```mermaid
flowchart LR
    API["apps/server/src/app.ts（createApi）"] --> RPC["apps/server/src/rpc.ts（export type RpcApi）"]
    RPC -. "build:types -> dist/types" .-> WEB["apps/web/src/api（hc&lt;RpcApi&gt;）"]
    CONTRACT["packages/contract（Zod + WS 型別）"] --> API
    CONTRACT --> WEB
```

- 契約形狀（Zod schema、`ErrorCode`、`Lang`、報告分析、WS 訊息型別）在 `packages/contract`——server 與 web 共享的可編譯真相
- mock 模式：`LLM_PROVIDER=mock`（server 端 faux provider）；web 端的手寫 mock 已隨 v3 退役

## 8. CI/CD（.github/workflows）

`ci.yml` 為 reusable workflow（`workflow_call`，inputs: `force` / `ref`），拆成並行 jobs（`detect` / `static` / `packages-unit` / `web` / `server-integration` / `ci-ok`）；`deploy.yml` 在部署前以 `uses: ./.github/workflows/ci.yml` 且 `force: true`（`TURBO_FORCE=true` 全量重跑，絕不吃 CI 快取）執行同一套驗證，部署 job 則只安裝、`cf build`、D1 migrations 與 `cf deploy --prebuilt`。

```yaml
# ci.yml（PR / push main / deploy.yml workflow_call 共用）：並行閘門
# static: pnpm lint（biome 含 noImportCycles）→ yamllint（鎖 yamllint==1.38.0、pip cache）→ gen-config 漂移 → changelog:check → docs:check → turbo typecheck
# packages-unit: turbo test:unit（7 包純 Node Vitest，不啟動 workerd）
# web: turbo build:types --filter=@socrates/server → apps/web vitest → cf build（prod + dev）→ built-shell smoke check（check-built-shell.ts，prod 後）→ check-secret-drift → cf deploy --dry-run
# server-integration: vitest --shard=N/3（workerd + 本地 D1 + 真 DO），僅 PR 且全數變更為 apps/web/docs/README 時跳過

# ci.yml（PR + push main）：驗證 production 與 dev 兩套 mode 的 secret-drift + dry-run（免 secrets）
- run: pnpm exec cf deploy --prebuilt --mode production --dry-run
- run: pnpm exec cf build --mode dev && pnpm exec cf deploy --prebuilt --mode dev --dry-run

# deploy.yml（push main → dev；push tag v* 或 release.yml workflow_call → production）
# verify: workflow_call ci.yml（force: true → TURBO_FORCE=true，全量重跑不吃 cache）
- run: pnpm exec cf build --mode "$DEPLOY_MODE"
- run: D1 migrations（由建置產物 worker.config.json 取出對應 mode 的 DB.id）
- run: pnpm exec cf deploy --prebuilt --mode <dev|production> --secrets-file <file> --tag <version>

# release.yml（Release PR 合併進 main 或 workflow_dispatch）：建 SemVer tag + GitHub Release → workflow_call deploy.yml (production)
```

- secrets 與環境保護：GitHub Environments `dev`（自動部署 `dev.socrates.g36maid.dev`）與 `production`（Required Reviewers 核准後部署 `socrates.g36maid.dev`），詳見 [`guides/deployment.md`](../guides/deployment.md#cicd)
- **D1 migration 重置決策（2026-11-08）**：從未部署過（所有 deploy run 都在 migration step 因缺 `D1_DATABASE_ID` 失敗），`001_init.sql` 原地重寫為 v4 schema（8 表，2026-11-10 併入 001-005 為單檔）——不做前向 migration。本地若殘留 v3 D1：刪掉 `.cloudflare/state`（或對應 persist 目錄）重來即可；`d1_migrations` 狀態與新 001 不相容是預期行為
- wrangler 僅存於 devDependencies（cf 的建置後端 + `wrangler tail`）

## 9. 測試策略（vitest-pool-workers）

| 檔案                        | 內容                                                                                                                                                                                                                                                                                                    |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tests/chat.test.ts`        | 主流程（WS 升級→hello→watch→submit→回答）、evict 重連恢復、ConversationBusy                                                                                                                                                                                                                             |
| `tests/avatar.test.ts`      | 情緒 entry 形狀、文字零污染                                                                                                                                                                                                                                                                             |
| `tests/judgment.test.ts`    | tool 註冊、agent 自報 entry                                                                                                                                                                                                                                                                             |
| `tests/websearch.test.ts`   | 三 tool 註冊、SSRF 矩陣、cache、store/find/slice                                                                                                                                                                                                                                                        |
| `tests/profiles.test.ts`    | profile 表零 model hardcode、真 prompt 資產接線、runProfile 全路徑                                                                                                                                                                                                                                      |
| `tests/gateway.test.ts`     | cooldown 語意矩陣（含 `transitionCooldown` 純函數與 sweep 後遲到 verdict 進 cooldown）、config 形狀、分開記帳；真 RoutingLedger DO：跨 isolate 限額精確、cooldown 全局、lease 收割、settle-after-sweep 歸因、release/settle 冪等、tombstone 年齡 purge 與硬上限、alarm 解除、settle deadline、fail-open |
| `tests/rest.test.ts`        | 真 Worker 入口：seed guard/ToS join/歷史/finish→report/授權矩陣/teacher keys CRUD                                                                                                                                                                                                                       |
| `tests/report.test.ts`      | 報告管線端到端：ready/partial 形狀（§7）、pseudonym integrity、IDOR                                                                                                                                                                                                                                     |
| `tests/auth-crypto.test.ts` | AES-GCM/HKDF 加密、版本前綴、timing-safe 比對                                                                                                                                                                                                                                                           |
| `tests/d1.test.ts`          | `$named` 轉 positional——字串常數內 `$` 不替換                                                                                                                                                                                                                                                           |
| `tests/edge-auth.test.ts`   | WS 升級的 edge 驗證矩陣：guest/member 連線、偽造 header 無效、events 401/403、停用→即時斷線 1008、solo thread 刪除→即時斷線、DO 驅逐後撤銷仍覆蓋                                                                                                                                                        |
| `tests/helpers.ts`          | 共享 WS 測試原語：frames/latestView/assistantText；`routeAgentRequest` shim 一律走真 Worker 入口（edge hook 不可繞過）                                                                                                                                                                                  |

原則：真 DO＋真 WebSocket＋faux model（無 fetch 攔截、無 mock DO）；斷言只驗形狀不驗內容。web 端另有 vitest（jsdom）＋review overlay。

## 10. 風險與已知邊界

| 風險                                                   | 對策                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1 無互動式交易，tx→batch 語意差異                     | 以「先讀、再單一 `batch()` 原子寫入」與快照測試把關；複雜案例再評估 DO SQLite                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `cf` CLI beta 格式變動                                 | `cf` 鎖 devDependency；`cloudflare.config.ts` 變更先經 CI `--dry-run` 驗證                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 自架推理節點延遲（回歸時適用）                         | 爆發期實測 P95；並由 Workers AI 平台鏈兜底                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Pi 限制（15 分鐘 alarm、無 approval、event 無 cursor） | 回覆 ≤3 句不受影響；工具白名單不開放寫入類操作                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| per-IP 與 per-identifier 限流跨 isolate 計數           | `RateLimiter` DO 按 `scope:ip` 與 `scope:shard`（SHA-256 前 2 hex 固定 256 shard、無 PII）序列化 sliding window，DO 不可用時 fail-open                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| TTS 跨分頁仲裁的毫秒級 race（`SpeechArbiter`）         | 已知限制：窗口為毫秒級、需同一使用者雙 tab 同時觸發朗讀才有感；目前接受此邊界                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 撤銷推送以路由為界（#533）                             | 撤銷推送（`revokeUserSessions`）是 best-effort：lookup 失敗或個別 DO RPC 失敗只記 log，失去的推送讓該 socket 撐到重連或 session 到期為止 —— member identity 帶有 edge 鑄造的 `expiresAt`，DO 在 reattach 與 submit/btw/conclude 閘門以純比較強制檢查（與 `ClassroomEvents` 的 publish-time liveness 同語意），不需 I/O 也不可由 host 遺忘；fan-out 涵蓋 edge grant 述語的超集（teacher observer／guest-kind participant／已結束活動），但對 threads 總數無上限（極多時受 Workers subrequest 上限約束，可能部分推送）；且推送以路由為界——直接寫 D1 繞過 Hono/auth 路由的撤銷不會觸發推送。已知殘餘縫隙：participant row 被帳號認領（invite redemption／adoption）不推送——但新舊身份屬同一憑證持有者且提交進同一 participant thread，無特權差異；被踢成員在已結束活動上的 observer socket 不推送（僅能觀看，提交會 throw `ActivityFinishedError`）。所有生產端撤銷點都已接 push（solo thread 刪除由路由直接推送 `SoloChat.disconnectMember`），新增撤銷點必須同樣接上 |

> 重大架構決策（ADR）與 10k 併發擴展設計（D9–D13）已獨立整理於 [`decisions/README.md`](../decisions/README.md) 與 [`decisions/scale-design-v2.md`](../decisions/scale-design-v2.md)。
