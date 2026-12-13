import {
  ClassroomInviteCreateSchema,
  ClassroomPageQuerySchema,
  InviteJoinInputSchema,
  type InviteJoinInput,
  type ClassroomInviteScope,
} from "@socrates/contract";
import {
  all,
  fetchPage,
  fail,
  newId,
  nowIso,
  one,
  sha256Hex,
  startParticipantSession,
  namedBatch,
  type NamedSqlEntry,
  uniqueViolationColumns,
} from "@socrates/lib";
import { headersCookieSink } from "@socrates/lib/session";
import { enforceIpLimitByHeader } from "@socrates/lib/http";
import type { RestContext } from "@socrates/contract/orpc";
import { z } from "zod";
import { publishClassroom } from "../classroom-events";
import { classroomAccess, memberOfClassroomSql, topicOf } from "../services/members";
import type { ClassroomPorts } from "./ports";
import { heldParticipantOf, requireUserOf, userOf } from "./ports";

type ClassroomUser = NonNullable<ReturnType<typeof userOf>>;

interface InviteRow {
  id: string;
  classroom_id: string;
  activity_id: string | null;
  scope: ClassroomInviteScope;
  created_at: string;
  expires_at: string;
  revoked_at: string | null;
}

interface ResolvedInvite extends InviteRow {
  classroom_name: string;
  topic_id: string | null;
  finished_at: string | null;
}

interface Redemption {
  classroom_id: string;
  activity_id: string | null;
  participant_id: string | null;
  display_name: string | null;
  kind: "guest" | "member" | null;
}

const RedemptionSchema = z.object({
  classroom_id: z.string(),
  activity_id: z.string().nullable(),
  participant_id: z.string().nullable(),
  display_name: z.string().nullable(),
  kind: z.enum(["guest", "member"]).nullable(),
});

const REDEEM_STEPS = ["join_classroom", "join_activity", "upgrade_participant_kind", "read_redemption"] as const;
type RedeemStep = (typeof REDEEM_STEPS)[number];

const expiryDuration = 7 * 24 * 60 * 60 * 1000;
const eligible = `WITH eligible AS (
  SELECT i.classroom_id, i.activity_id, i.scope, c.teacher_id
  FROM classroom_invites i
  JOIN classrooms c ON c.id = i.classroom_id
  LEFT JOIN activities a ON a.id = i.activity_id
  WHERE i.id = $invite AND i.revoked_at IS NULL AND i.expires_at > $at
    AND (i.activity_id IS NULL OR (a.mode = 'live' AND a.finished_at IS NULL))
)`;
const participantKindCase = `CASE WHEN ${memberOfClassroomSql("e.classroom_id", "$uid")} THEN 'member' ELSE 'guest' END`;
const participantMatches =
  "((p.user_id = $uid) OR ($uid IS NULL AND p.user_id IS NULL AND p.kind = 'guest' AND p.id = $held))";

function metadata(row: InviteRow) {
  return {
    id: row.id,
    classroomId: row.classroom_id,
    activityId: row.activity_id,
    scope: row.scope,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    revokedAt: row.revoked_at,
  };
}

async function resolve(db: import("@socrates/lib/d1").Db, token: string) {
  if (!/^[a-f0-9]{32}$/.test(token)) fail(404, "invite_invalid");
  const invite = await one<ResolvedInvite>(
    db,
    `SELECT i.*, c.name AS classroom_name, a.topic_id, a.finished_at
     FROM classroom_invites i JOIN classrooms c ON c.id = i.classroom_id
     LEFT JOIN activities a ON a.id = i.activity_id WHERE i.token_hash = $hash`,
    { hash: await sha256Hex(token) },
  );
  if (!invite) fail(404, "invite_invalid");
  if (invite.revoked_at) fail(410, "invite_revoked");
  if (invite.expires_at <= nowIso()) fail(410, "invite_expired");
  return invite;
}

