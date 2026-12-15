# LLM Providers 參考

> 更新日期：2026-12-02
> 配套文件：[`guides/deployment.md`](../guides/deployment.md)（Cloudflare CLI）、[`architecture/pi-durable.md`](../architecture/pi-durable.md)（Pi Durable）、[`decisions/provider-benchmarks.md`](../decisions/provider-benchmarks.md)（歷史評測與延遲報告）

## Pool 定位

| 角色                     | Provider                        | 模型                                       | ZDR                                        |
| ------------------------ | ------------------------------- | ------------------------------------------ | ------------------------------------------ |
| 開發專用                 | GLM Coding Plan Global（`zai`） | GLM-5.3 / GLM-5.3-Flash                    | ✗（且條款禁產品後端）                      |
| 生產主力（priority 1）   | CF Workers AI（`AI` binding）   | `@cf/zai-org/glm-5.3`                      | ✓（官方明文 Zero retention + No training） |
| 中繼（priority 2，#708） | CF Workers AI（`AI` binding）   | `@cf/deepseek-ai/deepseek-v4.1-flash-1017` | ✓（同上）                                  |
| 壓底（priority 3）       | CF Workers AI（`AI` binding）   | `@cf/zai-org/glm-4.7-flash`                | ✓（同上）                                  |

**學生流量（生產鏈）全 ZDR；Coding Plan 不碰學生資料。**

> 2026-11-10：自架 DGX Spark 成員已**退出產品線**（硬體不穩定，非暫時性移除）。未來若重啟 self-hosted 端點，走 **admin 設定的 custom URL**（runtime 值）——這與現行 build-time 編譯進 bundle 的 `providers.config.yaml` 機制不同，需要獨立設計（含：runtime URL 值的傳遞管道、`baseUrlEnv` 憑證宣告，以及 provider 進入 models registry 的註冊路徑——現行 `modelsBundleOf` 只註冊 pi builtin catalog 與 `AI` binding 成員，config 宣告的 platform `openai-completions` provider 不會自動可服務）。該機制另案追蹤，本文件僅記錄方向、不含實作。
> fallback MUST **鎖模型白名單**（只准 0-day retention 的模型），不能只鎖 provider。

---

## 1. 自架 DGX Spark ×2（歷史紀錄，已退出產品線）

- **端點**（來源：`~/.pi/agent/models.json` 的 `dgx-spark-x2`；對外一律經 **Cloudflare Tunnel** 暴露，原文 IP 已移除，內網位址見 team 內部紀錄）：
  - 2× DGX Spark — GLM-5.3-Flash EXL3，1M ctx（僅此一組，無其他 Spark）
