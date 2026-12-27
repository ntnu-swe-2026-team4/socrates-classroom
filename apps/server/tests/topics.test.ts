import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { beforeAll, describe, expect, it } from "vitest";
import { inject } from "vitest";
import { all, one, run } from "@socrates/lib/d1";
import { seedFixture } from "../src/seed";
import {
  call,
  cookieOf,
  createClassroom,
  field,
  must,
  optStr,
  rows,
  settledTopicDrafts,
  startActivity,
  str,
  systemTopicId,
} from "./helpers";

let teacher: string;
let otherTeacher: string;
let classroomId: string;
let secondClassroomId: string;
let otherClassroomId: string;
let systemTopic: string;

const migrations = inject("d1Migrations");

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

async function topicsOf(classroom: string, cookie: string) {
  const res = await call(`/api/classrooms/${classroom}/topics`, { headers: { Cookie: cookie } });
  expect(res.status).toBe(200);
  return rows(await res.json()).map((row) => ({
    id: str(row, "id"),
    classroomId: optStr(row, "classroomId"),
    title: str(row, "title"),
    statement: str(row, "statement"),
  }));
}

const TEST_AXES = [{ name: "契約與人情", left: "契約優先", right: "人情優先" }];
const OVERRIDE_AXES = [{ name: "公平與效率", left: "公平優先", right: "效率優先" }];

async function localizedTopics(path: string, lang: string) {
  const response = await call(path, { headers: { Cookie: teacher, "Accept-Language": lang } });
  expect(response.status).toBe(200);
  return rows(await response.json());
}

async function topicIdOf(res: Response): Promise<string> {
  expect(res.status).toBeGreaterThanOrEqual(200);
  return str(await res.json(), "id");
}

async function topicPromptsOf(body: unknown): Promise<string[]> {
  const prompts = field(body, "prompts");
  if (!Array.isArray(prompts)) throw new Error("topic prompts are not an array");
  return prompts.map((prompt) => {
    if (typeof prompt !== "string") throw new Error("topic prompt is not a string");
    return prompt;
  });
}

async function createTopic(classroom: string, cookie: string, title: string, statement: string) {
  const res = await call(
    `/api/classrooms/${classroom}/topics`,
    jsonInit({ title, statement, prompts: ["你的判斷是什麼？"] }, cookie),
  );
  return res;
}

async function currentIdsOf(classroom: string, cookie: string): Promise<string[]> {
  const rooms = rows(await (await call("/api/classrooms", { headers: { Cookie: cookie } })).json());
  const room = rooms.find((entry) => str(entry, "id") === classroom);
  if (room === undefined) return [];
  const current: unknown = field(room, "currentActivities");
  if (!Array.isArray(current)) return [];
  return current.map((entry) => str(entry, "activityId"));
}

async function currentOf(classroom: string, cookie: string): Promise<{ activityId: string } | null> {
  const [activityId] = await currentIdsOf(classroom, cookie);
  return activityId === undefined ? null : { activityId };
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
  teacher = await login("demo@socrates.tw");
  otherTeacher = await login("chen@socrates.tw");
  systemTopic = await systemTopicId(teacher);
  classroomId = (await createClassroom(teacher, "空班")).classroomId;
  secondClassroomId = (await createClassroom(teacher, "第二班")).classroomId;
  otherClassroomId = (await createClassroom(otherTeacher, "別人的班")).classroomId;
});

