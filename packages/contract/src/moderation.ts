import { z } from "zod";

export const ClassroomBanCreateInputSchema = z.object({
  userId: z.string().trim().min(1),
  reason: z.string().trim().min(1).max(500),
});

export const ClassroomMuteCreateInputSchema = ClassroomBanCreateInputSchema.extend({
  expiresAt: z.iso.datetime({ offset: true }),
});

export const ClassroomMuteSchema = z.object({
  id: z.string(),
  classroomId: z.string(),
  userId: z.string(),
  createdBy: z.string(),
  reason: z.string(),
  createdAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
  revokedAt: z.iso.datetime().nullable(),
  revokedBy: z.string().nullable(),
  status: z.enum(["active", "expired", "revoked"]),
});

export type ClassroomMute = z.infer<typeof ClassroomMuteSchema>;

export const ClassroomBanSchema = ClassroomMuteSchema.omit({
  expiresAt: true,
  revokedAt: true,
  revokedBy: true,
  status: true,
}).and(
  z.discriminatedUnion("status", [
    z.object({ status: z.literal("active"), revokedAt: z.null(), revokedBy: z.null() }),
    z.object({ status: z.literal("revoked"), revokedAt: z.iso.datetime(), revokedBy: z.string() }),
  ]),
);

export type ClassroomBan = z.infer<typeof ClassroomBanSchema>;

export const ModerationNamesSchema = z.object({
  userName: z.string().nullable(),
  createdByName: z.string().nullable(),
  revokedByName: z.string().nullable(),
});
export type ModerationNames = z.infer<typeof ModerationNamesSchema>;
export type ModerationRecord = (ClassroomMute | ClassroomBan) & ModerationNames;

export const ClassroomMuteHistoryQuerySchema = z.object({ before: z.string().min(1).optional() });

export const ClassroomMuteTargetsSchema = z.object({
  classroomName: z.string(),
  items: z.array(
    z.object({
      id: z.string(),
      name: z.string().nullable(),
      muteId: z.string().nullable(),
      reason: z.string().nullable(),
      expiresAt: z.iso.datetime().nullable(),
      ban: z.object({ id: z.string(), reason: z.string() }).optional(),
    }),
  ),
});

export const ActivitySelfMuteSchema = z.union([
  z.object({ expiresAt: z.null(), banned: z.literal(true) }),
  z.object({ expiresAt: z.iso.datetime().nullable(), banned: z.never().optional() }),
]);
export type ActivityRestriction = z.infer<typeof ActivitySelfMuteSchema>;
