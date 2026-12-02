import {
  defineEntry,
  defineExtension,
  defineTask,
  hook,
  runEndTask,
  GenerationTask,
  type Entry,
  type HookApi,
  type RunSummary,
} from "@earendil-works/pi-durable";
import type { Context } from "@earendil-works/chord/context";
import EMOTION_RAW from "../../prompts/emotion-classify.md?raw";
import { type ClassifierRun, clefChoicePrompt, clefScoreOf, readChoiceResult } from "@socrates/agent/clef-prompt";

export type Emotion = "happy" | "angry" | "confused" | "neutral";

const EMOTIONS: readonly Emotion[] = ["happy", "angry", "confused", "neutral"];

export interface EmotionJudgment {
  emotion: Emotion;
  probabilities: { [key: string]: number };
  confidence: number;
}

export const EmotionEntry: Entry<{
  emotion: string;
  probabilities: { [key: string]: number };
  confidence: number;
}> = defineEntry("app.emotion");

export const EMOTION_QUESTION = clefChoicePrompt(EMOTION_RAW, EMOTIONS);

export function createEmotionClassifier(run: ClassifierRun): (text: string) => Promise<EmotionJudgment | null> {
  return async (text) => {
    try {
      const raw = await run({
        state: { latest: text.slice(0, 2000) },
        questions: {
          emotion: { type: "choice", ...EMOTION_QUESTION },
        },
      });
      return emotionOf(raw);
    } catch {
      return null;
    }
  };
}

export function emotionOf(raw: unknown): EmotionJudgment | null {
  const answer = readChoiceResult(raw, "emotion");
  if (answer === null) return null;
  const emotion = EMOTIONS.find((candidate) => candidate === answer.choice);
  if (emotion === undefined) return null;
  // Decode through clefScoreOf so the stored entry never carries out-of-range raw numbers toward the client.
  const probabilities: Record<string, number> = {};
  for (const [key, value] of Object.entries(answer.probabilities)) {
    if (value.kind === "reported") probabilities[key] = clefScoreOf(value);
  }
  return { emotion, probabilities, confidence: clefScoreOf(answer.confidence) };
}

function studentTextsOf(run: RunSummary, api: HookApi, context: Context): Promise<string[]> {
  return api
    .entries({ minEntryId: run.first, maxEntryId: run.last, order: "ascending" }, 1000, undefined, context)
    .then(({ items }) =>
      items
        .filter((entry) => entry.kind === "pi.user")
        .flatMap((entry) => entry.model ?? [])
        .map((message) => {
          if (message.role !== "user") return "";
          const content = message.content;
          if (typeof content === "string") return content;
          return content.map((part) => (part.type === "text" ? part.text : "")).join("");
        })
        .filter(Boolean),
    );
}

export function createAvatarExtension(run: ClassifierRun | undefined) {
  const classifier = run ? createEmotionClassifier(run) : null;
  const EmotionTask = defineTask<{ text: string }, { phase: "record" }, null>({
    name: "app.emotion",
    version: 1,
    initial: () => ({ phase: "record" }),
    phases: {
      record: async (task, runtime, context) => {
        if (!classifier) {
          await runtime.commit(() => ({ status: "terminal", outcome: { status: "completed", result: null } }), context);
          return;
        }
        const judgment = await classifier(task.input.text);
        if (judgment) {
          const handle = await runtime.conversation(runtime.conversationId, context);
          if (handle) {
            await runtime.commit(async (tx) => {
              await handle.submit(tx, {
                type: "write",
                entry: { kind: "app.emotion", data: { ...judgment } },
              });
            }, context);
          }
        }
        await runtime.commit(() => ({ status: "terminal", outcome: { status: "completed", result: null } }), context);
      },
    },
    abort: (_task, runtime, context) =>
      runtime.commit(() => ({ status: "terminal", outcome: { status: "aborted" } }), context),
  });

  return defineExtension({
    name: "avatar",
    tasks: [EmotionTask],
    hooks: [
      hook(GenerationTask, {
        afterRun: async (run, api, context) => {
          if (!classifier || run.reason !== "answer") return undefined;
          const texts = await studentTextsOf(run, api, context);
          const spoken = texts.filter((text) => text.trim());
          if (spoken.length === 0) return undefined;
          return { tasks: spoken.map((text) => runEndTask(EmotionTask, { text })) };
        },
      }),
    ],
  });
}