describe("classroom / topic decoupling (#135)", () => {
  it("#569 previews an empty classroom without inventing a topic or activity", async () => {
    const rooms = rows(await (await call("/api/classrooms", { headers: { Cookie: teacher } })).json());
    const room = rooms.find((entry) => str(entry, "id") === classroomId);
    expect(room !== undefined && field(room, "currentActivities")).toEqual([]);
    expect(await topicsOf(classroomId, teacher)).toEqual([]);

    const activity = await one<{ n: number }>(
      env.DB,
      "SELECT COUNT(*) AS n FROM activities WHERE classroom_id = $cid",
      {
        cid: classroomId,
      },
    );
    expect(Number(activity?.n)).toBe(0);

    const code = must(
      await one<{ join_code: string }>(env.DB, "SELECT join_code FROM classrooms WHERE id = $id", {
        id: classroomId,
      }),
      "classroom join_code row",
    );
    const preview = await call(`/api/join/${code.join_code}`);
    expect(preview.status).toBe(200);
    expect(await preview.json()).toEqual({ code: code.join_code, classroomName: "空班", activities: [] });
    const invalid = await call("/api/join/missing-code");
    expect(invalid.status).toBe(404);
    expect(str(await invalid.json(), "code")).toBe("join_code_invalid");
  });

  it("#569 sends the teacher to their own empty classroom without adding a student", async () => {
    const { classroomId: id, code } = await createClassroom(teacher, "開課前");
    const response = await call("/api/join", jsonInit({ code, tosAccepted: true }, teacher));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ kind: "classroom_only", classroomId: id, activityId: null });
    expect(await all(env.DB, "SELECT user_id FROM members WHERE classroom_id = $id", { id })).toEqual([]);
  });

  it("#569 requires sign-in and consent before enrolling anyone in a classroom with no live activity", async () => {
    const { classroomId: id, code } = await createClassroom(teacher, "先入班");
    const student = await login("student-a@socrates.tw");
    const guest = await call("/api/join", jsonInit({ code, name: "Visitor", tosAccepted: true }));
    expect(guest.status).toBe(401);
    expect(str(await guest.json(), "code")).toBe("unauthorized");
    expect(guest.headers.get("Set-Cookie")).toBeNull();
    const refused = await call("/api/join", jsonInit({ code, tosAccepted: false }, student));
    expect(refused.status).toBe(422);
    expect(str(await refused.json(), "code")).toBe("tos_required");
    expect(await all(env.DB, "SELECT user_id FROM members WHERE classroom_id = $id", { id })).toEqual([]);

    const join = () => call("/api/join", jsonInit({ code, tosAccepted: true }, student));
    for (const response of await Promise.all([join(), join()])) {
      expect(response.status).toBe(200);
      const result = await response.json();
      expect(result).toMatchObject({
        kind: "classroom_only",
        classroomId: id,
        user: { id: "u_fx_student_a" },
        activityId: null,
      });
      expect(result).not.toHaveProperty("participantId");
    }
    expect(await all(env.DB, "SELECT user_id FROM members WHERE classroom_id = $id", { id })).toEqual([
      { user_id: "u_fx_student_a" },
    ]);
    expect(await all(env.DB, "SELECT id FROM activities WHERE classroom_id = $id", { id })).toEqual([]);
    const rooms = rows(await (await call("/api/classrooms", { headers: { Cookie: student } })).json());
    expect(rooms).toContainEqual(expect.objectContaining({ id, role: "student", currentActivities: [] }));

    const test = await startActivity(teacher, id, systemTopic, "test");
    expect(await (await call(`/api/join/${code}`)).json()).toMatchObject({ activities: [] });
    expect(await (await join()).json()).toMatchObject({ kind: "classroom_only", classroomId: id, activityId: null });
    expect(
      await all(env.DB, "SELECT id FROM activity_participants WHERE activity_id = $aid AND user_id = $uid", {
        aid: test.activityId,
        uid: "u_fx_student_a",
      }),
    ).toEqual([]);
    const live = await startActivity(teacher, id, systemTopic);
    expect(await (await join()).json()).toMatchObject({
      kind: "member",
      activityId: live.activityId,
      participantId: expect.any(String),
    });
  });

  it("#569 rejects explicit test, cross-classroom and unknown activity IDs even before the first live activity", async () => {
    const { classroomId: id, code } = await createClassroom(teacher, "尚未開課");
    const test = await startActivity(teacher, id, systemTopic, "test");
    const other = await createClassroom(teacher, "另一個已開課的班級");
    const otherLive = await startActivity(teacher, other.classroomId, systemTopic);
    for (const activityId of [test.activityId, otherLive.activityId, "missing-activity"]) {
      const enrolled = await call("/api/join", jsonInit({ code, activityId, tosAccepted: true }, otherTeacher));
      expect(enrolled.status).toBe(404);
      expect(str(await enrolled.json(), "code")).toBe("not_found");
    }
    expect(await all(env.DB, "SELECT user_id FROM members WHERE classroom_id = $id", { id })).toEqual([]);
  });

  it("#569 preserves the activity picker and never reopens early enrollment after the last live activity", async () => {
    const { classroomId: id, code } = await createClassroom(teacher, "多場教室");
    const student = await login("student-a@socrates.tw");
    const first = await startActivity(teacher, id, systemTopic);
    const second = await startActivity(teacher, id, systemTopic);
    const submit = (cookie: string, activityId?: string) =>
      call("/api/join", jsonInit({ code, activityId, tosAccepted: true }, cookie));
    expect((await submit(student)).status).toBe(422);
    expect(await (await submit(student, second.activityId)).json()).toMatchObject({
      kind: "member",
      activityId: second.activityId,
    });
    for (const activityId of [first.activityId, second.activityId]) {
      expect((await call(`/api/activities/${activityId}/finish`, jsonInit({}, teacher))).status).toBe(202);
    }
    const preview = await call(`/api/join/${code}`);
    expect(await preview.json()).toMatchObject({ activities: [{ activityId: second.activityId }] });
    const late = await submit(otherTeacher);
    expect(late.status).toBe(409);
    expect(str(await late.json(), "code")).toBe("activity_finished");
    expect(await (await submit(student)).json()).toMatchObject({
      kind: "classroom_only",
      activityId: second.activityId,
    });
    expect(await all(env.DB, "SELECT user_id FROM members WHERE classroom_id = $id", { id })).toEqual([
      { user_id: "u_fx_student_a" },
    ]);
  });

  it("topics created inside a classroom belong to it and stay out of the personal pool", async () => {
    const created = await createTopic(classroomId, teacher, "班級題", "只有這一班看得到");
    expect(created.status).toBe(201);
    const topicJson = await created.json();
    expect(optStr(topicJson, "classroomId")).toBe(classroomId);
    const topicId = str(topicJson, "id");

    const list = await topicsOf(classroomId, teacher);
    expect(list.map((row) => row.id)).toEqual([topicId]);
    expect(await topicsOf(secondClassroomId, teacher)).toEqual([]);

    const pool = rows(await (await call("/api/topics", { headers: { Cookie: teacher } })).json());
    expect(pool.some((row) => str(row, "id") === topicId)).toBe(false);

    const stolen = await call(`/api/classrooms/${otherClassroomId}/activities`, jsonInit({ topicId }, otherTeacher));
    expect(stolen.status).toBe(404);
  });

  it("owner-only writes, member reads, non-member 403", async () => {
    const asOtherTeacher = await createTopic(classroomId, otherTeacher, "越權", "不該成功");
    expect(asOtherTeacher.status).toBe(403);

    const student = await login("student-a@socrates.tw");
    const asStudent = await createTopic(classroomId, student, "學生題", "不該成功");
    expect(asStudent.status).toBe(403);
    expect(str(await asStudent.json(), "code")).toBe("forbidden");

    const outsider = await login("student-b@socrates.tw");
    const outside = await call(`/api/classrooms/${classroomId}/topics`, { headers: { Cookie: outsider } });
    expect(outside.status).toBe(403);

    await run(
      env.DB,
      `INSERT INTO members (classroom_id, user_id, name, tos_accepted_at, joined_at)
       VALUES ($cid, $uid, $name, $at, $at)`,
      { cid: classroomId, uid: "u_fx_student_a", name: "王小明", at: new Date().toISOString() },
    );
    expect((await topicsOf(classroomId, student)).length).toBe(1);
  });

  it("lists live and test activities for the teacher but only live activities for students", async () => {
    const topic = must((await topicsOf(classroomId, teacher))[0], "topic topic");
    const live = await startActivity(teacher, classroomId, topic.id);
    const test = await startActivity(teacher, classroomId, topic.id, "test");
    expect(await currentIdsOf(classroomId, teacher)).toEqual([live.activityId, test.activityId]);

    const student = await login("student-a@socrates.tw");
    expect(await currentIdsOf(classroomId, student)).toEqual([live.activityId]);

    const systemAcrossClasses = await startActivity(otherTeacher, otherClassroomId, systemTopic);
    expect((await currentOf(otherClassroomId, otherTeacher))?.activityId).toBe(systemAcrossClasses.activityId);
    expect(await topicsOf(otherClassroomId, otherTeacher)).toHaveLength(0);
  });

  it("copying a topic into another classroom makes an independent snapshot", async () => {
    const source = must((await topicsOf(classroomId, teacher))[0], "source topic");
    const copied = await call(`/api/topics/${source.id}/copy`, jsonInit({ classroomId: secondClassroomId }, teacher));
    expect(copied.status).toBe(201);
    const copy = await copied.json();
    expect(str(copy, "id")).not.toBe(source.id);
    expect(optStr(copy, "classroomId")).toBe(secondClassroomId);
    expect(str(copy, "title")).toBe(source.title);
    expect(str(copy, "statement")).toBe(source.statement);

    const copyId = str(copy, "id");

    const provenance = await one<{ copied_from: string | null }>(
      env.DB,
      "SELECT copied_from FROM topics WHERE id = $id",
      { id: copyId },
    );
    expect(provenance?.copied_from).toBe(source.id);

    const original = source.statement;
    await run(env.DB, "UPDATE topics SET statement = $statement WHERE id = $id", {
      statement: "來源被改過了",
      id: source.id,
    });
    const after = must((await topicsOf(secondClassroomId, teacher))[0], "after topic");
    expect(after.statement).toBe(original);

    const target = await topicsOf(secondClassroomId, teacher);
    expect(target.map((row) => row.id)).toEqual([copyId]);
    const origin = await topicsOf(classroomId, teacher);
    expect(origin.find((row) => row.id === copyId)).toBeUndefined();
    expect(must(origin[0], "origin topic").statement).toBe("來源被改過了");
  });

  it("copy needs ownership of both sides and a readable source", async () => {
    const source = must((await topicsOf(classroomId, teacher))[0], "source topic");
    const foreign = await call(`/api/topics/${source.id}/copy`, jsonInit({ classroomId: otherClassroomId }, teacher));
    expect(foreign.status).toBe(403);

    const stolen = await call(
      `/api/topics/${source.id}/copy`,
      jsonInit({ classroomId: otherClassroomId }, otherTeacher),
    );
    expect(stolen.status).toBe(404);

    const systemCopy = await call(
      `/api/topics/${systemTopic}/copy`,
      jsonInit({ classroomId: secondClassroomId }, teacher),
    );
    expect(systemCopy.status).toBe(201);
    const systemCopyJson = await systemCopy.json();
    expect(optStr(systemCopyJson, "classroomId")).toBe(secondClassroomId);
    expect(str(systemCopyJson, "id")).not.toBe(systemTopic);
  });

  it("personal topics from POST /topics stay usable by their owner only", async () => {
    const created = await call("/api/topics", jsonInit({ title: "個人題", statement: "舊路徑", prompts: [] }, teacher));
    expect(created.status).toBe(201);
    const topicJson = await created.json();
    expect(field(topicJson, "classroomId")).toBeNull();
    const topicId = str(topicJson, "id");

    const started = await startActivity(teacher, secondClassroomId, topicId);
    expect((await currentOf(secondClassroomId, teacher))?.activityId).toBe(started.activityId);
    const foreign = await call(`/api/classrooms/${otherClassroomId}/activities`, jsonInit({ topicId }, otherTeacher));
    expect(foreign.status).toBe(404);
  });
});

