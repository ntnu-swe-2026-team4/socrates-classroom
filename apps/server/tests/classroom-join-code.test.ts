import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { beforeAll, describe, expect, it } from "vitest";
import { inject } from "vitest";
import { all } from "@socrates/lib/d1";
import {
  ActivityInfoSchema,
  ActivityLiveSchema,
  ClassroomJoinCodeSchema,
  ClassroomSummarySchema,
  JoinInfoSchema,
  JoinResultSchema,
} from "@socrates/contract";
import { z } from "zod";
import { seedFixture } from "../src/seed";
import { call, cookieOf, createClassroom, startActivity, str, systemTopicId } from "./helpers";

const migrations = inject("d1Migrations");

let teacher: string;
let student: string;
let otherTeacher: string;
let systemTopic: string;

function jsonInit(body: unknown, cookie?: string): RequestInit {
  return {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(body),
  };
}

async function login(email: string): Promise<string> {
  const res = await call("/api/auth/login", jsonInit({ email, password: "demo-demo" }));
  expect(res.status).toBe(200);
  return cookieOf(res);
}

async function memberRows(classroomId: string): Promise<Array<{ user_id: string }>> {
  return await all<{ user_id: string }>(env.DB, "SELECT user_id FROM members WHERE classroom_id = $cid", {
    cid: classroomId,
  });
}

async function participantRows(activityId: string): Promise<Array<{ user_id: string | null; kind: string }>> {
  return await all<{ user_id: string | null; kind: string }>(
    env.DB,
    "SELECT user_id, kind FROM activity_participants WHERE activity_id = $aid",
    { aid: activityId },
  );
}

async function summaryOf(cookie: string, classroomId: string) {
  const res = await call("/api/classrooms", { headers: { Cookie: cookie } });
  expect(res.status).toBe(200);
  const summaries = z.array(ClassroomSummarySchema).parse(await res.json());
  const found = summaries.find((entry) => entry.id === classroomId);
  if (!found) throw new Error("expected classroom summary");
  return found;
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
  teacher = await login("demo@socrates.tw");
  otherTeacher = await login("chen@socrates.tw");
  student = await login("student-a@socrates.tw");
  systemTopic = await systemTopicId(teacher);
});

