import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { beforeAll, expect, inject, it } from "vitest";
import { z } from "zod";
import { ClassroomSummarySchema, ProfileSchema, ReportStatusResponseSchema } from "@socrates/contract";
import {
  routeAgentRequest,
  call,
  classroomWithActivity,
  cookieOf,
  createClassroom,
  frames,
  must,
  participantIdOf,
  registerStudent,
  startActivity,
  systemTopicId,
} from "./helpers";
import { one, run } from "@socrates/lib/d1";
import { SOCRATES_WS_PROTOCOL } from "@socrates/contract";
import { seedFixture } from "../src/seed";

const migrations = inject("d1Migrations");
const idSchema = z.object({ id: z.string() });
const tokenSchema = z.object({ id: z.string(), token: z.string() });
const pageSchema = z.object({ items: z.array(idSchema), nextCursor: z.string().nullable() });
const joinedSchema = z.object({
  classroomId: z.string(),
  activityId: z.string().nullable(),
  participantId: z.string().nullable(),
});
let owner: string;
let topicId: string;

async function request(path: string, cookie = "", method = "GET", body?: object, key?: string) {
  const headers = new Headers({ Cookie: cookie });
  if (body) headers.set("Content-Type", "application/json");
  if (key) headers.set("Idempotency-Key", key);
  return call(`/api${path}`, { method, headers, body: body && JSON.stringify(body) });
}

async function signup(name: string) {
  const result = await request("/auth/signup", "", "POST", {
    email: `${crypto.randomUUID()}@socrates.tw`,
    password: "Pw7qx9Kz2Vt!mQe",
    name,
    tosAccepted: true,
  });
  expect(result.status).toBe(200);
  const userId = idSchema.parse(await result.json()).id;
  await run(env.DB, "UPDATE users SET email_verified_at = $at WHERE id = $id", {
    id: userId,
    at: new Date().toISOString(),
  });
  return { userId, cookie: cookieOf(result) };
}

async function invite(classroomId: string, scope: string, activityId?: string) {
  const result = await request(`/classrooms/${classroomId}/invites`, owner, "POST", { scope, activityId });
  expect(result.status).toBe(201);
  return tokenSchema.parse(await result.json());
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
  const login = await request("/auth/login", "", "POST", { email: "demo@socrates.tw", password: "demo-demo" });
  expect(login.status).toBe(200);
  owner = cookieOf(login);
  topicId = await systemTopicId(owner);
});

it("accepts a classroom invite before the classroom has an activity", async () => {
  const { classroomId } = await createClassroom(owner, "Empty classroom");
  const student = await signup("New student");
  const { token } = await invite(classroomId, "classroom");
  const preview = await request(`/classroom-invites/${token}`);
  expect(await preview.json()).toMatchObject({ scope: "classroom", classroomId, activityId: null });
  expect((await request(`/classrooms/${classroomId}/members`, student.cookie)).status).toBe(403);

  const joined = await request(`/classroom-invites/${token}/join`, student.cookie, "POST", { tosAccepted: true });
  expect(joined.status).toBe(200);
  expect(joinedSchema.parse(await joined.json())).toEqual({ classroomId, activityId: null, participantId: null });
  expect((await request(`/classrooms/${classroomId}/members`, student.cookie)).status).toBe(200);
});

it("uses the same participant for concurrent redemptions of a combined invite", async () => {
  const { classroomId, activityId } = await classroomWithActivity(owner, "Combined", topicId);
  const student = await signup("Combined student");
  const { token } = await invite(classroomId, "classroom_activity", activityId);
  const attempts = await Promise.all(
    [1, 2].map(() => request(`/classroom-invites/${token}/join`, student.cookie, "POST", { tosAccepted: true })),
  );
  for (const result of attempts) expect(result.status).toBe(200);
  const results = await Promise.all(attempts.map(async (result) => joinedSchema.parse(await result.json())));
  expect(results[0]).toEqual(results[1]);
  expect(results[0]).toMatchObject({ classroomId, activityId, participantId: expect.any(String) });
  expect(
    await one(env.DB, "SELECT COUNT(*) AS n FROM activity_participants WHERE activity_id = $aid AND user_id = $uid", {
      aid: activityId,
      uid: student.userId,
    }),
  ).toEqual({ n: 1 });
});

