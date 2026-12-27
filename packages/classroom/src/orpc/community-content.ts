import { all, batch, fail, fetchPage, newId, nowIso, one, run, sha256Hex } from "@socrates/lib";
import type { Db } from "@socrates/lib/d1";
import { publishClassroom } from "../classroom-events";
import { classroomAccess } from "../services/members";
import { requireUserOf, type ClassroomContext, type ClassroomImplementer } from "./ports";

type Content = "announcements" | "posts";

const tables = { announcements: "classroom_announcements", posts: "classroom_posts" } as const;
const contentColumns = "r.id, r.body, r.author_id, r.created_at, u.name AS author_name";
const mayWrite = `EXISTS (
  SELECT 1 FROM classrooms c WHERE c.id = $cid AND (
    c.teacher_id = $uid OR ($canMember AND EXISTS (
      SELECT 1 FROM members m WHERE m.classroom_id = c.id AND m.user_id = $uid
    ))
  )
)`;
const parentExists = `($parent IS NULL OR EXISTS (
  SELECT 1 FROM classroom_posts p WHERE p.classroom_id = $cid AND p.id = $parent AND p.parent_id IS NULL
))`;

const announcementCreatedAt = `(
  SELECT CASE WHEN latest >= $at THEN strftime('%Y-%m-%dT%H:%M:%fZ', latest, '+0.001 seconds') ELSE $at END
  FROM (
    SELECT MAX(stamp) AS latest FROM (
      SELECT MAX(created_at) AS stamp FROM classroom_announcements WHERE classroom_id = $cid
      UNION ALL
      SELECT MAX(announcement_seen_at) FROM members WHERE classroom_id = $cid
    )
  )
)`;

interface ContentRow {
  id: string;
  body: string;
  author_id: string | null;
  author_name: string | null;
  created_at: string;
}

function contentOf(row: ContentRow): {
  id: string;
  body: string;
  authorId: string | null;
  authorName: string | null;
  createdAt: string;
} {
  return {
    id: row.id,
    body: row.body,
    authorId: row.author_id,
    authorName: row.author_name,
    createdAt: row.created_at,
  };
}

async function requireRoot(db: Db, classroomId: string, id: string) {
  const root = await one(
    db,
    "SELECT id FROM classroom_posts WHERE classroom_id = $cid AND id = $id AND parent_id IS NULL",
    { cid: classroomId, id },
  );
  if (!root) fail(404, "not_found");
}

async function listContent(
  context: ClassroomContext,
  classroomId: string,
  resource: Content,
  query: { limit?: number; cursor?: string },
  parent: string | null = null,
) {
  const ports = context.classroomPorts;
  await classroomAccess(ports.db, classroomId, requireUserOf(context));
  if (parent) await requireRoot(ports.db, classroomId, parent);
  const order = parent ? "ASC" : "DESC";
  const bound = parent ? ">" : "<";
  const thread = resource === "posts" ? "AND r.parent_id IS $parent" : "";
  return fetchPage(
    (limit, at, after) =>
      all<ContentRow>(
        ports.db,
        `SELECT ${contentColumns} FROM ${tables[resource]} r LEFT JOIN users u ON u.id = r.author_id
         WHERE r.classroom_id = $cid ${thread}
           AND ($at IS NULL OR (r.created_at, r.id) ${bound} ($at, $after))
         ORDER BY r.created_at ${order}, r.id ${order} LIMIT $limit`,
        { cid: classroomId, parent, at, after, limit },
      ),
    query,
    (row) => [row.created_at, row.id],
    contentOf,
  );
}

async function createContent(
  context: ClassroomContext,
  cid: string,
  resource: Content,
  body: string,
  key: string | undefined,
  parent: string | null = null,
): Promise<{ id: string; body: string; authorId: string | null; authorName: string | null; createdAt: string }> {
  const ports = context.classroomPorts;
  const db = ports.db;
  const user = requireUserOf(context);
  const { isTeacher } = await classroomAccess(db, cid, user);
  if (resource === "announcements" && !isTeacher) fail(403, "forbidden");
  const dedupeKey = key ?? context.idempotencyKey;
  if (dedupeKey !== undefined && !/^[\x21-\x7e]{1,128}$/.test(dedupeKey)) fail(422, "validation");
  const id = newId(resource === "announcements" ? "an_" : "po_");
  const operation = parent ? `reply:${parent}` : resource;
  const params = { cid, uid: user.id, parent, body, id, at: nowIso(), canMember: resource === "posts" ? 1 : 0 };
  const parentColumn = resource === "posts" ? ", parent_id" : "";
  const parentValue = resource === "posts" ? ", $parent" : "";
  const createdAt = resource === "announcements" ? announcementCreatedAt : "$at";
  const eligible = `${mayWrite} AND ${parentExists}`;
  const insert = `INSERT INTO ${tables[resource]} (id, classroom_id, author_id, body, created_at ${parentColumn})
    SELECT $id, $cid, $uid, $body, ${createdAt} ${parentValue} WHERE ${eligible}`;

  let contentId = id;
  if (dedupeKey !== undefined) {
    const hash = await sha256Hex(body);
    const request = { ...params, operation, key: dedupeKey, hash };
    const receipt = "classroom_id = $cid AND user_id = $uid AND operation = $operation AND request_key = $key";
    await batch(db, [
      {
        sql: `INSERT INTO classroom_content_requests (classroom_id, user_id, operation, request_key, content_id, body_hash)
          SELECT $cid, $uid, $operation, $key, $id, $hash WHERE ${eligible} ON CONFLICT DO NOTHING`,
        params: request,
      },
      {
        sql: `${insert} AND EXISTS (SELECT 1 FROM classroom_content_requests WHERE ${receipt} AND content_id = $id)`,
        params: request,
      },
    ]);
    const recorded = await one<{ content_id: string; body_hash: string }>(
      db,
      `SELECT content_id, body_hash FROM classroom_content_requests WHERE ${receipt}`,
      request,
    );
    if (recorded && recorded.body_hash !== hash) fail(409, "conflict");
    contentId = recorded?.content_id ?? id;
  } else {
    await run(db, insert, params);
  }

  const row = await one<ContentRow>(
    db,
    `SELECT ${contentColumns} FROM ${tables[resource]} r LEFT JOIN users u ON u.id = r.author_id
     WHERE r.classroom_id = $cid AND r.id = $id`,
    { cid, id: contentId },
  );
  if (!row) {
    await classroomAccess(db, cid, user);
    fail(404, "not_found");
  }
  if (contentId === id) await publishClassroom({ ClassroomEvents: ports.classroomEvents }, cid, resource);
  return contentOf(row);
}

