# LLM Providers 紀錄

> 查證日期：2026-11-03（providers.md 首版；後續查證見各節標注）｜ 更新日期：2026-11-27｜ 狀態：供 LLM 組與後端共用的 provider 參考
> 配套文件：[`cf.md`](./cf.md)（Cloudflare CLI）、[`pi.md`](./pi.md)（Pi Durable）

## Pool 定位

| 角色                   | Provider                        | 模型                        | ZDR                                        |
| ---------------------- | ------------------------------- | --------------------------- | ------------------------------------------ |
| 開發專用               | GLM Coding Plan Global（`zai`） | GLM-5.3 / GLM-5.3-Flash     | ✗（且條款禁產品後端）                      |
| 生產主力（priority 1） | CF Workers AI（`AI` binding）   | `@cf/zai-org/glm-5.3`       | ✓（官方明文 Zero retention + No training） |
| 壓底（priority 2）     | CF Workers AI（`AI` binding）   | `@cf/zai-org/glm-4.7-flash` | ✓（同上）                                  |

**學生流量（生產鏈）全 ZDR；Coding Plan 不碰學生資料。**

> 2026-11-10：自架 DGX Spark 腿**暫時移除**（等 Cloudflare Tunnel 上線＋key 管控後回歸，回歸 = 把 provider block 加回 `providers.config.yaml`，零程式碼變更）。移除期間平台鏈單一 provider（全 Cloudflare），排查單純。
> fallback MUST **鎖模型白名單**（只准 0-day retention 的模型），不能只鎖 provider。

---

## 1. 自架 DGX Spark ×2（暫時移除，2026-11-10）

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
- 錯誤碼對照（cooldown 分類見 `apps/server/src/llm/gateway/ledger.ts`）：1302/1305 限流過載、1308/1310/1316/1317 窗口用盡、1313 公平使用限速、1309 訂閱過期

## 4. CF Workers AI（壓底）

- **接入**：`AI` binding——`agents/models/pi-ai` 的 `createAI({ binding, id })`（回 pi-ai Provider，id `cloudflare`，靜態清單＝全部 Workers AI id）；直接 `env.AI.run` 亦可
- **免費額度（2026-11-05 官方 pricing/limits 查證）**：**10,000 Neurons/day**（Free 與 Paid 方案皆有，00:00 UTC 重置）；超過按 **$0.011/1k Neurons**（需 Workers Paid）。⚠️ **local dev（wrangler/vite remote）的推論也計入 limits**
- **付費模型清單**（需 Workers Paid **或** 預付 AI Gateway credits）：`@cf/zai-org/glm-5.2`／`glm-5.3`／**`glm-5.3-flash`**、`@cf/moonshotai/kimi-k2.6`／`kimi-k2.7-code`、`@cf/deepseek-ai/deepseek-v4*`——**注意：`@cf/zai-org/glm-4.7-flash` 不在清單（免費 neurons 可用）**
- **速率**：文字生成預設 **300 req/min**；付費清單模型：標準計費 **20 req/min**、預付 credits **50 req/min**（每帳號每模型）
- **壓底策略（同模型不換腦）**：`@cf/zai-org/glm-5.3`＝與自架頭部同 z-ai glm-5.3 家族（failover 語氣連續，#401 拍板；舊主力 `glm-5.3-flash` 已於 2026-11-20 下架，見 §8）→ 排第一，402/403（未付費）由 breaker 降級 → `glm-4.7-flash`（免費 neurons、300 rpm）收尾。**部署前提：正式帳號需 Workers Paid 或 AI Gateway credits**，Free 對 5.3 回 403
- **AI Gateway credits（2026-11-05 官方 Unified Billing）**：**純預付、無免費月度額度**，購買收 5% 手續費（僅信用卡）；推論價格 pass-through。Web Search API（ceramic $0.25/1k）與付費清單模型都吃這個——**402 web_search_payment_required＝credits 為零**，載入後即通。**Unified billing 已切（2026-11-23）**：`createAI` 以 gateway id `default` 路由 Workers AI 推論（[`llm/endpoint/adapter.ts`](../apps/server/src/llm/endpoint/adapter.ts)，與 websearch 同一個 gateway、同一份餘額），付費清單模型因此吃 50 rpm 檔；gateway 的 logging/caching 維持關閉（ZDR 底線）
- **語音模型（#56/#69，2026-11-05 官方目錄查證；TTS 於 2026-11-27 依 #468 重新查證）**：
  - STT：`@cf/openai/whisper-large-v3-turbo`（ZDR yes、$0.000513/audio-min）；binding 輸入＝base64 字串（schema `audio: string｜{body,contentType}`）
  - TTS：`xai/grok-tts`（#119 起；[`providers.config.yaml`](../apps/server/providers.config.yaml) `voice.tts`）。third-party 模型，經 AI Gateway 走 Unified Billing：Cloudflare 代管 xAI 憑證、從 credits 扣款；`env.AI.run` 未指定 gateway 時走 `default`。模型頁標「Zero data retention: Yes」，**$0.000015/字元**，條款為 xAI Terms of Service
    - binding 輸入（物件直接傳，不包 `input`）：`text`（1 至 15000 字）＋`language`（**必填**，BCP-47 或 `auto`；官方列 20 種語言加 `auto`，含 `zh`、`en`、`es-MX`、`es-ES`，沒有單獨的 `es`；schema 未設 enum）＋`voice_id`（預設 `eve`，內建 eve/ara/rex/sal/leo；[`routes/voice.ts`](../apps/server/src/dialogue/routes/voice.ts) 固定用 `rex`）；`output_format` 預設 MP3 24 kHz／128 kbps
    - 回傳：`env.AI.run` 回傳值的 `.result.audio`（模型頁範例形狀；output schema 列為 `audio`）＝presigned R2 URL（MIME 依 codec），server 端 fetch 後串流給前端，不再是 base64
    - ZDR 範圍：Unified Billing 文件明文 ZDR 只適用 Cloudflare 代管憑證的請求，不適用 BYOK，也**不控制 AI Gateway logging**；`default` gateway 本身的 ZDR 設定是否開啟**未查證**（見待辦）
  - `@cf/myshell-ai/melotts`（**已下架**，#119 之前的 TTS）：Cloudflare 2026-11-05 changelog 宣布下架，原訂 2026-11-15，延至 **2026-11-20**，之後回 HTTP 410（error 5028），官方建議替代為 `@cf/deepgram/aura-2-en`。#119（2026-11-10，`7dd074d6`）提前改用 grok-tts，commit 另記 melotts 的 zh 輸出是英語口音的亂碼。舊介面留紀錄：參數 `prompt`＋`lang`，回 base64 WAV
- **ZDR**：`@cf/` 模型官方明文「Zero data retention」+「No training」；third-party 模型的 ZDR 範圍見上方 TTS 條目；⚠️ 例外：**AI Gateway 開 logging/caching 會存內容**——學生流量不要開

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

## 7. Judgment 模型（逐輪違規判斷）

- **基準**：以下內容基於 2026-11-08 的程式碼現況撰寫
- **用途**：#71 逐輪違規標記——每則 assistant reply 後背景非同步分類，不進對話主迴圈（[#71](https://github.com/ntnu-swe-2026-team4/socrates-classroom/issues/71)；設計見 [`architecture.md`](./architecture.md) §13 D9）。avatar 的 emotion 分類同樣用 Clef-flash（[`avatar/index.ts`](../apps/server/src/dialogue/extensions/avatar/index.ts)，2026-11-08 檢查）。violation 分類會讀到學生原話，適用與 generation 相同的 ZDR 硬門檻（不過就出局）
- **候選**：

| 候選                 | Provider                      | 模型                                  | ZDR                         | Input 價格                 | 定位                                                                                     |
| -------------------- | ----------------------------- | ------------------------------------- | --------------------------- | -------------------------- | ---------------------------------------------------------------------------------------- |
| Clef-flash           | CF Workers AI（`AI` binding） | `@cf/cloudflare/clef-flash`（9B）     | ✓（官方明文，見 7.1）       | $0.038/M・3,455 neurons/M  | 主力（[`providers.config.yaml`](../apps/server/providers.config.yaml) 的 `classifiers`） |
| Clef                 | CF Workers AI（`AI` binding） | `@cf/cloudflare/clef`（27B）          | ✓（官方明文，見 7.1）       | $0.240/M・21,818 neurons/M | 備選（未設定）                                                                           |
| Jev（直連）          | TypeSafe（`api.typesafe.ai`） | `jev-latest`（alias → `jev-1.14.0`）  | ✗（一般帳戶無 ZDR，見 7.2） | $0.042/M                   | 不通過（程式碼未接線）                                                                   |
| Jev（經 OpenCode）   | OpenCode Zen                  | `jev-1.13`／`jev-1.13-free`           | ⚠️ 未證實（見 7.2）         | $0.042/M（free 限時）      | 未證實、未接線                                                                           |
| Jev（經 Workers AI） | CF Workers AI（REST）         | `typesafe/jev`／`typesafe/jev-1.14.0` | ⚠️ 未證實（見 7.2）         | $0.042/M                   | 未證實、未接線；Cloudflare 官方目錄未列出                                                |