it("rejects a closed activity or revoked combined invite without admitting the account", async () => {
  const { classroomId, activityId } = await classroomWithActivity(owner, "Closed", topicId);
  const student = await signup("Late student");
  const revoked = await invite(classroomId, "classroom_activity", activityId);
  expect((await request(`/classrooms/${classroomId}/invites/${revoked.id}`, owner, "DELETE")).status).toBe(204);
  expect(
    (await request(`/classroom-invites/${revoked.token}/join`, student.cookie, "POST", { tosAccepted: true })).status,
  ).toBe(410);
  const { token } = await invite(classroomId, "classroom_activity", activityId);
  expect((await request(`/activities/${activityId}/finish`, owner, "POST")).status).toBe(202);
  expect(
    (await request(`/classroom-invites/${token}/join`, student.cookie, "POST", { tosAccepted: true })).status,
  ).toBe(409);
  expect((await request(`/classrooms/${classroomId}/members`, student.cookie)).status).toBe(403);
  expect(
    await one(env.DB, "SELECT id FROM activity_participants WHERE activity_id = $aid AND user_id = $uid", {
      aid: activityId,
      uid: student.userId,
    }),
  ).toBeNull();
});

it("keeps signed-in visitors outside the classroom", async () => {
  const { classroomId, activityId } = await classroomWithActivity(owner, "Visitor", topicId);
  const visitor = await signup("Visitor");
  const { token } = await invite(classroomId, "activity_guest", activityId);
  const joined = await request(`/classroom-invites/${token}/join`, visitor.cookie, "POST", { tosAccepted: true });
  expect(joined.status).toBe(200);
  expect(await joined.json()).toMatchObject({ activityId, kind: "guest" });
  expect((await request(`/classrooms/${classroomId}/members`, visitor.cookie)).status).toBe(403);
  expect((await request(`/activities/${activityId}`, visitor.cookie)).status).toBe(200);
});

it("creates an anonymous guest participant when a signed-out visitor redeems an activity invite", async () => {
  const { classroomId, activityId } = await classroomWithActivity(owner, "Anonymous visitor", topicId);
  const { token } = await invite(classroomId, "activity_guest", activityId);
  const joined = await request(`/classroom-invites/${token}/join`, "", "POST", {
    name: "匿名訪客",
    tosAccepted: true,
  });
  expect(joined.status).toBe(200);
  const body = joinedSchema.parse(await joined.json());
  expect(body.activityId).toBe(activityId);
  expect(body.classroomId).toBe(classroomId);
  const participantId = must(body.participantId, "guest participantId");
  const row = await one<{ user_id: string | null; kind: string; display_name: string }>(
    env.DB,
    "SELECT user_id, kind, display_name FROM activity_participants WHERE activity_id = $aid AND id = $pid",
    { aid: activityId, pid: participantId },
  );
  expect(row).toMatchObject({ kind: "guest", display_name: "匿名訪客" });
  expect(row?.user_id).not.toBeNull();
  expect(
    await one(env.DB, "SELECT user_id FROM members WHERE classroom_id = $cid AND user_id IS NULL", {
      cid: classroomId,
    }),
  ).toBeNull();
});

