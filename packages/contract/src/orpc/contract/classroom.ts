import { z } from "zod";
import {
  ActivityIdleTimeoutMinutesSchema,
  ActivityInfoSchema,
  ActivityInviteSchema,
  ActivityLiveSchema,
  ActivitySlotCreateInputSchema,
  ActivitySlotsSchema,
  ActivityStartInputSchema,
  ActivityStartedSchema,
  AdminSystemTopicInputSchema,
  AdminSystemTopicSchema,
  BackgroundTaskRetryInputSchema,
  BackgroundTaskSchema,
  CalendarEventCreateInputSchema,
  CalendarEventPageQuerySchema,
  CalendarEventSchema,
  CalendarEventUpdateInputSchema,
  ClassroomContentInputSchema,
  ClassroomCreateInputSchema,
  ClassroomCreatedSchema,
  ClassroomInviteCreateSchema,
  ClassroomJoinCodeSchema,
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
  ReportRetryResultSchema,
  SoloReportStateSchema,
  TopicBatchCopyInputSchema,
  TopicBatchCopyResultSchema,
  TopicCopyInputSchema,
  TopicCreateInputSchema,
  TopicListQuerySchema,
  TopicGenerationBackgroundTaskSchema,
  TopicSchema,
  TopicUpdateInputSchema,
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
import { adminOc, noLimit, perIp, perUser, publicOc, sessionOc, userOc } from "../base";

const REPORT_RETRY_DESCRIPTION =
  "Returns started for a new run, generating for an active run, or the unchanged stored status (ready or partial). GET the report to see which sections are available to the viewer.";

export const classroomContract = {
  soloReport: {
    get: userOc(noLimit("read-only"))
      .route({
        method: "GET",
        path: "/solo/threads/{id}/report",
        summary: "State of the personal report for one of the caller's solo threads",
        tags: ["report"],
        successDescription: "Report state",
      })
      .input(z.object({ id: z.string() }))
      .output(SoloReportStateSchema),
    create: userOc(perUser("solo-report", 6))
      .route({
        method: "POST",
        path: "/solo/threads/{id}/report",
        summary: "Generate the personal report of an ended solo thread, or retry a failed one",
        tags: ["report"],
        successDescription: "Report state",
      })
      .input(z.object({ id: z.string() }))
      .output(SoloReportStateSchema),
  },
  join: {
    info: publicOc(perIp("join-code", 60))
      .route({
        method: "GET",
        path: "/join/{code}",
        summary: "Join preview for an activity or classroom join code",
        tags: ["join"],
        successDescription:
          "Activity-scoped target for a live activity code, or classroom scope with active live activities, the last finished live activity, or an empty list before the first one",
      })
      .input(z.object({ code: z.string() }))
      .output(JoinInfoSchema),
    join: publicOc(perIp("join", 30))
      .route({
        method: "POST",
        path: "/join",
        summary: "Join a live activity by activity code or a classroom by classroom code",
        tags: ["join"],
        successDescription: "Joined now or idempotently re-joined",
      })
      .input(JoinInputSchema)
      .output(JoinResultSchema),
  },
  invites: {
    create: userOc(noLimit("own invite upsert"))
      .route({
        method: "POST",
        path: "/activities/{id}/invites",
        summary: "Get or create the activity invite link (classroom owner)",
        tags: ["join"],
        successDescription: "Active invite",
      })
      .input(z.object({ id: z.string() }))
      .output(ActivityInviteSchema),
    preview: publicOc(perIp("invite-preview", 60))
      .route({
        method: "GET",
        path: "/invites/{token}",
        summary: "Activity invite preview",
        tags: ["join"],
        successDescription: "Invite, activity, and topic",
      })
      .input(z.object({ token: z.string() }))
      .output(InviteInfoSchema),
    join: publicOc(perIp("invite-join", 30))
      .route({
        method: "POST",
        path: "/invites/{token}/join",
        summary: "Join the activity via an invite link",
        tags: ["join"],
        successDescription: "Participant session started",
      })
      .input(InviteJoinInputSchema.extend({ token: z.string() }))
      .output(InviteJoinedSchema),
  },
  classroomInvites: {
    create: userOc(noLimit("own invite upsert"))
      .route({
        method: "POST",
        path: "/classrooms/{id}/invites",
        successStatus: 201,
        summary: "Create a classroom or activity invite (classroom owner)",
        tags: ["classroom-invites"],
        successDescription: "Invite created",
      })
      .input(
        z.discriminatedUnion("scope", [
          ClassroomInviteCreateSchema.options[0].extend({ id: z.string() }),
          ClassroomInviteCreateSchema.options[1].extend({ id: z.string() }),
          ClassroomInviteCreateSchema.options[2].extend({ id: z.string() }),
        ]),
      )
      .output(ClassroomInviteCreatedSchema),
    list: userOc(noLimit("read-only"))
      .route({
        method: "GET",
        path: "/classrooms/{id}/invites",
        summary: "List classroom invites (paginated)",
        tags: ["classroom-invites"],
        successDescription: "Invite page",
      })
      .input(ClassroomPageQuerySchema.extend({ id: z.string() }))
      .output(ClassroomInviteMetadataPageSchema),
    revoke: userOc(noLimit("own invite revoke"))
      .route({
        method: "DELETE",
        path: "/classrooms/{id}/invites/{inviteId}",
        successStatus: 204,
        summary: "Revoke an invite",
        tags: ["classroom-invites"],
      })
      .input(z.object({ id: z.string(), inviteId: z.string() }))
      .output(z.void()),
    preview: publicOc(perIp("invite-preview", 60))
      .route({
        method: "GET",
        path: "/classroom-invites/{token}",
        summary: "Classroom invite preview",
        tags: ["classroom-invites"],
        successDescription: "Invite preview",
      })
      .input(z.object({ token: z.string() }))
      .output(ClassroomInvitePreviewSchema),
    join: publicOc(perIp("invite-join", 30))
      .route({
        method: "POST",
        path: "/classroom-invites/{token}/join",
        summary: "Redeem a classroom invite (join classroom and/or activity)",
        tags: ["classroom-invites"],
        successDescription: "Redemption result",
      })
      .input(InviteJoinInputSchema.extend({ token: z.string() }))
      .output(ClassroomInviteRedeemedSchema),
  },
  classrooms: {
    list: userOc(noLimit("read-only"))
      .route({
        method: "GET",
        path: "/classrooms",
        summary: "Classrooms where the user teaches or studies",
        tags: ["classroom"],
      })
      .output(z.array(ClassroomSummarySchema)),
    create: userOc(noLimit("own classroom write"))
      .route({
        method: "POST",
        path: "/classrooms",
        successStatus: 201,
        summary: "Create a classroom (creator becomes its teacher)",
        tags: ["classroom"],
        successDescription: "Classroom created",
      })
      .input(ClassroomCreateInputSchema)
      .output(ClassroomCreatedSchema),
    resetJoinCode: userOc(noLimit("own classroom write"))
      .route({
        method: "POST",
        path: "/classrooms/{id}/join-code/reset",
        summary: "Reset the classroom invite code and enable it (classroom owner)",
        tags: ["classroom"],
        successDescription: "Fresh invite code",
      })
      .input(z.object({ id: z.string() }))
      .output(ClassroomJoinCodeSchema),
    setJoinCodeEnabled: userOc(noLimit("own classroom write"))
      .route({
        method: "PUT",
        path: "/classrooms/{id}/join-code",
        summary: "Enable or disable the classroom invite code (classroom owner)",
        tags: ["classroom"],
        successDescription: "Updated invite code state",
      })
      .input(z.object({ id: z.string(), enabled: z.boolean() }))
      .output(ClassroomJoinCodeSchema),
    topics: userOc(noLimit("read-only"))
      .route({
        method: "GET",
        path: "/classrooms/{id}/topics",
        summary: "Topics visible in the classroom",
        tags: ["classroom"],
      })
      .input(z.object({ id: z.string() }))
      .output(z.array(TopicSchema)),
    createTopic: userOc(noLimit("own topic write"))
      .route({
        method: "POST",
        path: "/classrooms/{id}/topics",
        outputStructure: "detailed",
        summary: "Create a topic in the classroom",
        tags: ["classroom"],
      })
      .input(TopicCreateInputSchema.extend({ id: z.string() }))
      .output(
        z.union([
          z.object({ status: z.literal(201).describe("Topic created"), body: TopicSchema }),
          z.object({ status: z.literal(200).describe("Existing identical topic"), body: TopicSchema }),
        ]),
      ),
    deleteTopic: userOc(noLimit("own topic write"))
      .route({
        method: "DELETE",
        path: "/classrooms/{id}/topics/{topicId}",
        successStatus: 204,
        summary: "Delete a classroom topic",
        tags: ["classroom"],
      })
      .input(z.object({ id: z.string(), topicId: z.string() }))
      .output(z.void()),
    startActivity: userOc(noLimit("teacher-gated single active run"))
      .route({
        method: "POST",
        path: "/classrooms/{id}/activities",
        outputStructure: "detailed",
        summary: "Start (or attach to a scheduled) activity",
        tags: ["classroom"],
      })
      .input(ActivityStartInputSchema.extend({ id: z.string() }))
      .output(
        z.union([
          z.object({
            status: z.literal(200).describe("Activity already running for the calendar event"),
            body: ActivityStartedSchema,
          }),
          z.object({ status: z.literal(201).describe("Activity started"), body: ActivityStartedSchema }),
        ]),
      ),
  },
  topics: {
    list: userOc(noLimit("read-only"))
      .route({
        method: "GET",
        path: "/topics",
        summary: "System and personal topics",
        tags: ["topic"],
        successDescription: "Visible topics, optionally filtered by scope",
      })
      .input(TopicListQuerySchema)
      .output(z.array(TopicSchema)),
    copyMany: userOc(noLimit("own topic write"))
      .route({
        method: "POST",
        path: "/topics/copy",
        summary: "Copy topics into a classroom",
        tags: ["topic"],
        successDescription: "Topics copied into the classroom",
      })
      .input(TopicBatchCopyInputSchema)
      .output(TopicBatchCopyResultSchema),
    copy: userOc(noLimit("own topic write"))
      .route({
        method: "POST",
        path: "/topics/{id}/copy",
        outputStructure: "detailed",
        summary: "Copy a topic into a classroom",
        tags: ["topic"],
      })
      .input(TopicCopyInputSchema.extend({ id: z.string() }))
      .output(
        z.union([
          z.object({ status: z.literal(201).describe("Topic created"), body: TopicSchema }),
          z.object({ status: z.literal(200).describe("Existing identical topic"), body: TopicSchema }),
        ]),
      ),
    create: userOc(noLimit("own topic write"))
      .route({
        method: "POST",
        path: "/topics",
        outputStructure: "detailed",
        summary: "Create a personal topic",
        tags: ["topic"],
      })
      .input(TopicCreateInputSchema)
      .output(
        z.union([
          z.object({ status: z.literal(201).describe("Topic created"), body: TopicSchema }),
          z.object({ status: z.literal(200).describe("Existing identical topic"), body: TopicSchema }),
        ]),
      ),
    update: userOc(noLimit("own topic write"))
      .route({
        method: "PATCH",
        path: "/topics/{id}",
        summary: "Edit a non-system topic",
        tags: ["topic"],
        successDescription: "Topic updated",
      })
      .input(TopicUpdateInputSchema.extend({ id: z.string().min(1) }))
      .output(TopicSchema),
    remove: userOc(noLimit("own topic write"))
      .route({
        method: "DELETE",
        path: "/topics/{id}",
        successStatus: 204,
        summary: "Delete a personal topic",
        tags: ["topic"],
      })
      .input(z.object({ id: z.string().min(1) }))
      .output(z.void()),
    generate: userOc(perIp("topics-generate", 10))
      .route({
        method: "POST",
        path: "/topics/generate",
        successStatus: 202,
        summary: "Start async AI topic draft generation",
        tags: ["topic"],
        successDescription: "Generation task accepted",
      })
      .input(GenerateTopicsInputSchema)
      .output(TopicGenerationBackgroundTaskSchema),
  },
  backgroundTasks: {
    list: userOc(noLimit("read-only"))
      .route({
        method: "GET",
        path: "/background-tasks",
        summary: "List report and AI generation background tasks",
        tags: ["topic"],
        successDescription: "Current background tasks",
      })
      .output(z.array(BackgroundTaskSchema)),
    retry: userOc(perIp("background-task-retry", 6))
      .route({
        method: "POST",
        path: "/background-tasks/retry",
        summary: "Retry a failed background task",
        tags: ["topic"],
        successDescription: "Retried task",
      })
      .input(BackgroundTaskRetryInputSchema)
      .output(BackgroundTaskSchema),
  },
  community: {
    members: userOc(noLimit("read-only"))
      .route({
        method: "GET",
        path: "/classrooms/{id}/members",
        summary: "Classroom roster (paginated)",
        tags: ["community"],
        successDescription: "Roster page",
      })
      .input(ClassroomPageQuerySchema.extend({ id: z.string() }))
      .output(MembersPageSchema),
    removeMember: userOc(noLimit("membership admin write"))
      .route({
        method: "DELETE",
        path: "/classrooms/{id}/members/{userId}",
        successStatus: 204,
        summary: "Remove a member (self-removal or teacher)",
        tags: ["community"],
      })
      .input(z.object({ id: z.string(), userId: z.string() }))
      .output(z.void()),
    activities: userOc(noLimit("read-only"))
      .route({
        method: "GET",
        path: "/classrooms/{id}/activities",
        summary: "Classroom activity history (paginated)",
        tags: ["community"],
        successDescription: "Activity page",
      })
      .input(ClassroomPageQuerySchema.extend({ id: z.string() }))
      .output(ListedActivityPageSchema),
    announcements: {
      list: userOc(noLimit("read-only"))
        .route({
          method: "GET",
          path: "/classrooms/{id}/announcements",
          summary: "Announcements (paginated)",
          tags: ["community"],
          successDescription: "Announcement page",
        })
        .input(ClassroomPageQuerySchema.extend({ id: z.string() }))
        .output(ContentPageSchema),
      create: userOc(noLimit("own community write"))
        .route({
          method: "POST",
          path: "/classrooms/{id}/announcements",
          successStatus: 201,
          summary: "Post an announcement",
          tags: ["community"],
          successDescription: "Announcement created",
        })
        .input(ClassroomContentInputSchema.extend({ id: z.string(), requestKey: z.string().optional() }))
        .output(ContentItemSchema),
      remove: userOc(noLimit("own community write"))
        .route({
          method: "DELETE",
          path: "/classrooms/{id}/announcements/{itemId}",
          successStatus: 204,
          summary: "Delete an announcement",
          tags: ["community"],
        })
        .input(z.object({ id: z.string(), itemId: z.string() }))
        .output(z.void()),
    },
    posts: {
      list: userOc(noLimit("read-only"))
        .route({
          method: "GET",
          path: "/classrooms/{id}/posts",
          summary: "Discussion posts (paginated)",
          tags: ["community"],
          successDescription: "Post page",
        })
        .input(ClassroomPageQuerySchema.extend({ id: z.string() }))
        .output(ContentPageSchema),
      create: userOc(noLimit("own community write"))
        .route({
          method: "POST",
          path: "/classrooms/{id}/posts",
          successStatus: 201,
          summary: "Create a discussion post",
          tags: ["community"],
          successDescription: "Post created",
        })
        .input(ClassroomContentInputSchema.extend({ id: z.string(), requestKey: z.string().optional() }))
        .output(ContentItemSchema),
      remove: userOc(noLimit("own community write"))
        .route({
          method: "DELETE",
          path: "/classrooms/{id}/posts/{postId}",
          successStatus: 204,
          summary: "Delete a discussion post",
          tags: ["community"],
        })
        .input(z.object({ id: z.string(), postId: z.string() }))
        .output(z.void()),
      replies: {
        list: userOc(noLimit("read-only"))
          .route({
            method: "GET",
            path: "/classrooms/{id}/posts/{postId}/replies",
            summary: "Replies to a post (paginated)",
            tags: ["community"],
            successDescription: "Reply page",
          })
          .input(ClassroomPageQuerySchema.extend({ id: z.string(), postId: z.string() }))
          .output(ContentPageSchema),
        create: userOc(noLimit("own community write"))
          .route({
            method: "POST",
            path: "/classrooms/{id}/posts/{postId}/replies",
            successStatus: 201,
            summary: "Reply to a post",
            tags: ["community"],
            successDescription: "Reply created",
          })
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
    list: userOc(noLimit("read-only"))
      .route({
        method: "GET",
        path: "/classrooms/{id}/calendar-events",
        summary: "Calendar events in a time range (paginated)",
        tags: ["calendar"],
        successDescription: "Calendar event page",
      })
      .input(CalendarEventPageQuerySchema.and(z.object({ id: z.string() })))
      .output(CalendarEventPageSchema),
    create: userOc(noLimit("own calendar write"))
      .route({
        method: "POST",
        path: "/classrooms/{id}/calendar-events",
        successStatus: 201,
        summary: "Create a scheduled class event",
        tags: ["calendar"],
        successDescription: "Event created",
      })
      .input(CalendarEventCreateInputSchema.and(z.object({ id: z.string() })))
      .output(CalendarEventSchema),
    update: userOc(noLimit("own calendar write"))
      .route({
        method: "PATCH",
        path: "/classrooms/{id}/calendar-events/{eventId}",
        summary: "Update a scheduled class event",
        tags: ["calendar"],
        successDescription: "Event updated",
      })
      .input(CalendarEventUpdateInputSchema.and(z.object({ id: z.string(), eventId: z.string() })))
      .output(CalendarEventSchema),
    remove: userOc(noLimit("own calendar write"))
      .route({
        method: "DELETE",
        path: "/classrooms/{id}/calendar-events/{eventId}",
        successStatus: 204,
        summary: "Delete a scheduled class event",
        tags: ["calendar"],
      })
      .input(z.object({ id: z.string(), eventId: z.string() }))
      .output(z.void()),
  },
  activity: {
    info: sessionOc(noLimit("session-scoped read"))
      .route({
        method: "GET",
        path: "/activities/{id}",
        summary: "Activity info (auto-joins logged-in members while active)",
        tags: ["activity"],
        successDescription: "Activity info with lifecycle status",
      })
      .input(z.object({ id: z.string(), participantId: z.string().optional() }))
      .output(ActivityInfoSchema),
    live: userOc(noLimit("read-only"))
      .route({
        method: "GET",
        path: "/activities/{id}/live",
        summary: "Live engagement snapshot (live mode, classroom owner)",
        tags: ["activity"],
        successDescription: "Live snapshot",
      })
      .input(z.object({ id: z.string() }))
      .output(ActivityLiveSchema),
    slots: userOc(noLimit("read-only"))
      .route({
        method: "GET",
        path: "/activities/{id}/slots",
        summary: "Test-mode slots (classroom owner)",
        tags: ["activity"],
        successDescription: "Slots with per-slot stats",
      })
      .input(z.object({ id: z.string() }))
      .output(ActivitySlotsSchema),
    createSlots: userOc(noLimit("teacher-gated slot write"))
      .route({
        method: "POST",
        path: "/activities/{id}/slots",
        successStatus: 201,
        summary: "Create additional test-mode slots (classroom owner)",
        tags: ["activity"],
        successDescription: "Slots created",
      })
      .input(ActivitySlotCreateInputSchema.extend({ id: z.string() }))
      .output(ActivitySlotsSchema),
    finish: userOc(perIp("activity-finish", 6))
      .route({
        method: "POST",
        path: "/activities/{id}/finish",
        outputStructure: "detailed",
        summary: "Finish the activity and start async report generation",
        tags: ["report"],
      })
      .input(z.object({ id: z.string() }))
      .output(
        z.object({
          status: z.literal(202).describe("Report generation accepted"),
          body: z.object({ status: z.string() }),
        }),
      ),
    setEngagementVisibility: userOc(noLimit("teacher-gated toggle"))
      .route({
        method: "PUT",
        path: "/activities/{id}/engagement-visibility",
        summary: "Toggle engagement disclosure visibility (classroom owner)",
        tags: ["activity"],
        successDescription: "Updated visibility",
      })
      .input(EngagementVisibilitySchema.extend({ id: z.string() }))
      .output(EngagementVisibilitySchema),
    setIdleTimeout: userOc(noLimit("teacher-gated setting write"))
      .route({
        method: "PUT",
        path: "/activities/{id}/idle-timeout",
        summary: "Update the student idle threshold of an active activity (classroom owner)",
        tags: ["activity"],
        successDescription: "Updated idle threshold",
      })
      .input(z.object({ id: z.string(), idleTimeoutMinutes: ActivityIdleTimeoutMinutesSchema }))
      .output(z.object({ idleTimeoutMinutes: ActivityIdleTimeoutMinutesSchema })),
    report: sessionOc(noLimit("session-scoped read"))
      .route({
        method: "GET",
        path: "/activities/{id}/report",
        summary: "Report status: 5-state discriminated union (async generation)",
        tags: ["report"],
        successDescription: "pending | generating | failed | ready | partial",
      })
      .input(z.object({ id: z.string() }))
      .output(ReportStatusResponseSchema),
    retry: userOc(perIp("report-retry", 6))
      .route({
        method: "POST",
        path: "/activities/{id}/report/retry",
        outputStructure: "detailed",
        summary: "Retry a missing, failed or unreadable report after an activity ends (classroom owner)",
        tags: ["report"],
        successDescription: REPORT_RETRY_DESCRIPTION,
      })
      .input(z.object({ id: z.string() }))
      .output(
        z.object({
          status: z.literal(202).describe(REPORT_RETRY_DESCRIPTION),
          body: ReportRetryResultSchema,
        }),
      ),
  },
  reports: {
    mine: userOc(noLimit("own report read"))
      .route({
        method: "GET",
        path: "/me/reports",
        summary: "Finished live activities with a published personal report (paginated)",
        tags: ["report"],
        successDescription: "Report list page",
      })
      .input(ClassroomPageQuerySchema)
      .output(StudentReportListPageSchema),
  },
  admin: {
    topics: {
      list: adminOc(noLimit("admin read-only"))
        .route({ method: "GET", path: "/admin/topics", summary: "List system topics", tags: ["admin"] })
        .output(z.array(AdminSystemTopicSchema)),
      create: adminOc(noLimit("admin-gated write"))
        .route({
          method: "POST",
          path: "/admin/topics",
          successStatus: 201,
          summary: "Create a system topic",
          tags: ["admin"],
          successDescription: "System topic created",
        })
        .input(AdminSystemTopicInputSchema)
        .output(AdminSystemTopicSchema),
      update: adminOc(noLimit("admin-gated write"))
        .route({
          method: "PATCH",
          path: "/admin/topics/{id}",
          summary: "Update a system topic",
          tags: ["admin"],
          successDescription: "System topic updated",
        })
        .input(AdminSystemTopicInputSchema.extend({ id: z.string() }))
        .output(AdminSystemTopicSchema),
      remove: adminOc(noLimit("admin-gated write"))
        .route({
          method: "DELETE",
          path: "/admin/topics/{id}",
          successStatus: 204,
          summary: "Soft delete a system topic",
          tags: ["admin"],
        })
        .input(z.object({ id: z.string() }))
        .output(z.void()),
      retry: adminOc(noLimit("admin-gated write"))
        .route({
          method: "POST",
          path: "/admin/topics/{id}/retry",
          successStatus: 202,
          summary: "Retry failed topic translations",
          tags: ["admin"],
          successDescription: "Translation jobs queued",
        })
        .input(z.object({ id: z.string() }))
        .output(TopicTranslationQueuedSchema),
      backfill: adminOc(noLimit("admin-gated write"))
        .route({
          method: "POST",
          path: "/admin/topics/backfill",
          successStatus: 202,
          summary: "Backfill topic translations (bounded page per call)",
          tags: ["admin"],
          successDescription: "Backfill page accepted",
        })
        .input(
          z
            .object({
              after: z.string().min(1).max(200).optional(),
              retryFailed: z.enum(["true", "false"]).optional(),
            })
            .optional(),
        )
        .output(TopicTranslationBackfillResultSchema),
      setSourceLanguage: adminOc(noLimit("admin-gated write"))
        .route({
          method: "POST",
          path: "/admin/topics/{id}/source-language",
          successStatus: 202,
          summary: "Set a topic's source language and queue translations",
          tags: ["admin"],
          successDescription: "Translation jobs queued",
        })
        .input(TopicSourceLanguageInputSchema.extend({ id: z.string() }))
        .output(TopicTranslationQueuedSchema),
    },
  },
} as const;

export type ClassroomContract = typeof classroomContract;
