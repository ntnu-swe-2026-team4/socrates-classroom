import { oc } from "@orpc/contract";
import { z } from "zod";
import {
  ActivityInfoSchema,
  ActivityLiveSchema,
  ActivitySlotCreateInputSchema,
  ActivitySlotsSchema,
  ActivityStartedSchema,
  ActivityStartInputSchema,
  ClassroomContentInputSchema,
  ClassroomCreateInputSchema,
  ClassroomCreatedSchema,
  ClassroomInviteCreateSchema,
  ClassroomPageQuerySchema,
  ClassroomSummarySchema,
  CalendarEventCreateInputSchema,
  CalendarEventPageQuerySchema,
  CalendarEventSchema,
  CalendarEventUpdateInputSchema,
  EngagementVisibilitySchema,
  GenerateTopicsInputSchema,
  ActivityInviteSchema,
  InviteInfoSchema,
  InviteJoinedSchema,
  InviteJoinInputSchema,
  JoinInfoSchema,
  JoinInputSchema,
  JoinResultSchema,
  ReportStatusResponseSchema,
  TopicCopyInputSchema,
  TopicCreateInputSchema,
  TopicSchema,
  TopicDraftSchema,
} from "../../index";
import type { RestMeta } from "../base";
import { AdminSystemTopicInputSchema, AdminSystemTopicSchema } from "../../index";
import { ContentItemSchema, ContentPageSchema, ListedActivityPageSchema, MembersPageSchema } from "./page-schemas";
import {
  ClassroomInviteCreatedSchema,
  ClassroomInviteMetadataPageSchema,
  ClassroomInvitePreviewSchema,
  ClassroomInviteRedeemedSchema,
} from "./page-schemas";

const exemptPublic: RestMeta = { gate: "exempt", auth: "public" };
const sessionAuth: RestMeta = { gate: "verified", auth: "session" };
const userAuth: RestMeta = { gate: "verified", auth: "user" };
const adminAuth: RestMeta = { gate: "verified", auth: "admin" };

