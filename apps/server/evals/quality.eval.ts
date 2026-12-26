import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { blindPacketOf, summarizeEvalSamples, type EvalSample } from "@socrates/lib";
import { expect, it } from "vitest";
import { REPORT_CASES, SOCRATES_CASES } from "./cases";
import { completeOf, targetModelOf, transcriptContextOf } from "./client";
import { judgeEntry } from "./judge";
import { budgetSummaryOf, overBudgetOf } from "./length";
import { runKeyOf, scoresOf, type JudgeVerdict } from "./judging";
import { EVAL_ASSETS, runCase, type EvalRunRecord } from "./runner";
import { targetFromEnv, variantLabelOf } from "./targets";

const target = targetFromEnv();
const guardedIt = it.skipIf(!target);
const SOCRATES_FIRST_CASE = SOCRATES_CASES[0];
if (!SOCRATES_FIRST_CASE) throw new Error("socrates fixture case missing");
const RESULTS_DIR = join(import.meta.dirname, "results");

function writeJson(name: string, value: unknown): void {
  mkdirSync(RESULTS_DIR, { recursive: true });
  const stamp = new Date().toISOString().replaceAll(":", "-").slice(0, 19);
  writeFileSync(join(RESULTS_DIR, `${name}-${stamp}.json`), JSON.stringify(value, null, 2));
}

function summarize(records: ReadonlyArray<EvalRunRecord & { score: number | null }>) {
  const byVariant = new Map<string, EvalSample[]>();
  for (const record of records) {
    const samples = byVariant.get(record.variant) ?? [];
    samples.push({ latencyMs: record.latencyMs, score: record.score });
    byVariant.set(record.variant, samples);
  }
  return [...byVariant.entries()].map(([variant, samples]) => ({ variant, ...summarizeEvalSamples(samples) }));
}

guardedIt("target resolution rejects an unknown provider or model without spending tokens", () => {
  expect(() => targetFromEnv({ EVAL_API_KEY: "k", EVAL_PROVIDER: "no-such-provider" })).toThrow(
    /unknown EVAL_PROVIDER/,
  );
  expect(() => targetFromEnv({ EVAL_API_KEY: "k", EVAL_MODEL: "no-such-model" })).toThrow(/does not list model/);
});

guardedIt("judgeEntry degrades a failed judge call into an unavailable verdict", async () => {
  if (!target) return;
  const verdict = await judgeEntry(
    target.providerId,
    target.modelId,
    "definitely-not-a-real-key-so-the-call-fails",
    target.judgeEffort,
    SOCRATES_FIRST_CASE,
    "任何回應",
  );
  expect(verdict.score).toBeNull();
  expect(verdict.unavailable).toBe(true);
  expect(verdict.notes).toMatch(/^judge_/);
});

guardedIt(
  "runs the configured suites against the real provider, blind-judges and writes results",
  async () => {
    if (!target) throw new Error("EVAL_API_KEY is required; see .agents/skills/llm-evals");
    const cases = [...REPORT_CASES, ...SOCRATES_CASES].filter((testCase) =>
      target.suites.includes(testCase.kind === "dialogue" ? "socrates" : "report"),
    );
    const records: EvalRunRecord[] = [];
    for (const effort of target.efforts) {
      const variant = variantLabelOf(target, effort);
      for (let repeat = 1; repeat <= target.repeats; repeat += 1) {
        for (const testCase of cases) {
          const record = await runCase(
            testCase,
            EVAL_ASSETS,
            target.providerId,
            target.modelId,
            target.apiKey,
            effort,
            variant,
            repeat,
          );
          records.push(record);
          console.log(`[eval] ${record.caseId} ${record.variant} #${repeat} -> ${record.failure ?? "ok"}`);
        }
      }
    }
    writeJson("runs", records);
    const overBudget = overBudgetOf(records);
    writeJson("length", { summary: budgetSummaryOf(records), overBudget });
    console.log("[eval] student report length", JSON.stringify(budgetSummaryOf(records), null, 2));

    const judged = cases.filter((testCase) => records.some((record) => record.caseId === testCase.caseId));
    const packet = blindPacketOf(
      records
        .filter((record) => record.failure === null && record.output.trim() !== "")
        .map((record) => ({
          caseId: record.caseId,
          response: record.output,
          variant: { variant: record.variant, repeat: record.repeat },
        })),
      2026,
    );
    const assignments = new Map(
      packet.assignments.map((assignment) => [
        runKeyOf(assignment.caseId, assignment.variant.variant, assignment.variant.repeat),
        assignment.label,
      ]),
    );
    writeJson("blind-packet", { entries: packet.entries, assignments: packet.assignments });

    const verdicts: JudgeVerdict[] = [];
    for (const entry of packet.entries) {
      const testCase = judged.find((candidate) => candidate.caseId === entry.caseId);
      if (!testCase) continue;
      const verdict = await judgeEntry(
        target.providerId,
        target.modelId,
        target.apiKey,
        target.judgeEffort,
        testCase,
        entry.response,
      );
      verdicts.push({ ...verdict, caseId: entry.caseId, label: entry.label });
    }
    writeJson("judged", verdicts);

    const scored = scoresOf(records, assignments, verdicts);
    writeJson("scored", scored);
    const summary = summarize(scored);
    writeJson("summary", summary);
    console.log("[eval] summary", JSON.stringify(summary, null, 2));
    expect(records.length).toBe(cases.length * target.efforts.length * target.repeats);
    expect(overBudget, "student reports over the #924 length budget").toEqual([]);
  },
  3_600_000,
);

guardedIt("client surfaces provider failures as failed outcomes instead of throwing", async () => {
  if (!target) return;
  const model = targetModelOf(target.providerId, target.modelId);
  const context = transcriptContextOf("system", {
    messages: [{ role: "user" as const, content: "ping", timestamp: Date.now() }],
  });
  const outcome = await completeOf(target.providerId, model, "definitely-not-a-real-key", context, "low");
  expect(outcome.kind).toBe("failed");
});