describe("topic lifecycle (#383)", () => {
  let lifecycleId: string;
  let copyTargetId: string;

  const postTopic = (classroom: string, cookie: string, body: unknown) =>
    call(`/api/classrooms/${classroom}/topics`, jsonInit(body, cookie));
  const removeTopic = (classroom: string, topicId: string, cookie: string) =>
    call(`/api/classrooms/${classroom}/topics/${topicId}`, { method: "DELETE", headers: { Cookie: cookie } });
  const countTopics = async (classroom: string, title: string) => {
    const [row] = await all<{ n: number }>(
      env.DB,
      "SELECT COUNT(*) AS n FROM topics WHERE classroom_id = $cid AND title = $title",
      { cid: classroom, title },
    );
    return Number(row?.n);
  };

  beforeAll(async () => {
    lifecycleId = (await createClassroom(teacher, "生命週期班")).classroomId;
    copyTargetId = (await createClassroom(teacher, "複製目標班")).classroomId;
  });

  it("creating the same content twice keeps one row: 201 then 200 with the first topic", async () => {
    const first = await postTopic(lifecycleId, teacher, {
      title: "重複題",
      statement: "同一個題目",
      prompts: ["第一版提問"],
      axes: TEST_AXES,
    });
    expect(first.status).toBe(201);
    const createdId = await topicIdOf(first);

    const again = await postTopic(lifecycleId, teacher, {
      title: "  重複題  ",
      statement: " 同一個題目 ",
      prompts: ["第二版提問"],
      axes: TEST_AXES,
    });
    expect(again.status).toBe(200);
    const againBody = await again.json();
    const existingId = str(againBody, "id");
    expect(existingId).toBe(createdId);
    expect(await topicPromptsOf(againBody)).toEqual(["第一版提問"]);
    expect(await countTopics(lifecycleId, "重複題")).toBe(1);
  });

  it("axes belong to the identity and are compared in canonical key order", async () => {
    const plain = await postTopic(lifecycleId, teacher, { title: "軸題", statement: "同文不同軸", prompts: [] });
    expect(plain.status).toBe(201);

    const withAxes = await postTopic(lifecycleId, teacher, {
      title: "軸題",
      statement: "同文不同軸",
      prompts: [],
      axes: TEST_AXES,
    });
    expect(withAxes.status).toBe(201);
    const axed = await topicIdOf(withAxes);

    const reorderedKeys = await postTopic(lifecycleId, teacher, {
      title: "軸題",
      statement: "同文不同軸",
      prompts: [],
      axes: TEST_AXES.map(({ name, left, right }) => ({ right, name, left })),
    });
    expect(reorderedKeys.status).toBe(200);
    expect(await topicIdOf(reorderedKeys)).toBe(axed);
    expect(await countTopics(lifecycleId, "軸題")).toBe(2);
  });

  it("concurrent identical creates still produce a single row", async () => {
    const body = { title: "併發題", statement: "同時建立", prompts: ["問"] };
    const responses = await Promise.all([1, 2, 3].map(() => postTopic(lifecycleId, teacher, body)));
    expect(responses.map((res) => res.status).sort((a, b) => a - b)).toEqual([200, 200, 201]);
    const ids = new Set(await Promise.all(responses.map(topicIdOf)));
    expect(ids.size).toBe(1);
    expect(await countTopics(lifecycleId, "併發題")).toBe(1);
  });

  it("copying the same source into one classroom resolves to a single snapshot", async () => {
    const source = await postTopic(copyTargetId, teacher, { title: "來源題", statement: "要被複製", prompts: [] });
    expect(source.status).toBe(201);
    const sourceTopic = { id: await topicIdOf(source) };

    const first = await call(`/api/topics/${sourceTopic.id}/copy`, jsonInit({ classroomId: lifecycleId }, teacher));
    expect(first.status).toBe(201);
    const copy = await topicIdOf(first);

    const second = await call(`/api/topics/${sourceTopic.id}/copy`, jsonInit({ classroomId: lifecycleId }, teacher));
    expect(second.status).toBe(200);
    expect(await topicIdOf(second)).toBe(copy);
    expect(await countTopics(lifecycleId, "來源題")).toBe(1);
  });

  it("delete hides the topic from lists while activity history keeps rendering it", async () => {
    const created = await postTopic(lifecycleId, teacher, {
      title: "待刪題",
      statement: "刪掉之後歷史頁仍要可讀",
      prompts: [],
    });
    expect(created.status).toBe(201);
    const topic = { id: await topicIdOf(created) };
    const started = await startActivity(teacher, lifecycleId, topic.id);

    expect((await removeTopic(lifecycleId, topic.id, teacher)).status).toBe(204);
    expect((await removeTopic(lifecycleId, topic.id, teacher)).status).toBe(204);
    expect((await topicsOf(lifecycleId, teacher)).some((row) => row.id === topic.id)).toBe(false);

    const activity = await call(`/api/activities/${started.activityId}`, { headers: { Cookie: teacher } });
    expect(activity.status).toBe(200);
    expect(field(await activity.json(), "topic")).toMatchObject({
      id: topic.id,
      title: "待刪題",
    });

    const roomWithLifecycle = rows(await (await call("/api/classrooms", { headers: { Cookie: teacher } })).json()).find(
      (room) => str(room, "id") === lifecycleId,
    );
    const current = roomWithLifecycle === undefined ? null : field(roomWithLifecycle, "currentActivities");
    expect(Array.isArray(current) && current.length > 0 ? str(current[0], "topicTitle") : null).toBe("待刪題");

    const restarted = await call(`/api/classrooms/${lifecycleId}/activities`, jsonInit({ topicId: topic.id }, teacher));
    expect(restarted.status).toBe(404);

    const linked = await one<{ topic_id: string }>(env.DB, "SELECT topic_id FROM activities WHERE id = $id", {
      id: started.activityId,
    });
    expect(linked?.topic_id).toBe(topic.id);
  });

  it("deleting frees the content for a fresh topic", async () => {
    const body = { title: "回收題", statement: "刪除後可重建", prompts: [] };
    const created = await postTopic(lifecycleId, teacher, body);
    expect(created.status).toBe(201);
    const topic = { id: await topicIdOf(created) };

    expect((await removeTopic(lifecycleId, topic.id, teacher)).status).toBe(204);

    const recreated = await postTopic(lifecycleId, teacher, body);
    expect(recreated.status).toBe(201);
    expect(await topicIdOf(recreated)).not.toBe(topic.id);
  });

  it("concurrent activity starts reuse the topic axes snapshot without copying the topic", async () => {
    const { classroomId: racyId } = await createClassroom(teacher, "併發開課班");
    const created = await call(
      `/api/classrooms/${racyId}/topics`,
      jsonInit(
        {
          title: "併發開課題",
          statement: "同時改軸",
          prompts: [],
          axes: TEST_AXES,
          sourceLang: "zh",
          axesLang: "zh",
        },
        teacher,
      ),
    );
    expect(created.status).toBe(201);
    const topic = { id: await topicIdOf(created) };
    const start = () =>
      call(
        `/api/classrooms/${racyId}/activities`,
        jsonInit({ topicId: topic.id, reportAxes: "teacher", topicAxes: OVERRIDE_AXES, axesLang: "zh" }, teacher),
      );

    const responses = await Promise.all([start(), start()]);
    expect(responses.map((res) => res.status)).toEqual([201, 201]);
    const activities = await all<{ topic_id: string; topic_axes: string }>(
      env.DB,
      "SELECT topic_id, topic_axes FROM activities WHERE classroom_id = $cid",
      { cid: racyId },
    );
    expect(activities).toHaveLength(2);
    expect(new Set(activities.map((row) => row.topic_id))).toEqual(new Set([topic.id]));
    expect(new Set(activities.map((row) => row.topic_axes))).toEqual(new Set([JSON.stringify(TEST_AXES)]));
    expect(await all(env.DB, "SELECT id FROM topics WHERE classroom_id = $cid", { cid: racyId })).toEqual([
      { id: topic.id },
    ]);
    expect(
      await all(env.DB, "SELECT target FROM topic_translation_jobs WHERE topic_id = $id ORDER BY target", {
        id: topic.id,
      }),
    ).toEqual([{ target: "en" }, { target: "es" }, { target: "ja" }]);
  });

  it("delete needs the classroom owner and a topic of that classroom", async () => {
    const created = await postTopic(lifecycleId, teacher, {
      title: "權限題",
      statement: "只有 owner 能刪",
      prompts: [],
    });
    expect(created.status).toBe(201);
    const topic = { id: await topicIdOf(created) };

    expect((await removeTopic(otherClassroomId, topic.id, otherTeacher)).status).toBe(404);
    expect((await removeTopic(lifecycleId, topic.id, otherTeacher)).status).toBe(403);
    expect((await removeTopic(lifecycleId, "t_missing", teacher)).status).toBe(404);
    expect((await removeTopic(lifecycleId, topic.id, teacher)).status).toBe(204);
  });
});