export const classroomContract = {
  join: {
    info: oc
      .route({ method: "GET", path: "/join/{code}" })
      .meta(exemptPublic)
      .input(z.object({ code: z.string() }))
      .output(JoinInfoSchema),
    join: oc
      .route({ method: "POST", path: "/join" })
      .meta(exemptPublic)
      .input(JoinInputSchema)
      .output(JoinResultSchema),
  },
  invites: {
    create: oc
      .route({ method: "POST", path: "/activities/{id}/invites" })
      .meta(userAuth)
      .input(z.object({ id: z.string() }))
      .output(ActivityInviteSchema),
    preview: oc
      .route({ method: "GET", path: "/invites/{token}" })
      .meta(exemptPublic)
      .input(z.object({ token: z.string() }))
      .output(InviteInfoSchema),
    join: oc
      .route({ method: "POST", path: "/invites/{token}/join" })
      .meta(exemptPublic)
      .input(InviteJoinInputSchema.extend({ token: z.string() }))
      .output(InviteJoinedSchema),
  },
  classroomInvites: {
    create: oc
      .route({ method: "POST", path: "/classrooms/{id}/invites", successStatus: 201 })
      .meta(userAuth)
      .input(
        z.discriminatedUnion("scope", [
          ClassroomInviteCreateSchema.options[0].extend({ id: z.string() }),
          ClassroomInviteCreateSchema.options[1].extend({ id: z.string() }),
          ClassroomInviteCreateSchema.options[2].extend({ id: z.string() }),
        ]),
      )
      .output(ClassroomInviteCreatedSchema),
    list: oc
      .route({ method: "GET", path: "/classrooms/{id}/invites" })
      .meta(userAuth)
      .input(ClassroomPageQuerySchema.extend({ id: z.string() }))
      .output(ClassroomInviteMetadataPageSchema),
    revoke: oc
      .route({ method: "DELETE", path: "/classrooms/{id}/invites/{inviteId}" })
      .meta(userAuth)
      .input(z.object({ id: z.string(), inviteId: z.string() }))
      .output(z.void()),
    preview: oc
      .route({ method: "GET", path: "/classroom-invites/{token}" })
      .meta(exemptPublic)
      .input(z.object({ token: z.string() }))
      .output(ClassroomInvitePreviewSchema),
    join: oc
      .route({ method: "POST", path: "/classroom-invites/{token}/join" })
      .meta(exemptPublic)
      .input(InviteJoinInputSchema.extend({ token: z.string() }))
      .output(ClassroomInviteRedeemedSchema),
  },
  classrooms: {
    list: oc.route({ method: "GET", path: "/classrooms" }).meta(userAuth).output(z.array(ClassroomSummarySchema)),
    create: oc
      .route({ method: "POST", path: "/classrooms", successStatus: 201 })
      .meta(userAuth)
      .input(ClassroomCreateInputSchema)
      .output(ClassroomCreatedSchema),
    topics: oc
      .route({ method: "GET", path: "/classrooms/{id}/topics" })
      .meta(userAuth)
      .input(z.object({ id: z.string() }))
      .output(z.array(TopicSchema)),
    createTopic: oc
      .route({ method: "POST", path: "/classrooms/{id}/topics", outputStructure: "detailed" })
      .meta(userAuth)
      .input(TopicCreateInputSchema.extend({ id: z.string() }))
      .output(
        z.union([
          z.object({ status: z.literal(201), body: TopicSchema }),
          z.object({ status: z.literal(200), body: TopicSchema }),
        ]),
      ),
    deleteTopic: oc
      .route({ method: "DELETE", path: "/classrooms/{id}/topics/{topicId}" })
      .meta(userAuth)
      .input(z.object({ id: z.string(), topicId: z.string() }))
      .output(z.void()),
    startActivity: oc
      .route({ method: "POST", path: "/classrooms/{id}/activities", outputStructure: "detailed" })
      .meta(userAuth)
      .input(ActivityStartInputSchema.extend({ id: z.string() }))
      .output(
        z.union([
          z.object({ status: z.literal(200), body: ActivityStartedSchema }),
          z.object({ status: z.literal(201), body: ActivityStartedSchema }),
        ]),
      ),
  },
  topics: {
    list: oc.route({ method: "GET", path: "/topics" }).meta(userAuth).output(z.array(TopicSchema)),
    copy: oc
      .route({ method: "POST", path: "/topics/{id}/copy", outputStructure: "detailed" })
      .meta(userAuth)
      .input(TopicCopyInputSchema.extend({ id: z.string() }))
      .output(
        z.union([
          z.object({ status: z.literal(201), body: TopicSchema }),
          z.object({ status: z.literal(200), body: TopicSchema }),
        ]),
      ),
    create: oc
      .route({ method: "POST", path: "/topics", outputStructure: "detailed" })
      .meta(userAuth)
      .input(TopicCreateInputSchema)
      .output(
        z.union([
          z.object({ status: z.literal(201), body: TopicSchema }),
          z.object({ status: z.literal(200), body: TopicSchema }),
        ]),
      ),
    generate: oc
      .route({ method: "POST", path: "/topics/generate" })
      .meta(userAuth)
      .input(GenerateTopicsInputSchema)
      .output(z.array(TopicDraftSchema)),
  },
  community: {
    members: oc
      .route({ method: "GET", path: "/classrooms/{id}/members" })
      .meta(userAuth)
      .input(ClassroomPageQuerySchema.extend({ id: z.string() }))
      .output(MembersPageSchema),
    removeMember: oc
      .route({ method: "DELETE", path: "/classrooms/{id}/members/{userId}" })
      .meta(userAuth)
      .input(z.object({ id: z.string(), userId: z.string() }))
      .output(z.void()),
    activities: oc
      .route({ method: "GET", path: "/classrooms/{id}/activities" })
      .meta(userAuth)
      .input(ClassroomPageQuerySchema.extend({ id: z.string() }))
      .output(ListedActivityPageSchema),
    announcements: {
      list: oc
        .route({ method: "GET", path: "/classrooms/{id}/announcements" })
        .meta(userAuth)
        .input(ClassroomPageQuerySchema.extend({ id: z.string() }))
        .output(ContentPageSchema),
      create: oc
        .route({ method: "POST", path: "/classrooms/{id}/announcements", successStatus: 201 })
        .meta(userAuth)
        .input(ClassroomContentInputSchema.extend({ id: z.string(), requestKey: z.string().optional() }))
        .output(ContentItemSchema),
      remove: oc
        .route({ method: "DELETE", path: "/classrooms/{id}/announcements/{itemId}" })
        .meta(userAuth)
        .input(z.object({ id: z.string(), itemId: z.string() }))
        .output(z.void()),
    },
    posts: {
      list: oc
        .route({ method: "GET", path: "/classrooms/{id}/posts" })
        .meta(userAuth)
        .input(ClassroomPageQuerySchema.extend({ id: z.string() }))
        .output(ContentPageSchema),
      create: oc
        .route({ method: "POST", path: "/classrooms/{id}/posts", successStatus: 201 })
        .meta(userAuth)
        .input(ClassroomContentInputSchema.extend({ id: z.string(), requestKey: z.string().optional() }))
        .output(ContentItemSchema),
      remove: oc
        .route({ method: "DELETE", path: "/classrooms/{id}/posts/{postId}" })
        .meta(userAuth)
        .input(z.object({ id: z.string(), postId: z.string() }))
        .output(z.void()),
      replies: {
        list: oc
          .route({ method: "GET", path: "/classrooms/{id}/posts/{postId}/replies" })
          .meta(userAuth)
          .input(ClassroomPageQuerySchema.extend({ id: z.string(), postId: z.string() }))
          .output(ContentPageSchema),
        create: oc
          .route({ method: "POST", path: "/classrooms/{id}/posts/{postId}/replies", successStatus: 201 })
          .meta(userAuth)
          .input(
            ClassroomContentInputSchema.extend({
              id: z.string(),
              postId: z.string(),
              requestKey: z.string().optional(),
            }),
          )
          .output(ContentItemSchema),
      },
    },
  },
  calendar: {
    list: oc
      .route({ method: "GET", path: "/classrooms/{id}/calendar-events" })
      .meta(userAuth)
      .input(CalendarEventPageQuerySchema.extend({ id: z.string() }))
      .output(z.object({ items: z.array(CalendarEventSchema), nextCursor: z.string().nullable() })),
    create: oc
      .route({ method: "POST", path: "/classrooms/{id}/calendar-events", successStatus: 201 })
      .meta(userAuth)
      .input(CalendarEventCreateInputSchema.extend({ id: z.string() }))
      .output(CalendarEventSchema),
    update: oc
      .route({ method: "PATCH", path: "/classrooms/{id}/calendar-events/{eventId}" })
      .meta(userAuth)
      .input(CalendarEventUpdateInputSchema.extend({ id: z.string(), eventId: z.string() }))
      .output(CalendarEventSchema),
    remove: oc
      .route({ method: "DELETE", path: "/classrooms/{id}/calendar-events/{eventId}" })
      .meta(userAuth)
      .input(z.object({ id: z.string(), eventId: z.string() }))
      .output(z.void()),
  },
  activity: {
    info: oc
      .route({ method: "GET", path: "/activities/{id}" })
      .meta(sessionAuth)
      .input(z.object({ id: z.string(), participantId: z.string().optional() }))
      .output(ActivityInfoSchema),
    live: oc
      .route({ method: "GET", path: "/activities/{id}/live" })
      .meta(userAuth)
      .input(z.object({ id: z.string() }))
      .output(ActivityLiveSchema),
    slots: oc
      .route({ method: "GET", path: "/activities/{id}/slots" })
      .meta(userAuth)
      .input(z.object({ id: z.string() }))
      .output(ActivitySlotsSchema),
    createSlots: oc
      .route({ method: "POST", path: "/activities/{id}/slots", successStatus: 201 })
      .meta(userAuth)
      .input(ActivitySlotCreateInputSchema.extend({ id: z.string() }))
      .output(ActivitySlotsSchema),
    finish: oc
      .route({ method: "POST", path: "/activities/{id}/finish", outputStructure: "detailed" })
      .meta(userAuth)
      .input(z.object({ id: z.string() }))
      .output(
        z.object({
          status: z.literal(202),
          body: z.object({ status: z.string() }),
        }),
      ),
    setEngagementVisibility: oc
      .route({ method: "PUT", path: "/activities/{id}/engagement-visibility" })
      .meta(userAuth)
      .input(EngagementVisibilitySchema.extend({ id: z.string() }))
      .output(EngagementVisibilitySchema),
    report: oc
      .route({ method: "GET", path: "/activities/{id}/report" })
      .meta(sessionAuth)
      .input(z.object({ id: z.string() }))
      .output(ReportStatusResponseSchema),
  },
  reports: {
    mine: oc
      .route({ method: "GET", path: "/me/reports" })
      .meta(userAuth)
      .input(ClassroomPageQuerySchema)
      .output(
        z.object({
          items: z.array(
            z.object({
              activityId: z.string(),
              classroomId: z.string(),
              classroomName: z.string(),
              topicTitle: z.string(),
              finishedAt: z.string().nullable(),
            }),
          ),
          nextCursor: z.string().nullable(),
        }),
      ),
  },
  admin: {
    topics: {
      list: oc.route({ method: "GET", path: "/admin/topics" }).meta(adminAuth).output(z.array(AdminSystemTopicSchema)),
      create: oc
        .route({ method: "POST", path: "/admin/topics", successStatus: 201 })
        .meta(adminAuth)
        .input(AdminSystemTopicInputSchema)
        .output(AdminSystemTopicSchema),
      update: oc
        .route({ method: "PATCH", path: "/admin/topics/{id}" })
        .meta(adminAuth)
        .input(AdminSystemTopicInputSchema.extend({ id: z.string() }))
        .output(AdminSystemTopicSchema),
      remove: oc
        .route({ method: "DELETE", path: "/admin/topics/{id}" })
        .meta(adminAuth)
        .input(z.object({ id: z.string() }))
        .output(z.void()),
      retry: oc
        .route({ method: "POST", path: "/admin/topics/{id}/retry", successStatus: 202 })
        .meta(adminAuth)
        .input(z.object({ id: z.string() }))
        .output(z.object({ queued: z.number().int().nonnegative() })),
      backfill: oc
        .route({ method: "POST", path: "/admin/topics/backfill", successStatus: 202 })
        .meta(adminAuth)
        .input(
          z
            .object({
              after: z.string().min(1).max(200).optional(),
              retryFailed: z.enum(["true", "false"]).optional(),
            })
            .optional(),
        )
        .output(
          z.object({
            scanned: z.number().int().nonnegative(),
            queued: z.number().int().nonnegative(),
            retried: z.number().int().nonnegative(),
            nextCursor: z.string().nullable(),
          }),
        ),
      setSourceLanguage: oc
        .route({ method: "POST", path: "/admin/topics/{id}/source-language", successStatus: 202 })
        .meta(adminAuth)
        .input(
          z
            .object({
              sourceLang: z.enum(["zh", "en", "es"]),
              axesLang: z.enum(["zh", "en", "es"]).optional(),
            })
            .extend({ id: z.string() }),
        )
        .output(z.object({ queued: z.number().int().nonnegative() })),
    },
  },
} as const;

export type ClassroomContract = typeof classroomContract;
