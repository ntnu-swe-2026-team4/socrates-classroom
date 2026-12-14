# Pi Durable（PiHarness）參考

本專案的對話引擎。pi 負責 agent 迴圈的一切：transcript、input admission、模型呼叫、工具、重試、崩潰恢復。我們只寫 transport glue 與政策（extensions、gateway）。

上游：pi（https://pi.dev）由 Earendil 開發；Durable Object 宿主由 Cloudflare Agents SDK 提供（`agents/harness/pi`）。查證日期 2026-12-03（pi 1.6.1 / agents 0.34.1，以 node_modules 原始碼為準）。

## 版本配對鎖

`agents` 每個版本只對應一個 pi minor。本專案錨定 `agents ^0.34.1` 與 `@earendil-works/pi-durable` / `pi-ai` / `chord` / `pi-schema` `~1.6.1`（agents 0.34.1 的 peerDependencies 即釘這四個套件 `~1.6.1`，配對以上游發佈為準，不以記憶為準）。

- pi-durable 是 experimental，minor 升級可能改 API
- 儲存格式跨 minor 不相容：pi 1.6 寫入的 conversation（`pi.tool` v4、`pi.generation` v3），退回 1.5 的 Worker 讀不了（舊 Harness 會以 `task_too_old` 擋下）。升級是單向門，出錯只能 roll forward
- 升級時 `agents` 與 `@earendil-works/pi-*` MUST 一起評估
- pi 1.6 起有 module-global 狀態以物件身分為鍵（`providerSessionsByRuntime` WeakMap），整個 pi 圖 MUST 只解析出**一個**實體：workspace 以 `overrides["openai>undici"]` 釘死 openai 的 undici peer（否則 apps/server 經 miniflare 樹拿到 undici 7、其他套件經 jsdom 樹拿到 undici 8，pi-ai／pi-durable 裂成兩份實體，generation 以 `Cannot read properties of undefined (reading 'add')` 故障；#535 實測）。升級後以 `pnpm why undici` 與 `node_modules/.pnpm` 只有一份 pi-durable 驗證

### pi 1.6.1 帶來的原語（#535 升級時已驗證）

- **Tools that park**：tool 的 `execute()` 可回 tagged park（`{ kind: "sleep", ... }` / `{ kind: "wait", checkpoint, on, policy }`）暫時讓出，喚醒後帶 `api.wake` / `api.checkpoint` 重入；本專案尚未使用
- **Signals**：`defineSignal` + `harness.signal(taskId, ...)` 對執行中 task 遞送 typed JSON；`SignalState` 為 tagged（`{ kind: "value" }` / `{ kind: "expired" }`）
- **`onYield` / `afterTools` hook 可開 task**：回 `{ tasks }` 即 generation 的子任務（`runEndTask` 因此更名 `hookTask`）
- **`init` 歷史冷啟動**：`harness.root()` / `sessions.create()` / `sessions.fork()` 接受 pi 的 `init`，可自既有 history 建立對話（CQRS 冷啟動鋪路）
- **`rawStopReason` 與串流錯誤重試**：chat-completions 串流以 `finish_reason: "error"` 結束時，pi-ai 1.6.1 轉為 pi harness 依 retry 設定重試的錯誤；`onResponse` 對失敗回應也可見
- **上傳行為改變（agents 0.34.0 #2829）**：DO 啟動或 request handler 拋錯時，Lifecycle 不再把錯誤細節送給 client——HTTP 回通用 500、WS upgrade 以 1011 無 error frame 關閉；要客製回應實作 `onFetchError(request, error)`（回 `undefined` 用預設；本專案未覆寫，WS 錯誤語意走自有 protocol frame，不受影響）
- **WS `close()` hibernation 競態修復（agents 0.34.0 #2867）**：host `close()` 記錄進 socket attachment、跨 hibernation 存活，之後送達的 client 訊息一律丟棄

## 兩大原則

1. **pi handles everything**。agent 語意全在 pi-durable；寫 server 邏輯前先查 `packages/agent/node_modules/@earendil-works/pi-durable/dist/harness/types.d.ts`，不憑記憶。
2. **Pi Extension 四分類邊界（#498 定案）**。只有介入單場對話回合生命週期者（prompts / tools / hooks / custom entries / `fork`）才做成 Pi Extension，且 MUST 零 `Env`、零 D1、零 HTTP（只吃極窄 injected ports）；外部依賴與 provider adapter（`packages/gateway`、`mail`、D1 stores）、獨立功能（CRUD／one-shot）與 host/transport 殼層各自歸位，不再偽裝成 extension。