it("restricts classroom announcements and hides test activities from students", async () => {
  const { classroomId, activityId, code } = await classroomWithActivity(owner, "Class content", topicId);
  const student = await registerStudent(code, "Announcement reader");
  const test = await startActivity(owner, classroomId, topicId, "test");
  const announcements = `/classrooms/${classroomId}/announcements`;
  const activities = `/classrooms/${classroomId}/activities`;
  expect((await request(announcements)).status).toBe(401);
  expect((await request(announcements, student.cookie, "POST", { body: "Unauthorised" })).status).toBe(403);
  const posted = await request(announcements, owner, "POST", { body: "Class news" });
  expect(posted.status).toBe(201);
  expect(await (await request(announcements, student.cookie)).json()).toMatchObject({
    items: [{ body: "Class news" }],
  });
  expect(pageSchema.parse(await (await request(activities, student.cookie)).json()).items).toEqual([
    { id: activityId },
  ]);
  expect(pageSchema.parse(await (await request(activities, owner)).json()).items).toEqual(
    expect.arrayContaining([{ id: test.activityId }, { id: activityId }]),
  );
});

it("returns current author avatars on posts, replies, announcements and the roster (#1040)", async () => {
  const { classroomId, code } = await classroomWithActivity(owner, "Author avatars", topicId);
  const student = await registerStudent(code, "Author");
  const room = `/classrooms/${classroomId}`;
  const posts = `${room}/posts`;
  const first = await request(posts, student.cookie, "POST", { body: "Question" });
  const post = await first.json();
  expect(post).toMatchObject({ authorId: student.userId, authorAvatar: null });
  const replies = `${posts}/${idSchema.parse(post).id}/replies`;
  const upload = await call("/api/me/avatar", {
    method: "POST",
    headers: { "Content-Type": "image/jpeg", Cookie: student.cookie },
    body: new Uint8Array([0xff, 0xd8, 0xff, 0x11, 0xff, 0xd9]),
  });
  expect(upload.status).toBe(200);
  const { avatar } = ProfileSchema.parse(await upload.json());
  expect(avatar).toMatch(/^image:/);
  const reply = await request(replies, student.cookie, "POST", { body: "Follow-up" });
  expect(await reply.json()).toMatchObject({ authorId: student.userId, authorAvatar: avatar });
  for (const path of [posts, replies]) {
    expect(await (await request(path, owner)).json()).toMatchObject({
      items: [{ authorId: student.userId, authorAvatar: avatar }],
    });
  }
  expect((await request("/me", owner, "PATCH", { avatar: "color:moss" })).status).toBe(200);
  const announcement = await request(`${room}/announcements`, owner, "POST", { body: "News" });
  expect(await announcement.json()).toMatchObject({ authorAvatar: "color:moss" });
  expect(await (await request(`${room}/members`, student.cookie)).json()).toMatchObject({
    teacher: { avatar: "color:moss" },
    items: [{ id: student.userId, avatar }],
  });
});

it("keeps posts readable for invalid avatar tokens and deleted authors (#1040)", async () => {
  const { classroomId, code } = await classroomWithActivity(owner, "Avatar fallback", topicId);
  const student = await registerStudent(code, "Author");
  const posts = `/classrooms/${classroomId}/posts`;
  await run(env.DB, "UPDATE users SET avatar = 'image:broken' WHERE id = $id", { id: student.userId });
  const post = await request(posts, student.cookie, "POST", { body: "Question" });
  expect(await post.json()).toMatchObject({ authorName: "Author", authorAvatar: null });
  expect(await (await request(`/classrooms/${classroomId}/members`, owner)).json()).toMatchObject({
    items: [{ id: student.userId, avatar: null }],
  });
  await run(env.DB, "DELETE FROM users WHERE id = $id", { id: student.userId });
  expect(await (await request(posts, owner)).json()).toMatchObject({
    items: [{ body: "Question", authorId: null, authorName: null, authorAvatar: null }],
  });
});

