import { implement, type Router } from "@orpc/server";
import { classroomContract, metaContract, type RestContext } from "@socrates/contract/orpc";
import type { ClassroomPorts } from "./ports";
import { registerActivity } from "./activity";
import { registerClassrooms } from "./classrooms";
import { registerTopics } from "./topics";
import { registerCommunityContent } from "./community-content";
import { registerCommunity } from "./community";
import { registerClassroomCalendar } from "./classroom-calendar";
import { registerInvites } from "./invites";
import { registerClassroomInvites } from "./classroom-invites";
import { registerJoin } from "./join";
import { registerAdminTopics } from "./admin-topics";

/**
 * Transport-agnostic classroom handlers. Each register function returns the
 * implemented procedures it attached handlers to; the composition root
 * assembles them into the router the OpenAPIHandler serves.
 */
export function classroomRouter(ports: ClassroomPorts, context: RestContext) {
  const metaImplementer = implement(metaContract).$context<RestContext>();
  const metaRouter = metaImplementer.router({
    config: {
      get: metaImplementer.config.get.handler(async () => {
        const { reportAxesPolicyOf } = await import("../services/settings");
        return { reportAxes: await reportAxesPolicyOf(ports.db) };
      }),
    },
  });
  const implementer = implement(classroomContract).$context<RestContext>();
  const activity = registerActivity(implementer, ports, context);
  const classrooms = registerClassrooms(implementer, ports, context);
  const topics = registerTopics(implementer, ports, context);
  const content = registerCommunityContent(implementer, ports, context);
  const community = registerCommunity(implementer, ports, context);
  const calendar = registerClassroomCalendar(implementer, ports, context);
  const invites = registerInvites(implementer, ports, context);
  const classroomInvites = registerClassroomInvites(implementer, ports, context);
  const join = registerJoin(implementer, ports, context);
  const adminTopics = registerAdminTopics(implementer, ports, context);

  return implementer.router({
    config: metaRouter.config,
    join,
    invites,
    classroomInvites,
    classrooms,
    topics,
    community: {
      members: community.members,
      removeMember: community.removeMember,
      activities: community.activities,
      events: community.events,
      announcements: content.announcements,
      posts: {
        list: content.posts.list,
        create: content.posts.create,
        remove: content.posts.remove,
        replies: content.posts.replies,
      },
    },
    calendar,
    activity: {
      info: activity.info,
      live: activity.live,
      slots: activity.slots,
      createSlots: activity.createSlots,
      finish: activity.finish,
      setEngagementVisibility: activity.setEngagementVisibility,
      report: activity.report,
    },
    reports: {
      mine: activity.mine,
    },
    admin: {
      topics: adminTopics,
    },
  });
}

export type ClassroomRouter = Router<typeof classroomContract, RestContext>;
