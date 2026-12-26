import { builtinProviders } from "@earendil-works/pi-ai/providers/all";
import { DialogueGuidanceSchema, type DialogueGuidance } from "@socrates/contract";
import type { ThinkingLevel } from "@earendil-works/pi-ai";

export interface EvalTarget {
  readonly providerId: string;
  readonly modelId: string;
  readonly apiKey: string;
  readonly efforts: readonly ThinkingLevel[];
  readonly repeats: number;
  readonly suites: readonly string[];
  readonly guidance: readonly DialogueGuidance[];
  readonly judgeEffort: ThinkingLevel;
}

const KNOWN_EFFORTS: readonly ThinkingLevel[] = ["low", "medium", "high", "max"];

const DEFAULT_EFFORTS: readonly ThinkingLevel[] = ["low", "high"];
const JUDGE_EFFORT_DEFAULT: ThinkingLevel = "high";

function effortListOf(raw: string | undefined, fallback: readonly ThinkingLevel[]): ThinkingLevel[] {
  const known = new Set<string>(KNOWN_EFFORTS);
  const efforts = (raw ?? fallback.join(","))
    .split(",")
    .map((effort) => effort.trim())
    .filter((effort): effort is ThinkingLevel => known.has(effort));
  return efforts.length > 0 ? efforts : [...fallback];
}

function judgeEffortOf(raw: string | undefined): ThinkingLevel {
  return effortListOf(raw, [JUDGE_EFFORT_DEFAULT]).at(0) ?? JUDGE_EFFORT_DEFAULT;
}

function integerOf(raw: string | undefined, fallback: number): number {
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function targetFromEnv(env: Record<string, string | undefined> = process.env): EvalTarget | null {
  const apiKey = env.EVAL_API_KEY;
  if (!apiKey?.trim()) return null;
  const rawGuidance = env.EVAL_GUIDANCE?.trim();
  const level = DialogueGuidanceSchema.safeParse(rawGuidance);
  if (rawGuidance && rawGuidance !== "all" && !level.success) throw new Error("unknown EVAL_GUIDANCE");
  const guidance = rawGuidance === "all" ? DialogueGuidanceSchema.options : level.success ? [level.data] : [];
  const providerId = env.EVAL_PROVIDER?.trim() || "zai";
  const provider = builtinProviders().find((candidate) => candidate.id === providerId);
  if (!provider) throw new Error(`unknown EVAL_PROVIDER ${providerId}`);
  const modelId = env.EVAL_MODEL?.trim() || "glm-5.3-flash";
  if (!provider.getModels().some((model) => model.id === modelId)) {
    throw new Error(`provider ${providerId} does not list model ${modelId}`);
  }
  return {
    providerId,
    modelId,
    guidance,
    apiKey: apiKey.trim(),
    efforts: effortListOf(env.EVAL_EFFORTS, DEFAULT_EFFORTS),
    repeats: integerOf(env.EVAL_REPEATS, 3),
    suites: (env.EVAL_SUITES?.trim() || "report,socrates").split(",").map((suite) => suite.trim()),
    judgeEffort: judgeEffortOf(env.EVAL_JUDGE_EFFORT),
  };
}

export function variantLabelOf(target: EvalTarget, effort: ThinkingLevel): string {
  return `${target.modelId}@${effort}`;
}