it("#555 keeps delayed announcements unread even after a newer read marker outlives a deletion", async () => {
  const { classroomId, code } = await classroomWithActivity(owner, "Delayed notices", topicId);
  const reader = await registerStudent(code, "Notice reader");
  const path = `/classrooms/${classroomId}/announcements`;
  const notice = idSchema.extend({ createdAt: z.string() });
  async function post(body: string, key?: string) {
    const response = await request(path, owner, "POST", { body }, key);
    expect(response.status).toBe(201);
    return notice.parse(await response.json());
  }
  async function expectUnread(id: string) {
    const rooms = await request("/classrooms", reader.cookie);
    expect(await rooms.json()).toContainEqual(expect.objectContaining({ id: classroomId, unreadAnnouncementId: id }));
  }
  const first = await post("On screen");
  await run(env.DB, "UPDATE classroom_announcements SET created_at = $at WHERE id = $id", {
    id: first.id,
    at: "2099-12-31T23:59:59.999Z",
  });
  expect(pageSchema.parse(await (await request(path, reader.cookie)).json()).items).toEqual([{ id: first.id }]);

  const key = crypto.randomUUID();
  const second = await post("Delayed", key);
  expect(second.createdAt).toBe("2100-01-01T00:00:00.000Z");
  expect(await post("Delayed", key)).toEqual(second);
  expect((await request(`${path}/${first.id}/seen`, reader.cookie, "POST")).status).toBe(204);
  await expectUnread(second.id);

  const page = pageSchema.parse(await (await request(`${path}?limit=1`, reader.cookie)).json());
  expect(page.items).toEqual([{ id: second.id }]);
  const cursor = encodeURIComponent(must(page.nextCursor, "announcements cursor"));
  const last = await request(`${path}?limit=1&cursor=${cursor}`, reader.cookie);
  expect(pageSchema.parse(await last.json())).toEqual({ items: [{ id: first.id }], nextCursor: null });

  expect((await request(`${path}/${second.id}/seen`, reader.cookie, "POST")).status).toBe(204);
  expect((await request(`${path}/${second.id}`, owner, "DELETE")).status).toBe(204);
  const third = await post("After deletion");
  expect(third.createdAt).toBe("2100-01-01T00:00:00.001Z");
  await expectUnread(third.id);
});

it("#555 returns one unread marker per classroom alongside every live activity", async () => {
  const { classroomId, code, activityId } = await classroomWithActivity(owner, "Parallel notices", topicId);
  const reader = await registerStudent(code, "Reader");
  const second = await startActivity(owner, classroomId, topicId);
  await startActivity(owner, classroomId, topicId, "test");
  const path = `/classrooms/${classroomId}/announcements`;
  const posted = await request(path, owner, "POST", { body: "For both groups" });
  expect(posted.status).toBe(201);
  const notice = idSchema.parse(await posted.json());
  const rooms = z.array(ClassroomSummarySchema).parse(await (await request("/classrooms", reader.cookie)).json());
  expect(rooms.filter((room) => room.id === classroomId)).toMatchObject([
    { unreadAnnouncementId: notice.id, currentActivities: [{ activityId }, { activityId: second.activityId }] },
  ]);
});

