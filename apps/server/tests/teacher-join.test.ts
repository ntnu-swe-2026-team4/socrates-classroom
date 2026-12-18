import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { beforeAll, describe, expect, it } from "vitest";
import { inject } from "vitest";
import { one, run } from "@socrates/lib/d1";
import { z } from "zod";
import { ClassroomSummarySchema, InviteJoinedSchema, JoinResultSchema } from "@socrates/contract";
import { seedFixture } from "../src/seed";
import {
  call,
  classroomWithActivity,
  cookieOf,
  createClassroom,
  field,
  joinGuest,
  registerStudent,
  rows,
  startActivity,
  str,
  systemTopicId,
} from "./helpers";

let teacherCookie: string;
let classroomId: string;
let classroomCode: string;
let activityId: string;

const migrations = inject("d1Migrations");

async function rosterSize(classroom = classroomId): Promise<number> {
  const row = await one<{ n: number }>(env.DB, "SELECT COUNT(*) AS n FROM members WHERE classroom_id = $cid", {
    cid: classroom,
  });
  return row?.n ?? 0;
}

async function participantCount(): Promise<number> {
  const row = await one<{ n: number }>(
    env.DB,
    "SELECT COUNT(*) AS n FROM activity_participants WHERE activity_id = $aid AND kind <> 'teacher'",
    { aid: activityId },
  );
  return row?.n ?? 0;
}

function mustSummary(value: z.infer<typeof ClassroomSummarySchema> | undefined) {
  if (!value) throw new Error("expected classroom summary");
  return value;
}

async function summaryOf(cookie: string, classroom = classroomId) {
  const res = await call("/api/classrooms", { headers: { Cookie: cookie } });
  expect(res.status).toBe(200);
  const summaries = z.array(ClassroomSummarySchema).parse(await res.json());
  return mustSummary(summaries.find((entry) => entry.id === classroom));
}

async function createClassroomInvite(scope: "classroom" | "classroom_activity") {
  const res = await call(`/api/classrooms/${classroomId}/invites`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: teacherCookie },
    body: JSON.stringify(scope === "classroom" ? { scope } : { scope, activityId }),
  });
  expect(res.status).toBe(201);
  return { token: str(await res.json(), "token"), scope };
}

async function redeemClassroomInvite(token: string, cookie?: string): Promise<Response> {
  return await call(`/api/classroom-invites/${token}/join`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(cookie === undefined ? {} : { Cookie: cookie }) },
    body: JSON.stringify({ tosAccepted: true }),
  });
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
  const login = await call("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "demo@socrates.tw", password: "demo-demo" }),
  });
  expect(login.status).toBe(200);
  teacherCookie = cookieOf(login);
  const created = await classroomWithActivity(teacherCookie, "老師加入班");
  classroomId = created.classroomId;
  classroomCode = created.code;
  activityId = created.activityId;
});

