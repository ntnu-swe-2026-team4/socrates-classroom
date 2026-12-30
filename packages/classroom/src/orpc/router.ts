import { implement } from "@orpc/server";
import { classroomContract, metaContract } from "@socrates/contract/orpc";
import { reportAxesPolicyOf } from "../services/settings";
import { registerActivity } from "./activity";
import { registerAdminTopics } from "./admin-topics";
import { registerBackgroundTasks } from "./background-tasks";
import { registerClassroomCalendar } from "./classroom-calendar";
import { registerClassroomInvites } from "./classroom-invites";
import { registerClassrooms } from "./classrooms";
import { registerCommunity } from "./community";
import { registerCommunityContent } from "./community-content";
import { registerInvites } from "./invites";
import { registerJoin } from "./join";
import type { ClassroomContext } from "./ports";
import { registerSoloReport } from "./solo-report";
import { registerTopics } from "./topics";

export function createClassroomRouter() {
  const metaImplementer = implement(metaContract).$context<ClassroomContext>();
  const metaRouter = metaImplementer.router({
    config: {
      get: metaImplementer.config.get.handler(async ({ context }) => ({
        reportAxes: await reportAxesPolicyOf(context.classroomPorts.db),
      })),
    },
  });

  const implementer = implement(classroomContract).$context<ClassroomContext>();
  const activity = registerActivity(implementer);
  const content = registerCommunityContent(implementer);
  const community = registerCommunity(implementer);

  return {
    config: metaRouter.config,
    ...implementer.router({
      soloReport: registerSoloReport(implementer),
      join: registerJoin(implementer),
      invites: registerInvites(implementer),
      classroomInvites: registerClassroomInvites(implementer),
      classrooms: registerClassrooms(implementer),
      topics: registerTopics(implementer),
      backgroundTasks: registerBackgroundTasks(implementer),
      community: {
        members: community.members,
        removeMember: community.removeMember,
        activities: community.activities,
        announcements: content.announcements,
        posts: content.posts,
      },
      calendar: registerClassroomCalendar(implementer),
      activity: {
        info: activity.info,
        live: activity.live,
        slots: activity.slots,
        createSlots: activity.createSlots,
        finish: activity.finish,
        retry: activity.retry,
        setEngagementVisibility: activity.setEngagementVisibility,
        setIdleTimeout: activity.setIdleTimeout,
        report: activity.report,
      },
      reports: {
        mine: activity.mine,
      },
      admin: {
        topics: registerAdminTopics(implementer),
      },
    }),
  };
}

export type ClassroomRouter = ReturnType<typeof createClassroomRouter>;