it("#555 keeps announcement watermarks private to the member and classroom and never moves them backwards", async () => {
  const { classroomId, code } = await classroomWithActivity(owner, "Room notices", topicId);
  const reader = await registerStudent(code, "First reader");
  const peer = await registerStudent(code, "Other reader");
  const other = await createClassroom(owner, "Other notices");
  const path = `/classrooms/${classroomId}/announcements`;
  async function unread(cookie: string) {
    const rooms = z
      .array(idSchema.extend({ unreadAnnouncementId: z.string().optional() }))
      .parse(await (await request("/classrooms", cookie)).json());
    return must(
      rooms.find((room) => room.id === classroomId),
      "room summary",
    ).unreadAnnouncementId;
  }
  async function post(to: string, body: string) {
    const response = await request(to, owner, "POST", { body });
    expect(response.status).toBe(201);
    return idSchema.parse(await response.json()).id;
  }
  const seen = (itemId: string, cookie = reader.cookie) => request(`${path}/${itemId}/seen`, cookie, "POST");
  expect(await unread(reader.cookie)).toBeUndefined();
  const first = await post(path, "Read this first");
  expect(await unread(reader.cookie)).toBe(first);
  expect(await unread(owner)).toBeUndefined();
  expect((await seen(first, "")).status).toBe(401);
  expect((await seen(first, (await signup("Visitor")).cookie)).status).toBe(403);
  const unrelated = await post(`/classrooms/${other.classroomId}/announcements`, "Separate classroom");
  expect((await seen(unrelated)).status).toBe(404);
  expect(await unread(reader.cookie)).toBe(first);
  expect((await seen(first)).status).toBe(204);
  expect(await unread(reader.cookie)).toBeUndefined();
  expect(await unread(peer.cookie)).toBe(first);
  const second = await post(path, "More news");
  expect((await seen(first)).status).toBe(204);
  expect(await unread(reader.cookie)).toBe(second);
  expect((await seen(second)).status).toBe(204);
  expect((await seen(first)).status).toBe(204);
  expect(await unread(reader.cookie)).toBeUndefined();
  expect(await unread(peer.cookie)).toBe(second);
  expect((await request(`${path}/${second}`, owner, "DELETE")).status).toBe(204);
  expect(await unread(reader.cookie)).toBeUndefined();
  expect(await unread(peer.cookie)).toBe(first);
});

it("paginates root posts, deduplicates creates, and cascades replies", async () => {
  const { classroomId, code } = await classroomWithActivity(owner, "Discussion", topicId);
  const student = await registerStudent(code, "Discussion author");
  const posts = `/classrooms/${classroomId}/posts`;
  const key = crypto.randomUUID();
  const first = await request(posts, student.cookie, "POST", { body: "first" }, key);
  expect(first.status).toBe(201);
  const { id } = idSchema.parse(await first.json());
  const replay = await request(posts, student.cookie, "POST", { body: "first" }, key);
  expect(idSchema.parse(await replay.json()).id).toBe(id);
  expect((await request(posts, student.cookie, "POST", { body: "different" }, key)).status).toBe(409);
  expect((await request(posts, owner, "POST", { body: "second" })).status).toBe(201);

  const page = pageSchema.parse(await (await request(`${posts}?limit=1`, student.cookie)).json());
  const next = must(page.nextCursor, "posts cursor");
  const last = pageSchema.parse(
    await (await request(`${posts}?limit=1&cursor=${encodeURIComponent(next)}`, student.cookie)).json(),
  );
  expect([...page.items, ...last.items].map((post) => post.id)).toEqual(expect.arrayContaining([id]));
  expect(must(page.items[0], "first page item").id).not.toBe(must(last.items[0], "last page item").id);
  expect(last.nextCursor).toBeNull();

  const reply = await request(`${posts}/${id}/replies`, owner, "POST", { body: "reply" });
  expect(reply.status).toBe(201);
  const replyId = idSchema.parse(await reply.json()).id;
  expect((await request(`${posts}/${replyId}/replies`, owner, "POST", { body: "nested" })).status).toBe(404);
  expect((await request(`${posts}/${id}`, student.cookie, "DELETE")).status).toBe(204);
  expect((await request(`${posts}/${id}/replies`, student.cookie)).status).toBe(404);
  expect(await one(env.DB, "SELECT id FROM classroom_posts WHERE id = $id", { id: replyId })).toBeNull();
});