async function redeem(
  ports: ClassroomPorts,
  context: RestContext,
  sink: import("@socrates/lib/session").CookieSink | undefined,
  token: string,
  input: InviteJoinInput,
): Promise<{
  classroomId: string;
  activityId: string | null;
  participantId: string | null;
  displayName: string | null;
  kind: "guest" | "member" | null;
}> {
  if (!input.tosAccepted) fail(422, "tos_required");
  const db = ports.db;
  const invite = await resolve(db, token);
  if (invite.finished_at) fail(409, "activity_finished");
  const guest = invite.scope === "activity_guest";
  const user: ClassroomUser | null = guest ? userOf(context) : requireUserOf(context);
  const held = user ? null : await heldParticipantOf(context, ports);
  const heldId = held?.activityId === invite.activity_id ? held?.participantId : null;
  const name = user?.name ?? input.name;
  if (!name && !heldId) fail(422, "validation");

  const params = { invite: invite.id, uid: user?.id ?? null, name, held: heldId, pid: newId("p_"), at: nowIso() };
  const entries: Array<NamedSqlEntry & { name: RedeemStep }> = [
    {
      name: "join_classroom",
      sql: `${eligible}
        INSERT INTO members (classroom_id, user_id, name, tos_accepted_at, joined_at)
        SELECT e.classroom_id, $uid, $name, $at, $at FROM eligible e
        WHERE e.scope <> 'activity_guest' AND e.teacher_id <> $uid
        ON CONFLICT (classroom_id, user_id) DO NOTHING`,
      params,
    },
    {
      name: "join_activity",
      sql: `${eligible}
        INSERT INTO activity_participants (activity_id, id, user_id, kind, display_name, tos_accepted_at, joined_at)
        SELECT e.activity_id, $pid, $uid, ${participantKindCase},
          CASE WHEN $uid IS NOT NULL AND EXISTS (
            SELECT 1 FROM activity_participants p WHERE p.activity_id = e.activity_id AND p.display_name = $name
          ) THEN $name || ' · ' || substr($pid, 3) ELSE $name END, $at, $at
        FROM eligible e
        WHERE e.activity_id IS NOT NULL AND $name IS NOT NULL AND NOT EXISTS (
          SELECT 1 FROM activity_participants p WHERE p.activity_id = e.activity_id AND ${participantMatches}
        )`,
      params,
    },
    {
      name: "upgrade_participant_kind",
      sql: `${eligible}
        UPDATE activity_participants AS p
        SET kind = (SELECT ${participantKindCase} FROM eligible e)
        WHERE p.user_id = $uid AND p.kind IN ('guest', 'member')
          AND p.activity_id IN (SELECT activity_id FROM eligible)`,
      params,
    },
    {
      name: "read_redemption",
      sql: `${eligible}
        SELECT e.classroom_id, e.activity_id, p.id AS participant_id, p.display_name, p.kind
        FROM eligible e LEFT JOIN activity_participants p ON p.activity_id = e.activity_id AND p.id = (
          SELECT p.id FROM activity_participants p
          WHERE p.activity_id = e.activity_id AND ${participantMatches}
          ORDER BY p.joined_at, p.id LIMIT 1
        )`,
      params,
    },
  ];
  let result: Redemption | undefined;
  let joinedClassroom = false;
  try {
    const results = await namedBatch(db, entries);
    joinedClassroom = results.changed("join_classroom");
    const row = results.result("read_redemption")?.results[0];
    if (row === undefined) {
      result = undefined;
    } else {
      const parsed = RedemptionSchema.safeParse(row);
      if (!parsed.success) fail(500, "internal_error");
      result = parsed.data;
    }
  } catch (error) {
    if (
      uniqueViolationColumns(error).some(
        ([table, column]) =>
          (table === "members" && column === "name") ||
          (table === "activity_participants" && column === "display_name"),
      )
    )
      fail(409, "name_taken");
    throw error;
  }
  if (!result) {
    const latest = await resolve(db, token);
    if (latest.finished_at) fail(409, "activity_finished");
    fail(409, "conflict");
  }
  if (result.activity_id) {
    if (!result.participant_id) fail(422, "validation");
    if (!user) {
      if (!sink) fail(500, "internal_error");
      await startParticipantSession(
        { env: { AUTH_SECRET: ports.authSecret, ENVIRONMENT: ports.environment }, req: { url: context.url } },
        sink,
        result.activity_id,
        result.participant_id,
      );
    }
  }
  if (joinedClassroom) {
    await publishClassroom({ ClassroomEvents: ports.classroomEvents }, result.classroom_id, "members");
  }
  return {
    classroomId: result.classroom_id,
    activityId: result.activity_id,
    participantId: result.participant_id,
    displayName: result.display_name,
    kind: result.kind,
  };
}

/** Structural surface of the classroom implementer this module needs. */
interface ClassroomInvitesImplementer {
  classroomInvites: {
    create: { handler(h: (options: { input: unknown }) => unknown): unknown };
    list: { handler(h: (options: { input: unknown }) => unknown): unknown };
    revoke: { handler(h: (options: { input: unknown }) => unknown): unknown };
    preview: { handler(h: (options: { input: unknown }) => unknown): unknown };
    join: { handler(h: (options: { input: unknown }) => unknown): unknown };
  };
}