- **自架 DGX**：容量出局，見 §1
- **延遲（2026-11-08 實測）**：自本機經 REST 依序呼叫，每組 20 次，單題 `choice`（五選項，同 violation 分類）；輸入分短句（15 字）與長文（2,000 字，即 [`classify.ts`](../apps/server/src/dialogue/extensions/judgment/classify.ts) 的截斷上限）。單位 ms；「暖機」為不計入統計的第 1 次請求；120 次請求全數回 200。

  | 模型                                | 輸入 | n   | min | p50 | p95   | max   | 暖機  |
  | ----------------------------------- | ---- | --- | --- | --- | ----- | ----- | ----- |
  | Clef-flash                          | 短句 | 20  | 192 | 216 | 365   | 376   | 1,280 |
  | Clef-flash                          | 長文 | 20  | 205 | 227 | 319   | 1,154 | 258   |
  | Clef                                | 短句 | 20  | 332 | 524 | 1,145 | 1,779 | 1,357 |
  | Clef                                | 長文 | 20  | 299 | 540 | 1,025 | 1,546 | 1,245 |
  | Jev（`jev-1.13-free`，經 OpenCode） | 短句 | 20  | 418 | 464 | 578   | 637   | 787   |
  | Jev（`jev-1.13-free`，經 OpenCode） | 長文 | 20  | 447 | 479 | 629   | 1,972 | 602   |

  條件限制：量到的是本機公網往返加推論，不等於正式環境 Worker 以 binding 呼叫的延遲；n=20 時 p95 實為第二大值，僅供模型間相對比較；Jev 只測經 OpenCode 的 free 版，直連與經 Workers AI 未測

### 7.1 Clef

