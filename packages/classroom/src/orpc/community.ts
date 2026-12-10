import { fail } from "@socrates/lib";
import { ClassroomPageQuerySchema } from "@socrates/contract";
import { all, fetchPage, one, principalRequest, run, type Principal } from "@socrates/lib";
import type { RestContext } from "@socrates/contract/orpc";
import type { ActivityMode } from "@socrates/contract";
import { publishClassroom } from "../classroom-events";
import { classroomAccess } from "../services/members";
import type { ClassroomPorts } from "./ports";
import { requireUserOf, requireVerifiedOf } from "./ports";
import { z } from "zod";

interface RosterMember {
  id: string;
  name: string;
  joined_at: string;
}

interface ListedActivity {
  id: string;
  mode: ActivityMode;
  topic_title: string;
  created_at: string;
  finished_at: string | null;
}

async function disconnectMemberThreads(ports: ClassroomPorts, classroomId: string, userId: string): Promise<void> {
  try {
    const threads = await all<{ activity_id: string; id: string }>(
      ports.db,
      `SELECT p.activity_id, p.id FROM activity_participants p JOIN activities a ON a.id = p.activity_id
       WHERE a.classroom_id = $cid AND a.finished_at IS NULL AND p.user_id = $uid AND p.kind = 'member'`,
      { cid: classroomId, uid: userId },
    );
    const results = await Promise.allSettled(
      threads.map((thread) => ports.chat.getByName(`${thread.activity_id}:${thread.id}`).disconnectMember(userId)),
    );
    for (const result of results) {
      if (result.status === "rejected") console.warn("activity disconnect failed", result.reason);
    }
  } catch (error) {
    console.warn("activity disconnect lookup failed", error);
  }
}

/** Structural surface of the classroom implementer this module needs. */
interface CommunityImplementer {
  community: {
    members: { handler(h: (options: { input: unknown }) => unknown): unknown };
    removeMember: { handler(h: (options: { input: unknown }) => unknown): unknown };
    activities: { handler(h: (options: { input: unknown }) => unknown): unknown };
    events: { handler(h: (options: { input: unknown }) => unknown): unknown };
  };
}

export function registerCommunity<I extends CommunityImplementer>(
  implementer: I,
  ports: ClassroomPorts,
  context: RestContext,
) {
  const members = implementer.community.members.handler(async ({ input }) => {
    const { id, ...query } = ClassroomPageQuerySchema.extend({ id: z.string() }).parse(input);
    const { classroom } = await classroomAccess(ports.db, id, requireUserOf(context));
    const teacher = await one<{ id: string; name: string }>(ports.db, "SELECT id, name FROM users WHERE id = $id", {
      id: classroom.teacher_id,
    });
    if (!teacher) fail(404, "not_found");
    return fetchPage(
      (limit, at, after) =>
        all<RosterMember>(
          ports.db,
          `SELECT user_id AS id, name, joined_at FROM members
           WHERE classroom_id = $cid AND user_id <> $teacher AND ($at IS NULL OR (joined_at, user_id) > ($at, $after))
           ORDER BY joined_at, user_id LIMIT $limit`,
          { cid: classroom.id, teacher: teacher.id, at, after, limit },
        ),
      query,
      (row) => [row.joined_at, row.id],
      (row) => ({ id: row.id, name: row.name, joinedAt: row.joined_at }),
    ).then((page) => ({ teacher, ...page }));
  });

  const removeMember = implementer.community.removeMember.handler(async ({ input }) => {
    const user = requireUserOf(context);
    const { id, userId } = z.object({ id: z.string(), userId: z.string() }).parse(input);
    const { classroom, isTeacher } = await classroomAccess(ports.db, id, user);
    if (userId === classroom.teacher_id || (!isTeacher && userId !== user.id)) fail(403, "forbidden");
    const removed = await run(ports.db, "DELETE FROM members WHERE classroom_id = $cid AND user_id = $uid", {
      cid: classroom.id,
      uid: userId,
    });
    if (removed.meta.changes) {
      await Promise.all([
        publishClassroom({ ClassroomEvents: ports.classroomEvents }, classroom.id, "members", userId),
        disconnectMemberThreads(ports, classroom.id, userId),
      ]);
    }
    return undefined;
  });

  const activities = implementer.community.activities.handler(async ({ input }) => {
    const { id, ...query } = ClassroomPageQuerySchema.extend({ id: z.string() }).parse(input);
    const { classroom, isTeacher } = await classroomAccess(ports.db, id, requireUserOf(context));
    return fetchPage(
      (limit, at, after) =>
        all<ListedActivity>(
          ports.db,
          `SELECT a.id, a.mode, a.created_at, a.finished_at, COALESCE(v.title, t.title) AS topic_title
           FROM activities a JOIN topics t ON t.id = a.topic_id
           LEFT JOIN topic_translations v ON v.topic_id = t.id AND v.lang = $lang
           WHERE a.classroom_id = $cid AND ($teacher OR a.mode = 'live')
             AND ($at IS NULL OR (a.created_at, a.id) < ($at, $after))
           ORDER BY a.created_at DESC, a.id DESC LIMIT $limit`,
          { cid: classroom.id, teacher: isTeacher ? 1 : 0, lang: context.lang, at, after, limit },
        ),
      query,
      (row) => [row.created_at, row.id],
      (row) => ({
        id: row.id,
        mode: row.mode,
        topicTitle: row.topic_title,
        createdAt: row.created_at,
        finishedAt: row.finished_at,
      }),
    );
  });

  const events = implementer.community.events.handler(async ({ input }) => {
    const user = requireVerifiedOf(context);
    const { id } = z.object({ id: z.string() }).parse(input);
    const { classroom } = await classroomAccess(ports.db, id, user);
    if (context.principal.kind !== "ok") fail(401, "unauthorized");
    const principal: Principal = {
      kind: "member",
      userId: user.id,
      version: context.principal.version,
      expiresAt: context.principal.expiresAt,
      grantedFor: classroom.id,
      maySubmit: false,
    };
    return ports.classroomEvents.getByName(classroom.id).fetch(principalRequest(context.request, principal));
  });

  return {
    members: members as ReturnType<I["community"]["members"]["handler"]>,
    removeMember: removeMember as ReturnType<I["community"]["removeMember"]["handler"]>,
    activities: activities as ReturnType<I["community"]["activities"]["handler"]>,
    events: events as ReturnType<I["community"]["events"]["handler"]>,
  };
}
