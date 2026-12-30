import { z } from "zod";
import { LangSchema } from "./orpc/contract-base";

export const AxisSchema = z.object({
  name: z.string().trim().min(1).max(40),
  left: z.string().trim().min(1).max(40),
  right: z.string().trim().min(1).max(40),
});
export type Axis = z.infer<typeof AxisSchema>;
export const AXES_MAX = 3;

export const TopicDraftSchema = z.object({
  id: z.string(),
  title: z.string(),
  statement: z.string(),
  summary: z.string().optional(),
  prompts: z.array(z.string()),
  axes: z.array(AxisSchema).max(AXES_MAX),
  sourceLang: LangSchema.nullable().optional(),
  axesSourceLang: LangSchema.nullable().optional(),
});
export type TopicDraft = z.infer<typeof TopicDraftSchema>;