- **Clef 是什麼**：Cloudflare 自訓的 decision model（非 text generation）——讀入 `state` 與一組 typed questions，回傳每個允許選項的 probability；Clef 27B、Clef-flash 9B，2026-10-01 發布於 Workers AI，權重以 Apache 2.0 開源於 Hugging Face；沿用 System One API，可由 Jev 整合改端點與 model 切換（[發布文](https://blog.cloudflare.com/clef-decision-models/)、[changelog](https://developers.cloudflare.com/changelog/post/2026-10-01-clef-workers-ai/)；Clef-flash 模型卡標示 Apache-2.0、base model 為 Qwen3.5-9B：[Hugging Face](https://huggingface.co/Cloudflare/clef-flash)；2026-11-08 查證）
- **Clef context window**：`clef` 65,536 tokens、`clef-flash` **24,576** tokens、`clef-omni` 64,000 tokens（[clef](https://developers.cloudflare.com/workers-ai/models/clef/)、[clef-flash](https://developers.cloudflare.com/workers-ai/models/clef-flash/)、[clef-omni](https://developers.cloudflare.com/workers-ai/models/clef-omni/)；2026-11-08 查證）。⚠️ 2026-10-01 的 [changelog](https://developers.cloudflare.com/changelog/post/2026-10-01-clef-workers-ai/) 表格寫 `clef`、`clef-flash` 皆為 64K，與 `clef-flash` 模型頁不一致；本文件採模型頁數字，pi-ai 1.5.0 catalog 的數字相同（[#55 留言](https://github.com/ntnu-swe-2026-team4/socrates-classroom/issues/55#issuecomment-6709993905)；套件原始檔，2026-11-08）
- **Clef 接入（現行程式碼）**：Workers AI binding，`env.AI.run(model, { state, questions })`；model ID 由 [`providers.config.yaml`](../apps/server/providers.config.yaml) 的 `classifiers.violation`／`classifiers.emotion` 決定，目前皆為 `@cf/cloudflare/clef-flash`；呼叫在 [`judgment/classify.ts`](../apps/server/src/dialogue/extensions/judgment/classify.ts) 與 [`avatar/index.ts`](../apps/server/src/dialogue/extensions/avatar/index.ts)（2026-11-08 檢查）
- **Clef 接入（替代方案）**：pi-ai 1.5 的 builtin catalog 含 `@cf/cloudflare/clef`／`clef-flash`／`clef-omni`（api `cloudflare-workers-ai-system-one`），以 REST `POST /accounts/{account}/ai/run` 呼叫，需 account id 與 API token；binding 版不需 env token，兩者擇一尚未決定（[#55 留言](https://github.com/ntnu-swe-2026-team4/socrates-classroom/issues/55#issuecomment-6709993905)，2026-11-07；pi-ai 1.5.0 套件原始檔，2026-11-08）。請求形狀見 [input schema](https://developers.cloudflare.com/workers-ai/models/clef/schema-input.json)
- **Clef 題型**：每次請求 1 到 64 題；`noul`（yes/no，回 yes 的 probability）、`choice`（2 到 255 個選項，回選中選項、各選項 probability 與 confidence）、`score`（2 到 10 級，回加權分數）（[changelog](https://developers.cloudflare.com/changelog/post/2026-10-01-clef-workers-ai/)、[input schema](https://developers.cloudflare.com/workers-ai/models/clef/schema-input.json)、[output schema](https://developers.cloudflare.com/workers-ai/models/clef/schema-output.json)；2026-11-08 查證）。本專案用 `choice`：violation 選項即 [`ViolationType`](../packages/contract/src/index.ts)，emotion 選項為 `happy`／`angry`／`confused`／`neutral`（[`avatar/index.ts`](../apps/server/src/dialogue/extensions/avatar/index.ts)，2026-11-08 檢查）
- **Clef 送出的內容**：violation 分類只送 `state: { latest }`——學生最新一句，截斷至 2000 字，**不含對話歷史**（[`judgment/classify.ts`](../apps/server/src/dialogue/extensions/judgment/classify.ts)，2026-11-08 檢查）；emotion 分類送的是 **assistant 回覆文字**，不是學生輸入（[`avatar/index.ts`](../apps/server/src/dialogue/extensions/avatar/index.ts) 的 `answerOf`，2026-11-08 檢查）
- **Clef 價格與額度**：Input 價格見上表，output 不計費（「Clef models do not charge for output tokens」）；共用 Workers AI 帳號層級的 **10,000 Neurons/day** 免費額度，見 §4；Clef 兩款不在 pricing 頁「需付費」清單內（[定價](https://developers.cloudflare.com/workers-ai/platform/pricing/)，頁面標示 2026-10-20 更新；[clef](https://developers.cloudflare.com/workers-ai/models/clef/)、[clef-flash](https://developers.cloudflare.com/workers-ai/models/clef-flash/)；2026-11-08 查證）
- **Clef ZDR**：
  - 模型頁：`clef`、`clef-flash`、`clef-omni` 皆標「Zero data retention: Yes」（[clef](https://developers.cloudflare.com/workers-ai/models/clef/)、[clef-flash](https://developers.cloudflare.com/workers-ai/models/clef-flash/)、[clef-omni](https://developers.cloudflare.com/workers-ai/models/clef-omni/)；2026-11-08 查證）
  - 發布文：「we don’t read, store, or train on your requests or responses (unless you want to use our fine-tuning product, which we go into below)」（[發布文](https://blog.cloudflare.com/clef-decision-models/)；2026-11-08 查證）
  - Data usage 頁（2026-10-16 更新）：「For standard inference requests that do not invoke a stateful feature, Cloudflare does not retain inputs or outputs after they are no longer needed to process the request and deliver the response, subject to the limited exceptions below」，並寫「No training: Cloudflare does not use Customer Content processed by Workers AI to train AI models」。⚠️ 承諾不排除由你指示的儲存：使用 R2／KV／Durable Objects／Vectorize、在 AI Gateway 開 logging 或 caching、把內容寫進應用程式日誌、使用 asynchronous 或 batch 功能、上傳檔案或 adapters、其他 stateful 功能時，Customer Content 可能被儲存。另可能保留 operational metadata（account 與 model identifiers、timestamps、request 與 response sizes、token 或 neuron 數、latency、request source、normalized status 或 error codes），不含 Customer Content；為履行法律義務而分析或保留的內容不用於訓練（[Data usage](https://developers.cloudflare.com/workers-ai/platform/data-usage/)；2026-11-08 查證）
- **Clef 約束**：⚠️ 呼叫不得經 AI Gateway（binding 或 REST 皆同，會落入 logging／caching 例外，見 §4 ZDR）；report 批次評分不得使用 Workers AI 的 asynchronous 或 batch 功能。現況：`classify.ts`、`avatar/index.ts` 以 `ai.run` 直呼、未指定 gateway；`apps/server/src` 未找到 asynchronous／batch 呼叫（唯一的 `gatewayId` 在 `websearch` 的網頁搜尋，不是 Clef 呼叫）（2026-11-09 檢查：[`classify.ts`](../apps/server/src/dialogue/extensions/judgment/classify.ts)；例外依據：[Data usage](https://developers.cloudflare.com/workers-ai/platform/data-usage/)）
- **Clef 資料位置**：⚠️ 發布文與 Data usage 頁沒有 region／data residency 的說明；changelog 只寫「Requests run on GPUs across Cloudflare's network, running close to your users」（[發布文](https://blog.cloudflare.com/clef-decision-models/)、[Data usage](https://developers.cloudflare.com/workers-ai/platform/data-usage/)、[changelog](https://developers.cloudflare.com/changelog/post/2026-10-01-clef-workers-ai/)；2026-11-08 查證）。學生可能為未成年人，資料位置屬未決風險，與 #57（去識別化）、#70（ToS）一併決定
- **Clef-omni（非候選）**：30B MoE（3B active），可讀 audio（最多 4 段，每段 8 MiB 且 300 秒）與 video（最多 2 段，每段 16 MiB 且 60 秒）；$0.15/M、13,636 neurons/M；ZDR 標「Yes」；本專案只處理文字，不列入候選（[clef-omni](https://developers.cloudflare.com/workers-ai/models/clef-omni/)、[定價](https://developers.cloudflare.com/workers-ai/platform/pricing/)；2026-11-08 查證）

### 7.2 Jev

- **Jev 是什麼**：TypeSafe AI 的 System One model，與 Clef 同類（輸出 typed decisions 與 probabilities，非 text generation）。Jev 1.14 為最新版，2026-10-14 起提供；model ID `jev-1.14.0`、`jev-1.13.0`；alias `jev-latest`、`jev-preview` 目前皆指向 `jev-1.14.0`，**隨版本移動**，`jev-preview` 在有預覽版時會領先 `jev-latest`（[models](https://docs.typesafe.ai/models.md)、[typesafe.ai](https://typesafe.ai/)、[Cloudflare 發布文](https://blog.cloudflare.com/clef-decision-models/)；2026-11-08 查證）
- **Jev 接入路徑（三條）**：
  - 直連 TypeSafe：`POST https://api.typesafe.ai/v1/systemone`，Bearer API key（[quickstart](https://docs.typesafe.ai/introduction/quickstart.md)；2026-11-08 查證）；pi-ai 1.5.0 的 `typesafe` provider 為同一位址，model `jev-latest`、env `TYPESAFE_API_KEY`（套件原始檔，2026-11-07）
  - 經 OpenCode Zen：`jev-1.13`（input $0.042、output Free）與 `jev-1.13-free`，端點 `https://opencode.ai/inference/systemone/v1/systemone`；「Jev 1.13 Free is available on OpenCode for a limited time」（[Zen](https://opencode.ai/docs/zen/)；2026-11-08 查證）
  - 經 Workers AI：pi-ai 1.5.0 的 `cloudflare-workers-ai` catalog 列出 `typesafe/jev`、`typesafe/jev-1.14.0`（context 32,000、$0.042/M），[#55 留言](https://github.com/ntnu-swe-2026-team4/socrates-classroom/issues/55#issuecomment-6709993905)同樣列出（套件原始檔，2026-11-08）；但 Cloudflare 的[模型目錄](https://developers.cloudflare.com/workers-ai/models/)與[定價頁](https://developers.cloudflare.com/workers-ai/platform/pricing/)均未列出此模型（2026-11-08 查證）
- **Jev 現行程式碼**：沒有任何 Jev 接線——`jev.ts` 已移除，[`providers.config.yaml`](../apps/server/providers.config.yaml) 的 `classifiers` 只有 `@cf/cloudflare/clef-flash`，`apps`、`packages` 的程式碼與設定找不到 `typesafe`／`jev`（`git grep` 2026-11-08）
- **Jev 價格與限制**：Input $0.042/M、output 免費；context 每請求 64k、每題 32k，加 `TypeSafe-Danger-Zone-Long-Context: true` header 可提高至 262k；rate limit 依組織設定（tokens per second 與 requests per second），超過回 `429`（[models](https://docs.typesafe.ai/models.md)）；單一請求 body 上限 32 MiB，超過回 `413`（[errors](https://docs.typesafe.ai/api/errors.md)）（2026-11-08 查證）
- **Jev ZDR（直連）**：⚠️ **一般帳戶沒有 ZDR**。
  - 官方文件：「Jev is not trained on customer requests or responses」（[models](https://docs.typesafe.ai/models.md) 的 Data handling）；「We also offer zero data retention (ZDR) for enterprise customers」，需填 support request form（[legal](https://docs.typesafe.ai/legal.md)；2026-11-08 查證）
  - 隱私政策（2025-11-19 更新）：「We retain personal data about you for as long as reasonably necessary to provide you with the Services, or otherwise in support of our business or commercial purposes」；可應要求刪除或去識別化，法律要求保留者除外；「We will not train or fine tune any artificial intelligence or machine learning models on your prompts or other Input」；用途包含「To generate anonymized or aggregated data that we may use for lawful purposes」（[Privacy Policy](https://typesafe.ai/legal/privacy)；2026-11-08 查證）
  - DPA（2026-04-24 更新）：「Customer Personal Data will be retained for as long as necessary taking into account the purpose of the Processing, and in compliance with applicable laws」，未載明保留天數（[DPA](https://typesafe.ai/legal/data-processing)；2026-11-08 查證）
  - → 不符合 ZDR 硬門檻
- **Jev 資料位置與兒童條款（直連）**：隱私政策寫「The Services are hosted in the United States」，並聲明「We do not knowingly collect, maintain, or use personal data from children under 18 years of age, and no part of the Services is directed to children」（[Privacy Policy](https://typesafe.ai/legal/privacy)；2026-11-08 查證）。學生可能為未成年人，屬使用範圍衝突風險。DPA 對 subprocessors 採一般授權，清單見 [Trust Center](https://trust.typesafe.ai/subprocessors)（[DPA](https://typesafe.ai/legal/data-processing)）
- **Jev 經 OpenCode**：Zen 的 Privacy 段落寫「All our models are hosted in the US and EU. Our providers follow a zero-retention policy and do not use your data for model training, with the following exceptions」，例外清單（Big Pickle、Iceman Free、Inkling 2 Small Free、Crouton Alpha Free、Flint 40B Free、MiMo-V2.6-Flash Free、NVIDIA free endpoints、OpenAI／Anthropic／Mistral APIs、Beam Free）**沒有 Jev**，但頁面沒有 Jev 專屬的隱私聲明，也未說明由 OpenCode 自行託管或轉送 TypeSafe，版本停在 1.13（[Zen](https://opencode.ai/docs/zen/)；2026-11-08 查證）。⚠️ 未證實，程式碼未接這條路
- **Jev 經 Workers AI**：Data usage 頁寫「Cloudflare does not create or train the third-party AI models made available through Workers AI. Those models may be subject to open source, acceptable use policies, or other license terms between you and the model provider.」，同頁沒有寫明 ZDR 是否適用第三方託管模型（[Data usage](https://developers.cloudflare.com/workers-ai/platform/data-usage/)；2026-11-08 查證）。⚠️ 託管方與資料條款未知；`typesafe/jev` 是否真的由 Workers AI 提供尚未確認
- **Jev 結論與約束**：直連路徑未通過 ZDR 硬門檻，經 OpenCode、經 Workers AI 兩條路徑未證實。⚠️ `providers.config.yaml` 的 `classifiers`（以及任何 provider catalog）**不得加入 Jev**（`jev-latest`、OpenCode 的 `jev-1.13*`、`typesafe/jev*` 皆是）；日後若取得 TypeSafe 的 enterprise ZDR 書面承諾，或 OpenCode／Cloudflare 對 Jev 提出專屬的 zero-retention 聲明，再重新評估（依據：上列各條與其來源）

## 8. Reasoning effort（各模式，#122）

- **基準**：2026-11-16 實測，程式碼基準 `94bbaaf`（[#122](https://github.com/ntnu-swe-2026-team4/socrates-classroom/issues/122)）；測試腳本與原始輸出未入庫
- **⚠️ 模型已下架（決策已落地，#401）**：`@cf/zai-org/glm-5.3-flash` 在 Cloudflare 的下架清單上，2026-11-20 起回 `410 Gone`（error code 5028）。官方建議的替代模型是 `@cf/deepseek-ai/deepseek-v4.1-flash-1017` 與 `@cf/zai-org/glm-5.3`（[2026-11-05 changelog](https://developers.cloudflare.com/changelog/post/2026-11-05-planned-model-deprecations/)；2026-11-16 查證）。本節一併測了 `glm-5.3`；手上沒有能呼叫 `deepseek-v4.1-flash-1017` 的 key，未測。**拍板（2026-11-23）：平台鏈主力改 `glm-5.3`（YAML priority 1，5.3-flash 自 models 清單移除）**；5.3 的 ZDR 已於 2026-11-23 對 model page 核實（官方明載 Zero data retention: Yes，reasoning low／high／max）＋ Workers AI 平台層 data-usage 政策（§4）；容量注意：付費清單模型 20 req/min（標準）／50 req/min（AI Gateway credits），批量報告高峰會由 breaker 降級到 4.7-flash（300 rpm）
- **模式對應**：
  - 主 session：Chat DO 的 root session，level 來自 `PROFILES.socrates.thinkingLevel`（[`chat.ts`](../apps/server/src/dialogue/chat.ts) 的 PiHarness defaults）
  - BTW：`forkBtw` 從 root fork，configure 只改 extensions，所以沿用 socrates 的 level（[`btw.ts`](../apps/server/src/dialogue/extensions/btw.ts)）
  - 查詢：`lookup` profile；主題生成：`topic-gen` profile
  - 現況：`socrates` 與 `class-report` 為 `"low"`（#145／#401，後者見 #249 實驗：39/60 人班 low 完成、high 在 39 人班截斷）；BTW（fork 覆寫）、查詢、主題生成與其餘報告 profile 皆 `"high"`（[`profiles.ts`](../apps/server/src/llm/agents/profiles.ts)）
- **thinkingLevel 實際送出的值**（`agents` 0.33.0 的 `effortForLevel` 先經 pi-ai 的 `clampThinkingLevel`；模型頁 2026-11-16 查證）：
  - `glm-5.3-flash` 在 Workers AI 只接受 low／high／max，預設 max（[模型頁](https://developers.cloudflare.com/workers-ai/models/glm-5.3-flash/)）
  - `glm-5.3`（#401 起的頭部）接受 low／high／max，預設 max（[模型頁](https://developers.cloudflare.com/workers-ai/models/glm-5.3/)，2026-11-24 查證）；pi-ai 1.5.0 catalog 的 thinkingLevelMap 與 5.3-flash 完全相同（off／minimal／medium／xhigh ＝ null）
  - 兩顆的 clamp 行為相同：minimal、low 送 `low`；medium 送 `high`（map 為 null，clamp 往上取）；high 送 `high`；max 送 `max`；off 則完全不送 `reasoning_effort`，模型照預設跑 max
  - 也就是說，現行程式碼在 Workers AI 上只送得出 low 或 high：max 送不出去，設 `off` 反而等於 max
  - `deepseek-v4.1-flash-1017` 接受 none／low／high／max，預設 high（[模型頁](https://developers.cloudflare.com/workers-ai/models/deepseek-v4.1-flash-1017/)）。換模型後要重查 pi catalog 裡它的 thinkingLevelMap
- **測試方法**：
  - 每個模式照 app 實際送出的 request 重建：同一份 system prompt（`prompts/*.md`，lookup 與 topic-gen 外層包 `<instructions>`）、同樣的 tool definitions（主 session 4 個、查詢與主題生成 3 個、BTW 沒有工具）、同樣的 user message 樣板，查詢與主題生成照各自的 maxTurns 3 與 6
  - 搜尋工具改回傳固定的搜尋結果（每題 3 筆），排除搜尋本身的變異
  - 題組：主 session 6 題（開場、前後矛盾、要答案、離題、追問定義、新原則）；BTW 6 題（思想實驗、名詞、蘇格拉底的問題在問什麼、該選哪邊、離題作業、人名年代）；查詢 5 個名詞；主題生成 3 個方向
  - 2 個模型 × low／high／max × 每題 3 次，共 360 次，全部取得回應。其中 3 次主題生成的 stream 在推理途中斷線，已重跑
  - 品質採盲評：同一題的 18 個回應打亂順序、隱藏模型與 effort，由兩位評審（Claude Opus 5.5，看到的順序不同）各自依該模式的 rubric 打 1-5 分，並標出不可用的回應（事實錯誤、替學生選邊、捏造、app 無法解析、簡體字）。表中品質是兩位評審的平均；360 個回應裡 99% 兩位評審的分數差在 1 分以內
  - TTFT＝使用者看到第一個字的時間，包含前面的工具回合；total＝整個回應結束的時間
  - 成本以 Workers AI 單價（每 M tokens：`glm-5.3-flash` input $0.15、output $0.50；`glm-5.3` input $1.40、output $4.40）乘實測 token，reasoning tokens 算 output，沒有扣 cache 折扣
- **⚠️ 限制**：
  - 模型經 GLM Coding Plan（`api.z.ai`）呼叫，不是 Workers AI。模型相同但伺服器不同，延遲絕對值不能直接套到正式環境，要看檔位之間的相對差距與 reasoning tokens
  - 併發 4，TTFT 含排隊；循序單發時 low 的 TTFT 約 1.2-1.7 秒
  - 樣本小，主題生成每格只有 3 題 × 3 次，CI 寬。評審是 LLM，兩位又是同一個模型，一致度可能偏高
  - 搜尋結果固定，真實搜尋的品質與延遲沒有測
- **結果**：

**主 session**

| 模型            | effort | n   | 品質（1-5） | 不可用率 | TTFT p50／p95（s） | total p50／p95（s） | reasoning tokens | 每千次（USD） |
| --------------- | ------ | --- | ----------- | -------- | ------------------ | ------------------- | ---------------- | ------------- |
| `glm-5.3`       | low    | 18  | 3.39        | 0%       | 5.0／7.4           | 5.9／9.1            | 13               | 1.72          |
| `glm-5.3`       | high   | 18  | 3.61        | 0%       | 8.0／14.8          | 8.7／14.8           | 241              | 2.78          |
| `glm-5.3`       | max    | 18  | 3.67        | 0%       | 9.5／15.6          | 10.4／15.6          | 292              | 3.02          |
| `glm-5.3-flash` | low    | 18  | 3.44        | 0%       | 4.5／6.1           | 5.6／7.4            | 21               | 0.18          |
| `glm-5.3-flash` | high   | 18  | 3.69        | 0%       | 11.8／20.8         | 12.8／21.2          | 284              | 0.33          |
| `glm-5.3-flash` | max    | 18  | 3.72        | 0%       | 11.1／21.1         | 12.1／22.3          | 334              | 0.35          |

品質差（按題 bootstrap 95% CI）：`glm-5.3-flash` high-low +0.25［0.11, 0.39］；`glm-5.3-flash` max-high +0.03［-0.31, 0.36］；`glm-5.3` high-low +0.22［-0.36, 0.83］；`glm-5.3` max-high +0.06［-0.39, 0.53］

**BTW**

| 模型            | effort | n   | 品質（1-5） | 不可用率 | TTFT p50／p95（s） | total p50／p95（s） | reasoning tokens | 每千次（USD） |
| --------------- | ------ | --- | ----------- | -------- | ------------------ | ------------------- | ---------------- | ------------- |
| `glm-5.3`       | low    | 18  | 3.25        | 14%      | 2.3／5.8           | 6.0／10.4           | 13               | 1.73          |
| `glm-5.3`       | high   | 18  | 4.25        | 6%       | 5.8／15.6          | 9.4／18.5           | 340              | 3.16          |
| `glm-5.3`       | max    | 18  | 4.56        | 0%       | 8.4／18.6          | 11.5／20.3          | 452              | 3.61          |
| `glm-5.3-flash` | low    | 18  | 3.86        | 11%      | 1.2／1.8           | 5.6／7.0            | 33               | 0.16          |
| `glm-5.3-flash` | high   | 18  | 4.19        | 6%       | 6.8／18.2          | 11.2／20.7          | 343              | 0.33          |
| `glm-5.3-flash` | max    | 18  | 4.44        | 0%       | 7.3／17.6          | 11.1／21.2          | 354              | 0.34          |

品質差（按題 bootstrap 95% CI）：`glm-5.3-flash` high-low +0.33［0.00, 0.67］；`glm-5.3-flash` max-high +0.25［-0.17, 0.67］；`glm-5.3` high-low +1.00［0.56, 1.44］；`glm-5.3` max-high +0.31［-0.00, 0.61］

**查詢**

| 模型            | effort | n   | 品質（1-5） | 不可用率 | TTFT p50／p95（s） | total p50／p95（s） | reasoning tokens | 每千次（USD） |
| --------------- | ------ | --- | ----------- | -------- | ------------------ | ------------------- | ---------------- | ------------- |
| `glm-5.3`       | low    | 15  | 4.03        | 7%       | 5.9／11.7          | 9.3／14.8           | 3                | 3.74          |
| `glm-5.3`       | high   | 15  | 4.33        | 0%       | 10.9／14.1         | 14.3／17.6          | 179              | 5.41          |
| `glm-5.3`       | max    | 15  | 4.43        | 0%       | 12.0／15.3         | 15.8／18.5          | 214              | 5.62          |
| `glm-5.3-flash` | low    | 15  | 3.23        | 3%       | 4.6／8.4           | 10.4／13.2          | 250              | 0.29          |
| `glm-5.3-flash` | high   | 15  | 4.40        | 0%       | 13.6／17.4         | 19.0／21.7          | 216              | 0.60          |
| `glm-5.3-flash` | max    | 15  | 4.53        | 0%       | 12.6／16.4         | 18.4／21.9          | 226              | 0.61          |

品質差（按題 bootstrap 95% CI）：`glm-5.3-flash` high-low +1.17［0.83, 1.47］；`glm-5.3-flash` max-high +0.13［-0.10, 0.37］；`glm-5.3` high-low +0.30［-0.27, 1.10］；`glm-5.3` max-high +0.10［-0.30, 0.37］

有呼叫 web_search 的比例：`glm-5.3` low 80%、`glm-5.3` high 100%、`glm-5.3` max 100%、`glm-5.3-flash` low 33%、`glm-5.3-flash` high 100%、`glm-5.3-flash` max 100%

**主題生成**

| 模型            | effort | n   | 品質（1-5） | 不可用率 | TTFT p50／p95（s） | total p50／p95（s） | reasoning tokens | 每千次（USD） |
| --------------- | ------ | --- | ----------- | -------- | ------------------ | ------------------- | ---------------- | ------------- |
| `glm-5.3`       | low    | 9   | 3.89        | 0%       | 8.8／12.2          | 15.2／18.3          | 17               | 6.31          |
| `glm-5.3`       | high   | 9   | 4.33        | 0%       | 35.8／46.3         | 40.8／50.8          | 1269             | 19.61         |
| `glm-5.3`       | max    | 9   | 3.94        | 0%       | 30.0／36.7         | 36.7／43.0          | 1153             | 19.43         |
| `glm-5.3-flash` | low    | 9   | 3.28        | 22%      | 10.7／15.1         | 20.3／25.0          | 436              | 0.63          |
| `glm-5.3-flash` | high   | 9   | 4.06        | 0%       | 54.6／67.9         | 60.9／74.8          | 1703             | 2.42          |
| `glm-5.3-flash` | max    | 9   | 2.94        | 11%      | 53.8／89.8         | 67.7／96.7          | 1785             | 2.74          |

品質差（按題 bootstrap 95% CI）：`glm-5.3-flash` high-low +0.78［0.17, 1.33］；`glm-5.3-flash` max-high -1.11［-1.33, -0.83］；`glm-5.3` high-low +0.44［0.33, 0.50］；`glm-5.3` max-high -0.39［-0.83, -0.17］

JSON 可解析且通過 schema：`glm-5.3` low 100%、`glm-5.3` high 100%、`glm-5.3` max 100%、`glm-5.3-flash` low 78%、`glm-5.3-flash` high 100%、`glm-5.3-flash` max 89%

- **建議**：

| 模式       | 建議 | 依據                                                                                                                                                                   |
| ---------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 主 session | low  | high 只多 0.25 分（CI 0.11 到 0.39），TTFT p50 卻從 4.5 秒拉長到 11.8 秒，p95 到 20.8 秒。回覆要朗讀，多等 7 秒以上比品質差距更傷體驗；low 沒有出現不可用的回應        |
| BTW        | high | low 的不可用率 11%（捏造情境細節、人名時序錯誤、簡體字），high 降到 6%。BTW 顯示在側欄、不朗讀，多等幾秒可以接受。max 再好 0.25 分但 CI 跨 0，而且現行程式碼送不出 max |
| 查詢       | high | low 只有 33% 會去搜尋，品質低 1.17 分（CI 0.83 到 1.47），還出現把雙重效果原則的條件寫反                                                                               |
| 主題生成   | high | low 有 22% 的 JSON 解析失敗；max 比 high 低 1.11 分，原因是 JSON 欄位寫壞和捏造搜尋結果以外的案例。這是 batch 流量，等 60 秒可以接受                                   |

換成 `glm-5.3` 結論不變：主 session 的差距 CI 跨 0，BTW、查詢、主題生成都是 high 比 low 好，主題生成的 max 也比 high 差。

- **程式碼調整**（[#145](https://github.com/ntnu-swe-2026-team4/socrates-classroom/pull/145)，PM 2026-11-17 同意）：
  - `PROFILES.socrates.thinkingLevel` 設為 `"low"`
  - BTW 原本沿用 root 的 level，所以 `forkBtw` 在 fork 的 agent change 另外設 `BTW_THINKING_LEVEL`（`"high"`）
  - pi-durable 只在 root conversation 建立時寫入 agent 設定，已存在的 Chat DO 仍是 `"high"`
  - 不要用 `off` 關掉推理：在 Workers AI 上 `off` 等於模型預設，`glm-5.3-flash` 的預設是 max

---

1. **Platform chain** 使用 `providers.config.yaml` 的 availability（workers-ai ×2，2026-11-10 起 dgx-spark 暫時移除）。平台 credential 的流量受 ZDR 政策約束。
2. **Teacher keys**（2026-11-09 定案）：老師可存**任意 pi builtin provider** 的 key＋自選 model；其教室流量**老師鏈在前、平台鏈墊後**。provider×model 是無窮空間，平台不逐一審查——資料責任由 **ToS 移轉**給教師（設定頁有責任條款文案）；平台僅保證 fallback 到的平台鏈 ZDR。
3. **平台鏈模型白名單**（可進 fallback 的）：GLM-5.3-Flash、GLM-5.3、GLM-5.2、Kimi／Qwen／MiniMax／MiMo 等 0-day retention 模型。禁入：Muse Spark、Iceman（會訓練）、Grok／GPT Luna／Claude Haiku（30 天）。
4. **開發流量**：Coding Plan 優先（額度大、離峰五折），任何 provider 皆可。
5. **應用層記帳**：ledger 以 (provider, model, credential) 記帳——teacher leg 用 `teacher:<userId>` credential 獨立記；連續 5 次 error 開 60s cooldown（pi 不提供結構化錯誤狀態，無法分類 429/401，誠實只記 ok/error）。settle 由 run 完成回呼驅動（fire-and-forget）：caller 在 run 中途被 evict 時沒人結帳，該 slot 由 lease TTL（10 分鐘）到期後被 RoutingLedger 的 alarm 收割——cooldown 因此「保守慢」而非即時；ledger 生命週期＝RoutingLedger instance（重啟即歸零，後果有界）。

## 8. Search providers（搜尋供應商）

狀態：retention 查證與中英文初步測試已記錄；正式選型仍有待確認事項。

### 8.1 Retention 查證

| 候選／使用路徑                      | 官方證據與適用範圍                                                                  | 本專案判定                          |
| ----------------------------------- | ----------------------------------------------------------------------------------- | ----------------------------------- |
| Cloudflare Web Search API → Ceramic | Cloudflare provider 表標示 `Zero Data Retention: Yes`；參考價 $0.25／1,000 requests | 有官方 ZDR 標示的候選；繁中查詢錯誤 |
| Cloudflare Web Search API → Linkup  | 同表標示 `Zero Data Retention: Yes`；參考價 $5／1,000 requests                      | 有官方 ZDR 標示的備選；本輪未測品質 |
| Cloudflare Web Search API → Exa     | 同表標示 `Zero Data Retention: No`                                                  | 此路徑不通過目前 ZDR 門檻           |
| Ceramic                             | 一般條款未建立本專案所需的 API 零保留承諾，詳見下文                                 | ZDR 未證實；不能沿用 CF 路徑的標示  |
| Serper                              | 已檢查公開 Privacy Policy，未找到明確的 API 查詢／回應零保留承諾及保存期限          | ZDR 未證實；需取得供應商書面確認    |

### 8.2 中英文測試方法

每個語言／provider 組合各查詢 10 個詞組。

中文：存在主義、辯證法、實證主義、功利主義、現象學、形上學、知識論、定言命令、詮釋學、虛無主義。

英文：existentialism、positivism、dialectic、utilitarianism、phenomenology、metaphysics、epistemology、categorical imperative、hermeneutics、nihilism。

測試路徑與參數：

| 組合          | 路徑                                    | 請求參數                                        |
| ------------- | --------------------------------------- | ----------------------------------------------- |
| 英文／Ceramic | `POST https://api.ceramic.ai/search`    | `query: 原始詞彙`；未指定地區及回傳數量         |
| 中文／Serper  | `POST https://google.serper.dev/search` | `q: 原始詞彙`、`gl: tw`、`hl: zh-tw`、`num: 10` |
| 英文／Serper  | 同上                                    | `q: 原始詞彙`、`gl: us`、`hl: en`、`num: 10`    |

所有查詢均未加入 `site:` 或額外定義關鍵字。保留原始排名，取前五筆檢查標題、URL 與回傳摘要；未逐頁驗證全文。

本輪指標：

- **API 成功率：** HTTP 成功且結果陣列解析成功的比例。
- **白名單涵蓋率：** 前五筆至少包含一筆允許網域的查詢比例。
- **概念對應：** 人工檢查結果是否針對原詞，而非較窄子概念或其他領域。
- **延遲：** 本機腳本量測請求至讀完回應的耗時。

白名單評估使用：

- 中文：`zh.wikipedia.org`、`terms.naer.edu.tw`。
- 英文：`en.wikipedia.org`、`plato.stanford.edu`。

### 8.3 測試結果

| 指標                           | 中文 Serper | 英文 Serper | 英文 Ceramic |
| ------------------------------ | ----------: | ----------: | -----------: |
| 平均耗時                       |    2.286 秒 |    2.909 秒 |     0.500 秒 |
| 耗時中位數                     |    2.282 秒 |    2.571 秒 |     0.501 秒 |
| 前五筆白名單涵蓋               |      10／10 |      10／10 |        6／10 |
| 第一筆為對應通用概念的維基條目 |      10／10 |      10／10 |        4／10 |

**中文 Serper**

十個詞第一筆皆為對應中文維基條目，包含「功利主義 → 效益主義」、「知識論 → 認識論」、「定言命令 → 定言令式」、「詮釋學 → 解釋學」等別名。

前五筆未出現國教院來源，故尚未證明 `terms.naer.edu.tw` 的召回能力。其他結果混有社群、影片及商品頁，仍需程式過濾；摘要較短，不能直接推定足以支持完整解釋。

**英文 Serper**

十個詞第一筆皆為對應通用概念的英文維基條目；七個查詢前五筆另含 Stanford 哲學百科。相較本輪 Ceramic 結果，較容易取得直接解釋原詞的來源。

仍有 Reddit、影片及特定宗教／心理學脈絡的結果。例如 `hermeneutics` 的維基摘要偏社會學，須綜合其他來源判斷，不能直接採用第一筆摘要作為唯一解釋。

**英文 Ceramic**

回應較快，但 `dialectic`、`phenomenology`、`metaphysics`、`epistemology` 的前五筆皆未包含本輪白名單來源。

另有概念範圍偏移：

- `positivism` 首筆為 `Logical positivism`。
- `nihilism` 的白名單結果為 `Existential nihilism`。
- 部分結果為活動、商品或關鍵字列表頁。
- `nihilism` 有一筆含暴力煽動文字的非教學來源，不適合直接送入學生解釋 prompt。

白名單也排除了部分相關的 IEP、Britannica、Routledge Encyclopedia 結果；這屬白名單範圍與來源審核問題，不能全部視為搜尋無效。

### 8.4 其他測試觀察與限制

- **Ceramic 繁中：** 「存在主義」重複回傳 HTTP 500 `internal_error`；英文 `existentialism` 成功。
- **西班牙文：** 僅完成 `existencialismo` 單詞初測，API 成功，但前五筆沒有西文維基，且內容有跨語言及主題偏移。尚未完成多詞品質驗證。
- Serper 指定地區／語言，Ceramic 未指定，參數條件不同。

### 8.5 選型建議

**品質面：建議 Serper 作為中英文搜尋的優先候選；合規面：其 ZDR 尚未證實。**

| 路徑         | 建議定位                    | 尚缺條件                                    |
| ------------ | --------------------------- | ------------------------------------------- |
| Serper       | 中英文品質優先候選          | Retention／ZDR 書面證據、正式來源與內容驗證 |
| CF → Ceramic | 保留為有官方 ZDR 標示的候選 | 繁中查詢錯誤                                |
| CF → Linkup  | 備選                        | 中英文及其他支援語言的品質實測              |

白名單建議：

- 接受合法的中文維基 `/wiki/` 與 `/zh-tw/` 等語言變體路徑。

### 8.6 待確認事項

- [ ] 取得 Serper 的 retention 查證 (去信確認)。
- [ ] 西班牙語的多詞測試。

### 8.7 官方來源

- [Cloudflare Web Search Providers](https://developers.cloudflare.com/web-search/providers/)：各 CF 路徑的 ZDR 標示與價格。
- [Cloudflare Web Search 使用方式](https://developers.cloudflare.com/web-search/how-to-use/)：binding、Gateway、認證及 BYOK。
- [Ceramic Terms of Service](https://www.ceramic.ai/terms-of-service)：資料用途、DPA、測試及結果使用限制。
- [Ceramic Privacy Policy](https://www.ceramic.ai/privacy-policy)：API 資料處理及企業協議適用範圍。
- [Ceramic API Quickstart](https://docs.ceramic.ai/api/search/quickstart)：直連介面與回應格式。
- [Serper Privacy Policy](https://serper.dev/privacy)：一般個資處理與保存原則。
- [Serper 官方網站](https://serper.dev/)：服務與搜尋結果格式。

## createEndpoint 契約（#523，epic #498 stack 1）

> 2026-11-30 定案（PM 拍板，magpie 式 virtual provider）：`llm` 塊對外唯一出口是一個 endpoint——pi 對「一個 model」的需求抽象成 group model，chain walk／credential／ledger admission／fallback 全部沉進 endpoint 內部，call site 不再有任何 routing 程式碼（複雜度在底層消化後才往上傳遞）。契約型別：[`apps/server/src/llm/endpoint/contract.ts`](../apps/server/src/llm/endpoint/contract.ts)（stack 1 只有型別、零搬遷；stack 2 起舊 gateway 實作成為第一個 adapter）。

### 設計來源（已驗證）

- **magpie**（[yetone/magpie](https://github.com/yetone/magpie)，MIT；2026-11-30 原始碼逐行核對）：group 即一個 model（`group/<id>`，`provider/group.go:42`）；`planGroup`／`planLevel` 把 member 展開成 per-key／per-account candidates、兩層路由（`internal/gateway/fallback.go:709`）；`holdWriter` 把回應持押到第一個內容事件——位元組送出前失敗才換 candidate（`fallback.go:2878`）；lane 滿線讓位不算失敗（`lanes.take` 的 move 回呼，`gateway.go:4960`）；失敗分類瀑布 `restAfterMarked`（`internal/gateway/routing.go:1650`）——請求端成因不 rest，真屬 member 的失敗走 `fallbackCooldown << failures` 指數階梯（per-provider RestCap 封頂、成功歸零）；rest member 排隊尾（`restLast`）、每請求只 probe 最快到期者（`probeOne`）。語意對照 #472 的 2026-11-26 核對。
- **pi-ai `streamWithFallback`**（`agents/models/pi-ai`）：members 依序嘗試、內容產出前失敗即換 member（＝magpie failover 語意）、attempts 記進 diagnostics——**pi 原生擁有 trial-and-error 與 retry**，endpoint 只決定 member 順序（哪些 member／誰的錢），邊界與 #154／#472／AGENTS.md 一致。

### 表面（對上層）

| 成員                                  | 語意                                                                                                                                                                                                                      |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `models`（唯讀 `Models`）             | 供 `PiHarness` 掛載的唯讀 models registry（含底層 providers 與虛擬 group provider）                                                                                                                                       |
| `default`                             | 平台預設模型（compaction 與未指定 group 時的基底）                                                                                                                                                                        |
| `groupOf(teacherId, trafficClass)`    | 同步回傳虛擬 group `Model<Api>`；所有對話、report runner、topic-gen、lookup 依擁有者（`teacherId` 或 `null` 平台鏈）與 traffic class 取得 group model（`llm` 契約完全去業務化，不含 `classroomId` 概念，亦不於此先查 D1） |
| `capacityOf(teacherId, trafficClass)` | ReportRunner 排程前的併發容量探測（同今日 `router.budget`：admitted member 的 maxConcurrency 總和、provider 上限封頂——是 slot 數、不是錢；批次並行度是 classroom/report 的業務規則，不沉進 llm）                          |
| `oneShot`（全域單例，可為 `null`）    | 判斷（classifiers：emotion／violation）與語音（STT／TTS）的 Workers AI binding one-shot——不分教室、不走 chain，model id 來自 `providers.config.yaml`；無 `ai` binding 時為 `null`                                         |
| `faux`                                | mock 模式的 faux provider handle（測試 replay 用）                                                                                                                                                                        |

### 內化（對下層：契約不出現，adapter 實作）

- 三層 chain（teacher group → admin BYOK → platform binding）＝group member 順序；strategy 第一期 `order`（#472）；quota 爆掉／停用的 member 在組裝時過濾，membership 是靜態的
- RoutingLedger admission／release／settle、consecutive-error cooldown——動態 admission 是 dispatch 迴圈的行為，不進 membership（鏈健康觀測另行走 #80）
- keyed credential 的 per-attempt 解析（透過 `pi-ai` `options.apiKey` 逐次注入，零共享可變狀態）與 usage attribution：keyed usage 在 group stream 的 done 事件記帳（`recordKeyedUsage` port，取代退役的 usage extension afterResponse）
- platform members 的 fallback product（`ai(head, { fallback })`）

### Ports（llm 塊自宣布的窄依賴，#498 拍板 2）

以 `mode` discriminated union（`live` 必帶 `ai` binding、`mock` 選帶 `ai` 與 `fauxTokensPerSecond`）搭配 `RoutingLedger` namespace（`getByName` 結構型 RPC 介面）、`keyedMembersOf`／`keyOf`／`recordKeyedUsage`、`envSecretOf`（provider baseUrl 環境變數）。composition root（`apps/server`）接真 Env。

### 呼叫面收斂（複雜度往下降；stack 2 已落地）

- `do/dialogue-core.ts` 的 `submitViaRouter`（~60 行 routing 舞蹈）已退役：session model 設為 group model，路由在 stream 內
- `pi/agents/profiles.ts` 的 `runProfile` routing 段已退役：configure group model → submit，不碰 gateway
- `dialogue/routes/voice.ts`、`dialogue/extensions/avatar` 與 `dialogue/extensions/judgment` 均已走 `endpoint.oneShot`（`voice` 以 `sharedEndpoint` per-env 共享）
- 退役檔案：`pi/models.ts`（assembly 進 endpoint）、`pi/extensions/usage.ts`（記帳進 stream）、`keyedCredentialStore`／`adminCredentialStore`／`workersAuthContext`（ports 取代）

## 設定與運維

### 平台 provider 鏈修改

唯一配置點：[`apps/server/providers.config.yaml`](../apps/server/providers.config.yaml)。修改流程：

```bash
# 1. 改 YAML
# 2. 重新產生 build-time 模組（Workers 無檔案系統，runtime 不讀 YAML）
pnpm --filter @socrates/server run gen-config
# 3. YAML 與 src/llm/gateway/config.gen.ts 一起 commit
#    （CI 有 drift check：gen-config 沒跑會直接紅）
```

改動生效範圍：對話 legs（interactive/batch traffic class）、classifiers（emotion/violation）、voice stt/tts、report 參數——程式碼零模型 id，改 YAML 即全部生效。

### 平台憑證（platform credentials）

| 事實              | 內容                                                                                                                                                                                                        |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 憑證宣告          | YAML 的 `credential: platform`＋`baseUrlEnv`（目前唯一：`DGX_BASE_URL`）                                                                                                                                    |
| 解析範圍          | `workersAuthContext` **只解析 YAML 宣告的 env 名**——pi builtin keys（`OPENROUTER_API_KEY` 等）一律 undefined：teacher key 缺失時誠實失敗，不靜默吃平台 key                                                  |
| production 值     | text bindings 的值來自 config 本身（`loadEnv` 只在 dev 生效）；**`cf deploy --secrets-file` 只上傳 secrets，不設 text bindings**（cf CLI 驗證，2026-11-09）。`DGX_BASE_URL` production 預設空＝該腿自動跳過 |
| secrets           | `AUTH_SECRET`／`BYOK_ENC_KEY`／`SEED_TOKEN`（`bindings.secret()`）走 `--secrets-file`——見 [`cf.md`](./cf.md) §Secrets                                                                                       |
| 新增 api-key 腿時 | YAML 宣告 provider＋credential env 名 → `cloudflare.config.ts` 加 `bindings.secret()` → secrets-file 餵值 → `defaults.availability`（或 traffic class）加入該腿                                             |

### Teacher keys（老師自帶 key）

- **設定入口**在登入後的 `/settings` API keys 區塊。每個 provider 可設定一把 key，拖曳更新 `teacher_keys.sort_order`。各對話模式的 credential owner 見 [Gateway](./architecture.md#5-gatewayappsserversrcgateway)。
- **Model legs**：每個 provider row 內新增多個 model leg（每 (provider, model) 一條，`teacher_key_models`），各自的 `max_concurrency`（NULL＝跟隨 `teacherChain.maxConcurrency` 預設 4）與 leg 內 `sort_order`；provider 層另有總併發上限 `teacher_keys.max_concurrency`（1–100，NULL＝不限）——同一把 key 的所有腳位 in-flight 合計達上限即整個 provider 讓位給下一腿／平台鏈（magpie 無此層，見下方對照）；API 形狀見 [`api-contract.md`](./api-contract.md) §9
- **併發限額語意**：ledger 以 `(provider, model, credential)` 記帳，provider 總額以 `(provider, credential)` 合計；帳目住在 `RoutingLedger` DO，**以 credential 為 shard key**（`teacher:<id>` 一個老師一個 instance、platform pool 一個固定 instance），故限額與 cooldown **跨 isolate 精確**——同一老師的 Chat DOs＋ReportRunner 共用同一份 in-flight 與 cooldown，不再產生 overshoot ×isolate 數（設計、lease、fail-open 見 [architecture](./architecture.md#4-durable-objectsappsserversrcdo)）。`Router` 仍在 isolate 內共享（module-level `WeakMap<Env, Router>`），但那只快取配置與 stub，不再持有帳目
- **magpie 對照**（2026-11-20 查證）：magpie 的 concurrency 是 provider／account 層 lane——同 lane 的所有 model 共用一個額度（`provider.LaneLimit`），**沒有 per-model 上限**；它同樣沒有 provider 總量上限，社群已在 [magpie#4582](https://github.com/yetone/magpie/issues/4582)（open）提出 provider-wide cap 請求。本專案的 per-leg＋per-provider 雙層同時涵蓋兩種粒度：per-leg 對應「單 key 多 model、各 model 限額不同」的供應商（轉售商／coding plan 常見），per-provider 對應「看出口 IP／整個訂閱總量」的供應商——之後若有人想「照 magpie 改回 provider 層」，先讀這段
- **額度與警示**（#146）：每個 provider row 可設**每月額度**（`teacher_keys.monthly_quota_usd`，USD，NULL＝無額度）；row 顯示本月累計 cost 與 tokens。老師鏈每個 terminal response 由 `usage` extension（pi `afterResponse` hook）記入 `teacher_key_usage`——cost 取 pi `Usage.cost.total`（供應商有回報＝billed，否則 catalog 估計），tokens 一併記錄，**不存對話內容**。有設額度時每次記帳後 inline 檢查水位（LiteLLM/Portkey 同款；usage 只隨流量成長，故無需 cron）：60/80/100% 各自以 `INSERT OR IGNORE` 原子佔位（PK＝`(user, provider, window, threshold)`，UTC 月曆 window，同月同水位只通知一次、跨月自動重置），寄 email 給老師（其 lang）與管理員（`ADMIN_ALERT_EMAIL`，zh）；announce 階段（收件人查詢或寄送）失敗 → 刪除佔位重臂（下輪重試）。佔位帶 60s claim lease（`claimed_at`；`sent_at` NULL＝pending，announce 成功才寫入）：claim 後 isolate 被逐出／死亡的孤兒 pending 佔位，會在 lease 過期後被下一輪水位檢查原子偷走重寄（`UPDATE … WHERE sent_at IS NULL AND claimed_at ≤ cutoff`）；代價是 lease 過期與 in-flight 寄送重疊時可能重複寄一次（email send 秒級、TTL 60s，實務踩不到）。email 走 Workers `send_email` binding（`ALERT_FROM_EMAIL` 須為 zone 驗證位址）；binding 缺失（本機 dev）→ log-only fail-open，佔位照記避免洗 log。記帳 gate 以 **router decision 的 credential** 歸因（#356 已解原標記缺口）：`submitViaRouter`／`runProfile` 把當輪 keyed decision 寫進 per-thread 的 decided slot，`usage` extension 依 slot 分流——`teacher:<uid>` 記 `teacher_key_usage`、`admin:<id>` 記 `admin_key_usage`、platform 腿不入 keyed 帳（平台池計量形狀隨 #211/#80）。keyed 腿無 within-turn fallback（pi 的 fallback 只在 binding 鏈），故 decision 即實際服務腿。slot 是 per-DO/core 共享的可變槽（不是 thread 級——root 與 btw side session 共用同一槽），而 pi 要到 request-auth 才 lazy 讀 `decided()`，與 `pick` 之間隔多個 await。已知競態的後果（機制屬實，不只有帳面歸因）：① 併發輪 pick 了**不同 provider 或 platform（null）**時，in-flight keyed 輪解析到 undefined → leg 誠實失敗＋cooldown 被污染；② key 送出時讀到的 decision 與 usage 記帳時讀到的可跨一次覆寫 → **跨池燒 key**（老師輪燒 admin 平台預付 key 或反向），是真金成本；③ 同 provider 兩池互換時帳記到錯的池。正解是 per-run 不可變的 credential context；現行 pi-ai@1.5.0 的 `CredentialStore.read(providerId)` 不帶 session context，是此設計的介面限制（升級 pi-ai 時複查）。本層在 run 完成時釋放 slot（只釋放自己寫入的那個 decision，不誤清新一輪），縮小事後背景流量（btw／compaction）沿用 stale keyed decision 的窗。`teacher_key_usage` FK 綁 `users` 而非 `teacher_keys`：刪 key 再重貼同 provider，當月已累計 spend 照算進新額度窗口（同一個 provider 帳號，刻意如此）。btw side session（`forkBtw` 的 registry 只帶 `btw` extension）不經 usage hook，若走 teacher leg 不記帳——量小，已知缺口；與 per-run credential context 一併列入 #356 的 follow-up（落點見該 issue 留言）。平台自營 pool 的停損額度（#63）不在此範圍
- **圖示**：設定頁 provider 圖示 vendored 自 yetone/magpie（MIT），一個 pi provider id 一檔（`apps/web/src/assets/providers/`）；UI 互動仿 magpie Providers 頁。`radius` 沒有專屬圖示——它是 NVIDIA 的 relay 服務，刻意共用 `nvidia.svg` 並歸類 relay，非 bug
- **儲存**：D1 AES-GCM（金鑰 `BYOK_ENC_KEY`）；明文永不回傳（只回 last4）
- **責任**由設定 API key 的帳戶依設定頁條款承擔。ZDR 適用於 platform chain。

### Admin BYOK（平台池 keyed 腿，#354；母單 #353）

- **定位**：三層 provider chain 的中間層（teacher BYOK → **admin BYOK** → YAML binding 保底）。admin BYOK 讓平台池有 runtime 可編輯的 keyed 腿——provider 溢位／模型下架／額度水位可在面板內快速反應，不必等 YAML 發版（glm-5.3-flash 2026-11-20 410 下架事件暴露的反應速度問題）。
- **儲存與 CRUD**：`admin_keys` 表（migration 022）——D1 AES-GCM（金鑰 `BYOK_ENC_KEY`）、last4-only 回傳、`sort_order` 鏈序、`max_concurrency`（1–100，NULL＝不限）與 `monthly_quota_usd`（NULL＝無額度）；model 腳位 `admin_key_models` 同 teacher keys 語意。REST 家族 `/api/admin/keys`（requireAdmin，401/403 測試覆蓋）見 [`api-contract.md`](./api-contract.md) §9.3。
- **一 provider 一把 key**（`UNIQUE(provider_id)`）：pi 的 credential store 以 provider id 解析 key，同 provider 第二把 enabled key 無法被歸因區分（會共享一個實際 key 卻各記各的帳）——擴容靠加 provider，不靠同 provider 堆 key。credential class `admin:<keyId>`，ledger 以 `(provider, model, credential)` 記帳，與 teacher credential 天然分離（cooldown 不互踩——#355 以測試釘住）。
- **額度警示**：60/80/100% 水位與 teacher keys 共用同一套 claim/lease/re-arm 機制（`gateway/quota-alerts.ts`，自 #146 的 usage 實作抽出）；`recordAdminUsage` 記入 `admin_key_usage`（cost/tokens，不存對話內容），警示寄 `ADMIN_ALERT_EMAIL`（zh）。
- **三層 chain 排序（#355 拍板）**：`Router.chain` 改為 tier 式——keyed 腿（teacher 在前、admin 在後，由 `keyedLegsOf` 單點組裝）先於 YAML 平台腿（後者自排 priority）；對話（interactive）、judgment、batch 全 traffic class 一致。**cooldown 歸屬**：ledger key 本就含 credential（`(provider, model, credential)`），同 provider 的 teacher key 與 admin key 互不影響——gateway 測試釘住（teacher 腿 5 連錯進 cooldown 後 admin 腿仍在鏈上；兩者都 cooldown 時 YAML binding 腿保底）。cooldown 參數沿用 ledger 既有 5 連錯／60s。
- **admin quota 觸頂（#355 拍板：skip 等月窗重置）**：`adminLegsOf` 濾除「本月 spend ≥ `monthly_quota_usd`」的 key——預付暴露上限，月窗（UTC）重置後自動回歸鏈上，不需人工恢復。`monthly_quota_usd` ≤ 0 一律視同無額度（同 NULL）：REST schema 的 `positive()` 讓 0 無法經 API 到達，只有 DB 直寫會落到這個分支。**與 teacher 腿的刻意不對稱**：teacher 的月額度現行是純警示（不 gating，老師自己的錢、自己決定拔不拔 key）；admin 腿是平台預付截斷上限，必須 hard-stop。模型腳位 `max_concurrency` NULL 跟隨 `adminChain.maxConcurrency`（YAML，預設 4）。
- **分層邊界**：儲存與 CRUD 屬 #354；腿進 chain（teacher → admin → binding 的排序與 cooldown 歸屬）由 #355 落地；credential 解析與 usage 歸因由 #356 落地——在那之前 `Router.chain` 已會選中 admin 腿，但 `models.ts` 仍只接 teacher store，選中即誠實失敗或誤用 teacher key，故**#355 必須與 #356 同批上 production**（ZDR 核可閘門 #357 落地前，admin key 不服務學生流量，ZDR 承諾不受影響）。
- **ZDR 核可閘門（#357，#389 修正範圍）**：取代 YAML PR review 的把關——admin key MUST 核可才能進 chain（`adminLegsOf` 只取 `zdr_status='approved'`；API 層擋，非僅 UI）。核可呼叫 `POST /api/admin/keys/:id/zdr`（`retentionSource` 官方 URL＋`verifiedAt` YYYY-MM-DD），語意是 **key 級 attestation**：admin 查證該 provider／key 的 retention 政策後留檔，不做模型級清單比對（外部政策會變、平台支援所有 keyable provider——名單不可維護且 runtime 無法自動驗證，attestation＋audit 才是可查核的單位）。核可動作與當下腿集合快照寫入 audit log（#359）。政策脈絡：軟工需求本體是「非資料外洩」，ZDR 是其實踐手段
- **動作稽核（#359）**：admin keys 的每個寫入（create／update／delete／model 腳位）與其稽核列以同一 D1 `batch()` 提交（`admin_actions` 表；摘要 last4-only，MUST NOT 含 key 素材）；查詢端點 `GET /api/admin/actions`（requireAdmin）。ZDR 核可（#357）與代管停用（#360）為後續寫入者。
- **credential 解析與記帳歸因（#356）**：pi 的 credential store 改為 `keyedCredentialStore`——依當輪 decided credential 服務對應池的 key，無 decision 或 provider 不符時解析為 undefined（誠實失敗，不偷用平台 env）；usage 依同一 slot 記帳。slot 是 per-DO/core 共享的可變槽，競態後果與已知缺口見下段。
- **YAML 退守為災難保底**：build-time 不可變＋CI drift check 保留、不經 admin UI（binding 腿無 key、免費 neurons；D1 credential 層整層故障時對話與 judgment 仍有保底）。
- **Provider 管理 UI（#360，#390 重構）**：`/admin?tab=providers`（`AdminProviderKeys`）仿 magpie Providers 頁的 provider row 互動（與 teacher 設定頁同款骨架：icon 把手拖曳排序＋上下步進＋展開收合）三區塊——平台池 admin keys（全互動：CRUD、key/腿排序、model legs 行內編輯、quota、ZDR 核可流程；key 順序即 `adminLegsOf` 鏈序）、Teacher keys 全員總覽（同款 row 外觀，唯讀＋代管停用：`teacher_keys.disabled_by`，停用腿即刻退出該老師 chain、老師端設定保留）、YAML 鏈靜態唯讀視圖（`GET /api/admin/platform-chain`；修改仍走 YAML PR，health/cooldown 資料源待 #80）。key 素材全程不出現在 UI（last4-only）。

### 上游失敗碼（#221 拍板，2026-11-21）

上游限流／逾時**不另設 API 錯誤碼**：pi-durable 將所有上游失敗統一 settle 為 `model_error`＋自由文字 detail（pi generation.js 實測），區分 rate-limit／timeout 需解析 pi 內部訊息；且 upstream 的 leg trial-and-error／retry backoff 本就是 pi 範疇，到達 API 層的失敗一律 `llm_unavailable`（REST 502／WS error frame）。原保留碼 `llm_rate_limited`/`llm_timeout` 與 `already_streaming`（「舊客戶端」不存在——單一消費者原子部署）已自 `ERROR_CODES`／`messages.ts` 刪除；錯誤碼表見 [`api-contract.md`](./api-contract.md) §10。

## 待辦 / 未定

- [ ] `glm-5.3-flash` 2026-11-20 下架：選定替代模型並更新 `providers.config.yaml`（見 §8）
- [ ] 上線前 email OpenCode 確認 Go 用於非 coding-agent 產品後端的立場
- [ ] Cloudflare Tunnel 設定（團隊自建）——記得套 Access policy 限制僅自家 Worker 可呼叫
- [ ] opencode-go 的實際併發實測（官方無數字）
- [x] BYOK 定案（2026-11-06，#82）：teacher keys（一 provider 一把 key，D1 AES-GCM）；**學生無 BYOK 入口**
- [x] teacher keys 服務定案（2026-11-09）：任意 pi builtin provider、ToS 責任移轉、老師鏈前平台鏈後（`docs/api-contract.md` §9）
- [x] runtime 設定層：已定案 `providers.config.yaml`（build-time 編譯，provider×credential×priority×traffic class；2026-11-06）——whitelist/pool.ts 退役，准入由 YAML providers 節把關
- [x] server-side TTS 選型：**現行 `xai/grok-tts`**（#119，2026-11-10；2026-11-27 依 #468 重新查證，見 §4 語音模型）；原定案 `@cf/myshell-ai/melotts`（2026-11-05）已於 2026-11-20 下架；自架 DGX 已出局
- [ ] 查證 AI Gateway `default` 的 ZDR 設定是否開啟（grok-tts 的 ZDR 只在 gateway 層生效；文件未寫預設值）
- [ ] `routes/voice.ts` 對西語送 `language: "es"`，不在 grok-tts 官方代碼清單（只有 `es-MX`／`es-ES`）；xAI 文件稱清單外語言「varying degrees of accuracy」，#119 commit 記 es 驗證通過，#468 未重驗
- [x] #55 Clef／Clef-flash ZDR 查證：**已完成**（官方明文零保留／不訓練；例外、約束與資料位置見 §7.1；2026-11-08）
- [ ] judgment 流量的資料位置（region）確認（官方未說明）
- [x] #55 Jev ZDR 查證：**已完成**（直連 ✗；經 OpenCode、經 Workers AI 未證實；見 §7.2；2026-11-08）
- [ ] 確認 `typesafe/jev` 是否真的由 Workers AI 提供（pi-ai catalog 列出，Cloudflare 官方目錄與定價頁查無）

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
