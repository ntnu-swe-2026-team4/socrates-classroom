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
  ActivitySelfMuteSchema,
  ClassroomBanCreateInputSchema,
  ClassroomBanSchema,
  ClassroomMuteCreateInputSchema,
  ClassroomMuteHistoryQuerySchema,
  ClassroomMuteSchema,
  ClassroomMuteTargetsSchema,
} from "../../index";
import {
  CalendarEventPageSchema,
  ClassroomBanPageSchema,
  ClassroomInviteCreatedSchema,
  ClassroomInviteMetadataPageSchema,
  ClassroomInvitePreviewSchema,
  ClassroomInviteRedeemedSchema,
  ClassroomMutePageSchema,
  ContentItemSchema,
  ContentPageSchema,
  ListedActivityPageSchema,
  MembersPageSchema,
  ReportModerationSchema,
  StudentReportListPageSchema,
  TopicSourceLanguageInputSchema,
  TopicTranslationBackfillResultSchema,
  TopicTranslationQueuedSchema,
} from "../../http-schemas";
import { adminOc, publicOc, sessionOc, userOc } from "../base";

export const classroomContract = {
  join: {
    info: publicOc
      .route({
        method: "GET",
        path: "/join/{code}",
        summary: "Join preview for a classroom code",
        tags: ["join"],
        successDescription: "Classroom and current topic",
      })
      .input(z.object({ code: z.string() }))
      .output(JoinInfoSchema),
    join: publicOc
      .route({
        method: "POST",
        path: "/join",
        summary: "Join the current activity (member, guest, or classroom-only)",
        tags: ["join"],
        successDescription: "Joined now or idempotently re-joined",
      })
      .input(JoinInputSchema)
      .output(JoinResultSchema),
  },
  invites: {
    create: userOc
      .route({
        method: "POST",
        path: "/activities/{id}/invites",
        summary: "Get or create the activity invite link (classroom owner)",
        tags: ["join"],
        successDescription: "Active invite",
      })
      .input(z.object({ id: z.string() }))
      .output(ActivityInviteSchema),
    preview: publicOc
      .route({
        method: "GET",
        path: "/invites/{token}",
        summary: "Activity invite preview",
        tags: ["join"],
        successDescription: "Invite, activity, and topic",
      })
      .input(z.object({ token: z.string() }))
      .output(InviteInfoSchema),
    join: publicOc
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
    create: userOc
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
    list: userOc
      .route({
        method: "GET",
        path: "/classrooms/{id}/invites",
        summary: "List classroom invites (paginated)",
        tags: ["classroom-invites"],
        successDescription: "Invite page",
      })
      .input(ClassroomPageQuerySchema.extend({ id: z.string() }))
      .output(ClassroomInviteMetadataPageSchema),
    revoke: userOc
      .route({
        method: "DELETE",
        path: "/classrooms/{id}/invites/{inviteId}",
        successStatus: 204,
        summary: "Revoke an invite",
        tags: ["classroom-invites"],
      })
      .input(z.object({ id: z.string(), inviteId: z.string() }))
      .output(z.void()),
    preview: publicOc
      .route({
        method: "GET",
        path: "/classroom-invites/{token}",
        summary: "Classroom invite preview",
        tags: ["classroom-invites"],
        successDescription: "Invite preview",
      })
      .input(z.object({ token: z.string() }))
      .output(ClassroomInvitePreviewSchema),
    join: publicOc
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
    list: userOc
      .route({
        method: "GET",
        path: "/classrooms",
        summary: "Classrooms where the user teaches or studies",
        tags: ["classroom"],
      })
      .output(z.array(ClassroomSummarySchema)),
    create: userOc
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
    topics: userOc
      .route({
        method: "GET",
        path: "/classrooms/{id}/topics",
        summary: "Topics visible in the classroom",
        tags: ["classroom"],
      })
      .input(z.object({ id: z.string() }))
      .output(z.array(TopicSchema)),
    createTopic: userOc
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
    deleteTopic: userOc
      .route({
        method: "DELETE",
        path: "/classrooms/{id}/topics/{topicId}",
        successStatus: 204,
        summary: "Delete a classroom topic",
        tags: ["classroom"],
      })
      .input(z.object({ id: z.string(), topicId: z.string() }))
      .output(z.void()),
    startActivity: userOc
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
    list: userOc
      .route({ method: "GET", path: "/topics", summary: "System and personal topics", tags: ["topic"] })
      .output(z.array(TopicSchema)),
    copy: userOc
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
    create: userOc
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
    generate: userOc
      .route({
        method: "POST",
        path: "/topics/generate",
        summary: "Generate debate topic drafts with the LLM",
        tags: ["topic"],
      })
      .input(GenerateTopicsInputSchema)
      .output(z.array(TopicDraftSchema)),
  },
  community: {
    members: userOc
      .route({
        method: "GET",
        path: "/classrooms/{id}/members",
        summary: "Classroom roster (paginated)",
        tags: ["community"],
        successDescription: "Roster page",
      })
      .input(ClassroomPageQuerySchema.extend({ id: z.string() }))
      .output(MembersPageSchema),
    removeMember: userOc
      .route({
        method: "DELETE",
        path: "/classrooms/{id}/members/{userId}",
        successStatus: 204,
        summary: "Remove a member (self-removal or teacher)",
        tags: ["community"],
      })
      .input(z.object({ id: z.string(), userId: z.string() }))
      .output(z.void()),
    activities: userOc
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
      list: userOc
        .route({
          method: "GET",
          path: "/classrooms/{id}/announcements",
          summary: "Announcements (paginated)",
          tags: ["community"],
          successDescription: "Announcement page",
        })
        .input(ClassroomPageQuerySchema.extend({ id: z.string() }))
        .output(ContentPageSchema),
      create: userOc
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
      remove: userOc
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
      list: userOc
        .route({
          method: "GET",
          path: "/classrooms/{id}/posts",
          summary: "Discussion posts (paginated)",
          tags: ["community"],
          successDescription: "Post page",
        })
        .input(ClassroomPageQuerySchema.extend({ id: z.string() }))
        .output(ContentPageSchema),
      create: userOc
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
      remove: userOc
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
        list: userOc
          .route({
            method: "GET",
            path: "/classrooms/{id}/posts/{postId}/replies",
            summary: "Replies to a post (paginated)",
            tags: ["community"],
            successDescription: "Reply page",
          })
          .input(ClassroomPageQuerySchema.extend({ id: z.string(), postId: z.string() }))
          .output(ContentPageSchema),
        create: userOc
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
    list: userOc
      .route({
        method: "GET",
        path: "/classrooms/{id}/calendar-events",
        summary: "Calendar events in a time range (paginated)",
        tags: ["calendar"],
        successDescription: "Calendar event page",
      })
      .input(CalendarEventPageQuerySchema.and(z.object({ id: z.string() })))
      .output(CalendarEventPageSchema),
    create: userOc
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
    update: userOc
      .route({
        method: "PATCH",
        path: "/classrooms/{id}/calendar-events/{eventId}",
        summary: "Update a scheduled class event",
        tags: ["calendar"],
        successDescription: "Event updated",
      })
      .input(CalendarEventUpdateInputSchema.and(z.object({ id: z.string(), eventId: z.string() })))
      .output(CalendarEventSchema),
    remove: userOc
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
    info: sessionOc
      .route({
        method: "GET",
        path: "/activities/{id}",
        summary: "Activity info (auto-joins logged-in members while active)",
        tags: ["activity"],
        successDescription: "Activity info with lifecycle status",
      })
      .input(z.object({ id: z.string(), participantId: z.string().optional() }))
      .output(ActivityInfoSchema),
    live: userOc
      .route({
        method: "GET",
        path: "/activities/{id}/live",
        summary: "Live engagement snapshot (live mode, classroom owner)",
        tags: ["activity"],
        successDescription: "Live snapshot",
      })
      .input(z.object({ id: z.string() }))
      .output(ActivityLiveSchema),
    slots: userOc
      .route({
        method: "GET",
        path: "/activities/{id}/slots",
        summary: "Test-mode slots (classroom owner)",
        tags: ["activity"],
        successDescription: "Slots with per-slot stats",
      })
      .input(z.object({ id: z.string() }))
      .output(ActivitySlotsSchema),
    createSlots: userOc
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
    finish: userOc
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
    setEngagementVisibility: userOc
      .route({
        method: "PUT",
        path: "/activities/{id}/engagement-visibility",
        summary: "Toggle engagement disclosure visibility (classroom owner)",
        tags: ["activity"],
        successDescription: "Updated visibility",
      })
      .input(EngagementVisibilitySchema.extend({ id: z.string() }))
      .output(EngagementVisibilitySchema),
    report: sessionOc
      .route({
        method: "GET",
        path: "/activities/{id}/report",
        summary: "Report status: 5-state discriminated union (async generation)",
        tags: ["report"],
        successDescription: "pending | generating | failed | ready | partial",
      })
      .input(z.object({ id: z.string() }))
      .output(ReportStatusResponseSchema),
    moderation: userOc
      .route({
        method: "GET",
        path: "/activities/{id}/participants/{participantId}/moderation",
        summary: "List one participant's restrictions overlapping a finished live activity (classroom owner)",
        tags: ["report"],
        successDescription: "Mute and ban pages, or why this participant has no history to display",
      })
      .input(
        z.object({
          id: z.string().min(1),
          participantId: z.string().min(1),
          beforeBan: z.string().min(1).optional(),
          beforeMute: z.string().min(1).optional(),
        }),
      )
      .output(ReportModerationSchema),
    selfMute: userOc
      .route({
        method: "GET",
        path: "/activities/{id}/self-mute",
        summary: "Read the signed-in account's current interaction restriction in this classroom",
        tags: ["classroom-mutes"],
        successDescription: "Current ban or mute expiration",
      })
      .input(z.object({ id: z.string() }))
      .output(ActivitySelfMuteSchema),
  },
  bans: {
    list: userOc
      .route({
        method: "GET",
        path: "/classrooms/{id}/bans",
        summary: "List classroom ban history (classroom owner or admin)",
        tags: ["classroom-bans"],
        successDescription: "Classroom bans, newest first",
      })
      .input(ClassroomMuteHistoryQuerySchema.extend({ id: z.string() }))
      .output(ClassroomBanPageSchema),
    create: userOc
      .route({
        method: "POST",
        path: "/classrooms/{id}/bans",
        successStatus: 201,
        summary: "Block new interactions in one classroom (classroom owner or admin)",
        tags: ["classroom-bans"],
        successDescription: "Classroom ban created",
      })
      .input(ClassroomBanCreateInputSchema.extend({ id: z.string() }))
      .output(ClassroomBanSchema),
    revoke: userOc
      .route({
        method: "POST",
        path: "/classrooms/{id}/bans/{banId}/revoke",
        summary: "Lift a classroom ban (classroom owner or admin)",
        tags: ["classroom-bans"],
        successDescription: "Revoked classroom ban",
      })
      .input(z.object({ id: z.string(), banId: z.string() }))
      .output(ClassroomBanSchema),
  },
  mutes: {
    list: userOc
      .route({
        method: "GET",
        path: "/classrooms/{id}/mutes",
        summary: "List historical and active classroom mutes (classroom owner or admin)",
        tags: ["classroom-mutes"],
        successDescription: "Classroom mute history",
      })
      .input(ClassroomMuteHistoryQuerySchema.extend({ id: z.string() }))
      .output(ClassroomMutePageSchema),
    targets: userOc
      .route({
        method: "GET",
        path: "/classrooms/{id}/mute-targets",
        summary: "List mute targets and their current restrictions (classroom owner or admin)",
        tags: ["classroom-mutes"],
        successDescription: "Classroom mute targets",
      })
      .input(z.object({ id: z.string() }))
      .output(ClassroomMuteTargetsSchema),
    create: userOc
      .route({
        method: "POST",
        path: "/classrooms/{id}/mutes",
        successStatus: 201,
        summary: "Temporarily mute an account in one classroom (classroom owner or admin)",
        tags: ["classroom-mutes"],
        successDescription: "Classroom mute created",
      })
      .input(ClassroomMuteCreateInputSchema.extend({ id: z.string() }))
      .output(ClassroomMuteSchema),
    revoke: userOc
      .route({
        method: "POST",
        path: "/classrooms/{id}/mutes/{muteId}/revoke",
        summary: "Lift a classroom mute (classroom owner or admin)",
        tags: ["classroom-mutes"],
        successDescription: "Current classroom mute record",
      })
      .input(z.object({ id: z.string(), muteId: z.string() }))
      .output(ClassroomMuteSchema),
  },
  reports: {
    mine: userOc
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
      list: adminOc
        .route({ method: "GET", path: "/admin/topics", summary: "List system topics", tags: ["admin"] })
        .output(z.array(AdminSystemTopicSchema)),
      create: adminOc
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
      update: adminOc
        .route({
          method: "PATCH",
          path: "/admin/topics/{id}",
          summary: "Update a system topic",
          tags: ["admin"],
          successDescription: "System topic updated",
        })
        .input(AdminSystemTopicInputSchema.extend({ id: z.string() }))
        .output(AdminSystemTopicSchema),
      remove: adminOc
        .route({
          method: "DELETE",
          path: "/admin/topics/{id}",
          successStatus: 204,
          summary: "Soft delete a system topic",
          tags: ["admin"],
        })
        .input(z.object({ id: z.string() }))
        .output(z.void()),
      retry: adminOc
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
      backfill: adminOc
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
      setSourceLanguage: adminOc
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
