import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { ClassroomSummarySchema, JoinInfoSchema } from "@socrates/contract";
import { all, one } from "@socrates/lib/d1";
import { beforeAll, describe, expect, it } from "vitest";
import { inject } from "vitest";
import { z } from "zod";
import { seedFixture } from "../src/seed";
import { call, cookieOf, createClassroom, registerStudent, str } from "./helpers";

const migrations = inject("d1Migrations");

async function login(email: string): Promise<string> {
  const res = await call("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "demo-demo" }),
  });
  expect(res.status).toBe(200);
  return cookieOf(res);
}

function jsonInit(cookie: string | undefined, body: unknown): RequestInit {
  return {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(body),
  };
}

let teacher: string;

async function createTopic(classroomId: string, title: string): Promise<string> {
  const res = await call(
    `/api/classrooms/${classroomId}/topics`,
    jsonInit(teacher, {
      title,
      statement: `${title} statement`,
      prompts: [],
      axes: [{ name: "軸", left: "左", right: "右" }],
      sourceLang: "zh",
      axesLang: "zh",
    }),
  );
  expect(res.status).toBe(201);
  return str(await res.json(), "id");
}

async function start(classroomId: string, topicId: string, mode: "live" | "test" = "live"): Promise<string> {
  const res = await call(
    `/api/classrooms/${classroomId}/activities`,
    jsonInit(teacher, { topicId, mode, reportAxes: "ai" }),
  );
  expect(res.status).toBe(201);
  return str(await res.json(), "activityId");
}

async function startWithJoinCode(
  classroomId: string,
  topicId: string,
): Promise<{ activityId: string; joinCode: string }> {
  const res = await call(
    `/api/classrooms/${classroomId}/activities`,
    jsonInit(teacher, { topicId, mode: "live", reportAxes: "ai" }),
  );
  expect(res.status).toBe(201);
  const body: unknown = await res.json();
  return { activityId: str(body, "activityId"), joinCode: str(body, "joinCode") };
}

async function classroomSummaries(cookie: string) {
  const res = await call("/api/classrooms", { headers: { Cookie: cookie } });
  expect(res.status).toBe(200);
  return z.array(ClassroomSummarySchema).parse(await res.json());
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
  teacher = await login("demo@socrates.tw");
});

