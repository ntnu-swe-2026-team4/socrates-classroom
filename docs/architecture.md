# 重構架構設計：socrates-classroom → Cloudflare + Pi Durable

> 日期：2026-11-03（§8/§13：2026-11-09）｜ 分支：`experiment/web-next`（PR #116）｜ 狀態：R0–R7 全數落地（R6 `hc<RpcApi>` 已接、R7 WS transport 已上）；剩實際部署（需 Cloudflare 帳號與 D1）
> 相關文件：[`cf.md`](./cf.md)（Cloudflare CLI）、[`pi.md`](./pi.md)（Pi Durable）、[`providers.md`](./providers.md)（provider 查證）、[`feature.md`](./feature.md)（功能總覽）

## 0. 已定決策（本文的約束條件）

| #   | 決策                                                                                                                                                                                        | 理由                                                                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| D1  | 單一 Worker：Hono API + 前端 assets + Chat/ReportRunner DO 同包                                                                                                                             | 部署單位最小、DO 不跨 Worker、`/api` 同源免 CORS                                         |
| D2  | App 資料放 **D1**；Pi transcript 留在 DO 自己的 SQLite（`pi_*` 表）                                                                                                                         | 共享關聯資料 vs agent 私有狀態，各放各的                                                 |
| D3  | 對話執行緒 = 一個 DO instance（`idFromName(scope:id)`）                                                                                                                                     | 天然序列化、互不干擾、Pi inbox 排隊                                                      |
| D4  | 對話走 WebSocket（`/agents/chat/:name`，view＋chord ops），SSE 已於 web-next 重建時退役                                                                                                     | 單一真相在 pi transcript；前端 applyImmutable 套件                                       |
| D5  | 全 Node 化（pnpm workspaces + vitest）；cf 指令走 Node ≥26.12                                                                                                                               | `cf` 載 `cloudflare.config.ts` 不支援 Bun；Node 版本對齊 root AGENTS.md 與 CI（node 26） |
| D6  | Platform chain（providers.config.yaml）：workers-ai（單 provider，全 CF）；teacher keys（任意 pi builtin provider）排鏈首，平台鏈墊底。自架 DGX Spark 腿暫時移除（等 Tunnel＋key 管控回歸） | 平台鏈全 ZDR；teacher keyed 流量 ToS 移轉老師（2026-11-09）                              |
| D7  | BYOK 採帳戶級設定，每個 provider 一把 key，對話的 credential owner 見 [Gateway](#5-gatewayappsserversrcgateway)                                                                             | 單人對話由使用者管理，教室活動由教師管理                                                 |
| D8  | CI/CD：GitHub Actions 官方 cf 範本（build once → dry-run → `--prebuilt` deploy）                                                                                                            | cf 無官方 action，純 steps 是欽定方式                                                    |

## 1. 系統拓撲

```mermaid
flowchart TD
    GH["GitHub（main / PR）"] -->|"cf build + deploy --prebuilt"| WORKER

    subgraph WORKER["Cloudflare Worker：socrates-classroom（apps/web/cloudflare.config.ts）"]
        REQ["request"] --> SPLIT{"path"}
        SPLIT -->|"/api/*"| HONO["Hono app（apps/server/src/app.ts）"]
        SPLIT -->|"/agents/*"| AGENT["routeAgentRequest（WebSocket）"]
        SPLIT -.-> SA["Static Assets（SPA）"]

        HONO --> AUTH["auth：HMAC cookie＋PBKDF2（auth.ts）"]
        HONO --> ROUTES["routes/：auth／join／topics／classrooms／activity／voice／lookup／teacher-keys"]
        ROUTES --> DB[("D1：users／classrooms／topics／activities／members／activity_participants／activity_invites／reports／pseudonyms／teacher_keys")]
        HONO --> VOICE["voice：whisper STT／grok-tts TTS（AI binding）"]
        HONO --> LOOKUP["lookup：runProfile(lookup)"]
        HONO --> GEN["topics/generate：runProfile(topic-gen)"]
        HONO -->|"WebSocket upgrade／commit 後 RPC"| EVENTS["ClassroomEvents DO（classroomId）"]
        EVENTS -->|"驗證當前 membership／session"| DB
        HONO --> FINISH["finish → ReportRunner DO（alarm 驅動）"]

        AGENT -->|"thread-per-DO"| CHAT["Chat DO（do/chat.ts）"]
        CHAT --> PH["PiHarness（pi-durable：transcript／admission／retry／crash recovery）"]
        PH --> REG["registry（extensions：socrates／avatar／judgment／websearch）"]
        PH --> MODELS["models registry（fallback legs 綁 model object）"]
        CHAT -->|"app.emotion／app.violation entry"| VIEW["view + chord ops → WS"]
        CHAT -->|"對話投影"| DB

        LOOKUP --> RP["runProfile（一次性 Harness）"]
        GEN --> RP
        RP --> ROUTER["Router（gateway/：config.gen＋ledger cooldown）"]
        ROUTER --> CFG[["providers.config.yaml（build-time 編譯）"]]
        FINISH --> RR["ReportRunner：平行 per-student studentReport → classReport → D1"]
        RR --> ROUTER
    end

    MODELS -->|"createAI binding"| WAI["Workers AI（glm-5.3 → glm-4.7-flash legs）"]

    ROUTER -->|"openrouter"| OR["OpenRouter（teacher key）"]
    VOICE --> WAI
```

- TTS 保證路徑＝**server-side**（2026-11-04 決策）：預設 server-side，或 client `speechSynthesis` 先試、失敗/無 voice 時 fallback——#68 實作時定。原因：Firefox desktop 49+／Android 62+ 有 API（2026-11-04 查證 caniuse／MDN BCD）但 voices 全來自 OS、無 network voices——Linux 無 speech-dispatcher 時 `getVoices()` 為空、zh-TW voice 視 OS 而定，朗讀體驗不保證均一。server-side TTS 現行＝`xai/grok-tts`（同 `AI` binding，經 AI Gateway；ZDR／價格／輸入形狀見 providers.md §4 語音模型）
- 圖為 v3 target view：uploads/R2（#87）、題庫分享（#86）、四階段 debate（#84）、EmotionSplitter（#90）已依 v3 移除

非同步面：GitHub Actions 兩條 workflow（見 §8）；`cf previews deploy` 出 PR 預覽。

教室社群以 D1 為資料來源。每間教室的 `ClassroomEvents` DO 用 WebSocket Hibernation API 管理連線，保存 session metadata 並將 D1 commit 後的事件推送至該班當下的成員。事件契約見 [API contract](./api-contract.md#42-教室事件324)。

教室行事曆使用獨立的 `classroom_calendar_events` D1 表。排程可以先關聯議題，`activities` 在老師確認開始時才建立，並承載 participant、transcript 與 report 的關係。D1 batch 檢查教室目前的活動與排程狀態，再一起寫入 live activity、排程關聯與目前活動。這保留排程可先改期的特性，並讓開始後的同一筆事件提供對話及報告入口。參考 Discord Scheduled Events 的手動開始流程及 Moodle 的 course event。REST 契約見 [教室行事曆](./api-contract.md#43-教室行事曆348)。

## 2. Monorepo 目錄樹

```
socrates-classroom/
├── apps/
│   ├── web/                        # 唯一 deployable：React SPA + cloudflare.config.ts（build 打包 server）
│   │   ├── src/
│   │   │   ├── api/                # hc<RpcApp> client（R6 型別共享）
│   │   │   ├── components/ hooks/ routes/ i18n/ lib/
│   │   │   └── main.tsx
│   │   └── package.json
│   └── server/                     # Worker source（pi-durable 架構）
│       ├── src/
│       │   ├── index.ts            # /api/* → Hono；/agents/* → routeAgentRequest（WS）
│       │   ├── app.ts              # createApp()：RpcApp 型別匯出（R6）
│       │   ├── routes/             # REST 端點（zod 驗證、fail() 錯誤契約）
│       │   ├── do/                 # Durable Objects（職責見 §4）
│       │   │   ├── chat.ts         # Chat：PiHarness + registry + models（thread 級）
│       │   │   └── report-runner.ts # ReportRunner：報告生成（activity 級，alarm 驅動）
│       │   ├── pi/                 # pi 整合層
│       │   │   ├── models.ts       # models registry 組裝（fallback legs 綁 model object）
│       │   │   ├── agents/profiles.ts  # agent profile（角色定義）+ runProfile 驅動
│       │   │   └── extensions/     # 行為載體：socrates／avatar／judgment／websearch
│       │   ├── gateway/            # provider 政策（gateway：config＋ledger＋router）
│       │   │   ├── gateway-schema.ts   # zod schema（YAML 的型別）
│       │   │   ├── config.gen.ts       # build-time 產出（scripts/gen-config.mjs）
│       │   │   ├── ledger.ts           # (provider, model, credential) 記帳＋cooldown
│       │   │   └── router.ts           # traffic class 鏈走訪（teacher legs 前置合併）
│       │   ├── prompts/            # LLM 組的 prompt 資產（build-time ?raw）；規範見 #161 留言〈Prompt 規範〉
│       │   │   ├── socrates.md（＋.en／.es）/ btw.md / lookup.md / topic-gen.md / class-report.md / class-report-axes.md / student-report.md / student-indicators.md / student-engagement.md
│       │   │   ├── violation-classify.md / violation-classify-topic.md / emotion-classify.md  # Clef choice 題：第一段 instructions，其後每行 `- choice: criterion`（`pi/clef-prompt.ts` 解析）
│       │   │   └── assemble.ts     # 輸入的外框（topicBlock／section／報告、lookup、topic-gen 輸入／web-content 外框／report_violation 回覆）
│       │   ├── ws/                 # transport glue（protocol + sockets）
│       │   ├── auth.ts / auth-crypto.ts  # session＋AES-GCM（byok.ts 併入）
│       │   ├── db/d1.ts / http.ts / messages.ts / seed.ts / services/
│       │   └── env.ts
│       ├── providers.config.yaml   # 唯一配置點（provider×credential×priority×classifiers）
│       ├── migrations/             # D1 SQL
│       └── scripts/gen-config.mjs  # YAML → config.gen.ts
├── packages/
│   └── shared/                     # API 契約：zod schemas + ErrorCode + Lang + 報告分析
├── .github/workflows/{ci,deploy}.yml
├── .github/actions/gate/action.yml      # 共用驗證閘門（兩 workflow 同步引用）
├── pnpm-workspace.yaml             # apps/* packages/*
└── docs/                           # SSOT：architecture（本文）/ api-contract / pi / providers / feature / roadmap / changelog
```

> `packages/llm` 已解散（2026-11-06）：prompts 併入 `apps/server/src/dialogue/prompts/`，models.json 併入 `providers.config.yaml`——一個 package 養 4 個檔案不成立，且唯一的消費者是 server。LLM 組的編輯點就是這兩處。

## 3. Worker 分層（apps/server）

**組裝**：`createApp()`（Hono，`app.ts`）——bindings = D1、R2（`AVATARS`，bucket `socrates-avatars`：頭像物件儲存，契約 §2.5）、AI、`SEND_EMAIL`、vars/secrets（`env.ts`）。prompt 與 provider 配置全走 build-time（`src/dialogue/prompts/*.md?raw` 與 `src/classroom/prompts/*.md?raw`、`providers.config.yaml` → `llm/gateway/config.gen.ts`）。#161 已把 Clef 題目、web-content 外框、`report_violation` 回覆、lookup／topic-gen 的輸入收進 `prompts/`；報告 transcript 的行首（`renderTranscript`）與 websearch 工具的其他回傳文字仍在程式碼裡；tool 的 description 與參數說明跟著 tool 的程式碼。

**topic 可見性（`services/topic-visibility.ts`）**：topic 的身份是 `(owner_id, classroom_id)` 二維狀態機——`(NULL, NULL)`＝system、`(uid, NULL)`＝personal、`(*, cid)`＝classroom。這份定義只存在一處（`topicScope`），對外兩個消費形狀：列表查詢走 `topicPoolSql`（scope 集合 → SQL fragment ＋ `$named` params）、單列授權走 `topicVisibleTo` ／ `copyableTopic`。四個呼叫點（`GET /topics`、`GET /classrooms/:id/topics`、`POST /topics/:id/copy` 的來源檢查、`topicForActivity`）都消費它，不各自重寫 WHERE；`tests/topic-visibility.test.ts` 以 truth table 鎖住狀態機，並斷言 SQL fragment 與 `topicVisibleTo` 選出的集合一致（#382）。

**寄信（`SEND_EMAIL`，`send_email` binding）**：額度提醒信（#146）、密碼重設信（#230）與 email 驗證信（#259）共用，寄件人為 `ALERT_FROM_EMAIL`，模板在 `mail.ts`。Cloudflare Email Service 在 sending domain 完成 onboarding 之前，只能寄給帳號內已驗證的收件地址；寄給任意收件人需要 onboard sending domain，且需要 Workers Paid（[Send bindings](https://developers.cloudflare.com/email-service/configuration/send-bindings/)、[Pricing](https://developers.cloudflare.com/email-service/platform/pricing/)，2026-11-21 查證）。production 是否已滿足這兩項，repo 內無紀錄。

**Worker 入口（index.ts）**：`/api/*` → Hono（傳入 `ExecutionContext`，路由可用 `c.executionCtx.waitUntil` 在回應後執行背景工作）；`/agents/*` → `routeAgentRequest`（WebSocket）；其餘 → static assets。

**Db 介面（db/d1.ts）**：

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

## 4. Durable Objects（chat/solo-chat＝dialogue/；classroom-events/report-runner＝classroom/；rate-limiter＝identity/；routing-ledger＝llm/）

六個 DO（Chat／SoloChat／ClassroomEvents／ReportRunner／RateLimiter／RoutingLedger），職責分離：

### Chat（do/chat.ts）——thread 級

一個對話執行緒一個 instance（`/agents/chat/:name`）。內部組成：

- `PiHarness`＋`Lifecycle`：pi-durable 的宿主（transcript／admission／retry／crash recovery 全在 pi，見 docs/pi.md）
- `registry`（per-object field，官方要求）：裝四個 extensions（socrates／avatar／judgment／websearch）——行為的唯一載體
- `models registry`：fallback legs 綁在 model object 上（symbol 機制，docs/pi.md §Fallback legs）
- `ws/sockets.ts`：transport glue——watch(view+chord ops)／submit(whenBusy: reject)／entries；onStart reattach

no queue：busy 時第二發被拒（`ConversationBusy` → error frame），不排隊（#110 設計決定）。

### ReportRunner（do/report-runner.ts）——activity 級

`finish` 觸發，alarm 驅動（crash-safe，attempts 上限 3）：

`finish` 依活動建立時儲存的 `activities.report_axes` 選擇 report profile。`teacher` 把活動題目的軸交給 `startReport`，並以題目的軸數為上限。`ai` 與未記錄模式的舊活動走 `class-report`，由模型定軸。ReportRunner 確認 roster 為空時直接儲存 ready report，跳過模型呼叫。

```
startReport → pending 標記 → alarm → generate：
  transcriptOf（AI：…/學生（n）：… 編號＋假名冪等）
  → Promise.all 平行 per-student studentReport（重試 2；語言＝老師的 users.lang，與 classReport 相同；引用的 turns 須是學生說過的行號，否則視同格式錯誤重試）
  → Promise.all 平行 per-student studentIndicators（六項思辨力指標，#255；與 studentReport 分開呼叫、各自失敗；重試與行號查核同 studentReport，另查 level 0 不附 turns、1–3 至少附一個；重試後仍失敗 → 該生 indicators＝null）
  → Promise.all 平行 per-student studentEngagement（認真度三維度，#267；與 studentIndicators 是兩次呼叫，但共用同一套呼叫流程、行號查核與重試，各自失敗 → 該生 engagement＝null）
  → classReport（立場軸/落點/分群；落點由模型給 side＋strength，server 換算 end/at：left→low、right→high，at＝50∓10×strength，middle＝50）
    startReport 帶 axes（{count: 1–3, teacher: 老師的軸}）時改用 class-report-axes：老師的軸依序在前、由 server 填入名稱與兩端（模型交這些軸的落點與 why），模型補的軸寫完整、接在後面，總數不超過 count；老師軸的數量不對、總數超過 count、任一條軸的落點名單不是全班各一次（落點的意義見 api-contract.md §7），都視同格式錯誤；沒帶 axes 時與上一行相同
  → persist（D1 reports：teacher_report=classReport、student_reports=analysis+indicators+engagement+violations-from-transcript）
```

模型呼叫經 `runProfile("student-report")`／`runProfile("student-indicators")`／`runProfile("student-engagement")`／`runProfile("class-report")`（帶 axes 時為 `class-report-axes`）（一次性 Harness，MemoryStorage）——落點不重算（classReport 為準）、違規切片從 pi transcript 抽取（`/transcript` 端點，不落第二份儲存）。

### RateLimiter（do/rate-limiter.ts）——限流 key 級

單一 DO 承載兩種模式，皆只存 DO 記憶體、不落 storage（DO 只在 idle 時 evict，而 idle 期間窗口本來就會過期，同時避免 IP 或 email 持久化）；DO 不可用時 caller MUST fail-open（放行 + `console.warn`）——限流是保護性上限而非硬安全邊界（同 #196 RoutingLedger 的取捨）：

- **per-IP 模式（#157）**：`idFromName("<scope>:<ip>")` 一 key 一個 instance，單一 actor 序列化 60 秒 sliding window；`http.ts` 的 `enforceIpLimit` 每次請求一次 RPC `allow(limit, windowMs)`（同 region 個位數 ms）。
- **per-identifier 模式（#393）**：`key = sha256Hex(lowercase(email))`、`shard = key.slice(0, 2)`，走 `idFromName("<scope>:<shard>")` 固定 256 shard/scope（DO 名不含 PII，且任意隨機 email 灑量不會無上限新增 DO instance）。DO 內以 `Map` 保存 per-key sliding window（超過 1024 entries 時先清除過期項，仍超限則依 LRU 驅逐最舊 key），提供 `check`/`record`/`allowKey`/`clear` RPC：`POST /auth/login` 在 DB lookup 與 PBKDF2 之前 `check`（`login-fail`，10 次/15 分鐘，存在與不存在的 email 同門檻防列舉，超限 `429 rate_limited` 不附 `Retry-After`），失敗 `record`、登入成功與 `POST /auth/password/reset` 成功 `clear`（作為 DoS 逃生口）；`POST /auth/password/forgot` 採原子 `allowKey`（`password-forgot-email`，5 分鐘 1 封，超限靜默回 204）。OAuth 路徑不共用此 bucket。

### RoutingLedger（do/routing-ledger.ts）——credential 級

以 credential 為 shard key（`teacher:<id>` 一個老師一個 instance、platform pool 一個固定 instance），把 teacher 鏈與平台鏈的 in-flight／cooldown 從 isolate 內存搬到單點記帳（#196）：同一老師的 Chat DOs＋ReportRunner 散在多個 isolate 時，限額仍是 vendor 真正看到的那一份（先前 per-isolate 各自放行，overshoot ×isolate 數）。

- **協定**：`Router` 保留 env 相依判斷（`AI` binding、`baseUrlEnv`、`canServe`、build-time config），排序後的 candidate 清單一次 RPC 交給 DO——`reserve(candidates)` 原子 check-and-increment 回傳選中者＋lease；`admit(candidates)` 是 `chain()`／`budget()` 用的唯讀版本；跑完 `settle(lease, ok|error)` 釋放並記成敗（cooldown 住 DO 內），`ConversationBusy` 走 `release(lease)`（不記失敗）。候選跨 shard 時依 priority 順序逐段 RPC：teacher 鏈吃滿才落到平台鏈。
- **lease**：reserve 帶 10 分鐘 lease（`report.alarmTimeoutMs` 5 分鐘的兩倍——比任何一次 LLM call 都長）；DO alarm sweeper 收割過期未釋放的 slot，caller 崩潰不會永久吃掉額度。settle 以 lease 為鍵，重複 settle 是 no-op。
- **fail-open**：DO 不可用（binding 缺失或 RPC 失敗）時照常路由、不計帳、log 一次——限額是保護性上限不是安全邊界，可用性優先；此時 `budget()` 回 0，report-runner 退化為固定 8 併發的 batch。
- **狀態在記憶體**：計數與 lease 不落地，instance 重啟等同歸零（限額變鬆、不會卡死）；cooldown 也跟著消失，代價是多挨一次供應商 429。
- **binding**：`RoutingLedger`（`cloudflare.config.ts` 的 export＋sqlite storage；`wrangler.vitest.jsonc` 同步，測試直接打真 DO）。選 DO 而非 KV／D1：記帳要的是單點序列化（check-and-increment）與 alarm，兩者都是 DO 的原生能力，KV 最終一致、D1 每次寫入都是一次 round-trip 且無 alarm 可依附

## 5. Gateway（apps/server/src/llm/gateway/）

provider 政策層（v3 的 ProviderPool/whitelist 退役）。**單一配置點**：`providers.config.yaml`（build-time 編譯成 zod 驗證的 `config.gen.ts`）。

| 檔案                | 職責                                                                                                                                                                             |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gateway-schema.ts` | YAML 的 zod schema：provider 實例（endpoint+model）×credential 分離；classifiers；availability（priority/maxConcurrency）；trafficClasses                                        |
| `config.gen.ts`     | `scripts/gen-config.mjs` 產出（Workers 無檔案系統）                                                                                                                              |
| `ledger.ts`         | (provider, model, credential) 記帳＋cooldown 的狀態機（pi 無結構化錯誤狀態→只記 ok/error；連續 5 error 開 60s、ok 重置、過期自然回無 probe）；instances 由 RoutingLedger DO 持有 |
| `router.ts`         | traffic class 鏈走訪（priority 排序＋teacher legs 前置）→ candidate；交由 DO 做 reserve/admit（限額與 cooldown 過濾），依 credential 選 shard，DO 不可用時 fail-open             |

**請求層 vs 決策層**：fallback legs 的試錯、retry 退避由 pi 原生（`streamWithFallback`／`settings.retry`）；gateway 只決定「誰該拿到哪條 legs、誰的錢、記誰的帳」。調查過 LiteLLM Router／pi-router／pi-fallback-provider（#98 留言，2026-11-06）——結論：不引入，pi 原生＋三個小件已涵蓋。

**credential** 以 `platform`（env）或 `teacher:{user_id}`（D1 `teacher_keys`，每個 provider 一把 key，AES-GCM）識別。單人對話以 DO name 中的 thread 擁有者為 credential owner。教室對話以 activity 所屬 classroom 的教師為 credential owner。Model legs、credential lookup 與 usage ledger 都使用同一個帳戶。帳戶的 model legs 優先，沒有可用的帳戶 model leg 時使用 ZDR platform chain。

**traffic class**：interactive（對話/lookup）／judgment（分類）／batch（報告/生成）——agent profile 只寫角色，model 全由這裡解析（#113）。

**ZDR 規則**：provider 的准入（0-day retention）由 `providers.config.yaml` 的 providers 節把關——加 provider 前讀 `docs/providers.md`。判斷模型（Clef）走 Workers AI binding（ZDR 官方明文，#55）。

## 6. 資料層

- **開活動的 transaction**：Worker 先確認題目權限與設軸 policy，再以同一個 D1 batch 寫入所有必要的變更。D1 回傳成功後才發送 classroom 事件。活動 API 的題目 snapshot 規則見 [api-contract.md §4.1](api-contract.md)。
- **D1 schema**：users／classrooms／topics／activities／members／activity_participants／activity_invites／reports／pseudonyms／teacher_keys／user_identities／教室社群／settings（`migrations/`）。014 教室社群新增 `classroom_announcements`、`classroom_posts`、`classroom_content_requests` 與 `classroom_invites`；015（`015_topic_axes.sql`）為 `topics` 新增 `axes` 欄位並 backfill 系統題與 `copied_from` 複本（#159）；016（`016_settings.sql`）新增 `settings` key-value 表（deploy 後管理員可調整的執行期設定，未設定時 fallback 至 `providers.config.yaml`）與 `activities.report_axes`（開活動當下快照鎖定之設軸模式 `teacher`／`ai`，既有活動為 `NULL`）；018（`018_engagement_visibility.sql`）為 `activities` 新增 `engagement_to_class`／`engagement_to_student`（老師的認真度可見性勾選，預設 0，#267）。020（`020_topic_lifecycle.sql`）為 `topics` 新增 `deleted_at`（soft delete，#383）、把 `topics.axes` 正規化為固定 key 順序、合併既有重複題（含 `activities.topic_id` 與 `topics.copied_from` 重指），最後建 partial unique index `topics_classroom_content`／`topics_personal_content`（各池 `deleted_at IS NULL` 的 `(…, title, statement, axes)` 唯一）。pi transcript 是對話與違規的唯一真相，無第二份儲存
- **teacher_keys**：`teacher_keys(user_id, provider_id)` 一對一（AES-GCM，金鑰為 Worker secret `BYOK_ENC_KEY`），`sort_order` 為 gateway 的 provider 鏈序（#82）
- **DO SQLite**：只有 pi 自己的 `pi_*` 表，應用程式不讀寫——agent 狀態與產品資料分離（D2）
- **保留政策**：AI Gateway log/cache 關閉；Worker 觀測 log 不含 prompt 內容（judgment sink 只記 type/source）

## 7. 型別共享（packages/contract + Hono RPC）

```
apps/server/src/app.ts  export type RpcApp = ReturnType<typeof createApp>
apps/web/src/api        import { hc } from "hono/client"; hc<RpcApp>("/api")
```

- 契約形狀（zod schema、ErrorCode、Lang、報告分析）在 `packages/contract`——server 與 web 共享的可編譯真相
- mock 模式：`LLM_PROVIDER=mock`（server 端 faux provider）；web 端的手寫 mock 已隨 v3 退役

## 8. CI/CD（.github/workflows）

`ci.yml` 與 `deploy.yml` 共用 `.github/actions/gate` composite action（支援 `mode: dev | production`，避免多處手抄漂移）；caller 先 `actions/checkout` 再掛 gate（local action 引用需先有 checkout）。

```yaml
# actions/gate（ci.yml 與 deploy.yml 共用）：全部閘門，不需要 secrets
- uses: pnpm/action-setup + actions/setup-node@v7 (node 26, cache pnpm)
- run: pnpm install --frozen-lockfile
- run: pnpm lint # biome
- run: yamllint . # workflows / pnpm-workspace（版本鎖 yamllint==1.38.0）
- run: pnpm --filter @socrates/server run gen-config && git diff --exit-code # config.gen 漂移檢查
- run: pnpm typecheck # server build:types → web tsc（RpcApi 宣告先產出）
- run: pnpm test # pnpm -r test：server（workerd 真 runtime，hookTimeout 120s）+ web
- run: pnpm exec cf build --mode <dev|production> # apps/web：client assets + worker bundle

# ci.yml（PR + push main）：驗證 production 與 dev 兩套 mode 的 secret-drift + dry-run（免 secrets）
- run: pnpm exec cf deploy --prebuilt --mode production --dry-run
- run: pnpm exec cf build --mode dev && pnpm exec cf deploy --prebuilt --mode dev --dry-run

# deploy.yml（push main → dev；push tag v* 或 release.yml workflow_call → production）
- run: D1 migrations（由建置產物 worker.config.json 取出對應 mode 的 DB.id）
- run: pnpm exec cf deploy --prebuilt --mode <dev|production> --secrets-file <file> --tag <version>

# release.yml（Release PR 合併進 main 或 workflow_dispatch）：建 SemVer tag + GitHub Release → workflow_call deploy.yml (production)
```

- secrets 與環境保護：GitHub Environments `dev`（自動部署 `dev.socrates.g36maid.dev`）與 `production`（Required Reviewers 核准後部署 `socrates.g36maid.dev`），詳見 [`cf.md`](./cf.md#cicd)
- **D1 migration 重置決策（2026-11-08）**：從未部署過（所有 deploy run 都在 migration step 因缺 `D1_DATABASE_ID` 失敗），`001_init.sql` 原地重寫為 v4 schema（8 表，2026-11-10 併入 001-005 為單檔）——不做前向 migration。本地若殘留 v3 D1：刪掉 `.cloudflare/state`（或對應 persist 目錄）重來即可；`d1_migrations` 狀態與新 001 不相容是預期行為
- wrangler 僅存於 devDependencies（cf 的建置後端 + `wrangler tail`）

## 9. 測試策略（vitest-pool-workers）

| 檔案                        | 內容                                                                                                                     |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `tests/chat.test.ts`        | 主流程（WS 升級→hello→watch→submit→回答）、evict 重連恢復、ConversationBusy                                              |
| `tests/avatar.test.ts`      | 情緒 entry 形狀、文字零污染                                                                                              |
| `tests/judgment.test.ts`    | tool 註冊、agent 自報 entry                                                                                              |
| `tests/websearch.test.ts`   | 三 tool 註冊、SSRF 矩陣、cache、store/find/slice                                                                         |
| `tests/profiles.test.ts`    | profile 表零 model hardcode、真 prompt 資產接線、runProfile 全路徑                                                       |
| `tests/gateway.test.ts`     | cooldown 語意矩陣、config 形狀、分開記帳；真 RoutingLedger DO：跨 isolate 限額精確、cooldown 全局、lease 收割、fail-open |
| `tests/rest.test.ts`        | 真 Worker 入口：seed guard/ToS join/歷史/finish→report/授權矩陣/teacher keys CRUD                                        |
| `tests/report.test.ts`      | 報告管線端到端：ready/partial 形狀（§7）、pseudonym integrity、IDOR                                                      |
| `tests/auth-crypto.test.ts` | AES-GCM/HKDF 加密、版本前綴、timing-safe 比對                                                                            |
| `tests/d1.test.ts`          | `$named` 轉 positional——字串常數內 `$` 不替換                                                                            |
| `tests/helpers.ts`          | 共享 WS 測試原語：frames/latestView/assistantText                                                                        |

原則：真 DO＋真 WebSocket＋faux model（無 fetch 攔截、無 mock DO）；斷言只驗形狀不驗內容。web 端另有 vitest（jsdom）＋review overlay。

## 10. 實作歷程（v3 → 現況）

| 里程碑                                  | 內容                                                                                                                                                         |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R0–R5（v3）                             | monorepo、D1 介面、PiAgent DO、provider pool——已被 web-next 重建取代                                                                                         |
| web-next 重建（2026-11-06）             | 兩大原則重構：Chat DO＋PiHarness、extensions（avatar/judgment/websearch）、agent profiles、gateway（YAML＋ledger）、ReportRunner、teacher_keys、WS transport |
| R6/R7 收尾（2026-11-08）                | `hc<RpcApi>` 全面接上（web types.ts 退役）；WS transport 上線（watch resume、逐訊授權閘門）                                                                  |
| prompt 接線＋teacher keys（2026-11-09） | profiles instructions 接真資產（§7 報告可生產）；teacher keys 服務（ToS 責任移轉、老師鏈前平台鏈後）                                                         |

## 11. ADR 摘要

- **單 Worker**（D1）：對課堂規模，部署與心智負擔最小化優先於微服務彈性
- **D1 vs DO SQLite**（D2）：D1 有 SQL 檔遷移、查詢分析、跨 DO 共享；pi 私有狀態本來就自帶 schema 管理
- **WS 直上**（D4）：SSE adapter 於 web-next 重建時退役——pi transcript 是唯一真相，view＋chord ops 的快照恢復（斷線重連）原生免實作
- **Teacher keys 一 provider 一 key**（D6/D7）：teacher keyed 流量 ToS 移轉老師——平台無法稽核任意 provider×model 空間（2026-11-09 拍板）
- **BYOK 加密**（D7）使用 `BYOK_ENC_KEY` AES-GCM。Key 明文不進 log 或 API response。
- **發佈與多環境策略（#542，2026-12-01）**：採 Trunk-Based（不設長壽 `dev` branch）——PR 一律合進 `main` 並自動部署至隔離的遠端 dev server（`dev.socrates.g36maid.dev`，獨立 Worker／D1／R2 與 Cloudflare Access GitHub Org 保護，資源明細見 [`cf.md`](./cf.md#遠端-dev-server-與-cloudflare-access)）；正式站由 Release PR 合併建立 SemVer `vX.Y.Z` tag 並透過 reusable `workflow_call` 經 GitHub Environment 核准部署（#545）。日常 PR 以獨立 fragment 檔取代直改 `docs/changelog.md` 消除衝突（#546），產品內於建置期直讀 `docs/changelog.md` 提供更新通知與版本紀錄（#547）。

## 12. 風險與對策

| 風險                                                              | 對策                                                                                                                                                                                                                                                                                                   |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D1 無互動式交易，tx→batch 語意差異                                | R1 逐處改寫 + 快照測試；複雜案例再評估 DO SQLite                                                                                                                                                                                                                                                       |
| cf beta 格式變動                                                  | `cf` 鎖 devDependency；`cloudflare.config.ts` 變更走 CI dry-run 先擋                                                                                                                                                                                                                                   |
| dgx-spark 腿延遲（暫時移除，回歸時適用）                          | 爆發期實測 P95；不行就靠 workers-ai 平台腿兜底                                                                                                                                                                                                                                                         |
| Pi 限制（15 分鐘 alarm、無 approval、event 無 cursor）            | 回覆 ≤3 句不受影響；工具白名單先不開寫入類                                                                                                                                                                                                                                                             |
| per-IP 與 per-identifier 限流跨 isolate 計數（已處置，#157/#393） | `RateLimiter` DO 按 `scope:ip`（per-IP）與 `scope:shard`（per-identifier，SHA-256 前 2 hex 固定 256 shard、無 PII）序列化 sliding window，跨 isolate 一致；計數只存 DO 記憶體（idle eviction＝窗口歸零，只在無流量時發生）；DO 不可用時 fail-open。跨請求一致的併發守衛仍在 Chat DO 的 whenBusy reject |
| TTS 跨分頁仲裁的毫秒級 race（`SpeechArbiter`，同一使用者多 tab）  | 已知限制：窗口為毫秒級、需同一使用者雙 tab 同時觸發朗讀才有感；目前不修。重啟條件：出現使用者可見的重複播放或殘留播放，或跨 tab 朗讀成為正式功能（#165 決定）                                                                                                                                          |

## 13. Scale design v2（D9–D13）——10k 併發作為 code quality bar

> 狀態：規劃中（`experiment/web-next`，2026-11-04）。設計容量 10,000 條 concurrent 對話 thread，作為 code quality bar（非流量預期）：horizontal scaling 是 Cloudflare 的責任，自建 bottleneck 是本 repo 的責任。任何 hot path MUST 屬於三型之一——(a) stateless-horizontal：任何 isolate 皆可執行；(b) DO-sharded：狀態鎖進單執行緒單元；(c) queue-buffered：寫入以 batch 吸收。平台事實（D1 single-writer throughput、Queues limits、DO streaming 無時限）已於 2026-11-04 對官方文件查證。

### 13.0 負載模型（axiom）

| 項目                                     | steady state              | class-start burst（~30s） |
| ---------------------------------------- | ------------------------- | ------------------------- |
| concurrent 對話 thread                   | 10,000（~250 班 × 40 人） | —                         |
| generation plane（對話輪/秒）            | ~220                      | ~1,000                    |
| judgment plane（choice/秒）              | ~220                      | ~1,000                    |
| STT（音檔/秒）                           | ~220                      | ~1,000                    |
| WS 連線（學生對話＋教師觀察）            | ~10,400                   | —                         |
| 原始寫入（輪＋violation＋event＋ledger） | ~700/s                    | ~3,000/s                  |
| 讀取（auth／面板／歷史）                 | ~5,000/s                  | —                         |

第一個 structural bottleneck：同步寫 D1 在 ~300 writes/s 觸頂（D1 是 single-writer、每筆寫入數 ms；官方 throughput 公式＝1/query duration，`batch()` 是官方逃生口）→ 對策見 D12。

### 13.1 D9 judgment plane（one-shot gateway）

v3 的班級層產出——即時面板標記（#73）、單人報告（#74/#78）、群體立場星圖（#79）、認真度（#267，`student-engagement`）——全部是 judgment plane 對 transcripts 的加工。generation plane 採集，judgment plane 加工；教學目標（C1/C2/S1/S2/A1/A2）的 proxy indicators 全部由 judgment 層量測。

- gateway＝**stateless function**（isolate 內直呼，不經 DO）：輸入＝transcript 片段＋prompt 題型；輸出＝structured choice／評分。題型：逐輪 violation choice（#71）、intent 分類（#76）、report 分析（#74）、表情 choice（#90 之後）
- 逐輪 judgment 走 async：turn commit → enqueue（D10）→ judgment → violations 批次寫入 → publish 到 event layer → 面板；latency budget ≤30s，不擋對話主迴圈
- judgment 模型也進 router catalog（#55 已拍板：Clef-flash 主力、Clef 備選；Jev 不採用——ZDR 未過、自架 DGX 出局——容量）：Workers AI 的 daily quota 在 220 rps 下數小時耗盡——judgment 與 generation 共用 D11 的 multi-provider routing（不同 traffic class，D11 保留慣用語）
- 模型可替換（#55 既定）：題型 schema 放 shared，模型是 catalog 一行設定

### 13.2 D10 background jobs plane（Queues + Workflows）

- event stream（turn done／violation／usage）→ **Workers Queues**（每 queue 5,000 msg/s、consumer concurrency 至 250、batch 100、15 分鐘執行時限、DLQ）→ consumer 以 `batch()` 寫 D1——700 writes/s 收斂為 <10 batch requests/s
- 報告生成（#74）→ **CF Workflows** 編排：activity finish → fan-out 單人分析（經 Queues parallel）→ aggregate（立場軸/落點/分群）→ 寫 D1 → 通知。50 生 parallel ≈ <2 分鐘，滿足 #74「幾分鐘內可讀」
- 訊息不可丟：DLQ＋retention replay；consumer MUST idempotent（以 turn id 去重）

### 13.3 D11 gateway plane（parallel multi-provider，取代 §5 的 fallback chain）

- **catalog（資料，非程式）**：每個 provider 一份 descriptor——quota model（concurrency／sliding window／RPM／balance／neurons）、成本、ZDR、traffic class、affinity 提示
- **parallel multi-provider**：所有 healthy 且有餘量的 provider 同時參與 scoring 收新 thread；系統 throughput＝各 provider capacity 之和，不是 chain head 的 max。assignment 偏好：cost-first＋免費容量保留 burst buffer
- **Coordinator DO**（每 provider／每 BYOK namespace 一個 instance）：全域 concurrency gate＋usage ledger＋affinity map＋circuit breaker（closed/open/half-open）。acquire/release 是 in-memory 操作＋input gate batching，單 DO 可達數千 rps（D1 本身即以 DO 建成，為 throughput 量級佐證）
- **affinity（thread 級）**：thread 誕生時 scoring 一次、落點 cache 在 Chat DO storage——per-turn 零 coordinator 讀取；affinity map 記 `home／current／since`。opencode 的 `x-opencode-session` 以 per-thread header 注入（providers.md 客戶端要求）
- **failover 階梯**：transient error（單輪 429/timeout）→ 該輪 failover 到別廠、home 不變；hard failure（breaker open）→ 該 thread reassign＋home 改寫＋provider 自 scoring pool evict。**failback＝re-admission，不 recall 既有 thread**（不打斷 prompt cache／語氣連續，避免 flapping），並加 recovery 觀察窗
- **usage ledger**：每輪一筆 Analytics Engine data point（provider／tokens／latency／outcome／class），cron 彙總寫 D1 rollup——#80 面板、#81 警示、#63 停損 kill-switch 的同源資料；kill-switch 是 router 的 enforcement point（額度見底→該 namespace score 歸零）
- **BYOK namespace**（#82：老師／單人）：namespace＝key 擁有者。老師 key 承載全班＝單一 quota ledger 被全班 thread 併發計量——全域計量是必要條件

### 13.4 D12 data tiering

| tier | 內容                       | 規則                                                                                          |
| ---- | -------------------------- | --------------------------------------------------------------------------------------------- |
| L0   | transcript source of truth | DO SQLite（`pi_*`，D2 既有決策的強化）：**generation plane 零同步 D1 寫入**                   |
| L1   | event stream projection    | Queues → `batch()` 寫 D1（dialogue projection／violations／usage 明細）                       |
| L2   | product tables             | users／classrooms／topics／activities 低頻寫入；讀取走 read replication（Sessions API）       |
| L3   | auth                       | signed cookie（HMAC＋短 TTL）——hot path 零 DB 讀；revocation 表僅敏感操作查（#67 重寫時落地） |

成長逃生口（現不做）：D1 per-shard sharding（付費帳號可開百萬級 DB，平台鼓勵的 multi-tenant 模式）。寫入 tiering 後 10k 僅需 <50 writes/s 進 D1。

### 13.5 D13 event layer

v3 的 ActivityEvents DO 已退役。對話改用 Chat DO 的 WebSocket hibernation（§4）。#73 即時面板採用 D1 read projection，Chat DO 的 root transcript 保持 source of truth。

- Chat DO 在接受 live root input 前排定 durable Lifecycle job。Job 以歷史 entry ID 分頁讀取已 commit 的 `pi.user` 及 `app.violation`，涵蓋 agent tool 與 async classifier。只在摘要變更時 upsert D1。D1 成功後才推進 Chat DO 的 checkpoint。寫入失敗保留重試，較舊的 entry ID 不能覆蓋較新的 projection。
- `activity_live_progress` 以 `(activity_id, participant_id)` 為 key。老師查詢時以 D1 的活動名單為主，透過 indexed join 讀取 projection。舊版未結束的活動由首次及後續 snapshot 查詢每次排定最多 8 個 participant 的 backfill。到 job 讀完既有資料前顯示 `unknown`。舊版已結束的活動沿用既有報告入口。
- 首版使用 HTTP snapshot polling。以 100／1,000 人的本機 benchmark 評估 D1 與每活動一個 SQLite-backed DO。共用 D1 可直接 join 名單，沿用現有 binding。若多場活動的正式環境測試顯示共用 D1 寫入造成跨班影響，再評估按活動分片。API 形狀見 [即時面板契約](./api-contract.md#62-即時面板73)。

### 13.6 與 v3 實作的 gap（2026-11-06 web-next 重建後的狀態）

| #   | 變更                                           | 狀態                                                      |
| --- | ---------------------------------------------- | --------------------------------------------------------- |
| 1   | signed cookie 取代 sessions 表 hot read        | ✅ 已做（auth.ts）                                        |
| 2   | dialogue-save 同步寫 → Queues projection       | 未做（現為同步 batch，10k 前可接受）                      |
| 3   | violations／usage event stream → Queues＋batch | 未做（judgment 走 entry＋D1）                             |
| 4   | 報告生成 → Workflows 編排                      | 部分：ReportRunner DO alarm（crash-safe）；Workflows 待評 |
| 5   | ActivityEvents → WS hibernation＋ring buffer   | 改道：#73 採用 D1 projection 與 polling（§13.5）          |
| 6   | pool.ts → gateway（config／ledger／cooldown）  | ✅ 已做（§5）；ledger 已搬進 RoutingLedger DO（#196、§4） |
| 7   | agents 0.33＋pi 1.5                            | ✅ 已做                                                   |
| 8   | AE data point＋cron rollup                     | 未做（#80/#81/#63，本輪不做）                             |

新 bindings（ask-first）：Queues、Workflows、Analytics Engine。Rate Limiting binding 不採用：它是 per-location、approximate，解不掉跨 isolate 分散繞過；per-IP 限流改走 `RateLimiter` DO（#157），#103 收斂為登入後身分的 per-user 限流。

### 13.7 Honest limits（設計不假裝解決的）

1. **Provider 經濟**：220 rps × ~1.5k token ≈ 330k token/s，滿載 ~$120–360/小時（GLM flash 級）。router 只提供商業開關（namespace／kill-switch／traffic class），誰付錢是 #62 的產品決策
2. **Workers AI judgment quota**：Clef 免費 daily quota 數小時耗盡——judgment plane MUST multi-provider
3. **單一 D1**：tiering 後 10k 可達；真到百萬級 OLTP 需求 → sharding 逃生口
4. **單 Worker＝全體同時換版**：部署走 Gradual Deployments＋expand-contract migrations