describe("topic generation resolves default topics (#123)", () => {
  let ip = 0;
  const generate = async (direction: string, lang?: string) => {
    ip += 1;
    return call("/api/topics/generate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: teacher,
        "CF-Connecting-IP": `198.51.100.7${ip}`,
        ...(lang ? { "Accept-Language": lang } : {}),
      },
      body: JSON.stringify({ direction }),
    });
  };

  it("returns the seeded default topic when the direction names it", async () => {
    const response = await generate("電車難題");
    const [draft] = await settledTopicDrafts(teacher, response);
    expect(draft?.id).toBe("t_fx_trolley");
    expect(draft?.axes).toHaveLength(1);
    expect(draft?.axesSourceLang).toBe("zh");

    const created = await call(`/api/classrooms/${classroomId}/topics`, jsonInit(draft, teacher));
    expect(created.status).toBe(201);
    expect(str(await created.json(), "id")).toMatch(/^t_/);
  });

  it("matches across punctuation, case and extra wording", async () => {
    for (const direction of ["電車難題：你會拉桿嗎？（經典版）", "你會拉桿嗎"]) {
      const response = await generate(direction);
      const drafts = await settledTopicDrafts(teacher, response);
      expect(drafts).toHaveLength(1);
      expect(drafts[0]?.id).toBe("t_fx_trolley");
    }
  });

  it("matches by the localized title and labels the localized axes language", async () => {
    const response = await generate("The Trolley Problem", "en");
    const [draft] = await settledTopicDrafts(teacher, response);
    expect(draft?.id).toBe("t_fx_trolley");
    expect(draft?.title).toBe("The Trolley Problem: Would You Pull the Lever?");
    expect(draft?.axes[0]?.name).toBe("Reason for pulling the lever");
    expect(draft?.axesSourceLang).toBe("en");
  });

  it("unmatched directions still reach generation", async () => {
    const response = await generate("契約之外");
    expect(await settledTopicDrafts(teacher, response)).toHaveLength(3);
  });

  it("single-character directions never match", async () => {
    const response = await generate("電");
    expect(await settledTopicDrafts(teacher, response)).toHaveLength(3);
  });
});

