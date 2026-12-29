import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { TopicBatchCopyResultSchema, TopicSchema } from "@socrates/contract";
import { one } from "@socrates/lib/d1";
import { afterEach, beforeAll, describe, expect, it, inject } from "vitest";
import { z } from "zod";
import { seedFixture } from "../src/seed";
import { call, cookieOf, createClassroom, must, settleBackgroundWork } from "./helpers";

const migrations = inject("d1Migrations");

function jsonInit(cookie: string | undefined, body: unknown, method = "POST"): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(body),
  };
}

async function login(email: string): Promise<string> {
  const res = await call("/api/auth/login", jsonInit(undefined, { email, password: "demo-demo" }));
  expect(res.status).toBe(200);
  return cookieOf(res);
}

let teacher: string;
let otherTeacher: string;
let student: string;
let classroomId: string;

async function postPersonal(cookie: string, input: Record<string, unknown>) {
  return call("/api/topics", jsonInit(cookie, input));
}

async function personalTopics(cookie: string): Promise<z.infer<typeof TopicSchema>[]> {
  const res = await call("/api/topics?scope=personal", { headers: { Cookie: cookie } });
  expect(res.status).toBe(200);
  return z.array(TopicSchema).parse(await res.json());
}

async function createPersonal(cookie: string, input: Record<string, unknown>) {
  const res = await postPersonal(cookie, input);
  expect(res.status).toBe(201);
  return TopicSchema.parse(await res.json());
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
  teacher = await login("demo@socrates.tw");
  otherTeacher = await login("chen@socrates.tw");
  student = await login("student-a@socrates.tw");
  classroomId = (await createClassroom(teacher, "題目庫帶入班")).classroomId;
});

afterEach(async () => {
  await settleBackgroundWork();
});

describe("personal topic library CRUD", () => {
  it("lists only the caller's personal topics and keeps system topics out of the personal scope", async () => {
    const own = await createPersonal(teacher, {
      title: "個人題目一",
      statement: "個人題目敘述一",
      prompts: ["提問一"],
      axes: [],
    });
    const other = await createPersonal(otherTeacher, {
      title: "別人的個人題目",
      statement: "不該出現在我的題目庫",
      prompts: [],
      axes: [],
    });
    const listed = await personalTopics(teacher);
    expect(listed.map((topic) => topic.id)).toContain(own.id);
    expect(listed.map((topic) => topic.id)).not.toContain(other.id);
    expect(listed.every((topic) => topic.classroomId === null)).toBe(true);
    const system = must(
      await one<{ id: string }>(
        env.DB,
        "SELECT id FROM topics WHERE classroom_id IS NULL AND owner_id IS NULL AND deleted_at IS NULL LIMIT 1",
      ),
      "system topic",
    );
    expect(listed.map((topic) => topic.id)).not.toContain(system.id);

    const systemScope = await call("/api/topics?scope=system", { headers: { Cookie: teacher } });
    expect(systemScope.status).toBe(200);
    const systemList = z.array(TopicSchema).parse(await systemScope.json());
    expect(systemList.map((topic) => topic.id)).not.toContain(own.id);

    const all = z.array(TopicSchema).parse(await (await call("/api/topics", { headers: { Cookie: teacher } })).json());
    expect(all.map((topic) => topic.id)).toContain(own.id);
    expect(all.map((topic) => topic.id)).not.toContain(other.id);
  });

  it("requires authentication and supports edit plus soft delete with recreation", async () => {
    const anonymous = await call("/api/topics?scope=personal");
    expect(anonymous.status).toBe(401);
    const item = await createPersonal(teacher, {
      title: "待改題目",
      statement: "原始敘述",
      summary: "原始摘要",
      prompts: ["原始提問"],
      axes: [],
    });
    const edited = await call(
      `/api/topics/${item.id}`,
      jsonInit(
        teacher,
        {
          title: "已改題目",
          statement: "更新敘述",
          summary: null,
          prompts: ["更新提問"],
          axes: [],
        },
        "PATCH",
      ),
    );
    expect(edited.status).toBe(200);
    expect(TopicSchema.parse(await edited.json())).toMatchObject({
      id: item.id,
      title: "已改題目",
      statement: "更新敘述",
      prompts: ["更新提問"],
    });

    const foreignDelete = await call(`/api/topics/${item.id}`, {
      method: "DELETE",
      headers: { Cookie: otherTeacher },
    });
    expect(foreignDelete.status).toBe(403);

    const removed = await call(`/api/topics/${item.id}`, { method: "DELETE", headers: { Cookie: teacher } });
    expect(removed.status).toBe(204);
    expect((await personalTopics(teacher)).map((topic) => topic.id)).not.toContain(item.id);

    const deletedCopy = await call(`/api/topics/${item.id}/copy`, jsonInit(teacher, { classroomId }));
    expect(deletedCopy.status).toBe(404);

    const recreated = await createPersonal(teacher, {
      title: "已改題目",
      statement: "更新敘述",
      prompts: ["更新提問"],
      axes: [],
    });
    expect(recreated.id).not.toBe(item.id);
  });

  it("refuses deleting system topics, classroom topics, and unknown ids", async () => {
    const system = must(
      await one<{ id: string }>(
        env.DB,
        "SELECT id FROM topics WHERE classroom_id IS NULL AND owner_id IS NULL AND deleted_at IS NULL LIMIT 1",
      ),
      "system topic",
    );
    const res = await call(`/api/topics/${system.id}`, { method: "DELETE", headers: { Cookie: teacher } });
    expect(res.status).toBe(403);
    const classroomTopicRes = await call(
      `/api/classrooms/${classroomId}/topics`,
      jsonInit(teacher, { title: "教室範圍題", statement: "只能從教室刪", prompts: [], axes: [] }),
    );
    expect(classroomTopicRes.status).toBe(201);
    const classroomTopic = TopicSchema.parse(await classroomTopicRes.json());
    const classroomDelete = await call(`/api/topics/${classroomTopic.id}`, {
      method: "DELETE",
      headers: { Cookie: teacher },
    });
    expect(classroomDelete.status).toBe(403);
    const missing = await call("/api/topics/t_missing_topic", { method: "DELETE", headers: { Cookie: teacher } });
    expect(missing.status).toBe(404);
  });
});

