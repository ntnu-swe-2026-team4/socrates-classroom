import { z } from "zod";
import { stringCursorPage } from "./community";

export const DISPOSITION_ACTIONS = ["mute", "ban"] as const;
export const DispositionActionSchema = z.enum(DISPOSITION_ACTIONS);
export type DispositionAction = z.infer<typeof DispositionActionSchema>;

export const DISPOSITION_STATUSES = ["active", "expired", "revoked"] as const;
export const DispositionStatusSchema = z.enum(DISPOSITION_STATUSES);
export type DispositionStatus = z.infer<typeof DispositionStatusSchema>;

export const DispositionSummarySchema = z.object({
  id: z.string(),
  action: DispositionActionSchema,
  reason: z.string(),
  createdAt: z.iso.datetime(),
  expiresAt: z.iso.datetime().nullable(),
});
export type DispositionSummary = z.infer<typeof DispositionSummarySchema>;

export const ActivityRestrictionSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("none") }),
  z.object({ kind: z.literal("mute"), expiresAt: z.iso.datetime() }),
  z.object({ kind: z.literal("ban") }),
]);
export type ActivityRestriction = z.infer<typeof ActivityRestrictionSchema>;

export const ClassroomDispositionCreateInputSchema = z
  .object({
    userId: z.string().trim().min(1),
    action: DispositionActionSchema,
    reason: z.string().trim().min(1).max(500),
    expiresAt: z.iso.datetime({ offset: true }).nullable().optional(),
  })
  .refine((input) => (input.action === "mute" ? Boolean(input.expiresAt) : input.expiresAt == null), {
    message: "mute requires expiresAt and ban forbids it",
  });
export type ClassroomDispositionCreateInput = z.infer<typeof ClassroomDispositionCreateInputSchema>;

export const ClassroomDispositionSchema = z.object({
  id: z.string(),
  classroomId: z.string(),
  userId: z.string(),
  actorId: z.string(),
  action: DispositionActionSchema,
  reason: z.string(),
  createdAt: z.iso.datetime(),
  expiresAt: z.iso.datetime().nullable(),
  revokedAt: z.iso.datetime().nullable(),
  revokedBy: z.string().nullable(),
  status: DispositionStatusSchema,
});
export type ClassroomDisposition = z.infer<typeof ClassroomDispositionSchema>;

export const ClassroomDispositionRecordSchema = ClassroomDispositionSchema.extend({
  userName: z.string().nullable(),
  actorName: z.string().nullable(),
  revokedByName: z.string().nullable(),
});
export type ClassroomDispositionRecord = z.infer<typeof ClassroomDispositionRecordSchema>;

export const ClassroomDispositionPageSchema = stringCursorPage(ClassroomDispositionRecordSchema);

export const DispositionTargetSchema = z.object({
  userId: z.string(),
  name: z.string().nullable(),
  restriction: DispositionSummarySchema.nullable(),
});
export type DispositionTarget = z.infer<typeof DispositionTargetSchema>;

export const DispositionTargetsSchema = z.object({
  classroomName: z.string(),
  items: z.array(DispositionTargetSchema),
});
export type DispositionTargets = z.infer<typeof DispositionTargetsSchema>;