describe("topic translation (#630)", () => {
  it("enqueues translation only after a generated candidate is saved", async () => {
    const generated = await call("/api/topics/generate", jsonInit({ direction: "通學方式" }, teacher));
    const [candidate] = await settledTopicDrafts(teacher, generated);
    expect(candidate).toMatchObject({ sourceLang: "zh" });
    expect(
      await one(env.DB, "SELECT id FROM topics WHERE title = $title", { title: str(candidate, "title") }),
    ).toBeNull();

    const response = await call(`/api/classrooms/${classroomId}/topics`, jsonInit(candidate, teacher));
    expect(response.status).toBe(201);
    const id = await topicIdOf(response);
    expect(
      await all(env.DB, "SELECT target FROM topic_translation_jobs WHERE topic_id = $id ORDER BY target", { id }),
    ).toEqual([{ target: "en" }, { target: "es" }, { target: "ja" }]);
  });

  it("lets an admin assign an undetermined topic language once", async () => {
    const id = await topicIdOf(
      await call(
        "/api/topics",
        jsonInit(
          {
            title: "Unidentified title",
            statement: "Unidentified statement",
            prompts: [],
          },
          teacher,
        ),
      ),
    );
    const path = `/api/admin/topics/${id}/source-language`;
    expect((await call(path, jsonInit({ sourceLang: "en" }, teacher))).status).toBe(403);
    const admin = await login("admin@socrates.tw");
    const response = await call(path, jsonInit({ sourceLang: "en" }, admin));
    expect(response.status).toBe(202);
    expect(await response.json()).toEqual({ queued: 3 });
    expect((await call(path, jsonInit({ sourceLang: "es" }, admin))).status).toBe(409);
    expect(
      await all(env.DB, "SELECT target, status FROM topic_translation_jobs WHERE topic_id = $id ORDER BY target", {
        id,
      }),
    ).toEqual([
      { target: "es", status: "pending" },
      { target: "ja", status: "pending" },
      { target: "source", status: "ready" },
      { target: "zh", status: "pending" },
    ]);
  });

  it("enqueues each missing language once when a teacher creates a topic", async () => {
    const path = `/api/classrooms/${classroomId}/topics`;
    const input = { title: "公平的規則", statement: "規則應平等適用", prompts: ["為什麼？"], sourceLang: "zh" };
    const first = await call(path, jsonInit(input, teacher));
    expect(first.status).toBe(201);
    const topic = await first.json();
    expect(topic).toMatchObject({ title: input.title, sourceLang: "zh" });
    const id = str(topic, "id");
    const duplicate = await call(path, jsonInit({ ...input, sourceLang: "es" }, teacher));
    expect(duplicate.status).toBe(200);
    expect(await duplicate.json()).toMatchObject({ id, sourceLang: "zh" });
    expect(
      await all(env.DB, "SELECT target, status FROM topic_translation_jobs WHERE topic_id = $id ORDER BY target", {
        id,
      }),
    ).toEqual([
      { target: "en", status: "pending" },
      { target: "es", status: "pending" },
      { target: "ja", status: "pending" },
    ]);
    expect((await localizedTopics(path, "es")).find((row) => str(row, "id") === id)).toMatchObject({
      title: input.title,
      translationStatus: "pending",
    });
  });

  it("#791: exposes the requested text translation state on current and past classroom activities", async () => {
    const { classroomId: room } = await createClassroom(teacher, "Translation status");
    const path = `/api/classrooms/${room}`;
    const topic = { title: "校園手機", statement: "應該禁用手機嗎？", sourceLang: "zh", prompts: [] };
    const id = await topicIdOf(await call(`${path}/topics`, jsonInit(topic, teacher)));
    const { activityId } = await startActivity(teacher, room, id);
    const check = async (lang: string, title: string, statement: string, translationStatus: string) => {
      const summary = (await localizedTopics("/api/classrooms", lang)).find((entry) => str(entry, "id") === room);
      expect(summary).toMatchObject({
        currentActivities: [{ activityId, topicTitle: title, topicStatement: statement, translationStatus }],
      });
      const history = await call(`${path}/activities`, { headers: { Cookie: teacher, "Accept-Language": lang } });
      expect(await history.json()).toMatchObject({ items: [{ id: activityId, topicTitle: title, translationStatus }] });
    };
    await check("zh-TW", topic.title, topic.statement, "ready");
    await check("en", topic.title, topic.statement, "pending");
    await run(
      env.DB,
      "UPDATE topic_translation_jobs SET status = 'failed', available_at = $retryAt WHERE topic_id = $id AND target = 'es'",
      {
        id,
        retryAt: Date.now() + 60_000,
      },
    );
    await check("es", topic.title, topic.statement, "failed");
    await run(
      env.DB,
      `INSERT INTO topic_translations (topic_id, lang, title, statement, prompts)
       VALUES ($id, 'en', 'School phones', 'Ban phones?', '[]')`,
      { id },
    );
    await check("en", "School phones", "Ban phones?", "ready");
  });

  it("localizes a personal topic and copies available text while replacing axes", async () => {
    const created = await call(
      "/api/topics",
      jsonInit(
        {
          title: "集體決策",
          statement: "如何作決定？",
          prompts: ["為什麼？"],
          axes: TEST_AXES,
          sourceLang: "zh",
        },
        teacher,
      ),
    );
    const id = await topicIdOf(created);
    await run(
      env.DB,
      `INSERT INTO topic_translations (topic_id, lang, title, statement, summary, prompts, axes)
      VALUES ($id, 'en', 'Collective decisions', 'How should we decide?', 'A group decision', '["Why?"]', $axes)`,
      { id, axes: JSON.stringify([{ name: "Trust", left: "Contract", right: "Favors" }]) },
    );
    expect((await localizedTopics("/api/topics", "en")).find((row) => str(row, "id") === id)).toMatchObject({
      title: "Collective decisions",
      statement: "How should we decide?",
      summary: "A group decision",
      prompts: ["Why?"],
      axes: [{ name: "Trust", left: "Contract", right: "Favors" }],
      sourceAxes: TEST_AXES,
    });
    const copied = await call(
      `/api/topics/${id}/copy`,
      jsonInit(
        {
          classroomId: secondClassroomId,
          axes: [{ name: "Trust today", left: "Rules", right: "People" }],
          axesLang: "en",
        },
        teacher,
      ),
    );
    expect(copied.status).toBe(201);
    const copyId = await topicIdOf(copied);
    const classroomPath = `/api/classrooms/${secondClassroomId}/topics`;
    expect((await localizedTopics(classroomPath, "en")).find((row) => str(row, "id") === copyId)).toMatchObject({
      title: "Collective decisions",
      axes: [{ name: "Trust today", left: "Rules", right: "People" }],
      translationStatus: "ready",
    });
    expect(
      await all(env.DB, "SELECT target FROM topic_translation_jobs WHERE topic_id = $id ORDER BY target", {
        id: copyId,
      }),
    ).toEqual([{ target: "es" }, { target: "ja" }, { target: "zh" }]);
  });
});
