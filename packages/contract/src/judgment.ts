import { z } from "zod";

export const JUDGMENT_KINDS = ["emotion", "violation"] as const;
export type JudgmentKind = (typeof JUDGMENT_KINDS)[number];

export const JudgmentChoiceQuestionSchema = z.strictObject({
  type: z.literal("choice"),
  instructions: z.string().min(1),
  criteria: z.record(z.string(), z.string()),
});
export type JudgmentChoiceQuestion = z.infer<typeof JudgmentChoiceQuestionSchema>;

export const JudgmentScoreQuestionSchema = z.strictObject({
  type: z.literal("score"),
  instructions: z.string().min(1),
  scale: z.strictObject({ min: z.number(), max: z.number() }),
});
export type JudgmentScoreQuestion = z.infer<typeof JudgmentScoreQuestionSchema>;

export const JudgmentQuestionSchema = z.discriminatedUnion("type", [
  JudgmentChoiceQuestionSchema,
  JudgmentScoreQuestionSchema,
]);
export type JudgmentQuestion = z.infer<typeof JudgmentQuestionSchema>;

export const JudgmentTaskSchema = z.strictObject({
  state: z.record(z.string(), z.string()),
  questions: z.record(z.string(), JudgmentQuestionSchema).refine((questions) => Object.keys(questions).length > 0, {
    message: "at least one judgment question is required",
  }),
});
export type JudgmentTask = z.infer<typeof JudgmentTaskSchema>;

export const JudgmentChoiceSchema = z.strictObject({
  choice: z.string().min(1),
  probability: z.number().min(0).max(1),
  probabilities: z.record(z.string(), z.number().min(0).max(1)),
  confidence: z.number().min(0).max(1),
});
export type JudgmentChoice = z.infer<typeof JudgmentChoiceSchema>;

export const JudgmentScoreSchema = z.strictObject({
  score: z.number(),
});
export type JudgmentScore = z.infer<typeof JudgmentScoreSchema>;

export const JudgmentAnswerSchema = z.union([JudgmentChoiceSchema, JudgmentScoreSchema]);
export type JudgmentAnswer = z.infer<typeof JudgmentAnswerSchema>;

export const JudgmentResponseSchema = z.strictObject({
  answers: z.record(z.string(), JudgmentAnswerSchema),
});
export type JudgmentResponse = z.infer<typeof JudgmentResponseSchema>;
