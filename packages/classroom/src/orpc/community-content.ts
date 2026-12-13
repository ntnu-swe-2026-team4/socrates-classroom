import { ClassroomContentInputSchema, ClassroomPageQuerySchema } from "@socrates/contract";
import { sha256Hex, all, batch, fail, fetchPage, newId, nowIso, one, run } from "@socrates/lib";
import type { RestContext } from "@socrates/contract/orpc";
import { publishClassroom } from "../classroom-events";
import { classroomAccess } from "../services/members";
import type { ClassroomPorts } from "./ports";
import { requireUserOf } from "./ports";
import { z } from "zod";

type Content = Extract<"announcements" | "posts", "announcements" | "posts">;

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

async function requireRoot(db: import("@socrates/lib/d1").Db, classroomId: string, id: string) {
  const root = await one(
    db,
    "SELECT id FROM classroom_posts WHERE classroom_id = $cid AND id = $id AND parent_id IS NULL",
    {
      cid: classroomId,
      id,
    },
  );
  if (!root) fail(404, "not_found");
}

async function listContent(
  ports: ClassroomPorts,
  context: RestContext,
  classroomId: string,
  resource: Content,
  query: { limit?: number; cursor?: string },
  parent: string | null = null,
) {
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
  ports: ClassroomPorts,
  context: RestContext,
  cid: string,
  resource: Content,
  body: string,
  key: string | undefined,
  parent: string | null = null,
): Promise<{ id: string; body: string; authorId: string | null; authorName: string | null; createdAt: string }> {
  const db = ports.db;
  const user = requireUserOf(context);
  const { isTeacher } = await classroomAccess(db, cid, user);
  if (resource === "announcements" && !isTeacher) fail(403, "forbidden");
  const dedupeKey = key ?? context.request.headers.get("Idempotency-Key") ?? undefined;
  if (dedupeKey !== undefined && !/^[\x21-\x7e]{1,128}$/.test(dedupeKey)) fail(422, "validation");
  const id = newId(resource === "announcements" ? "an_" : "po_");
  const operation = parent ? `reply:${parent}` : resource;
  const params = { cid, uid: user.id, parent, body, id, at: nowIso(), canMember: resource === "posts" ? 1 : 0 };
  const parentColumn = resource === "posts" ? ", parent_id" : "";
  const parentValue = resource === "posts" ? ", $parent" : "";
  const eligible = `${mayWrite} AND ${parentExists}`;
  const insert = `INSERT INTO ${tables[resource]} (id, classroom_id, author_id, body, created_at ${parentColumn})
    SELECT $id, $cid, $uid, $body, $at ${parentValue} WHERE ${eligible}`;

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

async function deleteContent(
  ports: ClassroomPorts,
  context: RestContext,
  cid: string,
  resource: Content,
  id: string,
): Promise<void> {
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

/** Structural surface of the classroom implementer this module needs. */
interface CommunityContentImplementer {
  community: {
    announcements: {
      list: { handler(h: (options: { input: unknown }) => unknown): unknown };
      create: { handler(h: (options: { input: unknown }) => unknown): unknown };
      remove: { handler(h: (options: { input: unknown }) => unknown): unknown };
    };
    posts: {
      list: { handler(h: (options: { input: unknown }) => unknown): unknown };
      create: { handler(h: (options: { input: unknown }) => unknown): unknown };
      remove: { handler(h: (options: { input: unknown }) => unknown): unknown };
      replies: {
        list: { handler(h: (options: { input: unknown }) => unknown): unknown };
        create: { handler(h: (options: { input: unknown }) => unknown): unknown };
      };
    };
  };
}

export function registerCommunityContent<I extends CommunityContentImplementer>(
  implementer: I,
  ports: ClassroomPorts,
  context: RestContext,
) {
  const announcementsList = implementer.community.announcements.list.handler(async ({ input }) => {
    const { id, ...query } = ClassroomPageQuerySchema.extend({ id: z.string() }).parse(input);
    return listContent(ports, context, id, "announcements", query);
  });
  const announcementsCreate = implementer.community.announcements.create.handler(async ({ input }) => {
    const { id, body, requestKey } = ClassroomContentInputSchema.extend({
      id: z.string(),
      requestKey: z.string().optional(),
    }).parse(input);
    return createContent(ports, context, id, "announcements", body, requestKey);
  });
  const announcementsRemove = implementer.community.announcements.remove.handler(async ({ input }) => {
    const { id, itemId } = z.object({ id: z.string(), itemId: z.string() }).parse(input);
    await deleteContent(ports, context, id, "announcements", itemId);
    return undefined;
  });

  const postsList = implementer.community.posts.list.handler(async ({ input }) => {
    const { id, ...query } = ClassroomPageQuerySchema.extend({ id: z.string() }).parse(input);
    return listContent(ports, context, id, "posts", query);
  });
  const postsCreate = implementer.community.posts.create.handler(async ({ input }) => {
    const { id, body, requestKey } = ClassroomContentInputSchema.extend({
      id: z.string(),
      requestKey: z.string().optional(),
    }).parse(input);
    return createContent(ports, context, id, "posts", body, requestKey);
  });
  const postsRemove = implementer.community.posts.remove.handler(async ({ input }) => {
    const { id, postId } = z.object({ id: z.string(), postId: z.string() }).parse(input);
    await deleteContent(ports, context, id, "posts", postId);
    return undefined;
  });

  const repliesList = implementer.community.posts.replies.list.handler(async ({ input }) => {
    const { id, postId, ...query } = ClassroomPageQuerySchema.extend({ id: z.string(), postId: z.string() }).parse(
      input,
    );
    return listContent(ports, context, id, "posts", query, postId);
  });
  const repliesCreate = implementer.community.posts.replies.create.handler(async ({ input }) => {
    const { id, postId, body, requestKey } = ClassroomContentInputSchema.extend({
      id: z.string(),
      postId: z.string(),
      requestKey: z.string().optional(),
    }).parse(input);
    return createContent(ports, context, id, "posts", body, requestKey, postId);
  });

  return {
    announcements: {
      list: announcementsList as ReturnType<I["community"]["announcements"]["list"]["handler"]>,
      create: announcementsCreate as ReturnType<I["community"]["announcements"]["create"]["handler"]>,
      remove: announcementsRemove as ReturnType<I["community"]["announcements"]["remove"]["handler"]>,
    },
    posts: {
      list: postsList as ReturnType<I["community"]["posts"]["list"]["handler"]>,
      create: postsCreate as ReturnType<I["community"]["posts"]["create"]["handler"]>,
      remove: postsRemove as ReturnType<I["community"]["posts"]["remove"]["handler"]>,
      replies: {
        list: repliesList as ReturnType<I["community"]["posts"]["replies"]["list"]["handler"]>,
        create: repliesCreate as ReturnType<I["community"]["posts"]["replies"]["create"]["handler"]>,
      },
    },
  };
}