it("keeps a removed student’s personal report and revokes their classroom and chat access", async () => {
  const { classroomId, code, activityId } = await classroomWithActivity(owner, "Reports", topicId);
  const student = await registerStudent(code, "Report subject");
  const participant = await participantIdOf(activityId, student.cookie);
  const outsider = await signup("Report outsider");
  const at = new Date().toISOString();
  await run(
    env.DB,
    "INSERT INTO reports (activity_id, status, teacher_report, student_reports, created_at, updated_at) VALUES ($id, 'partial', $teacher, $reports, $at, $at)",
    {
      id: activityId,
      at,
      teacher: JSON.stringify({ topicTitle: "Topic", classReport: null }),
      reports: JSON.stringify({
        [participant]: {
          participantName: "Report subject",
          pseudonym: "P01",
          analysis: null,
          violations: [],
          positions: [],
        },
      }),
    },
  );
  const liveResponse = await routeAgentRequest(
    new Request(`https://example.com/agents/chat/${activityId}:${participant}`, {
      headers: {
        Upgrade: "websocket",
        "Sec-WebSocket-Protocol": SOCRATES_WS_PROTOCOL,
        Cookie: student.cookie,
      },
    }),
    env,
  );
  const liveSocket = must(liveResponse?.webSocket, "authorized chat websocket");
  const incoming = frames(liveSocket);
  const terminated = new Promise<number>((resolve) =>
    liveSocket.addEventListener("close", (event) => resolve(event.code)),
  );
  liveSocket.accept();
  await incoming.until((messages) => messages.some((m) => m.type === "event" && m.event === "hello"));

  expect((await request(`/classrooms/${classroomId}/members/${student.userId}`, owner, "DELETE")).status).toBe(204);
  expect(await terminated).toBe(1008);
  expect((await request(`/classrooms/${classroomId}/members`, student.cookie)).status).toBe(403);
  expect((await request(`/activities/${activityId}/report`, outsider.cookie)).status).toBe(403);
  const personal = await request(`/activities/${activityId}/report`, student.cookie);
  expect(personal.status).toBe(200);
  const personalBody = ReportStatusResponseSchema.parse(await personal.json());
  if (personalBody.status !== "ready" && personalBody.status !== "partial") throw new Error("report unsettled");
  expect(personalBody.report).toMatchObject({ role: "student", participantName: "Report subject" });
  expect(await (await request("/me/reports", student.cookie)).json()).toMatchObject({ items: [{ activityId }] });

  const response = await routeAgentRequest(
    new Request(`https://example.com/agents/chat/${activityId}:${participant}`, {
      headers: {
        Upgrade: "websocket",
        "Sec-WebSocket-Protocol": SOCRATES_WS_PROTOCOL,
        Cookie: student.cookie,
      },
    }),
    env,
  );
  const socket = must(response?.webSocket, "chat websocket");
  const closed = new Promise<number>((resolve) => socket.addEventListener("close", (event) => resolve(event.code)));
  socket.accept();
  expect(await closed).toBe(1008);
});

it("notifies authorized classroom sockets and closes a removed member’s connection", async () => {
  const { classroomId, code } = await classroomWithActivity(owner, "Events", topicId);
  const student = await registerStudent(code, "Socket member");
  const endpoint = `/api/classrooms/${classroomId}/events`;
  expect(
    (
      await call(endpoint, {
        headers: {
          Upgrade: "websocket",
          "Sec-WebSocket-Protocol": SOCRATES_WS_PROTOCOL,
          Cookie: student.cookie,
          Origin: "https://foreign.test",
        },
      })
    ).status,
  ).toBe(403);
  const response = await call(endpoint, {
    headers: {
      Upgrade: "websocket",
      "Sec-WebSocket-Protocol": SOCRATES_WS_PROTOCOL,
      Cookie: student.cookie,
      Origin: "http://worker.test",
    },
  });
  expect(response.status).toBe(101);
  const socket = must(response.webSocket, "classroom websocket");
  const read = () =>
    new Promise<unknown>((resolve) =>
      socket.addEventListener("message", (event) => resolve(JSON.parse(String(event.data))), { once: true }),
    );
  const ready = read();
  socket.accept();
  expect(await ready).toEqual({ type: "ready" });
  const changed = read();
  expect((await request(`/classrooms/${classroomId}/posts`, owner, "POST", { body: "event" })).status).toBe(201);
  expect(await changed).toEqual({ type: "classroom.changed", resource: "posts" });
  const activityStarted = read();
  expect(
    (
      await request(`/classrooms/${classroomId}/activities`, owner, "POST", {
        topicId,
        mode: "live",
        reportAxes: "ai",
      })
    ).status,
  ).toBe(201);
  expect(await activityStarted).toEqual({ type: "classroom.changed", resource: "activities" });
  const closed = new Promise<number>((resolve) => socket.addEventListener("close", (event) => resolve(event.code)));
  expect((await request(`/classrooms/${classroomId}/members/${student.userId}`, owner, "DELETE")).status).toBe(204);
  expect(await closed).toBe(1008);
});

