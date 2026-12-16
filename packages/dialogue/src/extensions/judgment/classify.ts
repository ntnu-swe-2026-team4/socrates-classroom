import { VIOLATION_TYPES, ViolationChoiceSchema, type ViolationChoice } from "@socrates/contract";
import { type ClassifierRun, clefChoicePrompt, clefScoreOf, readChoiceResult } from "@socrates/agent/clef-prompt";
import { type Topic, topicBlock } from "../../prompts/assemble";
import VIOLATION_RAW from "../../prompts/violation-classify.md?raw";
import VIOLATION_TOPIC_RAW from "../../prompts/violation-classify-topic.md?raw";

export const VIOLATION_QUESTIONS = {
  general: clefChoicePrompt(VIOLATION_RAW, VIOLATION_TYPES),
  topic: clefChoicePrompt(VIOLATION_TOPIC_RAW, VIOLATION_TYPES),
};

export type ViolationClassifier = (latest: string, topic?: Topic | null) => Promise<ViolationChoice | null>;

function violationQuestion(latest: string, topic: Topic | null | undefined) {
  if (!topic) return { state: { latest }, ...VIOLATION_QUESTIONS.general };
  return { state: { topic: topicBlock(topic.title, topic.statement), latest }, ...VIOLATION_QUESTIONS.topic };
}

export function createClefViolationClassifier(run: ClassifierRun): ViolationClassifier {
  return async (latest, topic) => {
    try {
      const { state, instructions, criteria } = violationQuestion(latest.slice(0, 2000), topic);
      const raw = await run({
        state,
        questions: { violation: { type: "choice", instructions, criteria } },
      });
      const answer = readChoiceResult(raw, "violation");
      if (answer === null) return null;
      const result = ViolationChoiceSchema.safeParse({
        type: answer.choice,
        probability: clefScoreOf(answer.probability),
      });
      return result.success ? result.data : null;
    } catch {
      return null;
    }
  };
}
