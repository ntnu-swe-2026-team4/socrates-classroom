import { z } from "zod";

export const DialoguePromptModeSchema = z
  .enum(["modes", "legacy"], { error: "SOCRATES_PROMPT_MODE must be modes or legacy" })
  .default("modes");

export type DialoguePromptMode = z.infer<typeof DialoguePromptModeSchema>;
