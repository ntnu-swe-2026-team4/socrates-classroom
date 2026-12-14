# Eval Suite（LLM 品質驗證手動跑法）

> 建立日期：2026-12-14。方法論依據：[`decisions/provider-benchmarks.md`](../decisions/provider-benchmarks.md) 的 reasoning effort 盲測實驗（fixed cases × 模型 × effort × 重複次數、兩位評審 1–5 分盲評）。

## 用途

- **LLM 品質驗證**：報告生成與蘇格拉底對話的輸出品質，用固定的題組（fixed cases）在真實 provider 上手動量測。
- **Mode 宣告仲裁工具**：調整 profile 的 `thinkingLevel`（#731 拆分後的 mode 宣告）前後，用同一題組跑變體比較，以盲評分數作為採納依據。

CI 不會執行 eval suite：eval 檔案名為 `*.eval.ts`，不符 CI `vitest run` 的 `*.test.ts` include 條件；只有開發者手動執行、且必須提供真實 provider 金鑰時才會發出請求。run 產物寫入 `apps/server/evals/results/`（gitignored），金鑰一律走環境變數，不得寫進任何檔案。

## 請求重建（T2 形狀）

Harness 不重寫 prompt：system prompt、tool definitions 與 user message 樣板全部取自生產程式碼的單一事實來源——

| 來源                                                                   | 內容                                                                  |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `packages/classroom/src/prompts/*.md`                                  | 報告 profile 的 system prompt（`{{lang}}` 由 `instructionsFor` 代換） |
| `packages/classroom/src/prompts/inputs.ts`                             | `studentReportInput`、`classReportInput` 輸入樣板                     |
| `packages/classroom/src/report-submit.ts`                              | submit tool 與 JSON schema（`PlannedClassReportSubmissionSchema` 等） |
| `packages/dialogue/src/extensions/socrates.ts` + `prompts/assemble.ts` | 蘇格拉底 system prompt、`topicBlock`、〔回覆語言〕尾行                |

Provider 通訊層直接使用 `@earendil-works/pi-ai` 的 `streamSimple`（即 gateway 對 keyed member 的最終一腿），帶 provider 原生的 `thinkingLevelMap`；不經 RoutingLedger（評測要的是單次原始表現，不是併發行為）。已知偏差：對話題不掛 websearch 工具（排除搜尋變異，與盲測實驗的固定搜尋結果同理由）。

## 執行

```bash
pnpm --filter @socrates/server evals
```

環境變數（皆可省略者有預設值）：

| 變數                | 預設                            | 說明                                                                  |
| ------------------- | ------------------------------- | --------------------------------------------------------------------- |
| `EVAL_API_KEY`      | （必填，未設時整個 suite skip） | provider API key                                                      |
| `EVAL_PROVIDER`     | `zai`                           | pi-ai builtin provider id（見 `@earendil-works/pi-ai/providers/all`） |
| `EVAL_MODEL`        | `glm-5.3-flash`                 | 該 provider 列出的 model id                                           |
| `EVAL_EFFORTS`      | `low,high`                      | 逗號分隔的 thinking level 變體（`low`/`medium`/`high`/`max`）         |
| `EVAL_REPEATS`      | `3`                             | 每題每變體重複次數                                                    |
| `EVAL_SUITES`       | `report,socrates`               | 要跑的題組                                                            |
| `EVAL_JUDGE_EFFORT` | `high`                          | LLM 評審用的 effort                                                   |

## 產物（`apps/server/evals/results/`）

1. `runs-*.json`：每次呼叫的原始紀錄（case、variant、repeat、latency、token usage、payload、schema 驗證結果）。
2. `blind-packet-*.json`：以 seeded shuffle（seed 固定 2026）打亂並匿名（回應A/回應B/…）的盲評包；`assignments` 記錄 label ↔ variant 對照，供人類評審或 LLM 評審後回填。
3. `judged-*.json`：LLM 評審判定（score 1–5、unavailable、notes）。unavailable 判準沿用盲測實驗：事實錯誤、替學生選邊、捏造、無法解析、簡體字或大陸用語。
4. `scored-*.json` + `summary-*.json`：每變體的 n、mean score、unavailable rate、latency p50/p95（`packages/lib/src/evals.ts` 的純函式計算，單元測試在 `packages/lib/test/evals.test.ts`）。

## 限制

- 延遲為本機公網量測，不等於正式環境 Worker 經 binding 呼叫的數字；比較請看變體間相對差異。
- LLM 評審單評審（盲測實驗用兩位）；重大採納決策建議將 `blind-packet` 交由兩位（人或模型）各自評分後比對分差。
- 題組是固定的小樣本（報告 4 題、對話 4 題），結果是訊號不是證明；擴充題組時同步更新本文件的題組數字。