describe("multiple concurrent activities per classroom (#931)", () => {
  it("drops the single current activity pointer and lists every active activity", async () => {
    const columns = await all<{ name: string }>(env.DB, "PRAGMA table_info(classrooms)");
    expect(columns.map((column) => column.name)).not.toContain("current_activity_id");

    const room = await createClassroom(teacher, "多活動班");
    const topicA = await createTopic(room.classroomId, "活動甲題");
    const topicB = await createTopic(room.classroomId, "活動乙題");
    const activityA = await start(room.classroomId, topicA);
    const activityB = await start(room.classroomId, topicB);

    const teacherRoom = (await classroomSummaries(teacher)).find((entry) => entry.id === room.classroomId);
    expect(teacherRoom?.currentActivities.map((activity) => activity.activityId)).toEqual([activityA, activityB]);
    expect(teacherRoom?.currentActivities.map((activity) => activity.topicTitle)).toEqual(["活動甲題", "活動乙題"]);

    const student = await registerStudent(room.code, "多活動生");
    const studentRoom = (await classroomSummaries(student.cookie)).find((entry) => entry.id === room.classroomId);
    expect(studentRoom?.currentActivities.map((activity) => activity.activityId)).toEqual([activityA, activityB]);

    const finishA = await call(`/api/activities/${activityA}/finish`, jsonInit(teacher, {}));
    expect(finishA.status).toBe(202);
    const afterFinish = (await classroomSummaries(teacher)).find((entry) => entry.id === room.classroomId);
    expect(afterFinish?.currentActivities.map((activity) => activity.activityId)).toEqual([activityB]);
    const infoB = await call(`/api/activities/${activityB}`, { headers: { Cookie: teacher } });
    expect(infoB.status).toBe(200);
    expect(await infoB.json()).toMatchObject({ id: activityB, status: "active" });
    const liveB = await call(`/api/activities/${activityB}/live`, { headers: { Cookie: teacher } });
    expect(liveB.status).toBe(200);

    const history = await call(`/api/classrooms/${room.classroomId}/activities`, { headers: { Cookie: teacher } });
    const items = z
      .object({
        items: z.array(z.object({ id: z.string(), finishedAt: z.string().nullable() })),
      })
      .parse(await history.json()).items;
    expect(items.map((item) => item.id)).toEqual(expect.arrayContaining([activityA, activityB]));
    expect(items.find((item) => item.id === activityA)?.finishedAt).not.toBeNull();
    expect(items.find((item) => item.id === activityB)?.finishedAt).toBeNull();
  });

  it("lists only live activities for students while keeping teacher test activities active", async () => {
    const room = await createClassroom(teacher, "測試並行班");
    const topic = await createTopic(room.classroomId, "測試並行題");
    const live = await start(room.classroomId, topic, "live");
    const test = await start(room.classroomId, topic, "test");
    const teacherRoom = (await classroomSummaries(teacher)).find((entry) => entry.id === room.classroomId);
    expect(teacherRoom?.currentActivities.map((activity) => activity.activityId)).toEqual([live, test]);
    expect(teacherRoom?.currentActivities.map((activity) => activity.mode)).toEqual(["live", "test"]);

    const student = await registerStudent(room.code, "只看正式生");
    const studentRoom = (await classroomSummaries(student.cookie)).find((entry) => entry.id === room.classroomId);
    expect(studentRoom?.currentActivities.map((activity) => activity.activityId)).toEqual([live]);

    const info = JoinInfoSchema.parse(await (await call(`/api/join/${room.code}`)).json());
    expect(info.scope).toBe("classroom");
    if (info.scope !== "classroom") throw new Error("expected classroom scope");
    expect(info.activities.map((activity) => activity.activityId)).toEqual([live]);
  });

  it("routes an activity code straight into that exact activity when multiple live activities run", async () => {
    const room = await createClassroom(teacher, "活動碼班");
    const topicA = await createTopic(room.classroomId, "活動碼甲題");
    const topicB = await createTopic(room.classroomId, "活動碼乙題");
    const startedA = await startWithJoinCode(room.classroomId, topicA);
    const startedB = await startWithJoinCode(room.classroomId, topicB);
    expect(startedB.joinCode).toMatch(/^[a-z2-9]{6}$/);
    expect(startedB.joinCode).not.toBe(room.code);
    expect(startedB.joinCode).not.toBe(startedA.joinCode);

    const preview = JoinInfoSchema.parse(await (await call(`/api/join/${startedB.joinCode}`)).json());
    expect(preview.scope).toBe("activity");
    if (preview.scope !== "activity") throw new Error("expected activity scope");
    expect(preview.activity.activityId).toBe(startedB.activityId);
    expect(preview.activity.topic.title).toBe("活動碼乙題");

    const guest = await call(
      "/api/join",
      jsonInit(undefined, { code: startedB.joinCode, name: "活動碼訪客", tosAccepted: true }),
    );
    expect(guest.status).toBe(200);
    expect(await guest.json()).toMatchObject({ kind: "guest", activityId: startedB.activityId });

    const participants = await all<{ activity_id: string; display_name: string }>(
      env.DB,
      "SELECT activity_id, display_name FROM activity_participants WHERE display_name = '活動碼訪客'",
    );
    expect(participants).toEqual([{ activity_id: startedB.activityId, display_name: "活動碼訪客" }]);
  });

  it("requires an explicit activity when a classroom code has multiple active live activities", async () => {
    const room = await createClassroom(teacher, "多活動加入班");
    const topicA = await createTopic(room.classroomId, "加入甲題");
    const topicB = await createTopic(room.classroomId, "加入乙題");
    const activityA = await start(room.classroomId, topicA);
    const activityB = await start(room.classroomId, topicB);

    const infoRes = await call(`/api/join/${room.code}`);
    expect(infoRes.status).toBe(200);
    const info = JoinInfoSchema.parse(await infoRes.json());
    expect(info.scope).toBe("classroom");
    if (info.scope !== "classroom") throw new Error("expected classroom scope");
    expect(info.activities.map((activity) => activity.activityId)).toEqual([activityA, activityB]);

    const ambiguous = await call(
      "/api/join",
      jsonInit(undefined, { code: room.code, name: "猶豫訪客", tosAccepted: true }),
    );
    expect(ambiguous.status).toBe(422);
    expect(str(await ambiguous.json(), "code")).toBe("validation");

    const joinedA = await call(
      "/api/join",
      jsonInit(undefined, { code: room.code, activityId: activityA, name: "甲訪客", tosAccepted: true }),
    );
    expect(joinedA.status).toBe(200);
    expect(await joinedA.json()).toMatchObject({ kind: "guest", activityId: activityA });
    const joinedB = await call(
      "/api/join",
      jsonInit(undefined, { code: room.code, activityId: activityB, name: "乙訪客", tosAccepted: true }),
    );
    expect(joinedB.status).toBe(200);
    expect(await joinedB.json()).toMatchObject({ kind: "guest", activityId: activityB });

    const minted = await call(`/api/activities/${activityB}/invites`, jsonInit(teacher, {}));
    expect(minted.status).toBe(200);
    const token = str(await minted.json(), "token");
    const invited = await call(
      `/api/invites/${token}/join`,
      jsonInit(undefined, { name: "乙邀請訪客", tosAccepted: true }),
    );
    expect(invited.status).toBe(200);
    expect(await invited.json()).toMatchObject({ activityId: activityB, kind: "guest" });

    const participants = await all<{ activity_id: string; display_name: string }>(
      env.DB,
      "SELECT activity_id, display_name FROM activity_participants WHERE display_name IN ('甲訪客', '乙訪客', '乙邀請訪客') ORDER BY display_name",
    );
    expect(participants).toHaveLength(3);
    expect(participants).toEqual(
      expect.arrayContaining([
        { activity_id: activityB, display_name: "乙邀請訪客" },
        { activity_id: activityB, display_name: "乙訪客" },
        { activity_id: activityA, display_name: "甲訪客" },
      ]),
    );
    expect(
      await one(env.DB, "SELECT COUNT(*) AS n FROM activities WHERE classroom_id = $cid AND finished_at IS NULL", {
        cid: room.classroomId,
      }),
    ).toEqual({ n: 2 });
  });
});