細節規範在 [`packages/AGENTS.md`](../../packages/AGENTS.md) 與 [`packages/agent/AGENTS.md`](../../packages/agent/AGENTS.md)，此處不重複。

## 架構位置

```mermaid
flowchart TB
    subgraph Worker["Worker（apps/server composition root）"]
        API["/api/* — oRPC REST"]
        AG["/agents/chat/:name — WebSocket"]
        RW["ReportWorkflow（packages/classroom，Cloudflare Workflows）"]
    end
    subgraph Chat["Chat DO（packages/dialogue/src/chat.ts，一執行緒一 instance）"]
        WS["ws/sockets.ts"]
        PH["PiHarness"]
        REG["registry"]
        M["models（@socrates/gateway createEndpoint）"]
    end
    AG --> WS --> PH
    PH --- REG
    PH --- M
    API -->|"finish 觸發"| RW
    API -->|"歷史讀取"| DB[("D1")]
    PH --- DB
    CHAT -->|"settled turns 投影 chat_turn_events（#534）"| DB
    RR -->|"transcripts 讀取"| DB
```

- 一個對話執行緒是一個 Chat DO instance；root session id 為 `"1"`（`ROOT_SESSION`）
- pi 的資料在 DO SQLite 的 `pi_*` 表，與 D1 的產品資料分離；跨 DO 讀取走 #534 的 D1 Read Model 投影（見[下方](#跨-do-投影534)）
- ReportWorkflow 負責報告生成（activity 級，Cloudflare Workflows step checkpoint；報告的 LLM 呼叫走 `runStructured` 單發 structured call，不開 PiHarness，#531）

## 兩層 API，不要混淆

實際上有兩層 API，介面相似但不同：

| 層                           | 取得方式                                                                   | 方法                                                                     | 用途                                                                                              |
| ---------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| `PiSession`（agents）        | `harness.session(id)`                                                      | `submit` / `wait` / `watch` / `busy` / `messages` / `setModel` / `abort` | 對話執行緒的日常驅動；`wait` 的結果帶 `text`                                                      |
| `Conversation`（pi-durable） | `harness.createConversation` / `harness.conversation(id)` / `harness.root` | `submit` / `wait` / `watch` / `configure` / `entries` / `commit`         | 建立新 conversation（含 agent profile）；`wait` 的結果**沒有** `text`，最終全文從 answer entry 取 |

`PiOperationResult.text` 只存在於 agents 層；pi-durable 的 `SettledSubmissionRecord` 沒有 text，要從 `conversation.entries({ maxEntryId: settled.answer })` 拿回答。

## 對話的驅動順序

watch 的首個值只含附掛當下的視窗；先 submit 再 `start()` 會漏掉瞬時完成的 run。順序：

```ts
const stream = await session.watch(); // 先拿 watch
stream.start(listener); // 先開始消費
const receipt = await session.submit(text); // 再送出
const result = await session.wait(receipt.operationId);
```

串流內容：首個 `view`（整份 `ConversationView`），之後每次變更是 chord `ops`。客戶端用 `applyImmutable`（`@earendil-works/chord/delta`）套用；不要自己寫 delta applier——chord 的 op 語意比直覺複雜，我們踩過。WS 層在這之上另帶 `seq`／`cursor` frame 排序與重同步機制（#640）：contract 層語意見 [`reference/api-contract.md` §5.3](../reference/api-contract.md)，客戶端 FSM 為 `packages/contract/src/ws-client-fsm.ts`。

in-flight 回覆的累計全文在 `view.docs["pi.live"].generation.message`。

### no queue

submit 一律帶 `whenBusy: "reject"`：run 進行中第二發被 `ConversationBusy` 拒絕，不排隊。這是產品決定（#110）。

### 重連

watch 沒有 event cursor（官方設計，pi 的 NOTES.md：「Events have no cursor」）；重連以 `watch({ from: newestEntryId + 1 })` 讓 window 從客戶端已有的最新 entry 之後開始。WS 層據此為每個 frame 附上 `cursor`（最新 entry id）與 `seq`，讓 client 能偵測漏收並自動重同步——協定細節 SSOT 為 [`reference/api-contract.md` §5.3](../reference/api-contract.md)。