describe("teacher joining own classroom (#772)", () => {
  it("join code: the teacher is neither a roster member nor an activity participant", async () => {
    const student = await registerStudent(classroomCode, "班上唯一");
    const studentJoin = await call("/api/join", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: student.cookie },
      body: JSON.stringify({ code: classroomCode, tosAccepted: true }),
    });
    expect(studentJoin.status).toBe(200);
    expect(JoinResultSchema.parse(await studentJoin.json()).kind).toBe("member");
    expect(await rosterSize()).toBe(1);

    const teacherJoin = await call("/api/join", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: teacherCookie },
      body: JSON.stringify({ code: classroomCode, tosAccepted: true }),
    });
    expect(teacherJoin.status).toBe(200);
    const joined = JoinResultSchema.parse(await teacherJoin.json());
    if (joined.kind !== "teacher") throw new Error("expected teacher join result");
    expect(joined.activityId).toBe(activityId);
    expect(joined.classroomId).toBe(classroomId);
    expect(joined.user.id.length).toBeGreaterThan(0);

    expect(await rosterSize()).toBe(1);
    expect(await participantCount()).toBe(1);

    const summary = await summaryOf(teacherCookie);
    expect(summary.memberCount).toBe(1);
    expect(summary.role).toBe("teacher");

    const roster = await call(`/api/classrooms/${classroomId}/members`, { headers: { Cookie: teacherCookie } });
    expect(roster.status).toBe(200);
    const rosterPage: unknown = await roster.json();
    expect(Array.isArray(field(rosterPage, "items"))).toBe(true);
    expect(rows(field(rosterPage, "items"))).toHaveLength(1);
  });

  it("repeated teacher joins stay idempotent without writing", async () => {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const res = await call("/api/join", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: teacherCookie },
        body: JSON.stringify({ code: classroomCode, tosAccepted: true }),
      });
      expect(res.status).toBe(200);
      expect(JoinResultSchema.parse(await res.json()).kind).toBe("teacher");
    }
    expect(await rosterSize()).toBe(1);
    expect(await participantCount()).toBe(1);
  });

  it("activity invite: the teacher is not handed a guest participant", async () => {
    const invite = await call(`/api/activities/${activityId}/invites`, {
      method: "POST",
      headers: { Cookie: teacherCookie },
    });
    expect(invite.status).toBe(200);
    const token = str(await invite.json(), "token");

    const teacherRedeem = await call(`/api/invites/${token}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: teacherCookie },
      body: JSON.stringify({ tosAccepted: true }),
    });
    expect(teacherRedeem.status).toBe(200);
    const joined = InviteJoinedSchema.parse(await teacherRedeem.json());
    if (joined.kind !== "teacher") throw new Error("expected teacher join result");
    expect(joined.activityId).toBe(activityId);
    expect(joined.classroomId).toBe(classroomId);

    const guest = await joinGuest(classroomCode, "訪客跟著進來");
    expect(guest.activityId).toBe(activityId);
    expect(await participantCount()).toBe(2);
  });

  it("classroom-only invite: teacher redemption returns the classroom without joining", async () => {
    const invite = await createClassroomInvite("classroom");
    const res = await redeemClassroomInvite(invite.token, teacherCookie);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      classroomId,
      activityId: null,
      participantId: null,
      displayName: null,
      kind: "teacher",
    });
    expect(await rosterSize()).toBe(1);
    expect(await participantCount()).toBe(2);
  });

  it("combined classroom invite: teacher redemption keeps participant fields null even when a slot row carries the teacher uid", async () => {
    await run(
      env.DB,
      `INSERT INTO activity_participants (activity_id, id, user_id, kind, display_name, tos_accepted_at, joined_at)
       VALUES ($aid, 'p_slot_t', (SELECT teacher_id FROM classrooms WHERE id = $cid), 'teacher', '示範槽位', $at, $at)`,
      { aid: activityId, cid: classroomId, at: new Date().toISOString() },
    );
    const invite = await createClassroomInvite("classroom_activity");
    const res = await redeemClassroomInvite(invite.token, teacherCookie);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      classroomId,
      activityId,
      participantId: null,
      displayName: null,
      kind: "teacher",
    });
    expect(await participantCount()).toBe(2);
    await run(env.DB, "DELETE FROM activity_participants WHERE id = 'p_slot_t'");
  });

  it("combined classroom invite: a student joins as member while the teacher does not join", async () => {
    const invite = await createClassroomInvite("classroom_activity");
    const teacherRedeem = await redeemClassroomInvite(invite.token, teacherCookie);
    expect(teacherRedeem.status).toBe(200);
    expect(await teacherRedeem.json()).toEqual({
      classroomId,
      activityId,
      participantId: null,
      displayName: null,
      kind: "teacher",
    });
    expect(await rosterSize()).toBe(1);
    expect(await participantCount()).toBe(2);

    const student = await registerStudent(classroomCode, "組合邀請生");
    const studentRedeem = await redeemClassroomInvite(invite.token, student.cookie);
    expect(studentRedeem.status).toBe(200);
    const studentBody: unknown = await studentRedeem.json();
    expect(field(studentBody, "kind")).toBe("member");
    expect(str(studentBody, "participantId").length).toBeGreaterThan(0);
    expect(await rosterSize()).toBe(2);
    expect(await participantCount()).toBe(3);
    await call(`/api/classrooms/${classroomId}/members/${student.userId}`, {
      method: "DELETE",
      headers: { Cookie: teacherCookie },
    });
    expect(await rosterSize()).toBe(1);
  });

  it("the same account joining another teacher's classroom still becomes a member", async () => {
    const otherLogin = await call("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "chen@socrates.tw", password: "demo-demo" }),
    });
    expect(otherLogin.status).toBe(200);
    const otherClassroom = await classroomWithActivity(cookieOf(otherLogin), "陳老師的班");

    const join = await call("/api/join", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: teacherCookie },
      body: JSON.stringify({ code: otherClassroom.code, tosAccepted: true }),
    });
    expect(join.status).toBe(200);
    expect(JoinResultSchema.parse(await join.json()).kind).toBe("member");
    expect(await rosterSize(otherClassroom.classroomId)).toBe(1);
    await run(env.DB, "DELETE FROM members WHERE classroom_id = $cid", { cid: otherClassroom.classroomId });
  });

  it("the storage guard rejects writing the classroom teacher into members", async () => {
    await expect(
      run(
        env.DB,
        `INSERT INTO members (classroom_id, user_id, name, tos_accepted_at, joined_at)
         VALUES ($cid, (SELECT teacher_id FROM classrooms WHERE id = $cid), '老師本人', $at, $at)`,
        { cid: classroomId, at: new Date().toISOString() },
      ),
    ).rejects.toThrow(/members\.classroom_teacher_not_allowed/);
    expect(await rosterSize()).toBe(1);
  });

  it("registering with a join code cannot take over the teacher account into the roster", async () => {
    const staleTeacherEmail = `stale-teacher-${Date.now()}@socrates.tw`;
    const staleClassroom = await createClassroom(teacherCookie, "過時帳號班");
    const topic = await systemTopicId(teacherCookie);
    await startActivity(teacherCookie, staleClassroom.classroomId, topic);
    await run(
      env.DB,
      `INSERT INTO users (id, name, email, password_hash, lang, created_at)
       VALUES ('u_stale_t', '過時老師', $email, 'x', 'zh', $at)`,
      { email: staleTeacherEmail, at: new Date(Date.now() - 100 * 24 * 3600 * 1000).toISOString() },
    );
    await run(env.DB, "UPDATE classrooms SET teacher_id = 'u_stale_t' WHERE id = $cid", {
      cid: staleClassroom.classroomId,
    });

    const res = await call("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: staleClassroom.code,
        email: staleTeacherEmail,
        password: "Pw7qx9Kz2Vt!mQe",
        name: "接管老師帳號",
        tosAccepted: true,
      }),
    });
    expect(res.status).toBe(409);
    expect(str(await res.json(), "code")).toBe("conflict");
    expect(await rosterSize(staleClassroom.classroomId)).toBe(0);
    const staleTeacher = await one<{
      name: string;
      password_hash: string;
      created_at: string;
      session_version: number;
    }>(env.DB, "SELECT name, password_hash, created_at, session_version FROM users WHERE email = $email", {
      email: staleTeacherEmail,
    });
    expect(staleTeacher).toMatchObject({ name: "過時老師", password_hash: "x", session_version: 0 });
  });
});
