import type { ActivityMode } from "@socrates/contract";
import { all, fail, fetchPage, nowIso, one, run } from "@socrates/lib";
import { publishClassroom } from "../classroom-events";
import { reportLaunchExpired, type ReportStatus } from "../report-store";
import {
  ACTIVITY_TOPIC_COLUMNS,
  ACTIVITY_TOPIC_JOINS,
  activityTopicFields,
  classroomAccess,
  type ActivityTopicRow,
} from "../services/members";
import { topicTranslationsFor } from "../services/topic-translation-jobs";
import { requireUserOf, translationContextOf, type ClassroomImplementer, type ClassroomPorts } from "./ports";

interface RosterMember {
  id: string;
  name: string;
  joined_at: string;
}

interface ListedActivity extends ActivityTopicRow {
  id: string;
  mode: ActivityMode;
  topic_id: string;
  idle_timeout_minutes: number;
  created_at: string;
  finished_at: string | null;
  report_status: ReportStatus | null;
  report_started_at: string | null;
  report_updated_at: string | null;
  report_progress: number | null;
}

function listedReportProgress(row: ListedActivity, at: string): number | undefined {
  if (!row.finished_at) return undefined;
  if (row.report_status === "generating") return row.report_started_at ? (row.report_progress ?? 0) : 0;
  if (row.report_status !== "pending" && row.report_status !== null) return undefined;
  return reportLaunchExpired(row.finished_at, row.report_updated_at, at) ? undefined : 0;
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

export function registerCommunity(implementer: ClassroomImplementer) {
  const members = implementer.community.members.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const { id, ...query } = input;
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
           WHERE classroom_id = $cid AND user_id IS NOT $teacher AND ($at IS NULL OR (joined_at, user_id) > ($at, $after))
           ORDER BY joined_at, user_id LIMIT $limit`,
          { cid: classroom.id, teacher: teacher.id, at, after, limit },
        ),
      query,
      (row) => [row.joined_at, row.id],
      (row) => ({ id: row.id, name: row.name, joinedAt: row.joined_at }),
    ).then((page) => ({ teacher, ...page }));
  });

  const removeMember = implementer.community.removeMember.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const user = requireUserOf(context);
    const { id, userId } = input;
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

  const activities = implementer.community.activities.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const { id, ...query } = input;
    const { classroom, isTeacher } = await classroomAccess(ports.db, id, requireUserOf(context));
    const translations = topicTranslationsFor(translationContextOf(context));
    const observedAt = nowIso();
    const page = await fetchPage(
      (limit, at, after) =>
        all<ListedActivity>(
          ports.db,
          `SELECT a.id, a.mode, a.topic_id, a.idle_timeout_minutes, a.created_at, a.finished_at, ${ACTIVITY_TOPIC_COLUMNS},
                  r.status AS report_status, r.started_at AS report_started_at,
                  r.updated_at AS report_updated_at, r.progress AS report_progress
           FROM activities a JOIN topics t ON t.id = a.topic_id
           LEFT JOIN reports r ON r.activity_id = a.id AND a.finished_at IS NOT NULL
           ${ACTIVITY_TOPIC_JOINS}
           WHERE a.classroom_id = $cid AND ($teacher OR a.mode = 'live')
             AND ($at IS NULL OR (a.created_at, a.id) < ($at, $after))
           ORDER BY a.created_at DESC, a.id DESC LIMIT $limit`,
          { cid: classroom.id, teacher: isTeacher ? 1 : 0, lang: translations.lang, at, after, limit },
        ),
      query,
      (row) => [row.created_at, row.id],
      (row) => ({
        id: row.id,
        mode: row.mode,
        ...activityTopicFields(row, row.topic_id, translations),
        idleTimeoutMinutes: row.idle_timeout_minutes,
        createdAt: row.created_at,
        finishedAt: row.finished_at,
        reportProgress: listedReportProgress(row, observedAt),
      }),
    );
    await translations.start();
    return page;
  });

  return { members, removeMember, activities };
}