## Extensions

行為的唯一載體。官方支援三種形狀（pi.dev/docs/latest/extensions）：單檔 `extensions/<name>.ts`（小）、目錄 `extensions/<name>/index.ts`（多檔）、`package.json` 的 `pi.extensions` manifest（帶 npm 依賴）。

本專案已裝：

- `socrates`（`packages/dialogue/src/extensions/socrates.ts`）：preamble section，依學生的介面語言取 `packages/dialogue/src/prompts/socrates.md`（zh）／`socrates.en.md`／`socrates.es.md`；語言來自學生連線的 `?lang=`（語意見 [`reference/api-contract.md`](../reference/api-contract.md)）。其後接 `topic` section：Chat DO 依 `ctx.id.name`（typed parser `parseChatThreadName`）從 D1 載入該活動的 topic（title＋statement），以 explicit 三態 `TopicCache`（`empty`／`loaded(topic｜null)`／`failed(retryAt)`）快取：載入成功後不再查 D1（查無 topic 亦為 cached `loaded(null)`），載入失敗快取 `failed` 並於 `TOPIC_RETRY_MS` 後允許重試，期間與查無 topic 同樣省略 section、只剩 preamble（#162，#598）。另有 `beforeRequest` hook（`replyLanguageHook`）：每次請求把 `REPLY_LANGUAGE_LINES[lang]`（`packages/dialogue/src/prompts/assemble.ts`）接在最後一則 user message 尾端，只改該次請求、不寫入 transcript，用來壓過學生簡體／他語輸入與舊對話的 recency bias（#429）。放在 user message 而非尾端 `role: "system"`：pi-ai 預設 `supportsMidConvoSystemMessages: false`，尾端 system 會被 `collapseSystemMessages()` 折回最前面，跨 provider 只有 user message 尾端穩定生效；prompt 註明這行由平台加上、只決定回覆語言，與防 prompt-injection 規則不衝突
- `avatar`（`packages/dialogue/src/extensions/avatar/`，#111）：afterRun hook → 透過注入的 `ClassifierRun` port 跑 Clef choice 題 → 寫 `app.emotion` entry（`{emotion, probabilities, confidence}`）
- `judgment`（`packages/dialogue/src/extensions/judgment/`，#71）：afterRun 分類 task＋`report_violation` tool → 寫 `app.violation` entry。分類時 Clef `state` 帶 `topicBlock()`，`on_topic`＝本活動辯題及由它延伸的哲學討論，與辯題無關的哲學話題記為 `other`；無 topic 時退回泛哲學定義（#162）
- `websearch`（`packages/agent/src/extensions/websearch/`，#112）：`web_search` / `fetch_content` / `get_search_content` 三 tool（形制參考 pi-web-access，裁剪至 Workers 環境，透過 `WebsearchPort` 注入）
- `conclusion`（`packages/dialogue/src/extensions/conclusion.ts`，#433）：`propose_conclusion` tool（`replay: "safe"`，以 `api.memo` 去重）→ 寫 `app.conclusion_proposed` entry，並透過注入的 `onProposed` port 讓 DO 把 kv 狀態設為 `proposed`；extension 本身不碰 DO storage。狀態機與鎖在 `packages/dialogue/src/conclusion.ts`，格式見 [`reference/api-contract.md`](../reference/api-contract.md#56-對話結束433)
- `btw`（`packages/dialogue/src/extensions/btw.ts`，#121）：side session 的 prompt section（`packages/dialogue/src/prompts/btw.md`）＋與 `socrates` 共用的 `topic` section（fork 只選 btw，看不到 socrates 的 section，故自帶，#162）＋同一個 `replyLanguageHook`（同理自帶，#429）＋`forkBtw`。**不在 host 預設 selection**：Chat DO 的 `settings.extensions` 是 getter，回傳「已安裝且非 btw」的 extensions（pi 每次 resolution 都重讀 settings），所以 root 照舊、新裝的 extension（如 `faux-replay`）自動納入；btw 只在 `root.fork(at, { agent: { extensions: [btw] } })` 的 fork 上生效。fork 繼承 fork 點之前的 entries，之後的 entries 只屬於 fork——這是 side session 不污染 root context 的機制

