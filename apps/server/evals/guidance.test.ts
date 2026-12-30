import { fauxAssistantMessage, fauxToolCall } from "@earendil-works/pi-ai";
import { DialogueGuidanceSchema } from "@socrates/contract";
import { GUIDANCE_PROMPTS } from "@socrates/dialogue/extensions/guidance";
import { MODE_SKILLS } from "@socrates/dialogue/extensions/socrates-mode";
import { describe, expect, it } from "vitest";
import { casesOf, SOCRATES_CASES, REPORT_CASES } from "./cases";
import type { completeOf } from "./client";
import { expectedRunCount, runCaseVariants } from "./runner";
import { targetFromEnv } from "./targets";

describe("Socrates guidance variants", () => {
  const env = { EVAL_API_KEY: "unused", EVAL_GUIDANCE: "all", EVAL_REPEATS: "1", EVAL_EFFORTS: "low" };
  it.each(SOCRATES_CASES)(
    "runs $caseId with the same students and all three levels through both mode rounds",
    async (testCase) => {
      const target = targetFromEnv(env);
      if (!target) throw new Error("missing fixture target");
      const prompts: string[] = [];
      const skills: string[] = [];
      const messages: string[] = [];
      const stub: typeof completeOf = async (_provider, _model, _key, context) => {
        const result = context.messages.find((entry) => entry.role === "toolResult");
        if (result) {
          skills.push(result.content.flatMap((part) => (part.type === "text" ? [part.text] : [])).join(""));
          return { kind: "done", message: fauxAssistantMessage("為什麼？") };
        }
        const systems = context.messages.filter((entry) => entry.role === "system");
        prompts.push(
          systems
            .map((entry) =>
              typeof entry.content === "string" ? entry.content : entry.content.map((part) => part.text).join(""),
            )
            .join("\n"),
        );
        messages.push(
          JSON.stringify(context.messages.filter((entry) => entry.role === "user").map((entry) => entry.content)),
        );
        if (systems.some((entry) => entry.toolsAdded?.some((tool) => tool.name === "set_mode"))) {
          return {
            kind: "done",
            message: fauxAssistantMessage(fauxToolCall("set_mode", { mode: "probing" }), { stopReason: "toolUse" }),
          };
        }
        throw new Error("missing set_mode tool");
      };
      const variants = await runCaseVariants(testCase, target, "low", 1, stub);
      expect(variants).toHaveLength(3);
      expect(prompts).toHaveLength(3);
      expect(skills).toEqual(DialogueGuidanceSchema.options.map(() => MODE_SKILLS.probing.zh));
      expect(
        variants.every((record) => record.mode === "probing" && record.failure === null && record.payloadValid),
      ).toBe(true);
      expect(new Set(messages).size).toBe(1);
      const bases = new Set<string>();
      for (const [index, level] of DialogueGuidanceSchema.options.entries()) {
        const guidance = GUIDANCE_PROMPTS[level].zh;
        expect(variants[index]?.variant).toContain(level);
        expect(prompts[index]).toContain(guidance);
        bases.add(prompts[index]?.replace(guidance, "") ?? "");
      }
      expect(bases.size).toBe(1);
    },
  );

  it("counts every configured guidance variant without tripling report cases", () => {
    const target = targetFromEnv({ ...env, EVAL_EFFORTS: "low,high", EVAL_REPEATS: "2" });
    if (!target) throw new Error("missing fixture target");
    const mixed = casesOf(target.suites);
    expect(expectedRunCount(mixed, target)).toBe((REPORT_CASES.length + SOCRATES_CASES.length * 3) * 4);
    expect(expectedRunCount(REPORT_CASES, target)).toBe(REPORT_CASES.length * 4);
    expect(expectedRunCount(SOCRATES_CASES, { ...target, guidance: [] })).toBe(SOCRATES_CASES.length * 4);
  });

  it("does not multiply report or default runs and rejects misspellings before making requests", async () => {
    const requested = targetFromEnv(env);
    const standard = targetFromEnv({ EVAL_API_KEY: "unused" });
    const report = REPORT_CASES[0];
    const dialogue = SOCRATES_CASES[0];
    if (!requested || !standard || !report || !dialogue) throw new Error("missing fixtures");
    const stub: typeof completeOf = async () => ({ kind: "failed", reason: "test" });
    expect(await runCaseVariants(report, requested, "low", 1, stub)).toHaveLength(1);
    expect(await runCaseVariants(dialogue, standard, "low", 1, stub)).toHaveLength(1);
    expect(() => targetFromEnv({ ...env, EVAL_GUIDANCE: "automatic" })).toThrow(/EVAL_GUIDANCE/);
  });
});
