export type ClassifierRun = (inputs: Record<string, unknown>) => Promise<unknown>;

export interface ClefChoicePrompt {
  readonly instructions: string;
  readonly criteria: Record<string, string>;
}

export type ClefScore = { kind: "reported"; value: number } | { kind: "missing" };

const PROBABILITY_MIN = 0;
const PROBABILITY_MAX = 1;

export function clefScoreOf(score: ClefScore, fallback = 0): number {
  if (score.kind !== "reported") return fallback;
  // A model can report NaN, ±Infinity, or a value outside [0, 1]; decode to the fallback instead of leaking it.
  if (!Number.isFinite(score.value) || score.value < PROBABILITY_MIN || score.value > PROBABILITY_MAX) {
    return fallback;
  }
  return score.value;
}

export interface ClefChoice {
  readonly choice: string;
  readonly probability: ClefScore;
  readonly confidence: ClefScore;
  readonly probabilities: Record<string, ClefScore>;
}

const CRITERION = /^- (\w+): (.+)$/;

export function clefChoicePrompt(asset: string, keys: readonly string[]): ClefChoicePrompt {
  const lines = asset.replace(/\r\n?/g, "\n").trim().split("\n");
  const start = lines.findIndex((line) => CRITERION.test(line));
  const instructions = lines
    .slice(0, start === -1 ? lines.length : start)
    .join("\n")
    .trim();
  const parsed = new Map<string, string>();
  for (const line of start === -1 ? [] : lines.slice(start)) {
    const match = CRITERION.exec(line);
    const key = match?.[1];
    if (match && key !== undefined) parsed.set(key, match[2] ?? "");
  }
  const missing = keys.filter((key) => !parsed.has(key));
  if (missing.length > 0) throw new Error(`clef prompt criteria missing keys: ${missing.join(", ")}`);
  const criteria: Record<string, string> = {};
  for (const key of keys) criteria[key] = parsed.get(key) ?? "";
  return { instructions, criteria };
}

export function readChoiceResult(raw: unknown, question: string): ClefChoice | null {
  if (typeof raw !== "object" || raw === null) return null;
  const answers = Reflect.get(raw, "answers");
  if (typeof answers !== "object" || answers === null) return null;
  const answer = Reflect.get(answers, question);
  if (typeof answer !== "object" || answer === null) return null;
  const choice = Reflect.get(answer, "choice");
  if (typeof choice !== "string") return null;
  const probabilitiesRaw = Reflect.get(answer, "probabilities");
  const score = (value: unknown): ClefScore =>
    typeof value === "number" ? { kind: "reported", value } : { kind: "missing" };
  // One shared ClefScore union for every reported number: the [0, 1] range clamp stays single-sourced in
  // clefScoreOf, so a finite but out-of-range probability cannot leak downstream as a raw number.
  const probabilities: Record<string, ClefScore> = {};
  if (typeof probabilitiesRaw === "object" && probabilitiesRaw !== null) {
    for (const [key, value] of Object.entries(probabilitiesRaw)) {
      probabilities[key] = score(value);
    }
  }
  const reported: ClefScore | undefined = probabilities[choice];
  const confidence = Reflect.get(answer, "confidence");
  return {
    choice,
    probability: reported ?? { kind: "missing" },
    confidence: score(confidence),
    probabilities,
  };
}