> 註：舊 `usage` extension 已於 #530 退役——keyed usage 歸因與額度水位檢測改由 `packages/gateway/src/endpoint/adapter.ts` 於 group stream 的 `done` 事件經 `recordKeyedUsage` port 寫入（見 [`reference/providers.md`](../reference/providers.md#9-createendpoint-契約)）。

寫 extension 的要點：

- custom entry 用 `defineEntry("app.xxx")`：不進 model context，隨 transcript 與 view 流動。情緒與違規走這個，不污染對話文字
- afterRun hook 拿到的 `HookApi` **沒有 `commit`**；要寫 entry 就回 `hookTask(Task, input)`（pi 1.6 由 `runEndTask` 更名，`afterTools`／`onYield` hook 也能開 task），在 task phase 的 `runtime.commit` 裡寫。task 由 pi 管理，crash 後恢復，`runtime.memo()` 做冪等。avatar／judgment 對 run window 內**每一筆** `pi.user` entry 各生一個 task（單 run 多筆 user input 不再只判最後一筆），judgment 的 task 在寫 `app.violation` entry 前以 deterministic key（conversation＋run window＋text hash）分頁掃描 entries，掃描範圍由 run window 的 `minEntryId` 起升冪到最新——同 key 的重複只可能是本 task 先前自己的寫入（必落在 run window 之後），因此此範圍內的掃描是精確的，與其後 conversation 新增多少 entries 無關（「只看最近 N 筆」的掃描在延遲重試時可能漏掉重複，#598）；已存在同 key 的 entry 就不再重複寫（entry 寫入與 memo 之間 crash 的重試不再產生重複違規）
- tool 用 `defineTool` + `pi-schema`（`obj` / `str` / `oneOf`）；`replay: "safe"` 的 tool 在 crash 後會重跑，其他回中斷結果

## Agent profile

每個 conversation 自帶 `AgentState`：`model` / `extensions` / `tools` / `instructions` / `maxTurns`。`createConversation` / `fork` / `root` 都接受 `agent: AgentChange`。

本專案的 profile 執行器位於 `packages/agent/src/agents/profiles.ts`，領域 profile 定義各自歸屬 `packages/dialogue/src/profiles.ts` 與 `packages/classroom/src/profiles.ts`：

- `socrates`：學生對話（root），extensions 全開
- `lookup`（#76）：查詢，websearch tools，maxTurns 3
- `topic-gen`（#77）：出題，websearch tools，maxTurns 6
- `student-report`、`class-report`（#74）、`student-indicators`（#255）、`student-engagement`（#267）、`class-report-axes`（#159）：報告 profiles，#531 起不再掛 extension 也不開 harness——每個 profile 是一張 `{instructions, tool, trafficClass, thinkingLevel}` 表列，交件「工具」是 pi-ai `Tool` 宣告（無 execute），由 `runStructured` 單發驅動並以 Zod 驗證 tool call arguments

準則：功能升格為 agent（有工具迴圈或長任務）；單發的分類（violation / 情緒）用 oneshot。profile 不寫 model——model 由 `@socrates/gateway` 依 traffic class 解析（`apps/server/providers.config.yaml`，#98）。

驅動（`runProfile`）：`endpoint.groupOf(teacherId, trafficClass)` 同步取得 group model → `conversation.configure({ model })` → `submit` → `wait` → 從 answer entry 取文。structured-output 的單發任務（報告交件，#531）不走這條迴圈：`packages/agent/src/agents/structured.ts` 的 `runStructured` 經 `endpoint.openStream` 呼叫帶 submit `Tool`（`constrainedSampling: json_schema`）的請求，取 tool call arguments 交 Zod 驗證——零 harness、零 registry，routing 仍走 `createEndpoint`。此序列由 `packages/agent` 的 compile-time typestate handle（`CreatedConversation.configure` → `ConfiguredConversation.submitAndWait` → `SettledConversation.entries`，各自只暴露合法的下一個 transition）enforce：漏 `configure` 或在 settle 前讀 entries 在 TypeScript 即編譯失敗，runtime phase guard 與 single-use consumption 僅作 defense-in-depth，且 phase 只記錄已完成的 transition——`configure` 被 reject 後 handle 仍停在 created 可重試，不會讓後續 submit 走在未配置的 model 上（不得靜默走 default model，ZDR 合規，#593）。回傳為三態 discriminated union（`text` / `payload` / `failed`），不再以空字串組合編碼——有答案但無 assistant 文字時 settle 為 `failed`（`empty_answer`），route shell 一律經 `profileTextOf` 解碼。models 與 registry 由呼叫端傳入，MUST 與 harness 同一實例——registry 訂閱與 faux 狀態都是 per-instance，另建一份拿不到（踩過）。

