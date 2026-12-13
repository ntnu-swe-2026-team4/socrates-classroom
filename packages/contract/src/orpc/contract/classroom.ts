import { z } from "zod";
import {
  ActivityInfoSchema,
  ActivityInviteSchema,
  ActivityLiveSchema,
  ActivitySlotCreateInputSchema,
  ActivitySlotsSchema,
  ActivityStartInputSchema,
  ActivityStartedSchema,
  AdminSystemTopicInputSchema,
  AdminSystemTopicSchema,
  CalendarEventCreateInputSchema,
  CalendarEventPageQuerySchema,
  CalendarEventSchema,
  CalendarEventUpdateInputSchema,
  ClassroomContentInputSchema,
  ClassroomCreateInputSchema,
  ClassroomCreatedSchema,
  ClassroomInviteCreateSchema,
  ClassroomPageQuerySchema,
  ClassroomSummarySchema,
  EngagementVisibilitySchema,
  GenerateTopicsInputSchema,
  InviteInfoSchema,
  InviteJoinInputSchema,
  InviteJoinedSchema,
  JoinInfoSchema,
  JoinInputSchema,
  JoinResultSchema,
  ReportStatusResponseSchema,
  TopicCopyInputSchema,
  TopicCreateInputSchema,
  TopicDraftSchema,
  TopicSchema,
} from "../../index";
import {
  CalendarEventPageSchema,
  ClassroomInviteCreatedSchema,
  ClassroomInviteMetadataPageSchema,
  ClassroomInvitePreviewSchema,
  ClassroomInviteRedeemedSchema,
  ContentItemSchema,
  ContentPageSchema,
  ListedActivityPageSchema,
  MembersPageSchema,
  StudentReportListPageSchema,
  TopicSourceLanguageInputSchema,
  TopicTranslationBackfillResultSchema,
  TopicTranslationQueuedSchema,
} from "../../http-schemas";
import { adminOc, publicOc, sessionOc, userOc } from "../base";