async function deleteContent(context: ClassroomContext, cid: string, resource: Content, id: string): Promise<void> {
  const ports = context.classroomPorts;
  const db = ports.db;
  const user = requireUserOf(context);
  const { isTeacher } = await classroomAccess(db, cid, user);
  if (resource === "announcements" && !isTeacher) fail(403, "forbidden");
  const row = await one<{ author_id: string | null }>(
    db,
    `SELECT author_id FROM ${tables[resource]} WHERE classroom_id = $cid AND id = $id`,
    { cid, id },
  );
  if (!row) fail(404, "not_found");
  if (!isTeacher && row.author_id !== user.id) fail(403, "forbidden");
  const deleted = await run(
    db,
    `DELETE FROM ${tables[resource]} WHERE classroom_id = $cid AND id = $id AND ${mayWrite}
      AND (author_id = $uid OR EXISTS (SELECT 1 FROM classrooms WHERE id = $cid AND teacher_id = $uid))`,
    { cid, id, uid: user.id, canMember: resource === "posts" ? 1 : 0 },
  );
  if (deleted.meta.changes) await publishClassroom({ ClassroomEvents: ports.classroomEvents }, cid, resource);
}

export function registerCommunityContent(implementer: ClassroomImplementer) {
  const announcementsList = implementer.community.announcements.list.handler(async ({ input, context }) => {
    const { id, ...query } = input;
    return listContent(context, id, "announcements", query);
  });
  const announcementsCreate = implementer.community.announcements.create.handler(async ({ input, context }) => {
    return createContent(context, input.id, "announcements", input.body, input.requestKey);
  });
  const announcementsSeen = implementer.community.announcements.seen.handler(async ({ input, context }) => {
    const user = requireUserOf(context);
    const db = context.classroomPorts.db;
    const { isTeacher } = await classroomAccess(db, input.id, user);
    const announcement = await one<{ created_at: string }>(
      db,
      "SELECT created_at FROM classroom_announcements WHERE classroom_id = $cid AND id = $item",
      { cid: input.id, item: input.itemId },
    );
    if (!announcement) fail(404, "not_found");
    if (!isTeacher) {
      await run(
        db,
        `UPDATE members SET announcement_seen_at = $at, announcement_seen_id = $item
           WHERE classroom_id = $cid AND user_id = $uid
             AND (announcement_seen_at, announcement_seen_id) < ($at, $item)`,
        { cid: input.id, uid: user.id, at: announcement.created_at, item: input.itemId },
      );
    }
    return undefined;
  });
  const announcementsRemove = implementer.community.announcements.remove.handler(async ({ input, context }) => {
    await deleteContent(context, input.id, "announcements", input.itemId);
    return undefined;
  });

  const postsList = implementer.community.posts.list.handler(async ({ input, context }) => {
    const { id, ...query } = input;
    return listContent(context, id, "posts", query);
  });
  const postsCreate = implementer.community.posts.create.handler(async ({ input, context }) => {
    return createContent(context, input.id, "posts", input.body, input.requestKey);
  });
  const postsRemove = implementer.community.posts.remove.handler(async ({ input, context }) => {
    await deleteContent(context, input.id, "posts", input.postId);
    return undefined;
  });

  const repliesList = implementer.community.posts.replies.list.handler(async ({ input, context }) => {
    const { id, postId, ...query } = input;
    return listContent(context, id, "posts", query, postId);
  });
  const repliesCreate = implementer.community.posts.replies.create.handler(async ({ input, context }) => {
    return createContent(context, input.id, "posts", input.body, input.requestKey, input.postId);
  });

  return {
    announcements: {
      list: announcementsList,
      create: announcementsCreate,
      seen: announcementsSeen,
      remove: announcementsRemove,
    },
    posts: {
      list: postsList,
      create: postsCreate,
      remove: postsRemove,
      replies: {
        list: repliesList,
        create: repliesCreate,
      },
    },
  };
}
