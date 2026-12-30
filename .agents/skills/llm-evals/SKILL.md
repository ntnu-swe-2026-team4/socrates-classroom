---
name: llm-evals
description: >-
  Manual LLM eval suite for Socrates Classroom output quality (report
  generation and Socratic dialogue): fixed cases, blind judging, and
  thinking-level variant comparison on real providers. Use when changing
  report/dialogue prompts, profile thinking levels (mode declarations),
  judging prompts, or eval methodology — and before adopting any prompt or
  effort change that needs quality evidence.
---

# LLM eval suite (fixed cases + blind judging)

Manual-only quality harness: it is never run by CI (files are `*.eval.ts`, outside the `vitest run` `*.test.ts` include). Requests only fire when a real provider key is present via environment variables; run artifacts land in `apps/server/evals/results/` (gitignored). Methodology follows the reasoning-effort blind test in [`../scale-design/references/provider-benchmarks.md`](../scale-design/references/provider-benchmarks.md): fixed cases × model × effort × repeats, blind 1–5 judging.

## Purpose

- **Quality measurement**: report generation and Socratic dialogue output quality, measured on fixed cases against real providers.
- **Arbitration for mode declarations (#731)**: before/after changing a profile's `thinkingLevel`, run the same cases as variants and let blind scores decide adoption.

## Request reconstruction (production single source of truth)

The harness never rewrites prompts — system prompt, tool definitions, and user-message templates all come from production code:

| Source                                                                | Provides                                                                     |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `packages/classroom/src/prompts/*.md`                                 | report profile system prompts (`{{lang}}` substituted by `instructionsFor`)  |
| `packages/classroom/src/prompts/inputs.ts`                            | `studentReportInput` / `classReportInput` templates                          |
| `packages/classroom/src/report-submit.ts`                             | submit tool + JSON schemas (`PlannedClassReportSubmissionSchema`, …)         |
| `packages/dialogue/src/extensions/socrates-mode/` + `prompts/assemble.ts` | Socrates root, mode menu, `set_mode` schema, sticky active skill and switch hint, `topicBlock`, reply-language tail line |

Provider transport uses `@earendil-works/pi-ai` `streamSimple` directly (the same final call the gateway makes to a keyed member), with the provider-native `thinkingLevelMap`, bypassing RoutingLedger to measure raw provider behavior. Known deviation: dialogue cases do not attach the websearch tool (excludes search variance, same rationale as the blind test's fixed search results).

Dialogue cases use the default modes prompt. Each request uses the production sticky-skill transforms: earlier `set_mode` results are withdrawn, the active mode's full skill and switch hint are injected as a system message (on the switch round the hydrated tool result carries the full skill and the hook adds only the switch hint), and all tools stay available. A model may answer without calling `set_mode` (default probing) or call `set_mode` once and answer after the hydrated tool result; missing declarations are valid, while malformed or repeated declarations fail the case. Raw records include the active `mode` and count token usage and latency across the requests, including the first round when the answer fails. Report cases still use one request.

## Run

```bash
pnpm --filter @socrates/server evals
```

Environment variables (defaults in parentheses):

| Variable            | Default                                       | Meaning                                                          |
| ------------------- | --------------------------------------------- | ---------------------------------------------------------------- |
| `EVAL_API_KEY`      | required (suite skips when unset)             | provider API key                                                 |
| `EVAL_PROVIDER`     | `zai`                                         | pi-ai builtin provider id (see `@earendil-works/pi-ai/providers/all`) |
| `EVAL_MODEL`        | `glm-5.3-flash`                               | model id listed by that provider                                 |
| `EVAL_EFFORTS`      | `low,high`                                    | comma-separated thinking levels (`low`/`medium`/`high`/`max`)    |
| `EVAL_REPEATS`      | `3`                                           | repeats per case per variant                                     |
| `EVAL_SUITES`       | `report,socrates`                             | which suites to run                                              |
| `EVAL_GUIDANCE`     | unset (use the unmodified baseline)        | `absolutist`, `multiplist`, `evaluativist`, or `all` to run each dialogue case at all three levels. This triples dialogue requests and judging only when set to `all`. |
| `EVAL_JUDGE_EFFORT` | `high`                                        | effort for the LLM judge                                         |

## Artifacts (`apps/server/evals/results/`)

1. `runs-*.json`: raw per-call records (case, variant, repeat, latency, token usage, payload, schema validation result).
2. `blind-packet-*.json`: seeded-shuffle (seed 2026) anonymized blind packet (response A/response B/…); `assignments` maps labels ↔ variants for backfill by human or LLM judges.
3. `judged-*.json`: LLM judge verdicts (score 1–5, unavailable, notes). Unavailable criteria follow the blind test: factual errors, taking the student's side, fabrication, unparseable, simplified-Chinese or mainland vocabulary.
4. `length-*.json`: student-report length check (#924) — per-variant `checked` / `over` / `maxLength` against `STUDENT_REPORT_BUDGET` (`packages/classroom/src/report-length.ts`: zh 200 characters, ja 220 characters, en/es 120 words, claim + reasons + tension or `doing`), plus every over-budget run. The suite fails when any student report is over budget, after all artifacts are written.
5. `scored-*.json` + `summary-*.json`: per-variant n, mean score, unavailable rate, latency p50/p95 — computed by pure functions in `packages/lib/src/evals.ts` (unit tests in `packages/lib/test/evals.test.ts`).

## Limits

- The harness calls pi-ai `streamSimple` directly, not `runStructured`: report quality is measured on the first attempt without the schema-mismatch repair turn (#754). The repair turn's message sequence and cross-provider wire conversion are covered by `packages/agent/test/structured.test.ts` and `packages/agent/test/structured-wire.test.ts` against real pi-ai adapters (OpenAI Completions / Anthropic Messages).
- Latency is a local public-network measurement, not production Worker-over-binding numbers; compare variants relatively.
- One LLM judge (the original blind test used two); for major adoption decisions, have two judges (human or model) score the same `blind-packet` and compare deltas.
- The fixed sample is small. Read `REPORT_CASES` and `SOCRATES_CASES` in `apps/server/evals/cases.ts` for the current cases, including the student revision and objection examples. Use their lengths when reporting suite sizes.
