import { z } from "zod";
import {
  AdminActionSchema,
  CalendarEventSchema,
  ClassroomBanSchema,
  ClassroomMuteSchema,
  ERROR_CODES,
  ModerationNamesSchema,
  TopicSchema,
} from "./index";

function stringCursorPage<T extends z.ZodType>(item: T) {
  return z.object({ items: z.array(item), nextCursor: z.string().nullable() });
}

export const ProviderRefSchema = z.object({ id: z.string(), name: z.string() });
export const ModelRefSchema = z.object({ id: z.string(), name: z.string() });

export const RosterMemberSchema = z.object({
  id: z.string(),
  name: z.string(),
  joinedAt: z.string(),
});

export const MembersPageSchema = z.object({
  teacher: z.object({ id: z.string(), name: z.string() }),
  items: z.array(RosterMemberSchema),
  nextCursor: z.string().nullable(),
});

export const ListedActivitySchema = z.object({
  id: z.string(),
  mode: z.enum(["live", "test"]),
  topicTitle: z.string(),
  translationStatus: TopicSchema.shape.translationStatus,
  createdAt: z.string(),
  finishedAt: z.string().nullable(),
});

export const ListedActivityPageSchema = stringCursorPage(ListedActivitySchema);

export const CalendarEventPageSchema = stringCursorPage(CalendarEventSchema);

export const ContentItemSchema = z.object({
  id: z.string(),
  body: z.string(),
  authorId: z.string().nullable(),
  authorName: z.string().nullable(),
  createdAt: z.string(),
});

export const ContentPageSchema = stringCursorPage(ContentItemSchema);

export const ClassroomInviteMetadataSchema = z.object({
  id: z.string(),
  classroomId: z.string(),
  activityId: z.string().nullable(),
  scope: z.enum(["classroom", "activity_guest", "classroom_activity"]),
  createdAt: z.string(),
  expiresAt: z.string(),
  revokedAt: z.string().nullable(),
});

export const ClassroomInviteCreatedSchema = ClassroomInviteMetadataSchema.extend({
  token: z.string(),
  url: z.string(),
});

export const ClassroomInviteMetadataPageSchema = stringCursorPage(ClassroomInviteMetadataSchema);

export const ClassroomMutePageSchema = stringCursorPage(ClassroomMuteSchema.and(ModerationNamesSchema));
export const ClassroomBanPageSchema = stringCursorPage(ClassroomBanSchema.and(ModerationNamesSchema));

export const ReportModerationSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("unavailable") }),
  z.object({ kind: z.literal("no_account") }),
  z.object({ kind: z.literal("records"), bans: ClassroomBanPageSchema, mutes: ClassroomMutePageSchema }),
]);

export const ClassroomInvitePreviewSchema = z.object({
  classroomId: z.string(),
  classroomName: z.string(),
  activityId: z.string().nullable(),
  scope: z.enum(["classroom", "activity_guest", "classroom_activity"]),
  expiresAt: z.string().nullable(),
  finishedAt: z.string().nullable(),
  topic: TopicSchema.nullable(),
});

export const ClassroomInviteRedeemedSchema = z.object({
  classroomId: z.string(),
  activityId: z.string().nullable(),
  participantId: z.string().nullable(),
  displayName: z.string().nullable(),
  kind: z.enum(["guest", "member"]).nullable(),
});

export const ActivityQuerySchema = z.object({ participantId: z.string().optional() });

export const StudentReportSummarySchema = z.object({
  activityId: z.string(),
  classroomId: z.string(),
  classroomName: z.string(),
  topicTitle: z.string(),
  translationStatus: TopicSchema.shape.translationStatus,
  finishedAt: z.string().nullable(),
});

export const StudentReportListPageSchema = stringCursorPage(StudentReportSummarySchema);

export const KeyOrderEchoSchema = z.object({ providers: z.array(z.string()) });
export const ModelOrderEchoSchema = z.object({ models: z.array(z.string()) });
export const AdminKeyOrderEchoSchema = z.object({ keys: z.array(z.string()) });

export const AdminTeacherKeyToggleSchema = z.object({
  userId: z.string(),
  provider: z.string(),
  disabled: z.boolean(),
  disabledAt: z.string().nullable(),
});

export const AdminActionPageSchema = z.object({
  items: z.array(AdminActionSchema),
  nextCursor: z.number().int().nullable(),
});

export const TopicTranslationBackfillResultSchema = z.object({
  scanned: z.number().int().nonnegative(),
  queued: z.number().int().nonnegative(),
  retried: z.number().int().nonnegative(),
  nextCursor: z.string().nullable(),
});

export const TopicTranslationQueuedSchema = z.object({ queued: z.number().int().nonnegative() });

export const TopicTranslationBackfillQuerySchema = z.object({
  after: z.string().optional(),
  retryFailed: z.string().optional(),
});

export const TopicSourceLanguageInputSchema = z.object({
  sourceLang: z.enum(["zh", "en", "es"]),
  axesLang: z.enum(["zh", "en", "es"]).optional(),
});

export const ApiErrorEnvelopeSchema = z.object({
  message: z.string().describe("Localized error message (Accept-Language aware)"),
  code: z.enum(ERROR_CODES),
});

export const HealthSchema = z.object({
  ok: z.literal(true),
  warnings: z.array(z.string()).optional(),
});

export const DevSeedResultSchema = z.object({ seeded: z.literal(true) });