## Fallback members

`createAI` 的 model options 原生支援 fallback 鏈：

```ts
const model = ai(head, { fallback: [leg1, leg2] });
```

行為（`agents/dist/models/pi-ai/models/fallback.js` 源碼）：

- members 陣列無上限，依序嘗試
- member 在**吐出任何內容之前**以 error 結束 → 換下一 member；已吐內容 → committed，之後的 error 直接往上拋（不重複輸出）
- `start` / `text_start` 等只宣告不帶內容的事件不算產出（held back），換成員乾淨
- 被放棄的 members 記錄在回答的 `cloudflare-fallback` diagnostic

綁定機制（本專案實證）：options 存在 model object 的 `MODEL_OPTIONS` symbol。pi generation 經 `Models.getModel(ref)` 取得 provider catalog 的原物件（引用，非拷貝），symbol 保留，provider 層的 `streamWithFallback` 就會生效。所以 `packages/gateway/src/endpoint/adapter.ts`（`modelsBundleOf`）包裝 provider 的 `getModels`，把鏈首換成帶 fallback members 的版本。鏈的順序來自 `providers.config.yaml`，程式碼裡沒有模型 id。

## 設定與恢復

`Harness.open` 的 `settings`：`retry: { enabled: true, maxRetries: 5, baseDelayMs: 1000 }`（指數退避 1/2/4/8/16 秒）、`afterFailedRun: "continue"`、`compaction`（見下節）。

### Compaction（#680）

`settings.compaction` 是 `DIALOGUE_COMPACTION`（`packages/dialogue/src/dialogue-core.ts`）：`reserveTokens` 8192、`keepRecentTokens` 8000、`backgroundTokens` 0，只在模型回 context overflow 時壓縮。

- 對話跑在 group model 上，group model 回報的是 availability 第一順位的 window（平台預設 workers-ai glm-5.3，1,048,576），blocking 門檻 `window - reserveTokens` 在平台上碰不到。每一輪實際可能被路由到 window 較小的成員，例如 131,072 的 glm-4.7-flash 或老師自備 key 的模型；成員回 overflow 時，pi-durable 先壓縮再重送一次（overflow 不走 retry，每個 generation 只壓縮一次）
- pi-durable 預設的 `keepRecentTokens` 是 20000：估算的整段對話不到 20000 token 時找不到切點，overflow 也不壓縮，那一輪直接失敗。131k 的 glm-4.7-flash 用預設值也會在 overflow 時壓縮，差別主要在 window 小的 BYOK 模型；8000 讓切點較早存在，壓縮後保留最近約 8000 token 的原文，摘要最多用 `reserveTokens` 的 80%
- 不開背景壓縮：壓縮點之前的發言會從 active context（`session.messages()`）消失，模型只看得到摘要，所以只在不壓縮就會失敗時才壓縮。壓縮只追加一筆 `pi.compaction` entry，不刪任何 entry：報告讀 D1 Read Model（`entries()` 投影，見跨 DO 投影），`app.violation` 合規紀錄留在 entry log，WS view 走 `watch()` 與 `entries` RPC 讀 entry log 而不是 active context，三者都不受影響
- system prompt（`socrates` preamble 與 topic section）每次請求重新 render；摘要的輸入不含 system 訊息，壓縮後的下一次請求照樣送出完整 system prompt；壓縮後 pi-durable 會重新附上完整的 system entry 與 tools，`report_violation` 仍在。`judgment` extension 對每個 run 的 `pi.user` entries 分類（`entries()`，不經 context view），也不受影響
- token 估算用 pi-ai 的「字元數 / 3.5」，中文會低估，實際保留的原文 token 比 8000 多。window 很小的 BYOK 模型（例如 24k）遇到很長的中文對話，壓縮後重送仍可能 overflow；中文 system prompt 約 9,400 字，8k window 的模型本來就放不下
- 壓縮要靠 pi-ai 的 `isContextOverflow` 認出成員回的錯誤文字。z.ai、OpenAI、OpenRouter 等有列在它的 pattern 裡，Workers AI 沒有專屬 pattern，glm-4.7-flash 實際 overflow 時回什麼尚未驗證；認不出來時那一輪照舊失敗
- 設定的是 **harness-wide** 的 `HarnessSettings.compaction`（`dialogueHarnessSettings`，Chat 與 SoloChat 共用 `createDialogueCore`）。policy 各欄位依 conversation model override → model overrides → conversation → harness-wide 順序解析，harness-wide 是最後一層 fallback。本 workspace 現無任何 conversation 級 compaction 設定（唯一 `configure` 呼叫只設定 model），若未來加入 MUST 重新審視此設定
- 測試：`packages/dialogue/test/compaction.test.ts`（1M window 的 faux group model，成員超過上限回 z.ai 的 overflow 錯誤，跑 40 輪）；設定回歸釘：`packages/dialogue/test/dialogue-core.test.ts`

