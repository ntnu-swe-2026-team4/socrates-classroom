import { VIOLATION_TYPES, type ViolationType } from "@socrates/shared";
import { topicBlock, type Topic } from "../../prompts/assemble";
import VIOLATION_RAW from "../../prompts/violation-classify.md?raw";
import VIOLATION_TOPIC_RAW from "../../prompts/violation-classify-topic.md?raw";
import { clefChoicePrompt } from "../../../llm/clef-prompt";
import { readChoiceResult } from "../../../llm/ai-run";
import type { LlmOneShot } from "../../../llm/endpoint/contract";

export interface ViolationJudgment {
  type: ViolationType;
  probability: number;
}

export const VIOLATION_QUESTIONS = {
  general: clefChoicePrompt(VIOLATION_RAW, VIOLATION_TYPES),
  topic: clefChoicePrompt(VIOLATION_TOPIC_RAW, VIOLATION_TYPES),
};

export type ViolationClassifier = (latest: string, topic?: Topic | null) => Promise<ViolationJudgment | null>;

export type ViolationClassifierOneShot = Pick<LlmOneShot, "run"> & {
  readonly models: { readonly classifiers: Pick<LlmOneShot["models"]["classifiers"], "violation"> };
};

function violationQuestion(latest: string, topic: Topic | null | undefined) {
  if (!topic) return { state: { latest }, ...VIOLATION_QUESTIONS.general };
  return { state: { topic: topicBlock(topic.title, topic.statement), latest }, ...VIOLATION_QUESTIONS.topic };
}

export function createClefViolationClassifier(oneShot: ViolationClassifierOneShot): ViolationClassifier {
  return async (latest, topic) => {
    try {
      const { state, instructions, criteria } = violationQuestion(latest.slice(0, 2000), topic);
      const raw = await oneShot.run(oneShot.models.classifiers.violation, {
        state,
        questions: { violation: { type: "choice", instructions, criteria } },
      });
      const answer = readChoiceResult(raw, "violation");
      if (answer === null) return null;
      const type = VIOLATION_TYPES.find((candidate) => candidate === answer.choice);
      if (type === undefined) return null;
      return { type, probability: answer.probability };
    } catch {
      return null;
    }
  };
}
