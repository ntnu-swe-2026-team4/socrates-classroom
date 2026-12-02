export type ClassifierRun = (inputs: Record<string, unknown>) => Promise<unknown>;

export interface ClefChoicePrompt {
  readonly instructions: string;
  readonly criteria: Record<string, string>;
}

export type ClefProbability = { kind: "reported"; value: number } | { kind: "missing" };

export function clefProbabilityOf(choice: ClefChoice): number {
  return choice.probability.kind === "reported" ? choice.probability.value : 0;
}

export interface ClefChoice {
  readonly choice: string;
  readonly probability: ClefProbability;
  readonly confidence: number;
  readonly probabilities: Record<string, number>;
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
  const probabilities: Record<string, number> = {};
  if (typeof probabilitiesRaw === "object" && probabilitiesRaw !== null) {
    for (const [key, value] of Object.entries(probabilitiesRaw)) {
      if (typeof value === "number") probabilities[key] = value;
    }
  }
  const reported = probabilities[choice];
  const confidence = Reflect.get(answer, "confidence");
  return {
    choice,
    probability: typeof reported === "number" ? { kind: "reported", value: reported } : { kind: "missing" },
    confidence: typeof confidence === "number" ? confidence : 0,
    probabilities,
  };
}
