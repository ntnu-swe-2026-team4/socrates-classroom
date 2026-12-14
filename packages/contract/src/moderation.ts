import { z } from "zod";

export const ClassroomMuteCreateInputSchema = z.object({
  userId: z.string().trim().min(1),
  reason: z.string().trim().min(1).max(500),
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

export const ClassroomMuteHistoryQuerySchema = z.object({ before: z.string().min(1).optional() });

export const ClassroomMuteTargetsSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      muteId: z.string().nullable(),
      reason: z.string().nullable(),
      expiresAt: z.iso.datetime().nullable(),
    }),
  ),
});

export const ActivitySelfMuteSchema = z.object({ expiresAt: z.iso.datetime().nullable() });