it("#435: history returns only in-flight percentages for each visible finished activity", async () => {
  const { classroomId, activityId, code } = await classroomWithActivity(owner, "Report progress", topicId);
  const student = await registerStudent(code, "Report reader");
  const second = await startActivity(owner, classroomId, topicId);
  const active = await startActivity(owner, classroomId, topicId);
  const hidden = await startActivity(owner, classroomId, topicId, "test");
  const history = `/classrooms/${classroomId}/activities`;
  const at = new Date().toISOString();
  await run(env.DB, "UPDATE activities SET finished_at = $at WHERE classroom_id = $cid AND id IS NOT $active", {
    at,
    cid: classroomId,
    active: active.activityId,
  });
  const read = async (cookie: string) => {
    const result = await request(history, cookie);
    expect(result.status).toBe(200);
    const body = await result.json();
    expect(JSON.stringify(body)).not.toContain("private-analysis");
    return z.object({ items: z.array(idSchema.extend({ reportProgress: z.number().optional() })) }).parse(body).items;
  };
  expect(await read(owner)).toContainEqual({ id: activityId, reportProgress: 0 });
  await run(
    env.DB,
    `INSERT INTO reports (activity_id, status, progress, started_at, created_at, updated_at) VALUES
       ($id, 'generating', 64, $at, $at, $at),
       ($second, 'pending', 0, NULL, $at, $at),
       ($hidden, 'generating', 27, $at, $at, $at)`,
    { id: activityId, second: second.activityId, hidden: hidden.activityId, at },
  );
  const visible = [
    { id: activityId, reportProgress: 64 },
    { id: second.activityId, reportProgress: 0 },
    { id: active.activityId },
  ];
  const teacherRows = await read(owner);
  expect(teacherRows).toEqual(expect.arrayContaining([...visible, { id: hidden.activityId, reportProgress: 27 }]));
  const studentRows = await read(student.cookie);
  expect(studentRows).toHaveLength(visible.length);
  expect(studentRows).toEqual(expect.arrayContaining(visible));
  await run(
    env.DB,
    `UPDATE reports SET status = 'ready', teacher_report = 'private-analysis', student_reports = 'private-analysis'
     WHERE activity_id = $id`,
    { id: activityId },
  );
  const old = "2020-01-01T00:00:00.000Z";
  await run(env.DB, "UPDATE activities SET finished_at = $old WHERE id = $id", { id: second.activityId, old });
  await run(env.DB, "UPDATE reports SET updated_at = $old WHERE activity_id = $id", { id: second.activityId, old });
  expect(await read(student.cookie)).toEqual(
    expect.arrayContaining([{ id: activityId }, { id: second.activityId }, { id: active.activityId }]),
  );
  expect(await read(owner)).toContainEqual({ id: activityId });
  for (const status of ["partial", "failed"]) {
    await run(env.DB, "UPDATE reports SET status = $status WHERE activity_id = $id", { id: activityId, status });
    expect(await read(student.cookie)).toContainEqual({ id: activityId });
  }
  expect(await one(env.DB, "SELECT status FROM reports WHERE activity_id = $id", { id: second.activityId })).toEqual({
    status: "pending",
  });
});