### Run deadline（#148/#597）

每個被受理的 run 在 submit 成功**之後**才 push deadline job（`RUN_TIMEOUT_MS` 120 秒），job 只在 `receipt.accepted` 後存在，所以孤兒 job（從未 submit 的 operationId）不會被創造。同一 session 的 submit 與 deadline 判定經 per-session gate 序列化：deadline job 觸發時 `settleRun` 先 `wait`（鎖外），再於鎖內以 job 仍存在為前提做判定——`done`／`aborted` 清除 failure 記錄，逾時或其他 unanswered 寫入 failure 並廣播 `llm_unavailable`，`not_found`（run 從未提交，例如升級前殘留的舊格式 job）直接取消 job、**不**發假 failure。settle 判定本身是純函數 `settlementOf(result)`。

### Socket 生命週期（#595/#598）

`ws/sockets.ts` 以單一 in-memory `ConnectionState`（identity × `SessionBinding` × watch generation）取代三個平行 Map。`SessionBinding` 是 tagged union：`unbound`／`root`／`btw(session)`，唯一的轉移是 `bindBtw`（任何狀態可進 btw，永不回到 unbound/root）。refuse／revoked／unavailable／close／error 全部走同一 teardown：停 watch、刪 record、清 persisted attachment。每個 watch 帶 monotonic generation，被取代的舊 watch listener 不再送 ops、其自然結束也不觸發 re-watch（亂序與殘留 watch 都不可能）。綁定的 btw session 消失後（dispatch 前以 `sessions.list()` 驗證），訊息回 `UnknownSession`，不會轉投 root；hibernation 喚醒（`reattach`）時同樣驗證，死綁定保留、只跳過首個 watch。

身份來源（#533）：DO 不再讀 cookie 或身份 D1——升級請求由 edge（`apps/server/src/edge-auth.ts`）驗證後注入 `Principal` header，DO 只做純綁定（`grantedFor === ctx.id.name`）與純 `canSubmit`（participant 綁定＋`maySubmit` 能力）；per-message D1 revalidation 已移除，改由 push 撤銷：`disconnectUser` 透過 `connectionsOf` port 同時涵蓋 live 與 hibernated socket，驅逐後的撤銷推送也有效；member identity 另帶 edge 鑄造的 `expiresAt`，DO 在 reattach 與 submit 閘門以純比較強制 session 到期 —— push 遺失時 socket 至多存活到重連或到期為止。

睡覺中的任務靠 `onWake` 喚醒，`PiHarness` 把它接上 DO alarm（`Lifecycle.install(this).use(this.harness)`），物件其他時間可休眠。

恢復：DO 被驅逐或崩潰 → alarm 重啟 → pi 從最後 checkpoint 續跑。模型串流中斷保留已收到的部分，計入 retry。`replay: "safe"` 的 tool 重跑，其他回中斷結果。連續崩潰 `restartLimit`（預設 5）次 → 任務 parked，`onReport` 收到 `task_interrupted`。

孤兒 run（設計決定，#110）：WS 斷線時 run 繼續跑完，回應照樣進 transcript——學生回來看得到完整回答。佔用秒級（回覆 ≤3 句），不取消。

registry MUST 是 DO 的 instance field：pi 對 registry 的訂閱持續到 Harness 關閉，而 evicted object 永不關閉，module scope 的 registry 會跨實例洩漏（官方文件明言）。

## 跨 DO 投影（#534）