export function registerClassroomInvites<I extends ClassroomInvitesImplementer>(
  implementer: I,
  ports: ClassroomPorts,
  context: RestContext,
) {
  const baseUrl = ports.publicBaseUrl?.replace(/\/$/, "") ?? "";
  const sink = context.resHeaders ? headersCookieSink(context.resHeaders) : undefined;

  const create = implementer.classroomInvites.create.handler(async ({ input }) => {
    const user = requireUserOf(context);
    const { id, ...rest } = z.object({ id: z.string() }).and(ClassroomInviteCreateSchema).parse(input);
    const { classroom, isTeacher } = await classroomAccess(ports.db, id, user);
    if (!isTeacher) fail(403, "forbidden");
    const { scope, activityId } = rest;
    if (activityId) {
      const activity = await one<{ mode: string; finished_at: string | null }>(
        ports.db,
        "SELECT mode, finished_at FROM activities WHERE classroom_id = $cid AND id = $id",
        { cid: classroom.id, id: activityId },
      );
      if (!activity) fail(404, "not_found");
      if (activity.mode !== "live") fail(409, "conflict");
      if (activity.finished_at) fail(409, "activity_finished");
    }

    const token = newId();
    const created = Date.now();
    const invite = await one<InviteRow>(
      ports.db,
      `INSERT INTO classroom_invites (id, classroom_id, activity_id, scope, token_hash, created_at, expires_at)
       VALUES ($id, $cid, $aid, $scope, $hash, $at, $expires) RETURNING *`,
      {
        id: newId("iv_"),
        cid: classroom.id,
        aid: activityId ?? null,
        scope,
        hash: await sha256Hex(token),
        at: new Date(created).toISOString(),
        expires: new Date(created + expiryDuration).toISOString(),
      },
    );
    if (!invite) fail(500, "internal_error");
    return { ...metadata(invite), token, url: `${baseUrl}/join/i/${token}` };
  });

  const list = implementer.classroomInvites.list.handler(async ({ input }) => {
    const { id, ...query } = ClassroomPageQuerySchema.extend({ id: z.string() }).parse(input);
    const user = requireUserOf(context);
    const { classroom, isTeacher } = await classroomAccess(ports.db, id, user);
    if (!isTeacher) fail(403, "forbidden");
    return fetchPage(
      (limit, at, after) => listInvitesPage(ports, classroom.id, limit, at, after),
      query,
      (row) => [row.created_at, row.id],
      metadata,
    );
  });

  const revoke = implementer.classroomInvites.revoke.handler(async ({ input }) => {
    const user = requireUserOf(context);
    const { id, inviteId } = z.object({ id: z.string(), inviteId: z.string() }).parse(input);
    const { classroom, isTeacher } = await classroomAccess(ports.db, id, user);
    if (!isTeacher) fail(403, "forbidden");
    const updated = await one(
      ports.db,
      `UPDATE classroom_invites SET revoked_at = COALESCE(revoked_at, $at)
       WHERE classroom_id = $cid AND id = $id RETURNING id`,
      { cid: classroom.id, id: inviteId, at: nowIso() },
    );
    if (!updated) fail(404, "not_found");
    return undefined;
  });

  const preview = implementer.classroomInvites.preview.handler(async ({ input }) => {
    await enforceIpLimitByHeader(ports.rateLimiter, context.connectingIp, "invite-preview", 60);
    const { token } = z.object({ token: z.string() }).parse(input);
    const invitation = await resolve(ports.db, token);
    return {
      classroomId: invitation.classroom_id,
      classroomName: invitation.classroom_name,
      activityId: invitation.activity_id,
      scope: invitation.scope,
      expiresAt: invitation.expires_at,
      finishedAt: invitation.finished_at,
      topic: invitation.topic_id ? await topicOf(ports.db, invitation.topic_id, context.lang) : null,
    };
  });

  const join = implementer.classroomInvites.join.handler(async ({ input }) => {
    await enforceIpLimitByHeader(ports.rateLimiter, context.connectingIp, "invite-join", 30);
    const { token, ...rest } = InviteJoinInputSchema.extend({ token: z.string() }).parse(input);
    return redeem(ports, context, sink, token, rest);
  });

  return {
    create: create as ReturnType<I["classroomInvites"]["create"]["handler"]>,
    list: list as ReturnType<I["classroomInvites"]["list"]["handler"]>,
    revoke: revoke as ReturnType<I["classroomInvites"]["revoke"]["handler"]>,
    preview: preview as ReturnType<I["classroomInvites"]["preview"]["handler"]>,
    join: join as ReturnType<I["classroomInvites"]["join"]["handler"]>,
  };
}

async function listInvitesPage(
  ports: ClassroomPorts,
  classroomId: string,
  limit: number,
  at: string | null,
  after: string | null,
) {
  return all<InviteRow>(
    ports.db,
    `SELECT id, classroom_id, activity_id, scope, created_at, expires_at, revoked_at
     FROM classroom_invites WHERE classroom_id = $cid AND ($at IS NULL OR (created_at, id) < ($at, $after))
     ORDER BY created_at DESC, id DESC LIMIT $limit`,
    { cid: classroomId, at, after, limit },
  );
}