- **協定**：`openai-completions`、`apiKey: none`
- **compat 設定**（必抄）：`supportsDeveloperRole: false`、`supportsReasoningEffort: false`、`maxTokensField: "max_tokens"`
- **併發 4**（團隊實測）、token 無上限、ZDR 本質成立
- ✅ **外部連通已定案：Cloudflare Tunnel**（團隊確認會把自架推理服務掛上 Tunnel）。設定時注意：(1) 用 Access policy 限制只有自家 Worker 能呼叫；(2) Tunnel 會多一跳（學生 → CF edge → tunnel → 實驗室網路 → Spark），爆發期延遲要實測；(3) 自架端點的 prompt cache 策略由推理伺服器決定，與 `x-opencode-session` 式親和無關。
- 容量估算：4 併發 × 短回覆（≤3 句）≈ 60–120 輪/分鐘，一班爆發期學生排隊數秒。
- **Serving stack**：[MiaAI-Lab/GLM-5.3-Flash-EXL3-2x-DGX-Sparks-TensorFold](https://github.com/MiaAI-Lab/GLM-5.3-Flash-EXL3-2x-DGX-Sparks-TensorFold)（engine：[ashhart/TensorFold](https://github.com/ashhart/TensorFold)，Zig、CUDA backend；recipe 跑 TensorFold v0.6.0＋96 patches）——2× DGX Spark（GB10 128GB，CX7 互連 TP=2）、4 concurrent、完整 1,048,576-token context、kept-state pool（NVMe spill tier，shared system prompt 跨對話保狀態）
- ⚠️ **容量狀態（2026-11-04，team lead 回報）**：大部分時間 **memory ~95% 滿載**——既有推理（GLM-5.3-Flash EXL3，2× Spark TP=2）已占滿，**不可再加 self-hosted 工作負載**：whisper STT、Clef 判斷模型、TTS 的「自架 DGX」選項全部出局（#55、#56 的自架評估項視同關閉）。自架擴容＝加機器（新 catalog entry），不在現有 DGX 加載。

## 2. OpenCode Go（第一溢位）

- **Provider**：pi 內建 `opencode-go`（env：`OPENCODE_API_KEY`）；端點 `https://opencode.ai/inference/go/…`（依模型走 openai chat completions 或 anthropic-messages）
- **官方用量**（每模型請求估算，依典型用量換算）：
  - Go $10/月：GLM-5.3-Flash **6,320 req/5h**・15,790/週・31,580/月；GLM-5.3 220/5h
  - Go Plus $40/月：GLM-5.3-Flash **18,960/5h**、GLM-5.3 1,760/5h
  - Go Teams $20/人/月：每人獨立額度（約 Go +5%）
- **併發**：未公布數字；設計上多工作階段（要求自報 user-agent + 每對話固定 `x-opencode-session`，可貼 prompt-cache 節點）
- **ZDR（官方每模型 Privacy 表）**：GLM-5.3-Flash／GLM-5.3／GLM-5.2／Kimi／Qwen／MiniMax／MiMo 等 = training: Not used + retention: **0 days** ✅；⚠️ Grok／GPT Luna／Claude Haiku = 30 天、Muse Spark／Iceman = **會拿資料訓練**（不可進 fallback）、DeepSeek = 0 days 但協議按月續約（現至 2026-11-30）
- **條款**：沒有「僅限產品內」硬規定（"designed for OpenCode and other coding agents that produce similar types of requests"），第三方客戶端有官方 Harnesses 文件；我們不是 coding agent 屬灰色地帶，**上線前寄信問官方**
- **客戶端要求**：`User-Agent: socrates-classroom/1.0`（勿用泛用 SDK 名）+ 每對話執行緒一個固定 `x-opencode-session`

## 3. GLM Coding Plan Global（開發專用）

- **Provider**：pi 內建 `zai`（env：`ZAI_API_KEY`）；OpenAI 相容端點 `https://api.z.ai/api/coding/paas/v4`（另有 Anthropic `/api/anthropic`、Responses `/api/v1`）
- **模型**：僅 GLM-5.3、GLM-5.3-Flash（coding plan 限定；一般 BigModel key 要另外自訂 endpoint）
- **用量**：5 小時 + 每週雙窗口。credits 制：Lite 2,000/5h・10,000/週、Pro 12,000・60,000、Max 28,000・140,000；離峰五折，峰時（週一～五 14:00–18:00 UTC+8）Flash 0.4×／5.3 為 1.2×／3×。對話用量用不完
- **併發**：官方不公布數字（只說 Max > Pro > Lite、動態調整）；社群實測 Lite/Pro ≈ **1**、Max 動態約 30，且有 5→2→1 收緊前例（zai-org/GLM-4 #802）
- **條款**：⚠️ 「限官方支援工具與產品環境」（ZCode／Claude Code／Cline／Roo Code／Kilo／Goose／OpenCode…）＋「禁止帳號共享／多用戶」→ **不可當課堂產品後端**，僅開發與老師個人助理
- 錯誤碼對照（cooldown 分類見 `packages/gateway/src/gateway/ledger.ts`）：1302/1305 限流過載、1308/1310/1316/1317 窗口用盡、1313 公平使用限速、1309 訂閱過期

## 4. CF Workers AI（壓底）

- **接入**：`AI` binding——`agents/models/pi-ai` 的 `createAI({ binding, id })`（回 pi-ai Provider，id `cloudflare`，靜態清單＝全部 Workers AI id）；直接 `env.AI.run` 亦可
- **免費額度（2026-11-05 官方 pricing/limits 查證）**：**10,000 Neurons/day**（Free 與 Paid 方案皆有，00:00 UTC 重置）；超過按 **$0.011/1k Neurons**（需 Workers Paid）。⚠️ **local dev（wrangler/vite remote）的推論也計入 limits**
- **付費模型清單**（需 Workers Paid **或** 預付 AI Gateway credits）：`@cf/zai-org/glm-5.2`／`glm-5.3`／**`glm-5.3-flash`**、`@cf/moonshotai/kimi-k2.6`／`kimi-k2.7-code`、`@cf/deepseek-ai/deepseek-v4*`——**注意：`@cf/zai-org/glm-4.7-flash` 不在清單（免費 neurons 可用）**
- **速率**：文字生成預設 **300 req/min**；付費清單模型：標準計費 **20 req/min**、預付 credits **50 req/min**（每帳號每模型）
- **壓底策略（同模型不換腦，#708 修正範圍）**：`@cf/zai-org/glm-5.3`＝與自架頭部同 z-ai glm-5.3 家族（failover 語氣連續，#401 拍板；舊主力 `glm-5.3-flash` 已於 2026-11-20 下架，見 §8）→ 排第一，402/403（未付費）由 breaker 降級 → `@cf/deepseek-ai/deepseek-v4.1-flash-1017`（#708，2026-12-06 加入中繼：與 5.3 同為 1,048,576 window，head concurrency 滿載或 cooldown 期間的輪次不再落入 131k 成員而 context overflow 失敗；$0.30/$1.20 per 1M、官方 model 頁明載 function calling、2026-12-06 查證不在 #670 tool deny-list；rate limit 付費清單檔（標準 20 rpm；unified billing 下 50 rpm，見下方 Unified billing 條目））→ `glm-4.7-flash`（免費 neurons、300 rpm、131,072 window）收尾，僅在前面兩個成員都不可用時承接短對話。**#401 語氣連續性的範圍限縮**：由 head 承擔（絕大多數輪次不換腦）；131k overflow 失敗（一輪完全沒有回應）的代價大於一次換腦的語氣差異。**部署前提：正式帳號需 Workers Paid 或 AI Gateway credits**，Free 對 5.3 回 403
- **AI Gateway credits（2026-11-05 官方 Unified Billing）**：**純預付、無免費月度額度**，購買收 5% 手續費（僅信用卡）；推論價格 pass-through。Web Search API（ceramic $0.25/1k）與付費清單模型都吃這個——**402 web_search_payment_required＝credits 為零**，載入後即通。**Unified billing 已切（2026-11-23）**：`createAI` 以 gateway id `default` 路由 Workers AI 推論（[`endpoint/adapter.ts`](../../packages/gateway/src/endpoint/adapter.ts)，與 websearch 同一個 gateway、同一份餘額），付費清單模型因此吃 50 rpm 檔；gateway 的 logging/caching 維持關閉（ZDR 底線）
- **語音模型（2026-11-05 官方目錄查證；TTS 於 2026-11-27 重新查證）**：
  - STT：`@cf/openai/whisper-large-v3-turbo`（ZDR yes、$0.000513/audio-min）；binding 輸入＝base64 字串（schema `audio: string｜{body,contentType}`）
  - TTS：`xai/grok-tts`（[`providers.config.yaml`](../../apps/server/providers.config.yaml) `voice.tts`）。third-party 模型，經 AI Gateway 走 Unified Billing：Cloudflare 代管 xAI 憑證、從 credits 扣款；`env.AI.run` 未指定 gateway 時走 `default`。模型頁標「Zero data retention: Yes」，**$0.000015/字元**，條款為 xAI Terms of Service
    - binding 輸入（物件直接傳，不包 `input`）：`text`（1 至 15000 字）＋`language`（**必填**，BCP-47 或 `auto`；官方列 20 種語言加 `auto`，含 `zh`、`en`、`es-MX`、`es-ES`，沒有單獨的 `es`；schema 未設 enum）＋`voice_id`（預設 `eve`，內建 eve/ara/rex/sal/leo；[`orpc/voice.ts`](../../packages/dialogue/src/orpc/voice.ts) 固定用 `rex`）；`output_format` 預設 MP3 24 kHz／128 kbps
    - 回傳：`env.AI.run` 回傳值的 `.result.audio`（模型頁範例形狀；output schema 列為 `audio`）＝presigned R2 URL（MIME 依 codec），server 端 fetch 後串流給前端，不再是 base64
    - ZDR 範圍：Unified Billing 文件明文 ZDR 只適用 Cloudflare 代管憑證的請求，不適用 BYOK，也**不控制 AI Gateway logging**；`default` gateway 本身的 ZDR 設定是否開啟**未查證**（見待辦）
  - `@cf/myshell-ai/melotts`（**已下架**，#119 之前的 TTS）：Cloudflare 2026-11-05 changelog 宣布下架，原訂 2026-11-15，延至 **2026-11-20**，之後回 HTTP 410（error 5028），官方建議替代為 `@cf/deepgram/aura-2-en`。#119（2026-11-10，`7dd074d6`）提前改用 grok-tts，commit 另記 melotts 的 zh 輸出是英語口音的亂碼。舊介面留紀錄：參數 `prompt`＋`lang`，回 base64 WAV
- **ZDR**：`@cf/` 模型官方明文「Zero data retention」+「No training」；third-party 模型的 ZDR 範圍見上方 TTS 條目；⚠️ 例外：**AI Gateway 開 logging/caching 會存內容**——學生流量不要開

### 平台 token 計量（#211）

`live` 的 group stream 使用 `platform` credential 時，gateway 會在 `done` 或 `error` 事件收到正數 `usage.totalTokens` 後，透過 `recordPlatformUsage` 寫入 D1 `platform_usage`。每筆記錄包含 UTC 時間、traffic class、路由 provider、選用的 model ID 和 token 數。輸入欄位扣除 cache，`cache_read` 和 `cache_write` 分列。彙總請加總 `total_tokens`，避免重複加計 cache 或 reasoning。

情緒和違規分類由 `oneShot` 呼叫 catalog 指定的 classifier。live 回應符合 [Clef Flash output schema](https://developers.cloudflare.com/workers-ai/models/clef-flash/schema-output.json) 時，將 `usage.input_tokens` 和 `usage.output_tokens` 分列，兩者總和為正整數時記一筆 `judgment`。模型目前按 [input tokens 計價](https://developers.cloudflare.com/workers-ai/models/clef-flash/)，每百萬 input tokens 為 USD 0.038，output tokens 不收費。成本估算需依模型使用可計費的欄位。

`teacher_id` 沿用路由的帳戶範圍。教室使用教師 ID，已登入的個人對話使用本人 ID。無歸屬、`platformOnly`、分類器歸屬查詢失敗或帳戶已刪除時保留 `NULL`，不推定付款人。表內不存對話內容或金鑰。teacher 與 admin BYOK 仍分別記入既有的 keyed usage 表。mock、沒有 token 用量的回應及語音 `oneShot` 不計入此表。

收到終止事件後停止 provider stall 計時。用量記錄另有五秒的等待上限，含分類器歸屬查詢。記帳失敗或逾時會留下警告，原回應照常送出。逾時時尚未送出的寫入會略過，已送往 D1 的寫入仍可能完成，不會重送。

2026-12-15 查核三個 binding model 的官方單價，單位為 USD／百萬 tokens。表內價格僅供估算，未折抵[方案內含的免費 Neurons](https://developers.cloudflare.com/workers-ai/platform/pricing/)。設定中的 `cost: free` 表示可使用免費額度，超額仍可能產生費用。

| Workers AI model                                                                                     |  Input | Output | Cached input |
| ---------------------------------------------------------------------------------------------------- | -----: | -----: | -----------: |
| [GLM-5.3](https://developers.cloudflare.com/workers-ai/models/glm-5.3/)                              |   1.40 |   4.40 |         0.26 |
| [DeepSeek V4.1 Flash](https://developers.cloudflare.com/workers-ai/models/deepseek-v4.1-flash-1017/) |   0.30 |   1.20 |        0.006 |
| [GLM-4.7 Flash](https://developers.cloudflare.com/workers-ai/models/glm-4.7-flash/)                  | 0.0605 |   0.40 |       未另列 |

平台額度仍需量測完整課堂、逐輪判斷與報告成本。這份紀錄不會寄出通知、限制用量或切換模型。

## 5. OpenRouter（聚合器／BYOK 路由）

- **接入**：pi 內建 `openrouter`（env：`OPENROUTER_API_KEY`）；Cloudflare AI Gateway 的 provider-native 清單也含 OpenRouter（可直接 BYOK 走 gateway）
- **GLM 可用性與價格**：`z-ai/glm-5.3-flash` $0.0285/M input・$0.0923/M output（1M ctx，**比 Workers AI 的 glm-4.7-flash 便宜一半以上**，且就是自架同款模型）；35+ providers 自動 failover、3 天 uptime 100%；`z-ai/glm-5.3` $0.0699/$1.40；`GLM Flash Latest` 自動跟最新；batch 版再低（$0.05/$0.18）
- **速率**：付費模型無固定帳號 RPM（全域容量調度、依模型不同）；免費 `:free` 模型才有 20 RPM・50–1000 req/day
- **ZDR**：帳戶／guardrail／per-request 可強制 `zdr: true`——只路由到 0-day 端點、失敗就報錯（fail closed）；OpenRouter 本身不留 prompts/responses（除非自願開 logging 或同意資料使用換 1% 折扣——**保持關閉**）；訓練選擇退出是帳戶級設定（付費／免費分開）
- **BYOK**：60+ providers；免平台費額度按 list-price 推理價值計（Pay-as-you-go **$25k/月**、Enterprise $200k），超出收 5%；可選 key 額度用盡時 failover 回 OpenRouter 路由

## 6. BYOK 模式（三種層次；定案見 #82）

| 層次                                | 機制                                                                                               | 適用                                                     |
| ----------------------------------- | -------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| AI Gateway BYOK                     | key 存 CF gateway，Worker 完全不碰 key；僅限 provider-native 清單（**無智譜**）                    | 想統一觀測/計費且只用清單內 provider 時                  |
| OpenRouter BYOK                     | 60+ providers、統一 API 與分析；$25k/月內免費、之後 5%                                             | 用自己的 Z.AI/其他 key 但要 OpenRouter 的路由與 failover |
| **產品級 teacher keys（#82 定案）** | 老師一 provider 一把 key（加密存 D1，`sort_order`＝provider 鏈序）；學生無 BYOK 入口，一律走平台鏈 | 學生流量合規責任單一（平台鏈全 ZDR）；byok 端點已退役    |

## 7. Judgment 模型（逐輪違規與情緒分類）

- **用途**：逐輪違規標記與頭像情緒分類——每則 assistant reply 後背景非同步執行，不進對話主迴圈（設計見 [`decisions/scale-design-v2.md`](../decisions/scale-design-v2.md) D9）。兩者皆使用 `@cf/cloudflare/clef-flash`（[`avatar/index.ts`](../../packages/dialogue/src/extensions/avatar/index.ts)、[`judgment/classify.ts`](../../packages/dialogue/src/extensions/judgment/classify.ts)，透過注入的 `ClassifierRun` port）。violation 分類讀取學生原話，適用與 generation 相同的 ZDR 硬門檻。
- **候選對照**：

| 候選                            | Provider                      | 模型                              | ZDR                 | Input 價格                 | 定位                                                                                        |
| ------------------------------- | ----------------------------- | --------------------------------- | ------------------- | -------------------------- | ------------------------------------------------------------------------------------------- |
| Clef-flash                      | CF Workers AI（`AI` binding） | `@cf/cloudflare/clef-flash`（9B） | ✓（官方明文）       | $0.038/M・3,455 neurons/M  | 主力（[`providers.config.yaml`](../../apps/server/providers.config.yaml) 的 `classifiers`） |
| Clef                            | CF Workers AI（`AI` binding） | `@cf/cloudflare/clef`（27B）      | ✓（官方明文）       | $0.240/M・21,818 neurons/M | 備選（未設定）                                                                              |
| Jev（直連）                     | TypeSafe（`api.typesafe.ai`） | `jev-latest`                      | ✗（一般帳戶無 ZDR） | $0.042/M                   | 不採用                                                                                      |
| Jev（經 OpenCode / Workers AI） | OpenCode Zen / CF             | `jev-1.13*` / `typesafe/jev*`     | ⚠️ 未證實           | $0.042/M                   | 不採用                                                                                      |

- **Clef 規格與約束（2026-11-08 查證）**：
  - Context window：`clef` 65,536 tokens、`clef-flash` 24,576 tokens；output 不計費，共用 Workers AI 帳號層級 10,000 Neurons/day 免費額度。
  - 題型採 `choice`：violation 選項見 [`ViolationType`](../../packages/contract/src/index.ts)（只送學生最新一句截斷至 2,000 字，不含對話歷史）；emotion 選項為 `happy`／`angry`／`confused`／`neutral`（送 assistant 回覆文字）。
  - ZDR 約束：呼叫 MUST NOT 經 AI Gateway（避免落入 logging／caching 例外），report 批次評分 MUST NOT 使用 Workers AI 的 asynchronous 或 batch 功能；`providers.config.yaml` MUST NOT 加入 Jev（一般帳戶無 ZDR 且條款不適用未成年人）。
  - 延遲實測數據（Clef-flash vs Clef vs Jev）見 [`decisions/provider-benchmarks.md`](../decisions/provider-benchmarks.md#1-judgment-模型延遲實測2026-11-08)。

## 8. Reasoning Effort 與搜尋供應商現況

- **Reasoning effort 現行配置**（實驗與盲測數據見 [`decisions/provider-benchmarks.md`](../decisions/provider-benchmarks.md#2-reasoning-effort-盲測2026-11-16)）：
  - 主 session（`PROFILES.socrates.thinkingLevel`，[`chat.ts`](../../packages/dialogue/src/chat.ts)）與 `class-report` 設為 `"low"`；BTW（[`btw.ts`](../../packages/dialogue/src/extensions/btw.ts) `forkBtw` 覆寫）、`lookup`、`topic-gen` 與其餘報告 profile 皆為 `"high"`（執行器 [`profiles.ts`](../../packages/agent/src/agents/profiles.ts)，領域定義見 [`dialogue/src/profiles.ts`](../../packages/dialogue/src/profiles.ts) 與 [`classroom/src/profiles.ts`](../../packages/classroom/src/profiles.ts)）。
  - `glm-5.3` 於 Workers AI 接受 `low`／`high`／`max`（預設 `max`）；`off` 會省略 `reasoning_effort` 而回退模型預設 `max`，故 MUST NOT 用 `off` 關閉推理。
- **搜尋供應商**：現行預設透過 Cloudflare Web Search API → Ceramic（有官方 ZDR 標示）；Serper 中英文品質實測較佳但 ZDR 尚未書面證實（詳見 [`decisions/provider-benchmarks.md`](../decisions/provider-benchmarks.md#3-search-providers-查證與評測)）。
- **鏈路原則摘要**：
  1. **Platform chain** 使用 `apps/server/providers.config.yaml` 的 availability（Workers AI 全 ZDR 鏈）。
  2. **Teacher keys**：老師可存任意 pi builtin provider 的 key 與自選 model（老師鏈優先、平台鏈墊底），資料責任依條款移轉教師；平台僅保證 fallback 到的平台鏈 ZDR。
  3. **平台鏈模型白名單**：僅允許 0-day retention 模型（如 GLM-5.3／GLM-5.2／Kimi／Qwen／MiniMax／MiMo）；禁止會訓練或具保留天數之模型。
  4. **開發流量**：Coding Plan 僅限開發與個人測試，不可作產品後端。

## 9. createEndpoint 契約

> 2026-11-30 定案（magpie 式 virtual provider）：`packages/gateway` 對外唯一出口為一個 endpoint——pi 對「一個 model」的需求抽象成 group model，chain walk／credential／ledger admission／fallback 全部沉進 endpoint 內部，call site 不含 routing 程式碼。契約型別：[`packages/gateway/src/endpoint/contract.ts`](../../packages/gateway/src/endpoint/contract.ts)。

### 設計來源（已驗證）

- **magpie**（[yetone/magpie](https://github.com/yetone/magpie)，MIT；2026-11-30 原始碼逐行核對）：group 即一個 model（`group/<id>`，`provider/group.go:42`）；`planGroup`／`planLevel` 把 member 展開成 per-key／per-account candidates、兩層路由（`internal/gateway/fallback.go:709`）；`holdWriter` 把回應持押到第一個內容事件——位元組送出前失敗才換 candidate（`fallback.go:2878`）；lane 滿線讓位不算失敗（`lanes.take` 的 move 回呼，`gateway.go:4960`）；失敗分類瀑布 `restAfterMarked`（`internal/gateway/routing.go:1650`）——請求端成因不 rest，真屬 member 的失敗走 `fallbackCooldown << failures` 指數階梯（per-provider RestCap 封頂、成功歸零）；rest member 排隊尾（`restLast`）、每請求只 probe 最快到期者（`probeOne`）。語意對照 #472 的 2026-11-26 核對。
- **pi-ai `streamWithFallback`**（`agents/models/pi-ai`）：members 依序嘗試、內容產出前失敗即換 member（＝magpie failover 語意）、attempts 記進 diagnostics——**pi 原生擁有 trial-and-error 與 retry**，endpoint 只決定 member 順序（哪些 member／誰的錢），邊界與 #154／#472／AGENTS.md 一致。

### 表面（對上層）

| 成員                                  | 語意                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `models`（唯讀 `Models`）             | 供 `PiHarness` 掛載的唯讀 models registry（含底層 providers 與虛擬 group provider）                                                                                                                                                                                                                                                     |
| `default`                             | 平台預設模型（compaction 與未指定 group 時的基底）                                                                                                                                                                                                                                                                                      |
| `groupOf(teacherId, trafficClass)`    | 同步回傳虛擬 group `Model<Api>`；所有對話、report runner、topic-gen、lookup 依擁有者（`teacherId` 或 `null` 平台鏈）與 traffic class 取得 group model（`llm` 契約完全去業務化，不含 `classroomId` 概念，亦不於此先查 D1）                                                                                                               |
| `openStream(model, context, options)` | Structured calls 的 owned group stream，回傳 `events` 與 `settled`；`settled` 在 gateway finalization 後完成，另以 `provider_stall` outcome 保留 silence timeout 原因。SDK／provider 內部未暴露的背景工作不在 acknowledgment 保證範圍，report 的時間政策見 [Report timeout policy](../architecture/overview.md#report-timeout-policy)。 |
| `capacityOf(teacherId, trafficClass)` | ReportWorkflow load step 的併發容量探測（同今日 `router.budget`：admitted member 的 maxConcurrency 總和、provider 上限封頂——是 slot 數、不是錢；批次並行度是 classroom/report 的業務規則，不沉進 llm）                                                                                                                                  |
| `oneShot`（全域單例，可為 `null`）    | 判斷（classifiers：emotion／violation）與語音（STT／TTS）的 Workers AI binding one-shot——不分教室、不走 chain，model id 來自 `providers.config.yaml`；無 `ai` binding 時為 `null`                                                                                                                                                       |
| `faux`                                | mock 模式的 faux provider handle（測試 replay 用）                                                                                                                                                                                                                                                                                      |

### 內化（對下層：契約不出現，adapter 實作）

- 三層 chain（teacher group → admin BYOK → platform binding）＝group member 順序；strategy 第一期 `order`（#472）；quota 爆掉／停用的 member 在組裝時過濾，membership 是靜態的
- RoutingLedger admission／release／settle、consecutive-error cooldown——動態 admission 是 dispatch 迴圈的行為，不進 membership（鏈健康觀測另行走 #80）
- keyed credential 的 per-attempt 解析（透過 `pi-ai` `options.apiKey` 逐次注入，零共享可變狀態）與 usage attribution：keyed usage 在 group stream 的 done 事件記帳（`recordKeyedUsage` port，取代退役的 usage extension afterResponse）
- platform members 的 fallback product（`ai(head, { fallback })`）

### Ports（llm 塊自宣布的窄依賴，#498 拍板 2）

以 `mode` discriminated union（`live` 必帶 `ai` binding 和 `recordPlatformUsage`、`mock` 選帶 `ai` 與 `fauxTokensPerSecond`）搭配 `RoutingLedger` namespace（`getByName` 結構型 RPC 介面）、`keyedMembersOf`／`keyOf`／`recordKeyedUsage`、`envSecretOf`（provider baseUrl 環境變數）。composition root（`apps/server`）接真 Env。

### 呼叫面收斂（複雜度往下降；#530 已落地）

- `dialogue-core.ts` 的 `submitViaRouter`（~60 行 routing 舞蹈）已退役：session model 設為 group model，路由在 stream 內
- `packages/agent/src/agents/profiles.ts` 的 `runProfile` routing 段已退役：configure group model → submit，不碰 gateway
- `packages/dialogue/src/orpc/voice.ts`、`packages/dialogue/src/extensions/avatar` 與 `packages/dialogue/src/extensions/judgment` 均已走 `endpoint.oneShot`（`voice` 以 `sharedEndpoint` per-env 共享）
- 退役檔案：舊 `pi/models.ts`（assembly 進 `packages/gateway/src/endpoint/`）、舊 `usage` extension（記帳進 stream `done` 事件）、`keyedCredentialStore`／`adminCredentialStore`／`workersAuthContext`（ports 與 per-attempt `options.apiKey` 取代）

## 10. 設定與運維

### 平台 provider 鏈修改

唯一配置點：[`apps/server/providers.config.yaml`](../../apps/server/providers.config.yaml)。修改流程：

```bash
# 1. 改 YAML
# 2. 重新產生 build-time 模組（Workers 無檔案系統，runtime 不讀 YAML）
pnpm --filter @socrates/server run gen-config
# 3. YAML 與 packages/gateway/src/gateway/config.gen.ts 一起 commit
#    （CI 有 drift check：gen-config 沒跑會直接紅）
```

改動生效範圍：對話鏈 members（interactive/batch traffic class）、classifiers（emotion/violation）、voice stt/tts、report 參數——程式碼零模型 id，改 YAML 即全部生效。

### 平台憑證（platform credentials）

| 事實                | 內容                                                                                                                                                                                                              |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 憑證宣告            | YAML 的 `credential: platform`＋`baseUrlEnv`（機制保留，目前無使用者——未來 self-hosted 端點的接入方式見文件開頭說明：需 admin custom URL 機制另案設計）                                                           |
| 解析範圍            | `envSecretOf` port（`packages/gateway/src/endpoint.ts`）**只解析 YAML 宣告的 env 名**——pi builtin keys（`OPENROUTER_API_KEY` 等）一律 undefined：teacher key 缺失時誠實失敗，不靜默吃平台 key                     |
| production 值       | text bindings 的值來自 config 本身（`loadEnv` 只在 dev 生效）；**`cf deploy --secrets-file` 只上傳 secrets，不設 text bindings**（cf CLI 驗證，2026-11-09）。text bindings 的 production 值預設空＝該成員自動跳過 |
| secrets             | `AUTH_SECRET`／`BYOK_ENC_KEY`／`SEED_TOKEN`（`bindings.secret()`）走 `--secrets-file`——見 [`guides/deployment.md`](../guides/deployment.md#secrets)                                                               |
| 新增 api-key 成員時 | YAML 宣告 provider＋credential env 名 → `cloudflare.config.ts` 加 `bindings.secret()` → secrets-file 餵值 → `defaults.availability`（或 traffic class）加入該成員                                                 |

### Teacher keys（老師自帶 key）

- **設定入口**在登入後的 `/settings` API keys 區塊。每個 provider 可設定一把 key，拖曳更新 `teacher_keys.sort_order`。各對話模式的 credential owner 見 [Gateway](../architecture/overview.md#5-gateway)。
- **Model entries**：每個 provider row 內新增多個 model entry（每 (provider, model) 一條，`teacher_key_models`），各自的 `max_concurrency`（NULL＝跟隨 `teacherChain.maxConcurrency` 預設 4）與 entry 內 `sort_order`；provider 層另有總併發上限 `teacher_keys.max_concurrency`（1–100，NULL＝不限）——同一把 key 的所有 model entry in-flight 合計達上限即整個 provider 讓位給下一個成員／平台鏈（magpie 無此層，見下方對照）；API 形狀見 [`api-contract.md`](./api-contract.md) §9
- **併發限額語意**：ledger 以 `(provider, model, credential)` 記帳，provider 總額以 `(provider, credential)` 合計；帳目住在 `RoutingLedger` DO，**以 credential 為 shard key**（`teacher:<id>` 一個老師一個 instance、platform pool 一個固定 instance），故限額與 cooldown **跨 isolate 精確**——同一老師的 Chat DOs＋ReportWorkflow 共用同一份 in-flight 與 cooldown，不再產生 overshoot ×isolate 數（設計、lease、fail-open 見 [Durable Objects](../architecture/overview.md#4-durable-objects)）。`Router` 仍在 isolate 內共享（module-level `WeakMap<Env, Router>`），但那只快取配置與 stub，不再持有帳目
- **magpie 對照**（2026-11-20 查證）：magpie 的 concurrency 是 provider／account 層 lane——同 lane 的所有 model 共用一個額度（`provider.LaneLimit`），**沒有 per-model 上限**；它同樣沒有 provider 總量上限，社群已在 [magpie#4582](https://github.com/yetone/magpie/issues/4582)（open）提出 provider-wide cap 請求。本專案的 per-member＋per-provider 雙層同時涵蓋兩種粒度：per-member 對應「單 key 多 model、各 model 限額不同」的供應商（轉售商／coding plan 常見），per-provider 對應「看出口 IP／整個訂閱總量」的供應商——之後若有人想「照 magpie 改回 provider 層」，先讀這段
- **額度與警示**（#146，#530 改由 endpoint stream 記帳）：每個 provider row 可設**每月額度**（`teacher_keys.monthly_quota_usd`，USD，NULL＝無額度）；row 顯示本月累計 cost 與 tokens。老師鏈每個 terminal response 由 `packages/gateway/src/endpoint/adapter.ts` 在 group stream 的 `done` 事件透過 `recordKeyedUsage` port 記入 `teacher_key_usage`（`admin:<id>` 記 `admin_key_usage`，platform 成員不入 keyed 帳；原 #146/#356 的 `usage` extension 與共享 mutable decided slot 已於 #530 退役，改由 per-attempt `options.apiKey` 逐次注入消除跨輪競態與 BTW 漏記缺口）——cost 取 pi `Usage.cost.total`（供應商有回報＝billed，否則 catalog 估計），tokens 一併記錄，**不存對話內容**；`error` 事件攜帶部分 token usage 時比照 `done` 落帳（`aborted` 中止不落帳），`done` 先記帳才 settle。有設額度時每次記帳後 inline 檢查水位（LiteLLM/Portkey 同款；usage 只隨流量成長，故無需 cron）：60/80/100% 各自以 `INSERT OR IGNORE` 原子佔位（PK＝`(user, provider, window, threshold)`，UTC 月曆 window，同月同水位只通知一次、跨月自動重置），寄 email 給老師（其 lang）與管理員（`ADMIN_ALERT_EMAIL`，zh）；announce 結果是三態判別（#591）：`sent` 寫 `sent_at` 終態；`failed`（收件人查詢或寄送丟錯）刪除佔位重臂（下輪重試）；`undeliverable`（`SEND_EMAIL`／`ALERT_FROM_EMAIL` 未綁定，或無任何收件人）保持 pending——「無法送出」不是「已送出」，門檻當月不再重試也不誤標已送達，binding 補上後的下一輪水位檢查（偷走 stale 佔位）完成寄送。佔位帶 60s claim lease（`claimed_at`；`sent_at` NULL＝pending，announce `sent` 才寫入）：claim 後 isolate 被逐出／死亡的孤兒 pending 佔位，會在 lease 過期後被下一輪水位檢查原子偷走重寄（`UPDATE … WHERE sent_at IS NULL AND claimed_at ≤ cutoff`）；代價是 lease 過期與 in-flight 寄送重疊時可能重複寄一次（email send 秒級、TTL 60s，實務踩不到）；`sent` 寫入與 `failed` 清理都帶 `claimed_at` ownership guard（寄送期間 claim 被偷走後，遲到 announcer 不再擁有所有權——不會覆寫新 owner 的 `sent_at`，也不會刪掉已送達或正在寄送的佔位，重複寄送最多一次、事後狀態必收斂到新 owner 的結局），且兩個 isolate 同時跨門檻時水位檢查與 usage 寫入非原子，單一水位的重複佔位由 `INSERT OR IGNORE` 擋下、email 至多重複一次——屬設計容忍的鬆散上限，usage rows 本身不會遺失（#592 測試鎖住）。email 走 Workers `send_email` binding（`ALERT_FROM_EMAIL` MUST 為 zone 驗證位址）；binding 缺失（本機 dev）→ `undeliverable`（佔位保持 pending，不寫 `sent_at`）。`teacher_key_usage` FK 綁 `users` 而非 `teacher_keys`：刪 key 再重貼同 provider，當月已累計 spend 照算進新額度窗口（同一個 provider 帳號，刻意如此）。平台自營 pool 的停損額度（#63）不在此範圍
- **圖示**：設定頁 provider 圖示 vendored 自 yetone/magpie（MIT），一個 pi provider id 一檔（`apps/web/src/assets/providers/`）；UI 互動仿 magpie Providers 頁。`radius` 沒有專屬圖示——它是 NVIDIA 的 relay 服務，刻意共用 `nvidia.svg` 並歸類 relay，非 bug
- **儲存**：D1 AES-GCM（金鑰 `BYOK_ENC_KEY`）；明文永不回傳（只回 last4）
- **責任**由設定 API key 的帳戶依設定頁條款承擔。ZDR 適用於 platform chain。

### Admin BYOK（平台池 keyed 成員，#354；母單 #353）

- **定位**：三層 provider chain 的中間層（teacher BYOK → **admin BYOK** → YAML binding 保底）。admin BYOK 讓平台池有 runtime 可編輯的 keyed 成員——provider 溢位／模型下架／額度水位可在面板內快速反應，不必等 YAML 發版（glm-5.3-flash 2026-11-20 410 下架事件暴露的反應速度問題）。
- **儲存與 CRUD**：`admin_keys` 表（migration 022）——D1 AES-GCM（金鑰 `BYOK_ENC_KEY`）、last4-only 回傳、`sort_order` 鏈序、`max_concurrency`（1–100，NULL＝不限）與 `monthly_quota_usd`（NULL＝無額度）；model entry `admin_key_models` 同 teacher keys 語意。REST 家族 `/api/admin/keys`（requireAdmin，401/403 測試覆蓋）見 [`api-contract.md`](./api-contract.md) §9.3。
- **一 provider 一把 key**（`UNIQUE(provider_id)`）：pi 的 credential store 以 provider id 解析 key，同 provider 第二把 enabled key 無法被歸因區分（會共享一個實際 key 卻各記各的帳）——擴容靠加 provider，不靠同 provider 堆 key。credential class `admin:<keyId>`，ledger 以 `(provider, model, credential)` 記帳，與 teacher credential 天然分離（cooldown 不互踩——#355 以測試釘住）。
- **額度警示**：60/80/100% 水位與 teacher keys 共用同一套 claim/lease/re-arm 機制（`gateway/quota-alerts.ts`，自 #146 的 usage 實作抽出）；`recordAdminUsage` 記入 `admin_key_usage`（cost/tokens，不存對話內容），警示寄 `ADMIN_ALERT_EMAIL`（zh）。
- **三層 chain 排序（#355 拍板）**：`Router.chain` 改為 tier 式——keyed 成員（teacher 在前、admin 在後，由 `keyedMembersOf` 單點組裝）先於 YAML 平台成員（後者自排 priority）；對話（interactive）、judgment、batch 全 traffic class 一致。**cooldown 歸屬**：ledger key 本就含 credential（`(provider, model, credential)`），同 provider 的 teacher key 與 admin key 互不影響——gateway 測試釘住（teacher 成員 5 連錯進 cooldown 後 admin 成員仍在鏈上；兩者都 cooldown 時 YAML binding 成員保底）。cooldown 參數沿用 ledger 既有 5 連錯門檻與 #473 分級 rest（見下方 §cooldown 分類與分級退避）。
- **admin quota 觸頂（#355 拍板：skip 等月窗重置）**：`adminMembersOf` 濾除「本月 spend ≥ `monthly_quota_usd`」的 key——預付暴露上限，月窗（UTC）重置後自動回歸鏈上，不需人工恢復。`monthly_quota_usd` ≤ 0 一律視同無額度（同 NULL）：REST schema 的 `positive()` 讓 0 無法經 API 到達，只有 DB 直寫會落到這個分支。**與 teacher 成員的刻意不對稱**：teacher 的月額度現行是純警示（不 gating，老師自己的錢、自己決定拔不拔 key）；admin 成員是平台預付截斷上限，必須 hard-stop。模型腳位 `max_concurrency` NULL 跟隨 `adminChain.maxConcurrency`（YAML，預設 4）。
- **分層邊界**：儲存與 CRUD 屬 #354；成員進 chain（teacher → admin → binding 的排序與 cooldown 歸屬）由 #355 落地；credential 解析與 usage 歸因由 #356 落地——在那之前 `Router.chain` 已會選中 admin 成員，但 `models.ts` 仍只接 teacher store，選中即誠實失敗或誤用 teacher key，故**#355 必須與 #356 同批上 production**（ZDR 核可閘門 #357 落地前，admin key 不服務學生流量，ZDR 承諾不受影響）。
- **ZDR 核可閘門（#357，#389 修正範圍）**：取代 YAML PR review 的把關——admin key MUST 核可才能進 chain（`adminMembersOf` 只取 `zdr_status='approved'`；API 層擋，非僅 UI）。核可呼叫 `POST /api/admin/keys/:id/zdr`（`retentionSource` 官方 URL＋`verifiedAt` YYYY-MM-DD），語意是 **key 級 attestation**：admin 查證該 provider／key 的 retention 政策後留檔，不做模型級清單比對（外部政策會變、平台支援所有 keyable provider——名單不可維護且 runtime 無法自動驗證，attestation＋audit 才是可查核的單位）。核可動作與當下成員集合快照寫入 audit log（#359）。政策脈絡：軟工需求本體是「非資料外洩」，ZDR 是其實踐手段。**保鮮期（#357 收尾）**：attestation 會過期——`adminChain.attestationFreshnessWeeks`（YAML 必填，現值 4 週）定 cutoff，`adminMembersOf` 的 SQL 謂詞（`approved AND zdr_verified_at ≥ cutoff`，NULL 一律 fail-closed）讓過期 key 的成員自動退出 chain，面板以 `zdr.stale` 顯示「查證過期」並引導重核可（重核可即刷新日期與快照）；查證慣例與 `docs/reference/providers.md` provider-verification 清單（ZDR/retention/價格/通路綁定/查證日期）一致
- **動作稽核（#359）**：admin keys 的每個寫入（create／update／delete／model 腳位）與其稽核列以同一 D1 `batch()` 提交（`admin_actions` 表；摘要 last4-only，MUST NOT 含 key 素材）；查詢端點 `GET /api/admin/actions`（requireAdmin）。ZDR 核可（#357）與代管停用（#360）為後續寫入者。
- **credential 解析與記帳歸因**：`packages/gateway/src/endpoint/adapter.ts` 以 per-attempt `options.apiKey` 注入與 `recordKeyedUsage` port 處理（零共享可變狀態，見 §9）。
- **YAML 退守為災難保底**：build-time 不可變＋CI drift check 保留、不經 admin UI（binding 成員無 key、免費 neurons；D1 credential 層整層故障時對話與 judgment 仍有保底）。
- **Provider 管理 UI（#360，#390 重構）**：`/admin?tab=providers`（`AdminProviderKeys`）仿 magpie Providers 頁的 provider row 互動（與 teacher 設定頁同款骨架：icon 把手拖曳排序＋上下步進＋展開收合）三區塊——平台池 admin keys（全互動：CRUD、key/成員排序、model entry 行內編輯、quota、ZDR 核可流程；key 順序即 `adminMembersOf` 鏈序）、Teacher keys 全員總覽（同款 row 外觀，唯讀＋代管停用：狀態承載於 `teacher_keys.disabled_at`（gateway 以 `disabled_at IS NULL` 作為啟用閘門），`disabled_by` 為停用者 metadata、作者帳號刪除時由 FK `ON DELETE SET NULL` 清空，停用成員即刻退出該老師 chain、老師端設定保留）、YAML 鏈靜態唯讀視圖（`GET /api/admin/platform-chain`；修改仍走 YAML PR，health/cooldown 資料源待 #80）。key 素材全程不出現在 UI（last4-only）。

### 不支援 tool 的模型（#670）

蘇格拉底對話、報告和判斷流程都靠模型呼叫 tool 才能完成動作：結束討論（`propose_conclusion`）、違規自報（`report_violation`）、網路搜尋（`web_search`），以及報告產生的 `submit_*` 系列（[`report-submit.ts`](../../packages/classroom/src/report-submit.ts)）。模型不支援 tool 時這些動作不會報錯，只會靜默失效：討論收不了尾、違規沒有回報、報告一直生不出來。

- **清單**：[`packages/gateway/src/tool-support.ts`](../../packages/gateway/src/tool-support.ts) 維護不能呼叫 tool 的模型，目前只有 Workers AI 的 `@cf/openai/gpt-oss-20b`。pi 的 `cloudflare-workers-ai` 直接用這個 id，`cloudflare-ai-gateway` 走 AI Gateway 的 unified API 提供同一個模型，id 前面多了 `workers-ai/`，兩邊都會擋。
- **判斷依據是實測**：2026-12-04 對 Workers AI 送出帶 tool 的請求，打 binding 對應的 `/ai/run`（一般與串流各一種）和 BYOK 走的 `/ai/v1/chat/completions`，兩個情境在每種端點各打 3 次：沒有參數的 `propose_conclusion` 收尾情境，和有參數的 `get_weather`。gpt-oss-20b 在天氣情境 9/9 會呼叫，收尾情境 0/9：它把一段 JSON（例如 `{}` 或 `{"status":"discussion_ended"}`）當成一般文字吐出來，不走 tool call，正是會靜默失效的情況。gpt-oss-120b、llama-4-scout 和對照組 glm-4.7-flash 兩個情境都是 9/9。
- **模型頁的 schema 不能當依據**：gpt-oss-120b 和 llama-4-scout 的 API input schema 都沒有 `tool_choice` 欄位，仍會回 `tool_calls`。同樣沒有這個欄位、但還沒實測的 `@cf/ibm-granite/granite-4.0-h-micro`、`@cf/meta/llama-3.3-70b-instruct-fp8-fast`、`@cf/mistralai/mistral-small-3.1-24b-instruct`、`@cf/qwen/qwen3-30b-a3b-fp8` 目前不擋，測出失效再補進清單。pi 的 model catalog 沒有 tool 能力欄位，所以清單要人工維護，上架新模型時要補測。
- **API 會呼叫不等於對話裡穩定呼叫**：llama-4-scout 在上面的測試 9/9，但 #670 的留言回報它在 app 裡沒有提出結束討論。這是長 prompt 下的行為問題，靜態清單擋不住。
- **BYOK（teacher 與 admin）**：`GET .../providers/:provider/models` 不列這些模型，設定頁選單選不到；直接呼叫 `PUT .../models` 新增腳位回 422 `byok_model_no_tools`，訊息說明哪些功能會失效。已存在的腳位仍可改併發上限或刪除。形狀見 [`api-contract.md`](./api-contract.md) §9。
- **平台鏈**：`GatewayConfigSchema` 拒絕 binding provider 的 availability 成員指向清單內模型，CI 載入 `config.gen.ts` 時會直接紅（`gen-config` 本身只產檔，不跑 schema）。目前 YAML 的 `glm-5.3` 與 `glm-4.7-flash` 都支援 tool。
- **其他 provider 一律假設支援 tool**。清單外的模型若實際不支援，上面的功能一樣會靜默失效，發現後補進清單。
- **未處理**：清單上線前已存進 `teacher_key_models`／`admin_key_models` 的舊腳位，runtime 不會擋，設定頁也不會標示；這些模型的輸出長度上限另案處理。

### 上游失敗碼（#221 拍板，2026-11-21）

上游限流／逾時**不另設 API 錯誤碼**：pi-durable 將所有上游失敗統一 settle 為 `model_error`＋自由文字 detail（pi generation.js 實測），區分 rate-limit／timeout 需解析 pi 內部訊息；且 upstream 的 member trial-and-error／retry backoff 本就是 pi 範疇，到達 API 層的失敗一律 `llm_unavailable`（REST 502／WS error frame）。原保留碼 `llm_rate_limited`/`llm_timeout` 與 `already_streaming`（「舊客戶端」不存在——單一消費者原子部署）已自 `ERROR_CODES`/`messages.ts` 刪除；錯誤碼表見 [`api-contract.md`](./api-contract.md) §10。

### cooldown 失敗分類與分級退避（#473，2026-11-30）

pi 實際給出的分類資料源（pi-ai 1.6.1 dist 逐行核對，2026-12-05 重核）：keyed members 涵蓋 pi-ai 的多個 provider API（依 model catalog：`openai-completions`、`openai-responses`、`anthropic-messages`、`google-generative-ai`、`mistral-conversations`…），各失敗路徑組出 `errorMessage` 自由文字——`formatProviderError(normalizeProviderError(e))` 的 `"<status>: <body>"`（error-body.js:118）或其 prefixed 變體 `"${provider} API error (NNN): …"`（openai-responses.js:176 傳入 prefix）、`"Mistral API error (NNN): …"`（formatMistralError，mistral-conversations.js:54）、anthropic-messages 的 raw SDK 訊息——外加 OpenRouter 的 `metadata.raw` 行；分類器的 STATUS_SHAPES 涵蓋此組合家族（含 SDK 的 `"NNN status code (no body)"` 措辭），其餘樣式誠實歸 `general`。**headers 從不浮出**（`onResponse` 僅在請求成功後觸發、`onProviderStreamEvent` 僅攜帶 stream chunk 不攜帶 headers），故 `Retry-After` header 不可見。分類器 `classifyFailure`（`packages/gateway/src/gateway/failure-class.ts`）以嚴格樣式解析該文字；解析不出誠實歸 `general`，不猜。body 文字與裸 status 相撞時 body 語意優先：quota/credit 用盡可能以 429 到達（OpenAI 的 `insufficient_quota`），分類瀑布為 money（`credit`）→ quota → 429/`rate_limit`。

rest 時長照抄 magpie `restAfterMarked` 的瀑布（per-class 參數）：

| 分類                                          | rest 時長                                                                 |
| --------------------------------------------- | ------------------------------------------------------------------------- |
| `credit`（402／insufficient credits/balance） | 30 分，固定                                                               |
| `quota`（quota/billing 文字）                 | 15 分，固定                                                               |
| `rate_limit`（429/rate limit）                | 60s 起、連續失敗逐次 double，上限 30 分；`Retry-After` 存在時於上限內照用 |
| `general`                                     | 60s 起 double，上限 10 分                                                 |

基數 60s 與 #99 的 platform cooldown map（429/timeout TTL 60s）一致化；(#473) 的 5 次連續失敗門檻延續既有語意，ladder 指數為 `failures - MAX_FAILURES_FOR_COOLDOWN`。分級 rest 狀態以 write-through snapshot persist 進 **DO storage**（settle 時寫入、DO 重生時 hydrate、rest 期滿 24h 後 prune）——shard 自持其 keys、寫遺失只放寬不限流，**不用 D1**（reserve/admit 熱路徑免跨服務延遲、免第二事實源；與 ledger fail-open 哲學一致）。quota 重讀／背景 probe 的提前恢復**第一期不做**（每個 rest 中 member 一次真實 provider 呼叫，本專案上限 ≤30 分不划算；隨 #80 的 healthcheck 訊號再議）。

## 來源

- OpenCode Go（方案／用量表／Privacy 每模型表／客戶端要求）：https://opencode.ai/docs/go/
- pi × OpenCode：https://opencode.ai/v2/docs/console/harnesses/pi/
- Z.AI Coding Plan（用量／credits）：https://docs.z.ai/devpack/overview
- Z.AI Usage Policy（併發原則／共享禁令）：https://docs.z.ai/devpack/usage-policy
- Z.AI 支援工具清單：https://docs.z.ai/devpack/tool/others
- Z.AI 錯誤碼：https://docs.z.ai/api-reference/api-code
- Workers AI 速率限制：https://developers.cloudflare.com/workers-ai/platform/limits/
- Workers AI 隱私（Zero retention / No training）：https://developers.cloudflare.com/workers-ai/platform/privacy/
- OpenRouter GLM 模型頁（價格/providers/EU 路由）：https://openrouter.ai/z-ai/glm-5.3-flash
- OpenRouter BYOK：https://openrouter.ai/docs/guides/overview/auth/byok
- OpenRouter ZDR：https://openrouter.ai/docs/guides/features/zdr
- OpenRouter 速率限制：https://openrouter.ai/docs/api-reference/limits
- Workers AI GLM 模型頁：https://developers.cloudflare.com/ai/models/%40cf/zai-org/glm-5.3/
- Clef 發布文（ZDR 保證）：https://blog.cloudflare.com/clef-decision-models/
- Clef changelog（model ID／題型／參數量）：https://developers.cloudflare.com/changelog/post/2026-10-01-clef-workers-ai/
- Workers AI 定價（Clef／Clef-flash 價格與 neurons）：https://developers.cloudflare.com/workers-ai/platform/pricing/
- Clef-flash 開放權重（Apache-2.0）：https://huggingface.co/Cloudflare/clef-flash
- Jev 模型與價格（端點／版本／別名）：https://docs.typesafe.ai/models.md
- Jev 法務與資料處理（ZDR 僅企業）：https://docs.typesafe.ai/legal.md
- TypeSafe Privacy Policy：https://typesafe.ai/legal/privacy
- TypeSafe DPA：https://typesafe.ai/legal/data-processing
- OpenCode Zen（Jev 模型與 Privacy 段落）：https://opencode.ai/docs/zen/
- Workers AI Clef 模型頁（context／價格／ZDR 欄位）：https://developers.cloudflare.com/workers-ai/models/clef/
- Workers AI Clef-flash 模型頁：https://developers.cloudflare.com/workers-ai/models/clef-flash/
- Workers AI Clef-omni 模型頁：https://developers.cloudflare.com/workers-ai/models/clef-omni/
- Clef input schema（題型／限制）：https://developers.cloudflare.com/workers-ai/models/clef/schema-input.json
- Clef output schema（回應形狀）：https://developers.cloudflare.com/workers-ai/models/clef/schema-output.json
- Workers AI grok-tts 模型頁（ZDR／價格／範例）：https://developers.cloudflare.com/ai/models/xai/grok-tts/
- grok-tts input schema（`text`／`language`／`voice_id`）：https://developers.cloudflare.com/ai/models/xai/grok-tts/schema-input.json
- grok-tts output schema（`audio` presigned URL）：https://developers.cloudflare.com/ai/models/xai/grok-tts/schema-output.json
- xAI TTS 文件（語言代碼清單）：https://docs.x.ai/developers/model-capabilities/audio/text-to-speech
- AI Gateway Unified Billing（ZDR 範圍）：https://developers.cloudflare.com/ai-gateway/features/unified-billing/
- AI Gateway Worker binding methods（third-party 模型經 binding）：https://developers.cloudflare.com/ai-gateway/usage/worker-binding-methods/
- Workers AI 2026-11-05 模型下架公告（melotts）：https://developers.cloudflare.com/changelog/post/2026-11-05-planned-model-deprecations/
- Workers AI 資料使用（ZDR 例外／第三方模型）：https://developers.cloudflare.com/workers-ai/platform/data-usage/
- Workers AI 模型目錄：https://developers.cloudflare.com/workers-ai/models/
- TypeSafe 首頁：https://typesafe.ai/
- TypeSafe quickstart（端點）：https://docs.typesafe.ai/introduction/quickstart.md
- TypeSafe Trust Center（subprocessors）：https://trust.typesafe.ai/subprocessors
- #55 留言（pi-ai builtin classifier models，2026-11-07）：https://github.com/ntnu-swe-2026-team4/socrates-classroom/issues/55#issuecomment-6709993905