describe("batch copying topics into a classroom", () => {
  it("copies selected topics idempotently and deduplicates input ids", async () => {
    const first = await createPersonal(teacher, {
      title: "批次題目一",
      statement: "批次敘述一",
      prompts: ["批次提問一"],
      axes: [{ name: "軸一", left: "左", right: "右" }],
      sourceLang: "zh",
      axesLang: "zh",
    });
    const second = await createPersonal(teacher, {
      title: "批次題目二",
      statement: "批次敘述二",
      prompts: [],
      axes: [],
    });
    const copied = await call(
      "/api/topics/copy",
      jsonInit(teacher, { classroomId, topicIds: [first.id, second.id, first.id] }),
    );
    expect(copied.status).toBe(200);
    const result = TopicBatchCopyResultSchema.parse(await copied.json());
    expect(result.created).toBe(2);
    expect(result.topics).toHaveLength(2);
    expect(result.topics.map((topic) => topic.classroomId)).toEqual([classroomId, classroomId]);
    expect(result.topics.map((topic) => topic.title)).toEqual(["批次題目一", "批次題目二"]);

    const again = await call("/api/topics/copy", jsonInit(teacher, { classroomId, topicIds: [first.id, second.id] }));
    expect(again.status).toBe(200);
    const repeated = TopicBatchCopyResultSchema.parse(await again.json());
    expect(repeated.created).toBe(0);
    expect(repeated.topics.map((topic) => topic.id)).toEqual(result.topics.map((topic) => topic.id));

    const roomTopics = z
      .array(TopicSchema)
      .parse(await (await call(`/api/classrooms/${classroomId}/topics`, { headers: { Cookie: teacher } })).json());
    expect(roomTopics.map((topic) => topic.id)).toEqual(expect.arrayContaining(result.topics.map((topic) => topic.id)));
    const provenance = await one<{ copied_from: string | null }>(
      env.DB,
      "SELECT copied_from FROM topics WHERE id = $id",
      { id: result.topics[0]?.id ?? "" },
    );
    expect(provenance?.copied_from).toBe(first.id);
    const stillPersonal = await personalTopics(teacher);
    expect(stillPersonal.map((topic) => topic.id)).toEqual(expect.arrayContaining([first.id, second.id]));
  });

  it("rejects unreadable sources before writing and enforces teacher ownership and input bounds", async () => {
    const own = await createPersonal(teacher, {
      title: "自己的個人題",
      statement: "可以帶入",
      prompts: [],
      axes: [],
    });
    const foreign = await createPersonal(otherTeacher, {
      title: "別人的個人題",
      statement: "不能帶入",
      prompts: [],
      axes: [],
    });
    const before = await one<{ n: number }>(env.DB, "SELECT COUNT(*) AS n FROM topics WHERE classroom_id = $cid", {
      cid: classroomId,
    });
    const foreignCopy = await call(
      "/api/topics/copy",
      jsonInit(teacher, { classroomId, topicIds: [own.id, foreign.id] }),
    );
    expect(foreignCopy.status).toBe(404);
    const after = await one<{ n: number }>(env.DB, "SELECT COUNT(*) AS n FROM topics WHERE classroom_id = $cid", {
      cid: classroomId,
    });
    expect(after?.n).toBe(before?.n);

    const otherClassroom = await createClassroom(otherTeacher, "別人帶入班");
    const notTeacher = await call(
      "/api/topics/copy",
      jsonInit(teacher, { classroomId: otherClassroom.classroomId, topicIds: [own.id] }),
    );
    expect(notTeacher.status).toBe(403);

    const asStudent = await call("/api/topics/copy", jsonInit(student, { classroomId, topicIds: [own.id] }));
    expect(asStudent.status).toBe(403);

    const anonymous = await call("/api/topics/copy", jsonInit(undefined, { classroomId, topicIds: [own.id] }));
    expect(anonymous.status).toBe(401);

    const empty = await call("/api/topics/copy", jsonInit(teacher, { classroomId, topicIds: [] }));
    expect(empty.status).toBe(422);

    const tooMany = await call(
      "/api/topics/copy",
      jsonInit(teacher, {
        classroomId,
        topicIds: Array.from({ length: 101 }, (_, index) => `t_${index}`),
      }),
    );
    expect(tooMany.status).toBe(422);
  });
});