export const classroomContract = {
  join: {
    info: publicOc
      .route({ method: "GET", path: "/join/{code}" })
      .input(z.object({ code: z.string() }))
      .output(JoinInfoSchema),
    join: publicOc.route({ method: "POST", path: "/join" }).input(JoinInputSchema).output(JoinResultSchema),
  },
  invites: {
    create: userOc
      .route({ method: "POST", path: "/activities/{id}/invites" })
      .input(z.object({ id: z.string() }))
      .output(ActivityInviteSchema),
    preview: publicOc
      .route({ method: "GET", path: "/invites/{token}" })
      .input(z.object({ token: z.string() }))
      .output(InviteInfoSchema),
    join: publicOc
      .route({ method: "POST", path: "/invites/{token}/join" })
      .input(InviteJoinInputSchema.extend({ token: z.string() }))
      .output(InviteJoinedSchema),
  },
  classroomInvites: {
    create: userOc
      .route({ method: "POST", path: "/classrooms/{id}/invites", successStatus: 201 })
      .input(
        z.discriminatedUnion("scope", [
          ClassroomInviteCreateSchema.options[0].extend({ id: z.string() }),
          ClassroomInviteCreateSchema.options[1].extend({ id: z.string() }),
          ClassroomInviteCreateSchema.options[2].extend({ id: z.string() }),
        ]),
      )
      .output(ClassroomInviteCreatedSchema),
    list: userOc
      .route({ method: "GET", path: "/classrooms/{id}/invites" })
      .input(ClassroomPageQuerySchema.extend({ id: z.string() }))
      .output(ClassroomInviteMetadataPageSchema),
    revoke: userOc
      .route({ method: "DELETE", path: "/classrooms/{id}/invites/{inviteId}", successStatus: 204 })
      .input(z.object({ id: z.string(), inviteId: z.string() }))
      .output(z.void()),
    preview: publicOc
      .route({ method: "GET", path: "/classroom-invites/{token}" })
      .input(z.object({ token: z.string() }))
      .output(ClassroomInvitePreviewSchema),
    join: publicOc
      .route({ method: "POST", path: "/classroom-invites/{token}/join" })
      .input(InviteJoinInputSchema.extend({ token: z.string() }))
      .output(ClassroomInviteRedeemedSchema),
  },
  classrooms: {
    list: userOc.route({ method: "GET", path: "/classrooms" }).output(z.array(ClassroomSummarySchema)),
    create: userOc
      .route({ method: "POST", path: "/classrooms", successStatus: 201 })
      .input(ClassroomCreateInputSchema)
      .output(ClassroomCreatedSchema),
    topics: userOc
      .route({ method: "GET", path: "/classrooms/{id}/topics" })
      .input(z.object({ id: z.string() }))
      .output(z.array(TopicSchema)),
    createTopic: userOc
      .route({ method: "POST", path: "/classrooms/{id}/topics", outputStructure: "detailed" })
      .input(TopicCreateInputSchema.extend({ id: z.string() }))
      .output(
        z.union([
          z.object({ status: z.literal(201), body: TopicSchema }),
          z.object({ status: z.literal(200), body: TopicSchema }),
        ]),
      ),
    deleteTopic: userOc
      .route({ method: "DELETE", path: "/classrooms/{id}/topics/{topicId}", successStatus: 204 })
      .input(z.object({ id: z.string(), topicId: z.string() }))
      .output(z.void()),
    startActivity: userOc
      .route({ method: "POST", path: "/classrooms/{id}/activities", outputStructure: "detailed" })
      .input(ActivityStartInputSchema.extend({ id: z.string() }))
      .output(
        z.union([
          z.object({ status: z.literal(200), body: ActivityStartedSchema }),
          z.object({ status: z.literal(201), body: ActivityStartedSchema }),
        ]),
      ),
  },
  topics: {
    list: userOc.route({ method: "GET", path: "/topics" }).output(z.array(TopicSchema)),
    copy: userOc
      .route({ method: "POST", path: "/topics/{id}/copy", outputStructure: "detailed" })
      .input(TopicCopyInputSchema.extend({ id: z.string() }))
      .output(
        z.union([
          z.object({ status: z.literal(201), body: TopicSchema }),
          z.object({ status: z.literal(200), body: TopicSchema }),
        ]),
      ),
    create: userOc
      .route({ method: "POST", path: "/topics", outputStructure: "detailed" })
      .input(TopicCreateInputSchema)
      .output(
        z.union([
          z.object({ status: z.literal(201), body: TopicSchema }),
          z.object({ status: z.literal(200), body: TopicSchema }),
        ]),
      ),
    generate: userOc
      .route({ method: "POST", path: "/topics/generate" })
      .input(GenerateTopicsInputSchema)
      .output(z.array(TopicDraftSchema)),
  },
  community: {
    members: userOc
      .route({ method: "GET", path: "/classrooms/{id}/members" })
      .input(ClassroomPageQuerySchema.extend({ id: z.string() }))
      .output(MembersPageSchema),
    removeMember: userOc
      .route({ method: "DELETE", path: "/classrooms/{id}/members/{userId}", successStatus: 204 })
      .input(z.object({ id: z.string(), userId: z.string() }))
      .output(z.void()),
    activities: userOc
      .route({ method: "GET", path: "/classrooms/{id}/activities" })
      .input(ClassroomPageQuerySchema.extend({ id: z.string() }))
      .output(ListedActivityPageSchema),
    announcements: {
      list: userOc
        .route({ method: "GET", path: "/classrooms/{id}/announcements" })
        .input(ClassroomPageQuerySchema.extend({ id: z.string() }))
        .output(ContentPageSchema),
      create: userOc
        .route({ method: "POST", path: "/classrooms/{id}/announcements", successStatus: 201 })
        .input(ClassroomContentInputSchema.extend({ id: z.string(), requestKey: z.string().optional() }))
        .output(ContentItemSchema),
      remove: userOc
        .route({ method: "DELETE", path: "/classrooms/{id}/announcements/{itemId}", successStatus: 204 })
        .input(z.object({ id: z.string(), itemId: z.string() }))
        .output(z.void()),
    },
    posts: {
      list: userOc
        .route({ method: "GET", path: "/classrooms/{id}/posts" })
        .input(ClassroomPageQuerySchema.extend({ id: z.string() }))
        .output(ContentPageSchema),
      create: userOc
        .route({ method: "POST", path: "/classrooms/{id}/posts", successStatus: 201 })
        .input(ClassroomContentInputSchema.extend({ id: z.string(), requestKey: z.string().optional() }))
        .output(ContentItemSchema),
      remove: userOc
        .route({ method: "DELETE", path: "/classrooms/{id}/posts/{postId}", successStatus: 204 })
        .input(z.object({ id: z.string(), postId: z.string() }))
        .output(z.void()),
      replies: {
        list: userOc
          .route({ method: "GET", path: "/classrooms/{id}/posts/{postId}/replies" })
          .input(ClassroomPageQuerySchema.extend({ id: z.string(), postId: z.string() }))
          .output(ContentPageSchema),
        create: userOc
          .route({ method: "POST", path: "/classrooms/{id}/posts/{postId}/replies", successStatus: 201 })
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
    list: userOc
      .route({ method: "GET", path: "/classrooms/{id}/calendar-events" })
      .input(CalendarEventPageQuerySchema.and(z.object({ id: z.string() })))
      .output(CalendarEventPageSchema),
    create: userOc
      .route({ method: "POST", path: "/classrooms/{id}/calendar-events", successStatus: 201 })
      .input(CalendarEventCreateInputSchema.and(z.object({ id: z.string() })))
      .output(CalendarEventSchema),
    update: userOc
      .route({ method: "PATCH", path: "/classrooms/{id}/calendar-events/{eventId}" })
      .input(CalendarEventUpdateInputSchema.and(z.object({ id: z.string(), eventId: z.string() })))
      .output(CalendarEventSchema),
    remove: userOc
      .route({ method: "DELETE", path: "/classrooms/{id}/calendar-events/{eventId}", successStatus: 204 })
      .input(z.object({ id: z.string(), eventId: z.string() }))
      .output(z.void()),
  },
  activity: {
    info: sessionOc
      .route({ method: "GET", path: "/activities/{id}" })
      .input(z.object({ id: z.string(), participantId: z.string().optional() }))
      .output(ActivityInfoSchema),
    live: userOc
      .route({ method: "GET", path: "/activities/{id}/live" })
      .input(z.object({ id: z.string() }))
      .output(ActivityLiveSchema),
    slots: userOc
      .route({ method: "GET", path: "/activities/{id}/slots" })
      .input(z.object({ id: z.string() }))
      .output(ActivitySlotsSchema),
    createSlots: userOc
      .route({ method: "POST", path: "/activities/{id}/slots", successStatus: 201 })
      .input(ActivitySlotCreateInputSchema.extend({ id: z.string() }))
      .output(ActivitySlotsSchema),
    finish: userOc
      .route({ method: "POST", path: "/activities/{id}/finish", outputStructure: "detailed" })
      .input(z.object({ id: z.string() }))
      .output(
        z.object({
          status: z.literal(202),
          body: z.object({ status: z.string() }),
        }),
      ),
    setEngagementVisibility: userOc
      .route({ method: "PUT", path: "/activities/{id}/engagement-visibility" })
      .input(EngagementVisibilitySchema.extend({ id: z.string() }))
      .output(EngagementVisibilitySchema),
    report: sessionOc
      .route({ method: "GET", path: "/activities/{id}/report" })
      .input(z.object({ id: z.string() }))
      .output(ReportStatusResponseSchema),
  },
  reports: {
    mine: userOc
      .route({ method: "GET", path: "/me/reports" })
      .input(ClassroomPageQuerySchema)
      .output(StudentReportListPageSchema),
  },
  admin: {
    topics: {
      list: adminOc.route({ method: "GET", path: "/admin/topics" }).output(z.array(AdminSystemTopicSchema)),
      create: adminOc
        .route({ method: "POST", path: "/admin/topics", successStatus: 201 })
        .input(AdminSystemTopicInputSchema)
        .output(AdminSystemTopicSchema),
      update: adminOc
        .route({ method: "PATCH", path: "/admin/topics/{id}" })
        .input(AdminSystemTopicInputSchema.extend({ id: z.string() }))
        .output(AdminSystemTopicSchema),
      remove: adminOc
        .route({ method: "DELETE", path: "/admin/topics/{id}", successStatus: 204 })
        .input(z.object({ id: z.string() }))
        .output(z.void()),
      retry: adminOc
        .route({ method: "POST", path: "/admin/topics/{id}/retry", successStatus: 202 })
        .input(z.object({ id: z.string() }))
        .output(TopicTranslationQueuedSchema),
      backfill: adminOc
        .route({ method: "POST", path: "/admin/topics/backfill", successStatus: 202 })
        .input(
          z
            .object({
              after: z.string().min(1).max(200).optional(),
              retryFailed: z.enum(["true", "false"]).optional(),
            })
            .optional(),
        )
        .output(TopicTranslationBackfillResultSchema),
      setSourceLanguage: adminOc
        .route({ method: "POST", path: "/admin/topics/{id}/source-language", successStatus: 202 })
        .input(TopicSourceLanguageInputSchema.extend({ id: z.string() }))
        .output(TopicTranslationQueuedSchema),
    },
  },
} as const;

export type ClassroomContract = typeof classroomContract;