pi 的 append-only entry log（DO SQLite，`pi_*`）就是 conversation 狀態的 transactional outbox——entry 寫入與對話狀態共享同一個 transaction。`TurnProjection`（`packages/dialogue/src/turn-projection.ts`）以 cursor watermark 把 root conversation 的 entry log drain 成 D1 Read Model（`chat_turn_events`：versioned turn／role／text／emotion／violation events 與對話生命週期事件 `conclusion_proposed`／`concluded`，一 entry 一 row；後兩者由 `app.conclusion_proposed`／`app.concluded` 映射，`concluded` 的 `occurred_at` 取該紀錄的 `at`，#666）:

- **掃描吃完整 log，不吃 active context**：`entries({ minEntryId: checkpoint + 1 })` 升冪分頁——auto-compaction 截斷 `messages()` 的 active context 不會截斷投影
- **原子 watermark**：events insert（PK `(activity_id, participant_id, entry_id)` 冖等）與 checkpoint 推進（`last_entry_id`、`projector_version` 皆取 `MAX`）同一個 D1 `batch()`——crash／eviction／並發 drain 重放靠 PK 與 monotonic guard 收斂，duplicate events 不可表現
- **Projector 版本（#704）**：checkpoint 記錄寫入它的 projector 版本（`CHAT_PROJECTOR_VERSION`，`@socrates/contract`）。投影邏輯新增 event kind 時遞增版本；版本較舊的 checkpoint 下次 drain 從第一個 entry 重掃（PK 冖等，已投影的列不變），掃完最後一頁才寫入新版本，中途中斷的掃描以 `CHAT_PROJECTION_SCAN_INCOMPLETE`（0）標記並在下次 drain 重來。migration 040 把既有 checkpoint 標為版本 1，補上 #648 至 #685 之間結束討論卻缺 `concluded` 事件的對話
- **turn 連續性**：turn 計數與 annotation 時間戳由已投影前綴（`projectionHeadOf`）seed，跨 dispatch 的掃描窗口不失憶
- **觸發點完備**：submit 受理、run settlement（`RunDeadlineTracker` notify）、panel 遇 `unknown` 或 projector 版本過舊者的 bucketed backfill（活動結束後仍會觸發）、report／slots 讀取前的 `projectAll()`（report 為無條件 drain-before-read；slots 僅對無 checkpoint 或 projector 版本過舊者）；lifecycle job durable（alarm 驅動）。終止採兩段式確認（`drain` → `confirm`）：一次 dispatch 觀察到 quiet（無新 entry 且 root 閒置）後再排程一次確認 pass，第二次仍 quiet 才停止——emotion／violation task 的 entry 與 terminal commit 落在末輪掃描後的 D1 寫入窗口內也不會被滯留在 checkpoint 之後（殘餘機率為兩次窗口同時命中的平方級，report 路徑另由 drain-before-read 消除）
- **取捨**：投影為 eventual consistency（drain 排程延遲 2 秒，與舊 `LiveProgressProjection` 相同節奏，前端互動路徑零新增工作）；報告讀取為 read-your-writes（backfill await）；面板對「無 checkpoint 且活動早於 Read Model」顯示 `unknown` 並由 backfill 收斂，對新活動信任「無 checkpoint＝空對話」的 sound default
- 退役物：`LiveProgressProjection` alarm、`activity_live_progress` 表、`Chat.transcript()` RPC（老師面板／test-mode slots／報告輸入全部改讀 D1）

## 測試

`LLM_PROVIDER=mock` 或無 `AI` binding 時註冊 faux provider（測試 runner 以 `FAUX_TOKENS_PER_SECOND=100` 加速，見下方 test-only vars）：

```ts
const faux = fauxProvider({ tokensPerSecond }); // FAUX_TOKENS_PER_SECOND 控制時序
faux.setResponses([fauxAssistantMessage([fauxText("…")])]);
```

