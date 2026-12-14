# Scale Design v2（D9–D13）：10k 併發擴展參考設計

> 建立日期：2026-11-04 ｜ 性質：長期擴展參考設計（作為 code quality bar，非現行流量預期）
> 現行系統架構見 [`packages/AGENTS.md`](../../../../packages/AGENTS.md)。

設計容量目標為 **10,000 條 concurrent 對話 thread**：horizontal scaling 是 Cloudflare 的責任，避免自建 structural bottleneck 是本專案的責任。任何 hot path MUST 屬於三型之一：(a) **stateless-horizontal**（任何 isolate 皆可執行）、(b) **DO-sharded**（狀態鎖進單執行緒單元）、(c) **queue-buffered**（寫入以 batch 吸收）。平台事實（D1 single-writer throughput、Queues limits、DO streaming 無時限）於 2026-11-04 對 Cloudflare 官方文件查證。

## 1. 負載模型（Axiom）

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

## 2. D9：Judgment Plane（one-shot gateway）

班級層產出——即時面板標記、單人報告、群體立場星圖、認真度（`student-engagement`）——全部是 judgment plane 對 transcripts 的加工。generation plane 採集，judgment plane 加工；教學目標（C1/C2/S1/S2/A1/A2）的 proxy indicators 全部由 judgment 層量測。

- **gateway＝stateless function**（isolate 內直呼，不經 DO）：輸入＝transcript 片段＋prompt 題型；輸出＝structured choice／評分。
- **逐輪 judgment 走 async**：turn commit → enqueue（D10）→ judgment → violations 批次寫入 → publish 到 event layer → 面板；latency budget ≤30s，不擋對話主迴圈。
- **多供應商路由**：Workers AI 的 daily quota 在 220 rps 下數小時耗盡，judgment 與 generation 共用 D11 的 multi-provider routing（不同 traffic class）。
- **模型可替換**：題型 schema 放 `packages/contract`，模型為 catalog 設定。

## 3. D10：Background Jobs Plane（Queues + Workflows）

- **event stream**（turn done／violation／usage）→ **Workers Queues**（每 queue 5,000 msg/s、consumer concurrency 至 250、batch 100、15 分鐘執行時限、DLQ）→ consumer 以 `batch()` 寫 D1，將 700 writes/s 收斂為 <10 batch requests/s。
- **報告生成** → **Cloudflare Workflows** 編排：activity finish → fan-out 單人分析 → aggregate（立場軸／落點／分群）→ 寫 D1 → 通知。
- **可靠性**：DLQ＋retention replay；consumer MUST idempotent（以 turn id 去重）。

## 4. D11：Gateway Plane（parallel multi-provider）

- **catalog（資料，非程式）**：每個 provider 一份 descriptor——quota model（concurrency／sliding window／RPM／balance／neurons）、成本、ZDR、traffic class、affinity 提示。
- **parallel multi-provider**：所有 healthy 且有餘量的 provider 同時參與 scoring 收新 thread；系統 throughput＝各 provider capacity 之和，不是 chain head 的 max。assignment 偏好：cost-first＋免費容量保留 burst buffer。
- **Coordinator DO**（每 provider／每 BYOK namespace 一個 instance）：全域 concurrency gate＋usage ledger＋affinity map＋circuit breaker（closed/open/half-open）。acquire/release 是 in-memory 操作＋input gate batching，單 DO 可達數千 rps。
- **affinity（thread 級）**：thread 誕生時 scoring 一次、落點 cache 在 Chat DO storage——per-turn 零 coordinator 讀取；affinity map 記 `home／current／since`。
- **failover 階梯**：transient error（單輪 429/timeout）→ 該輪 failover 到別廠、home 不變；hard failure（breaker open）→ 該 thread reassign＋home 改寫＋provider 自 scoring pool evict。**failback＝re-admission，不 recall 既有 thread**（保留 prompt cache 與語氣連續，避免 flapping），並加 recovery 觀察窗。
- **usage ledger**：每輪一筆 Analytics Engine data point（provider／tokens／latency／outcome／class），cron 彙總寫 D1 rollup，提供監控面板、額度警示與停損 kill-switch 的同源資料。
- **BYOK namespace**：namespace＝key 擁有者，老師 key 承載全班時以單一 quota ledger 全域計量。

## 5. D12：Data Tiering

| tier | 內容                       | 規則                                                                                    |
| ---- | -------------------------- | --------------------------------------------------------------------------------------- |
| L0   | transcript source of truth | DO SQLite（`pi_*`，強化 D2）：**generation plane 零同步 D1 寫入**                       |
| L1   | event stream projection    | Queues → `batch()` 寫 D1（dialogue projection／violations／usage 明細）                 |
| L2   | product tables             | users／classrooms／topics／activities 低頻寫入；讀取走 read replication（Sessions API） |
| L3   | auth                       | signed cookie（HMAC＋短 TTL）——hot path 零 DB 讀；revocation 僅敏感操作查               |

成長逃生口：D1 per-shard sharding。寫入 tiering 後 10k 併發僅需 <50 writes/s 進 D1。

## 6. D13：Event Layer（已落地：D1 Read Model 投影，#534/#704）

對話採用 `Chat` DO 的 WebSocket hibernation；教師即時面板與報告輸入改讀 **D1 Read Model（`chat_turn_events`）**，`Chat` DO 的 pi entry log 保持 source of truth：

- `TurnProjection`（`packages/dialogue/src/turn-projection.ts`）以 cursor watermark 把 root conversation 的 entry log drain 成 `chat_turn_events`（versioned turn／role／text／emotion／violation 與 `conclusion_proposed`／`concluded` 事件，一 entry 一 row）；events insert 與 checkpoint 推進在同一個 D1 `batch()`，重放靠 PK 冪等收斂。
- 觸發點完備：submit 受理、run settlement、panel backfill、report／slots 讀取前 `projectAll()`；lifecycle job durable（alarm 驅動）。掃描吃完整 entry log 而非 active context，compaction 截斷不影響投影。
- 機制細節（projector version、兩段式確認、退役物）見 `packages/dialogue/src/turn-projection.ts` 與 `pi-durable` skill 的 internals reference。

## 7. Honest Limits（架構不假裝解決的邊界）

1. **Provider 經濟**：220 rps × ~1.5k token ≈ 330k token/s，滿載成本取決於 provider 商業方案與計費開關。
2. **Workers AI judgment quota**：Clef 免費 daily quota 數小時耗盡——高併發下 judgment plane MUST multi-provider。
3. **單一 D1**：tiering 後 10k 可達；若達百萬級 OLTP 需求則採 per-shard D1。
4. **單 Worker＝全體同時換版**：部署採 Gradual Deployments＋expand-contract migrations。
