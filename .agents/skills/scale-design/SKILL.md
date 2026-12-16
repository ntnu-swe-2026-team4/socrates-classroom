---
name: scale-design
description: >-
  Capacity reference design for 10,000 concurrent dialogue threads (D9–D13)
  and historical provider benchmark reports (judgment latency, reasoning
  effort blind test, search provider evaluation). Use when changing
  load-bearing architecture (queues, projections, gateway routing, data
  tiering), evaluating providers/models, or revisiting scaling assumptions.
---

# Scale design (D9–D13) & benchmarks

Long-term reference design — a code-quality bar, not current traffic expectations. Full design: [`./references/scale-design.md`](./references/scale-design.md). Measured evidence: [`./references/provider-benchmarks.md`](./references/provider-benchmarks.md). Current implemented mechanisms live in code (`packages/gateway`, `packages/dialogue/src/turn-projection.ts`, `packages/classroom/src/report-workflow.ts`).

## Load model (axiom)

Target **10,000 concurrent threads** (~250 classrooms × 40 students): ~220 turns/s steady, ~1,000/s class-start burst across generation, judgment, and STT planes; ~10,400 WS connections; ~700 raw writes/s steady, ~3,000/s burst. First structural bottleneck: synchronous D1 writes top out near ~300/s (single-writer; official throughput formula = 1/query duration; `batch()` is the escape hatch) → D12.

## The five decisions (details in the reference)

- **D9 judgment plane**: all classroom outputs (live flags, reports, stance star-map, engagement) are judgment-plane processing of transcripts via one-shot stateless gateway calls (isolate-direct, no DO); async turn → enqueue → judge → batch write → publish, latency budget ≤30 s, never blocking the dialogue loop. Schemas in `packages/contract`; models are catalog config.
- **D10 background jobs**: Workers Queues (5,000 msg/s, consumer concurrency, batch 100, DLQ) absorb writes into D1 `batch()` (700 writes/s → <10 batch requests/s); report generation runs on Cloudflare Workflows; consumers MUST be idempotent by turn id.
- **D11 gateway plane**: parallel multi-provider (system throughput = sum of provider capacity, not chain-head max); per-credential Coordinator DO = concurrency gate + usage ledger + affinity map + circuit breaker; thread-level affinity scored once at birth, cached in Chat DO storage (zero per-turn coordinator reads); transient errors fail over for one turn without moving home; hard failures reassign; **failback = re-admission, never recall**; usage ledger as Analytics Engine points rolled up into D1; BYOK namespace = key owner.
- **D12 data tiering**: L0 transcript truth in DO SQLite (`pi_*`, generation plane zero synchronous D1 writes) → L1 event-stream projection via Queues → L2 low-frequency product tables → L3 signed-cookie auth (hot path zero DB reads). After tiering, 10k concurrency needs <50 writes/s into D1; escape hatch is per-shard D1.
- **D13 event layer (landed as the D1 projection)**: Chat DO WebSocket hibernation for dialogue; D1 read projection for the teacher panel; root transcript stays the truth.

## Honest limits

1. Provider economics at full load (220 rps × ~1.5k tokens ≈ 330k tokens/s) depend on commercial plans.
2. Workers AI judgment quota (Clef free daily neurons) exhausts within hours at 220 rps — judgment MUST multi-provider at scale.
3. Single D1 suffices for 10k after tiering; million-scale OLTP needs per-shard D1.
4. One Worker = everyone changes version together; Gradual Deployments + expand-contract migrations.