describe("#569 classroom join code on empty and multi-activity classrooms", () => {
  it("previews and enrolls signed-in students in an empty classroom while guests are sent to sign-in", async () => {
    const classroom = await createClassroom(teacher, "空教室入班");
    const preview = await call(`/api/join/${classroom.code}`);
    expect(preview.status).toBe(200);
    expect(JoinInfoSchema.parse(await preview.json())).toEqual({
      scope: "classroom",
      code: classroom.code,
      classroomName: "空教室入班",
      activities: [],
    });

    const guest = await call("/api/join", jsonInit({ code: classroom.code, name: "空班訪客", tosAccepted: true }));
    expect(guest.status).toBe(401);
    expect(str(await guest.json(), "code")).toBe("unauthorized");
    expect(guest.headers.get("Set-Cookie")).toBeNull();
    expect(await memberRows(classroom.classroomId)).toEqual([]);

    const testActivity = await startActivity(teacher, classroom.classroomId, systemTopic, "test");
    expect(await (await call(`/api/join/${classroom.code}`)).json()).toMatchObject({ activities: [] });
    expect(
      (await call("/api/join", jsonInit({ code: classroom.code, name: "測試班訪客", tosAccepted: true }))).status,
    ).toBe(401);
    expect(await participantRows(testActivity.activityId)).toEqual([]);

    const noConsent = await call("/api/join", jsonInit({ code: classroom.code, tosAccepted: false }, student));
    expect(noConsent.status).toBe(422);
    expect(str(await noConsent.json(), "code")).toBe("tos_required");
    expect(await memberRows(classroom.classroomId)).toEqual([]);

    const join = () => call("/api/join", jsonInit({ code: classroom.code, tosAccepted: true }, student));
    for (const response of await Promise.all([join(), join()])) {
      expect(response.status).toBe(200);
      const result = JoinResultSchema.parse(await response.json());
      expect(result).toMatchObject({
        kind: "classroom_only",
        user: { id: "u_fx_student_a", name: "王小明" },
        classroomId: classroom.classroomId,
        activityId: null,
      });
      expect(result).not.toHaveProperty("participantId");
    }
    expect(await memberRows(classroom.classroomId)).toEqual([{ user_id: "u_fx_student_a" }]);
    expect(await participantRows(testActivity.activityId)).toEqual([]);
    expect(await summaryOf(student, classroom.classroomId)).toMatchObject({
      role: "student",
      currentActivities: [],
    });

    const live = await startActivity(teacher, classroom.classroomId, systemTopic, "live");
    const joined = await call("/api/join", jsonInit({ code: classroom.code, tosAccepted: true }, student));
    expect(joined.status).toBe(200);
    const joinedBody = JoinResultSchema.parse(await joined.json());
    expect(joinedBody).toMatchObject({ kind: "member", activityId: live.activityId });
    if (joinedBody.kind !== "member") throw new Error("expected member join");
    expect(joinedBody.participantId.length).toBeGreaterThan(0);
  });

  it("sends signed-in students to the classroom page when multiple live activities run and keeps guest selection", async () => {
    const classroom = await createClassroom(teacher, "多活動入班");
    const topicA = await call(
      `/api/classrooms/${classroom.classroomId}/topics`,
      jsonInit(
        { title: "甲題", statement: "甲", prompts: [], axes: [{ name: "甲", left: "左", right: "右" }] },
        teacher,
      ),
    );
    expect(topicA.status).toBe(201);
    const topicB = await call(
      `/api/classrooms/${classroom.classroomId}/topics`,
      jsonInit(
        { title: "乙題", statement: "乙", prompts: [], axes: [{ name: "乙", left: "左", right: "右" }] },
        teacher,
      ),
    );
    expect(topicB.status).toBe(201);
    const activityA = await startActivity(teacher, classroom.classroomId, str(await topicA.json(), "id"));
    const activityB = await startActivity(teacher, classroom.classroomId, str(await topicB.json(), "id"));

    const preview = JoinInfoSchema.parse(await (await call(`/api/join/${classroom.code}`)).json());
    expect(preview.scope).toBe("classroom");
    if (preview.scope !== "classroom") throw new Error("expected classroom scope");
    expect(preview.activities.map((activity) => activity.activityId)).toEqual([
      activityA.activityId,
      activityB.activityId,
    ]);

    const direct = await call("/api/join", jsonInit({ code: classroom.code, tosAccepted: true }, student));
    expect(direct.status).toBe(200);
    expect(JoinResultSchema.parse(await direct.json())).toMatchObject({
      kind: "classroom_only",
      user: { id: "u_fx_student_a", name: "王小明" },
      classroomId: classroom.classroomId,
      activityId: null,
    });
    expect(await memberRows(classroom.classroomId)).toEqual([{ user_id: "u_fx_student_a" }]);
    expect(await participantRows(activityA.activityId)).toEqual([]);
    expect(await participantRows(activityB.activityId)).toEqual([]);

    const chosen = await call(
      "/api/join",
      jsonInit({ code: classroom.code, activityId: activityB.activityId, tosAccepted: true }, student),
    );
    expect(chosen.status).toBe(200);
    expect(await chosen.json()).toMatchObject({ kind: "member", activityId: activityB.activityId });
    expect(await participantRows(activityB.activityId)).toEqual([{ user_id: "u_fx_student_a", kind: "member" }]);

    const ambiguousGuest = await call(
      "/api/join",
      jsonInit({ code: classroom.code, name: "猶豫訪客", tosAccepted: true }),
    );
    expect(ambiguousGuest.status).toBe(422);
    expect(str(await ambiguousGuest.json(), "code")).toBe("validation");
    const pickedGuest = await call(
      "/api/join",
      jsonInit({ code: classroom.code, activityId: activityA.activityId, name: "甲訪客", tosAccepted: true }),
    );
    expect(pickedGuest.status).toBe(200);
    expect(await pickedGuest.json()).toMatchObject({ kind: "guest", activityId: activityA.activityId });
  });

  it("still enrolls signed-in students after every live activity ends but keeps guests out", async () => {
    const classroom = await createClassroom(teacher, "活動結束後");
    const started = await startActivity(teacher, classroom.classroomId, systemTopic);
    for (const activityId of [started.activityId]) {
      const finish = await call(`/api/activities/${activityId}/finish`, jsonInit({}, teacher));
      expect(finish.status).toBe(202);
    }
    const guest = await call("/api/join", jsonInit({ code: classroom.code, name: "結束後訪客", tosAccepted: true }));
    expect(guest.status).toBe(409);
    expect(str(await guest.json(), "code")).toBe("activity_finished");
    expect(await participantRows(started.activityId)).toEqual([]);

    const late = await call("/api/join", jsonInit({ code: classroom.code, tosAccepted: true }, otherTeacher));
    expect(late.status).toBe(200);
    expect(await late.json()).toMatchObject({
      kind: "classroom_only",
      user: { id: "u_fx_chen" },
      activityId: started.activityId,
    });
    expect(await memberRows(classroom.classroomId)).toContainEqual({ user_id: "u_fx_chen" });
    expect(await participantRows(started.activityId)).toEqual([]);
  });

  it("rejects explicit test, other-classroom and unknown activity ids before enrolling", async () => {
    const classroom = await createClassroom(teacher, "尚未開課");
    const testActivity = await startActivity(teacher, classroom.classroomId, systemTopic, "test");
    const other = await createClassroom(teacher, "另一班");
    const otherLive = await startActivity(teacher, other.classroomId, systemTopic);
    for (const activityId of [testActivity.activityId, otherLive.activityId, "missing-activity"]) {
      const response = await call(
        "/api/join",
        jsonInit({ code: classroom.code, activityId, tosAccepted: true }, otherTeacher),
      );
      expect(response.status).toBe(404);
      expect(str(await response.json(), "code")).toBe("not_found");
    }
    expect(await memberRows(classroom.classroomId)).toEqual([]);
  });

  it("issues a collision-free activity six-code and exposes activity vs classroom scope", async () => {
    const classroom = await createClassroom(teacher, "活動碼預覽");
    const liveA = await startActivity(teacher, classroom.classroomId, systemTopic, "live");
    const liveB = await startActivity(teacher, classroom.classroomId, systemTopic, "live");
    const test = await startActivity(teacher, classroom.classroomId, systemTopic, "test");
    expect(liveA.joinCode).toMatch(/^[a-z2-9]{6}$/);
    expect(liveA.joinCode).not.toBe(classroom.code);
    expect(liveA.joinUrl?.endsWith(`/join/${liveA.joinCode}`)).toBe(true);
    expect(liveB.joinCode).not.toBe(liveA.joinCode);
    expect(test.joinCode).toBeNull();
    expect(test.joinUrl).toBeNull();

    const activityPreview = JoinInfoSchema.parse(await (await call(`/api/join/${liveA.joinCode}`)).json());
    expect(activityPreview).toMatchObject({ scope: "activity", code: liveA.joinCode, classroomName: "活動碼預覽" });
    if (activityPreview.scope !== "activity") throw new Error("expected activity scope");
    expect(activityPreview.activity.activityId).toBe(liveA.activityId);

    const classroomPreview = JoinInfoSchema.parse(await (await call(`/api/join/${classroom.code}`)).json());
    expect(classroomPreview).toMatchObject({ scope: "classroom", code: classroom.code });
    if (classroomPreview.scope !== "classroom") throw new Error("expected classroom scope");
    expect(classroomPreview.activities.map((activity) => activity.activityId)).toEqual([
      liveA.activityId,
      liveB.activityId,
    ]);

    const teacherInfo = ActivityInfoSchema.parse(
      await (await call(`/api/activities/${liveA.activityId}`, { headers: { Cookie: teacher } })).json(),
    );
    expect(teacherInfo).toMatchObject({ status: "active", joinCode: liveA.joinCode });
    if (teacherInfo.joinCode === null) throw new Error("expected teacher join code");
    expect(teacherInfo.joinUrl?.endsWith(`/join/${teacherInfo.joinCode}`)).toBe(true);
    const liveBoard = ActivityLiveSchema.parse(
      await (await call(`/api/activities/${liveA.activityId}/live`, { headers: { Cookie: teacher } })).json(),
    );
    expect(liveBoard).toMatchObject({ status: "active", joinCode: liveA.joinCode });

    const enrolled = await call("/api/join", jsonInit({ code: classroom.code, tosAccepted: true }, student));
    expect(enrolled.status).toBe(200);
    const studentInfo = ActivityInfoSchema.parse(
      await (await call(`/api/activities/${liveA.activityId}`, { headers: { Cookie: student } })).json(),
    );
    expect(studentInfo).toMatchObject({ status: "active", joinCode: null, joinUrl: null });
  });

  it("routes activity codes straight into the exact activity for guests, members and teachers", async () => {
    const classroom = await createClassroom(teacher, "活動碼加入");
    const topicB = await call(
      `/api/classrooms/${classroom.classroomId}/topics`,
      jsonInit(
        { title: "活動乙", statement: "乙", prompts: [], axes: [{ name: "乙", left: "左", right: "右" }] },
        teacher,
      ),
    );
    expect(topicB.status).toBe(201);
    const liveA = await startActivity(teacher, classroom.classroomId, systemTopic, "live");
    const liveB = await startActivity(teacher, classroom.classroomId, str(await topicB.json(), "id"), "live");
    if (!liveA.joinCode || !liveB.joinCode) throw new Error("expected activity join codes");

    const preview = JoinInfoSchema.parse(await (await call(`/api/join/${liveB.joinCode}`)).json());
    expect(preview).toMatchObject({ scope: "activity", code: liveB.joinCode, classroomName: "活動碼加入" });
    if (preview.scope !== "activity") throw new Error("expected activity scope");
    expect(preview.activity.activityId).toBe(liveB.activityId);
    expect(preview.activity.topic.title).toBe("活動乙");

    const guest = await call("/api/join", jsonInit({ code: liveB.joinCode, name: "乙場訪客", tosAccepted: true }));
    expect(guest.status).toBe(200);
    expect(await guest.json()).toMatchObject({ kind: "guest", activityId: liveB.activityId });
    expect(await participantRows(liveA.activityId)).toEqual([]);
    const guestRows = await participantRows(liveB.activityId);
    expect(guestRows).toHaveLength(1);
    expect(guestRows[0]).toMatchObject({ kind: "guest" });
    expect(guestRows[0]?.user_id).toEqual(expect.any(String));

    const memberJoin = await call("/api/join", jsonInit({ code: liveA.joinCode, tosAccepted: true }, student));
    expect(memberJoin.status).toBe(200);
    expect(JoinResultSchema.parse(await memberJoin.json())).toMatchObject({
      kind: "member",
      activityId: liveA.activityId,
    });
    expect(await memberRows(classroom.classroomId)).toEqual([{ user_id: "u_fx_student_a" }]);
    expect(await participantRows(liveA.activityId)).toEqual([{ user_id: "u_fx_student_a", kind: "member" }]);

    const teacherJoin = await call("/api/join", jsonInit({ code: liveA.joinCode, tosAccepted: true }, teacher));
    expect(teacherJoin.status).toBe(200);
    expect(await teacherJoin.json()).toMatchObject({
      kind: "teacher",
      activityId: liveA.activityId,
      classroomId: classroom.classroomId,
    });

    const mismatch = await call(
      "/api/join",
      jsonInit({ code: liveB.joinCode, activityId: liveA.activityId, tosAccepted: true }, student),
    );
    expect(mismatch.status).toBe(404);
    expect(str(await mismatch.json(), "code")).toBe("not_found");
  });

  it("rejects joins through a finished activity code while the classroom code keeps enrolling", async () => {
    const classroom = await createClassroom(teacher, "活動碼結束");
    const started = await startActivity(teacher, classroom.classroomId, systemTopic, "live");
    if (!started.joinCode) throw new Error("expected activity join code");
    const finish = await call(`/api/activities/${started.activityId}/finish`, jsonInit({}, teacher));
    expect(finish.status).toBe(202);

    const preview = await call(`/api/join/${started.joinCode}`);
    expect(preview.status).toBe(409);
    expect(str(await preview.json(), "code")).toBe("activity_finished");
    const guest = await call("/api/join", jsonInit({ code: started.joinCode, name: "遲到訪客", tosAccepted: true }));
    expect(guest.status).toBe(409);
    expect(str(await guest.json(), "code")).toBe("activity_finished");
    const member = await call("/api/join", jsonInit({ code: started.joinCode, tosAccepted: true }, student));
    expect(member.status).toBe(409);
    expect(str(await member.json(), "code")).toBe("activity_finished");
    expect(await participantRows(started.activityId)).toEqual([]);
    expect(await memberRows(classroom.classroomId)).toEqual([]);

    const info = ActivityInfoSchema.parse(
      await (await call(`/api/activities/${started.activityId}`, { headers: { Cookie: teacher } })).json(),
    );
    expect(info).toMatchObject({ status: "finished", joinCode: null, joinUrl: null });
    const live = ActivityLiveSchema.parse(
      await (await call(`/api/activities/${started.activityId}/live`, { headers: { Cookie: teacher } })).json(),
    );
    expect(live).toMatchObject({ status: "finished", joinCode: null, joinUrl: null });

    const classroomJoin = await call("/api/join", jsonInit({ code: classroom.code, tosAccepted: true }, otherTeacher));
    expect(classroomJoin.status).toBe(200);
    expect(await classroomJoin.json()).toMatchObject({
      kind: "classroom_only",
      user: { id: "u_fx_chen" },
      activityId: started.activityId,
    });
  });

  it("registers a new student directly through an activity code", async () => {
    const classroom = await createClassroom(teacher, "活動碼註冊");
    const started = await startActivity(teacher, classroom.classroomId, systemTopic, "live");
    if (!started.joinCode) throw new Error("expected activity join code");
    const registered = await call(
      "/api/auth/register",
      jsonInit({
        code: started.joinCode,
        email: `act-${Date.now()}@socrates.tw`,
        password: "Pw7qx9Kz2Vt!mQe",
        name: "活動碼註冊生",
        tosAccepted: true,
      }),
    );
    expect(registered.status).toBe(200);
    const account = await registered.json();
    const userId = str(account, "id");
    expect(await memberRows(classroom.classroomId)).toEqual([{ user_id: userId }]);
    expect(await participantRows(started.activityId)).toEqual([{ user_id: userId, kind: "member" }]);
  });

  it("lets the teacher reset, disable and re-enable the classroom join code", async () => {
    const classroom = await createClassroom(teacher, "重設邀請碼");
    const original = classroom.code;
    expect(original).toMatch(/^[a-z0-9]{6}$/);

    const unauthorized = await call(`/api/classrooms/${classroom.classroomId}/join-code/reset`, {
      method: "POST",
    });
    expect(unauthorized.status).toBe(401);
    const studentReset = await call(`/api/classrooms/${classroom.classroomId}/join-code/reset`, jsonInit({}, student));
    expect(studentReset.status).toBe(403);
    const otherReset = await call(
      `/api/classrooms/${classroom.classroomId}/join-code/reset`,
      jsonInit({}, otherTeacher),
    );
    expect(otherReset.status).toBe(403);
    const missing = await call("/api/classrooms/c_missing/join-code/reset", jsonInit({}, teacher));
    expect(missing.status).toBe(404);

    const reset = await call(`/api/classrooms/${classroom.classroomId}/join-code/reset`, jsonInit({}, teacher));
    expect(reset.status).toBe(200);
    const fresh = ClassroomJoinCodeSchema.parse(await reset.json());
    if (!fresh.enabled) throw new Error("expected enabled reset code");
    expect(fresh.code).not.toBe(original);
    expect(fresh.code).toMatch(/^[a-z0-9]{6}$/);
    expect(fresh.url.endsWith(`/join/${fresh.code}`)).toBe(true);

    expect((await call(`/api/join/${original}`)).status).toBe(404);
    expect((await call(`/api/join/${fresh.code}`)).status).toBe(200);

    const disable = await call(`/api/classrooms/${classroom.classroomId}/join-code`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: teacher },
      body: JSON.stringify({ enabled: false }),
    });
    expect(disable.status).toBe(200);
    expect(ClassroomJoinCodeSchema.parse(await disable.json())).toEqual({ enabled: false, code: null, url: null });
    expect((await call(`/api/join/${fresh.code}`)).status).toBe(404);
    const disabledJoin = await call("/api/join", jsonInit({ code: fresh.code, tosAccepted: true }, student));
    expect(disabledJoin.status).toBe(404);
    expect(str(await disabledJoin.json(), "code")).toBe("join_code_invalid");
    expect((await summaryOf(teacher, classroom.classroomId)).code).toBeNull();
    expect((await summaryOf(teacher, classroom.classroomId)).url).toBeNull();

    const enable = await call(`/api/classrooms/${classroom.classroomId}/join-code`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: teacher },
      body: JSON.stringify({ enabled: true }),
    });
    expect(enable.status).toBe(200);
    expect(ClassroomJoinCodeSchema.parse(await enable.json())).toEqual(fresh);
    expect((await call(`/api/join/${fresh.code}`)).status).toBe(200);

    const studentDisable = await call(`/api/classrooms/${classroom.classroomId}/join-code`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: student },
      body: JSON.stringify({ enabled: false }),
    });
    expect(studentDisable.status).toBe(403);

    const disabledAgain = await call(`/api/classrooms/${classroom.classroomId}/join-code`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: teacher },
      body: JSON.stringify({ enabled: false }),
    });
    expect(disabledAgain.status).toBe(200);
    const resetWhileDisabled = await call(
      `/api/classrooms/${classroom.classroomId}/join-code/reset`,
      jsonInit({}, teacher),
    );
    const reenabled = ClassroomJoinCodeSchema.parse(await resetWhileDisabled.json());
    expect(reenabled.enabled).toBe(true);
    if (!reenabled.enabled) throw new Error("expected enabled reset code");
    expect(reenabled.code).not.toBe(fresh.code);
    expect((await call(`/api/join/${reenabled.code}`)).status).toBe(200);
  });

  it("answers classroom_only for a signed-in anonymous account when the latest activity has finished", async () => {
    const classroom = await createClassroom(teacher, "匿名結束後入班");
    const started = await startActivity(teacher, classroom.classroomId, systemTopic);
    const guest = await call("/api/solo/guest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    expect(guest.status).toBe(200);
    const cookie = cookieOf(guest);
    const finish = await call(`/api/activities/${started.activityId}/finish`, jsonInit({}, teacher));
    expect(finish.status).toBe(202);
    const joined = await call("/api/join", jsonInit({ code: classroom.code, tosAccepted: true }, cookie));
    expect(joined.status).toBe(200);
    expect(JoinResultSchema.parse(await joined.json())).toMatchObject({
      kind: "classroom_only",
      activityId: started.activityId,
    });
    expect(await participantRows(started.activityId)).toEqual([]);
    if (!started.joinCode) throw new Error("expected activity join code");
    const byActivityCode = await call("/api/join", jsonInit({ code: started.joinCode, tosAccepted: true }, cookie));
    expect(byActivityCode.status).toBe(409);
    expect(str(await byActivityCode.json(), "code")).toBe("activity_finished");
  });
});