- 斷言只驗形狀（entry kind / 角色 / 非空文字），不驗內容
- test-only vars 集中在 `apps/server/wrangler.vitest.jsonc`（值為 fixture，與 production secrets 同名但非真實憑證）：`FAUX_TOKENS_PER_SECOND=100` 加速串流（production faux 依 config；faux 是「每次 generation 前 `appendResponses([script])` 重補預設 reply」的 queue，需要 run 跨越時序窗口的測試 MUST 先 `setResponses([長回應])` 覆寫——見 chat.test.ts 的 run deadline 測試）、`REPORT_ALARM_BACKOFF_MS` 把 ReportRunner 的 alarm retry backoff（production 依 `providers.config.yaml` `report.alarmBackoffMs`，4s 起跳）壓到近零；兩者只在測試 runner 生效，production 不設
- faux 的 response factory 裡不能 `require()`——workerd 模組解析失敗，要用頂層 import（踩過）
- responses 耗盡後 faux 回 error（`No more faux responses queued`），測試要設足夠的 responses
- WebSocket 測試用真 DO＋真升級；`tests/helpers.ts` 的 `routeAgentRequest` shim 一律走真 Worker 入口，edge principal hook 不可繞過（直接打 SDK router 會繞過授權）；首幀是 SDK 的 `cf_agent_identity`，斷言用 `frames.some(...)` 而非 `frames[0]`
- 升級請求 MUST 帶 `Sec-WebSocket-Protocol: socrates.v2`（#639）：測試 helper 的 upgrade headers 加上該 header；未帶會被 close `4002 protocol_version_mismatch`，hello 永不到達。Worker 入口（`apps/server/src/index.ts`）在 101 時 echo 該子協定——瀏覽器要求 echoed，否則握手失敗
- 回合收尾斷言用 `settled` event（`operationId` 配對 submit 時自帶的冪等鍵），response 只是 admission receipt
- eviction 測試：`evictDurableObject(stub)`，傳 stub 而非 `(namespace, id)`

## 已知限制

| 項目                                      | 影響                                                                                                                                                                                                                                                                                                       |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| watch 無 event cursor                     | 重連靠 `from`（window 起點），官方設計                                                                                                                                                                                                                                                                     |
| 自訂 doc 不 mount `view.docs`             | view 只 mount 內建 doc（`MOUNTED` 列表寫死）；自訂狀態走 custom entry，或 `harness.watchDoc`（per-address watch）                                                                                                                                                                                          |
| doc / commit 不跨 DO                      | `Session` 綁 storage，`observeCommits` 只見本 DO 的 conversation——跨 DO 聚合（例如老師面板）不能靠 pi doc（#73 調查）                                                                                                                                                                                      |
| 儲存格式跨 minor 不相容                   | 升級單向門                                                                                                                                                                                                                                                                                                 |
| DNS rebinding 殘餘                        | websearch 的 SSRF 防護在 URL 層（WHATWG 正規化＋私網/協定/NAT64 檢查）；Workers 無 DNS pre-resolution hook，故依賴：per-hop `validateUrl`＋redirect 目的地須同站（sameSite）＋Workers egress 隔離。2026-11-10 起搜尋與抓取對全網開放（allowlist 與 search-hit 閘門移除），DNS rebinding 殘餘為已接受的邊界 |
| 同一學生多分頁                            | 兩分頁共用同一 Chat DO：另一分頁 run 失敗的 id-less 廣播會清掉本分頁 pending（單分頁是主流情境，接受）                                                                                                                                                                                                     |
| report transcript 走 `session.messages()` | 報告路徑已於 #534 改讀 D1 Read Model（`entries()` cursor 投影，不受 compaction 截斷）；仍吃 `messages()` 的只剩 `SoloChat.transcript()`（目前沒有呼叫端）；overflow 觸發 compaction（#680）後它只剩壓縮點之後的發言。WS view 走 `watch()` 與 `entries` RPC，不經 `messages()`                              |

## 來源

- Pi harness（Agents SDK）：https://developers.cloudflare.com/agents/harnesses/pi/
- Models for pi-ai（fallback / byokAlias / sessionAffinity）：https://developers.cloudflare.com/ai-gateway/integrations/pi-ai/
- Extensions / Packages：https://pi.dev/docs/latest/extensions 、 https://pi.dev/docs/latest/packages
- pi-durable README（hooks / tasks / docs 的權威）：https://github.com/earendil-works/pi/tree/main/packages/durable
- pi-ai README（providers / classify / cross-provider handoffs）：https://github.com/earendil-works/pi/tree/main/packages/ai
- 官方範例（sockets / view / mirror 模式）：https://github.com/cloudflare/agents/tree/main/examples/next/harnesses/pi
- pi-router / pi-fallback-provider（gateway 參考）：https://pi.dev/packages/pi-router 、 https://pi.dev/packages/pi-fallback-provider
