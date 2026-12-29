import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { TopicCopyBatchResultSchema, TopicSchema } from "@socrates/contract";
import { all, one } from "@socrates/lib/d1";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { inject } from "vitest";
import { seedFixture } from "../src/seed";
import { call, cookieOf, createClassroom, settleBackgroundWork, systemTopicId } from "./helpers";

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

function jsonInit(cookie: string, body: unknown, method = "POST"): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify(body),
  };
}

async function createPersonal(cookie: string, title: string, statement = "個人題目敘述") {
  const res = await call("/api/topics", jsonInit(cookie, { title, statement, prompts: [], axes: [] }));
  expect(res.status).toBe(201);
  return TopicSchema.parse(await res.json());
}

async function classroomTopics(classroomId: string, cookie: string) {
  const res = await call(`/api/classrooms/${classroomId}/topics`, { headers: { Cookie: cookie } });
  expect(res.status).toBe(200);
  return z.array(TopicSchema).parse(await res.json());
}

let teacher: string;
let otherTeacher: string;
let systemTopic: string;

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
  teacher = await login("demo@socrates.tw");
  otherTeacher = await login("chen@socrates.tw");
  systemTopic = await systemTopicId(teacher);
});

afterEach(async () => {
  await settleBackgroundWork();
});

describe("personal topic library API", () => {
  it("marks personal and system topics with their scope in GET /api/topics", async () => {
    const personal = await createPersonal(teacher, `個人範圍題 ${Date.now()}`);
    expect(personal).toMatchObject({ classroomId: null, scope: "personal" });
    const list = z.array(TopicSchema).parse(await (await call("/api/topics", { headers: { Cookie: teacher } })).json());
    expect(list.find((topic) => topic.id === personal.id)?.scope).toBe("personal");
    expect(list.find((topic) => topic.id === systemTopic)?.scope).toBe("system");
    const otherList = z
      .array(TopicSchema)
      .parse(await (await call("/api/topics", { headers: { Cookie: otherTeacher } })).json());
    expect(otherList.some((topic) => topic.id === personal.id)).toBe(false);
    expect(otherList.find((topic) => topic.id === systemTopic)?.scope).toBe("system");
  });

  it("deletes only the caller's own personal or classroom topic", async () => {
    const personal = await createPersonal(teacher, `待刪個人題 ${Date.now()}`);
    const unauthorized = await call(`/api/topics/${personal.id}`, { method: "DELETE" });
    expect(unauthorized.status).toBe(401);
    const anotherOwner = await call(`/api/topics/${personal.id}`, {
      method: "DELETE",
      headers: { Cookie: otherTeacher },
    });
    expect(anotherOwner.status).toBe(403);
    const systemDelete = await call(`/api/topics/${systemTopic}`, {
      method: "DELETE",
      headers: { Cookie: teacher },
    });
    expect(systemDelete.status).toBe(403);
    const deleted = await call(`/api/topics/${personal.id}`, {
      method: "DELETE",
      headers: { Cookie: teacher },
    });
    expect(deleted.status).toBe(204);
    const row = await one<{ deleted_at: string | null }>(env.DB, "SELECT deleted_at FROM topics WHERE id = $id", {
      id: personal.id,
    });
    expect(row?.deleted_at).not.toBeNull();
    const list = z.array(TopicSchema).parse(await (await call("/api/topics", { headers: { Cookie: teacher } })).json());
    expect(list.some((topic) => topic.id === personal.id)).toBe(false);
  });

  it("copies selected personal topics into a classroom in one request and is idempotent", async () => {
    const classroom = await createClassroom(teacher, "批次帶入班");
    const first = await createPersonal(teacher, `批次甲 ${Date.now()}`);
    const second = await createPersonal(teacher, `批次乙 ${Date.now()}`);
    const copied = await call(
      "/api/topics/copy-batch",
      jsonInit(teacher, { classroomId: classroom.classroomId, topicIds: [first.id, second.id] }),
    );
    expect(copied.status).toBe(200);
    const result = TopicCopyBatchResultSchema.parse(await copied.json());
    expect(result.created.map((topic) => topic.title)).toEqual([first.title, second.title]);
    expect(result.existing).toEqual([]);
    expect(result.created.every((topic) => topic.scope === "classroom")).toBe(true);
    expect(result.created.every((topic) => topic.classroomId === classroom.classroomId)).toBe(true);
    const sources = await all<{ id: string; deleted_at: string | null; classroom_id: string | null }>(
      env.DB,
      "SELECT id, deleted_at, classroom_id FROM topics WHERE id IN ($first, $second) ORDER BY id",
      { first: first.id, second: second.id },
    );
    expect(sources).toHaveLength(2);
    expect(sources.every((row) => row.deleted_at === null && row.classroom_id === null)).toBe(true);
    const inClassroom = await classroomTopics(classroom.classroomId, teacher);
    expect(inClassroom.map((topic) => topic.title).sort((a, b) => a.localeCompare(b))).toEqual(
      [first.title, second.title].sort((a, b) => a.localeCompare(b)),
    );

    const again = await call(
      "/api/topics/copy-batch",
      jsonInit(teacher, { classroomId: classroom.classroomId, topicIds: [first.id, second.id] }),
    );
    expect(again.status).toBe(200);
    const repeated = TopicCopyBatchResultSchema.parse(await again.json());
    expect(repeated.created).toEqual([]);
    expect(repeated.existing.map((topic) => topic.title)).toEqual([first.title, second.title]);
    expect(await classroomTopics(classroom.classroomId, teacher)).toHaveLength(2);
  });

  it("validates every source before copying and requires classroom teaching rights", async () => {
    const classroom = await createClassroom(teacher, "批次權限班");
    const personal = await createPersonal(teacher, `批次驗證 ${Date.now()}`);
    const missing = await call(
      "/api/topics/copy-batch",
      jsonInit(teacher, { classroomId: classroom.classroomId, topicIds: [personal.id, "t_missing"] }),
    );
    expect(missing.status).toBe(404);
    expect(await classroomTopics(classroom.classroomId, teacher)).toEqual([]);

    const otherTeacherAttempt = await call(
      "/api/topics/copy-batch",
      jsonInit(otherTeacher, { classroomId: classroom.classroomId, topicIds: [personal.id] }),
    );
    expect(otherTeacherAttempt.status).toBe(403);

    const duplicate = await call(
      "/api/topics/copy-batch",
      jsonInit(teacher, { classroomId: classroom.classroomId, topicIds: [personal.id, personal.id] }),
    );
    expect(duplicate.status).toBe(422);

    const systemCopy = await call(
      "/api/topics/copy-batch",
      jsonInit(teacher, { classroomId: classroom.classroomId, topicIds: [personal.id, systemTopic] }),
    );
    expect(systemCopy.status).toBe(200);
    const systemResult = TopicCopyBatchResultSchema.parse(await systemCopy.json());
    expect(systemResult.created).toHaveLength(2);
  });
});
