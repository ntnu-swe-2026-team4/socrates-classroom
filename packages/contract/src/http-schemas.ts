import { z } from "zod";
import {
  ActivityIdleTimeoutMinutesSchema,
  AvatarTokenSchema,
  CalendarEventSchema,
  ERROR_CODES,
  LangSchema,
  ReportProgressSchema,
  TopicSchema,
} from "./index";
import { stringCursorPage } from "./community";

export {
  AdminActionPageSchema,
  ClassroomInviteCreatedSchema,
  ClassroomInviteMetadataPageSchema,
  ClassroomInviteMetadataSchema,
  MembersPageSchema,
  ModelRefSchema,
  RosterMemberSchema,
} from "./index";

export const ProviderRefSchema = z.object({ id: z.string(), name: z.string() });

export const ListedActivitySchema = z
  .object({
    id: z.string(),
    mode: z.enum(["live", "test"]),
    topicTitle: z.string(),
    translationStatus: TopicSchema.shape.translationStatus,
    idleTimeoutMinutes: ActivityIdleTimeoutMinutesSchema,
    createdAt: z.string(),
    finishedAt: z.string().nullable(),
    reportProgress: ReportProgressSchema.optional().describe(
      "Present only while the report is queued (0) or generating (0 to 100) after the activity ends.",
    ),
  })
  .refine((activity) => activity.finishedAt !== null || activity.reportProgress === undefined);

export const ListedActivityPageSchema = stringCursorPage(ListedActivitySchema);

export const CalendarEventPageSchema = stringCursorPage(CalendarEventSchema);

export const ContentItemSchema = z.object({
  id: z.string(),
  body: z.string(),
  authorId: z.string().nullable(),
  authorName: z.string().nullable(),
  authorAvatar: AvatarTokenSchema.nullable(),
  createdAt: z.string(),
});

export const ContentPageSchema = stringCursorPage(ContentItemSchema);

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
  kind: z.enum(["guest", "member", "teacher"]).nullable(),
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
  sourceLang: LangSchema,
  axesLang: LangSchema.optional(),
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
