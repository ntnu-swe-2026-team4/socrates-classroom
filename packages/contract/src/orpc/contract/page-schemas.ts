import { z } from "zod";
import { TopicSchema } from "../../index";

const page = <T extends z.ZodType>(item: T, cursor: z.ZodType = z.string().nullable()) =>
  z.object({ items: z.array(item), nextCursor: cursor as z.ZodString | z.ZodNullable<z.ZodString> });

const RosterMemberSchema = z.object({
  id: z.string(),
  name: z.string(),
  joinedAt: z.string(),
});

export const MembersPageSchema = z.object({
  teacher: z.object({ id: z.string(), name: z.string() }),
  items: z.array(RosterMemberSchema),
  nextCursor: z.string().nullable(),
});

const ListedActivitySchema = z.object({
  id: z.string(),
  mode: z.enum(["live", "test"]),
  topicTitle: z.string(),
  createdAt: z.string(),
  finishedAt: z.string().nullable(),
});

export const ListedActivityPageSchema = page(ListedActivitySchema);

export const ContentItemSchema = z.object({
  id: z.string(),
  body: z.string(),
  authorId: z.string().nullable(),
  authorName: z.string().nullable(),
  createdAt: z.string(),
});

export const ContentPageSchema = page(ContentItemSchema);

const ClassroomInviteMetadataSchema = z.object({
  id: z.string(),
  classroomId: z.string(),
  activityId: z.string().nullable(),
  scope: z.enum(["classroom", "activity_guest", "classroom_activity"]),
  createdAt: z.string(),
  expiresAt: z.string(),
  revokedAt: z.string().nullable(),
});

export const KeyOrderEchoSchema = z.object({ providers: z.array(z.string()) });
export const ModelOrderEchoSchema = z.object({ models: z.array(z.string()) });

export const KeyModelInfoSchema = z.object({ id: z.string(), name: z.string() });

export const ClassroomInviteCreatedSchema = ClassroomInviteMetadataSchema.extend({
  token: z.string(),
  url: z.string(),
});

export const ClassroomInviteMetadataPageSchema = page(ClassroomInviteMetadataSchema);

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
