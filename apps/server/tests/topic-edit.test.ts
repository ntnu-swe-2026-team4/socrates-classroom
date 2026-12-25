import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { TopicSchema } from "@socrates/contract";
import { all, run } from "@socrates/lib/d1";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { inject } from "vitest";
import { seedFixture } from "../src/seed";
import { call, callWith, classroomWithActivity, cookieOf, createClassroom, settleBackgroundWork, str } from "./helpers";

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

let teacher: string;
let otherMember: string;
let classroomId: string;

async function createClassroomTopic(input: Record<string, unknown>) {
  const res = await call(`/api/classrooms/${classroomId}/topics`, jsonInit(teacher, input));
  expect(res.status).toBe(201);
  return TopicSchema.parse(await res.json());
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
  teacher = await login("demo@socrates.tw");
  otherMember = await login("chen@socrates.tw");
  classroomId = (await createClassroom(teacher, "題目編輯班")).classroomId;
});

afterEach(async () => {
  await settleBackgroundWork();
});

describe("PATCH /api/topics/{id}", () => {
  it("authorizes non-system topics by owner or classroom teacher", async () => {
    const anonymous = await call("/api/topics/t_fx_trolley", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "匿名", statement: "不該成功", prompts: [], axes: [] }),
    });
    expect(anonymous.status).toBe(401);

    const systemEdit = await call(
      "/api/topics/t_fx_trolley",
      jsonInit(
        teacher,
        {
          title: "改系統題",
          statement: "不該成功",
          prompts: [],
          axes: [],
        },
        "PATCH",
      ),
    );
    expect(systemEdit.status).toBe(403);
    expect(str(await systemEdit.json(), "code")).toBe("forbidden");

    const classroomTopic = await createClassroomTopic({
      title: "教室題",
      statement: "只有老師能改",
      prompts: [],
      axes: [],
    });
    const nonOwnerMember = await call(
      `/api/topics/${classroomTopic.id}`,
      jsonInit(
        otherMember,
        {
          title: "成員改",
          statement: "不該成功",
          prompts: [],
          axes: [],
        },
        "PATCH",
      ),
    );
    expect(nonOwnerMember.status).toBe(403);

    const personal = await call(
      "/api/topics",
      jsonInit(teacher, { title: "個人題", statement: "只有建立者能改", prompts: [], axes: [] }),
    );
    expect(personal.status).toBe(201);
    const personalId = str(await personal.json(), "id");
    const otherPerson = await call(
      `/api/topics/${personalId}`,
      jsonInit(
        otherMember,
        {
          title: "別人改",
          statement: "不該成功",
          prompts: [],
          axes: [],
        },
        "PATCH",
      ),
    );
    expect(otherPerson.status).toBe(403);
  });

  it("edits every field, invalidates stale translations, and rejects validation and duplicate conflicts", async () => {
    const created = await createClassroomTopic({
      title: "原始標題",
      statement: "原始敘述",
      summary: "原始摘要",
      prompts: ["原本提問"],
      axes: [{ name: "原始軸", left: "左", right: "右" }],
      sourceLang: "zh",
      axesLang: "zh",
    });
    await run(
      env.DB,
      `INSERT INTO topic_translations (topic_id, lang, title, statement, summary, prompts, axes)
       VALUES ($id, 'en', 'Old title', 'Old statement', 'Old summary', '[]', '[]')`,
      { id: created.id },
    );
    await run(env.DB, "DELETE FROM topic_translation_jobs WHERE topic_id = $id", { id: created.id });
    await run(
      env.DB,
      `INSERT INTO topic_translation_jobs (topic_id, target, status, available_at)
       VALUES ($id, 'en', 'ready', 1)`,
      { id: created.id },
    );
    const promptInput = ["新提問一", "新提問二"];
    const axesInput = [
      { name: "新軸", left: "新左", right: "新右" },
      { name: "第二軸", left: "甲", right: "乙" },
    ];
    console.error(
      "DBG_TOPICS",
      JSON.stringify(
        await all(
          env.DB,
          "SELECT id, classroom_id, owner_id, title, statement, axes, source_lang FROM topics WHERE id = $id OR classroom_id = $cid",
          { id: created.id, cid: classroomId },
        ),
      ),
    );
    const update = await call(
      `/api/topics/${created.id}`,
      jsonInit(
        teacher,
        {
          title: "新標題",
          statement: "新敘述",
          summary: "新摘要",
          prompts: promptInput,
          axes: axesInput,
          sourceLang: "es",
          axesLang: "en",
        },
        "PATCH",
      ),
    );
    expect(update.status).toBe(200);
    const updated = TopicSchema.parse(await update.json());
    expect(updated).toMatchObject({
      id: created.id,
      title: "新標題",
      statement: "新敘述",
      summary: "新摘要",
      prompts: promptInput,
      axes: axesInput,
      sourceLang: "es",
      axesSourceLang: "en",
      sourceTitle: "新標題",
      sourceStatement: "新敘述",
      sourceSummary: "新摘要",
      sourcePrompts: promptInput,
      sourceAxes: axesInput,
    });
    expect(
      await all(env.DB, "SELECT target FROM topic_translation_jobs WHERE topic_id = $id ORDER BY target", {
        id: created.id,
      }),
    ).toEqual([{ target: "en" }, { target: "es" }, { target: "zh" }]);
    expect(await all(env.DB, "SELECT lang FROM topic_translations WHERE topic_id = $id", { id: created.id })).toEqual(
      [],
    );

    const emptyTitle = await call(
      `/api/topics/${created.id}`,
      jsonInit(teacher, { title: " ", statement: "s", prompts: [], axes: [] }, "PATCH"),
    );
    expect(emptyTitle.status).toBe(422);
    const duplicateAxes = await call(
      `/api/topics/${created.id}`,
      jsonInit(
        teacher,
        {
          title: "t",
          statement: "s",
          prompts: [],
          axes: [
            { name: "重複", left: "a", right: "b" },
            { name: "重複", left: "c", right: "d" },
          ],
        },
        "PATCH",
      ),
    );
    expect(duplicateAxes.status).toBe(422);

    const clash = await createClassroomTopic({
      title: "撞名題",
      statement: "撞名敘述",
      prompts: [],
      axes: [],
    });
    const conflict = await call(
      `/api/topics/${created.id}`,
      jsonInit(teacher, { title: clash.title, statement: clash.statement, prompts: [], axes: [] }, "PATCH"),
    );
    expect(conflict.status).toBe(409);
  });

  it("editing a copied topic does not mutate its source topic", async () => {
    const source = await createClassroomTopic({
      title: "來源題",
      statement: "來源敘述",
      prompts: ["來源提問"],
      axes: [{ name: "來源軸", left: "左", right: "右" }],
      sourceLang: "zh",
    });
    const copyTarget = await createClassroom(teacher, "副本班");
    const copied = await call(
      `/api/topics/${source.id}/copy`,
      jsonInit(teacher, { classroomId: copyTarget.classroomId }),
    );
    expect(copied.status).toBe(201);
    const copy = TopicSchema.parse(await copied.json());
    const edit = await call(
      `/api/topics/${copy.id}`,
      jsonInit(
        teacher,
        {
          title: "副本新題",
          statement: "副本新敘述",
          prompts: ["副本提問"],
          axes: [{ name: "副本軸", left: "副本左", right: "副本右" }],
          sourceLang: "zh",
          axesLang: "zh",
        },
        "PATCH",
      ),
    );
    expect(edit.status).toBe(200);
    const copiedList = z
      .array(TopicSchema)
      .parse(
        await (await call(`/api/classrooms/${copyTarget.classroomId}/topics`, { headers: { Cookie: teacher } })).json(),
      );
    expect(copiedList.find((row) => row.id === copy.id)).toMatchObject({
      title: "副本新題",
      axes: [{ name: "副本軸", left: "副本左", right: "副本右" }],
    });
    const sourceList = z
      .array(TopicSchema)
      .parse(await (await call(`/api/classrooms/${classroomId}/topics`, { headers: { Cookie: teacher } })).json());
    expect(sourceList.find((row) => row.id === source.id)).toMatchObject({
      title: "來源題",
      axes: [{ name: "來源軸", left: "左", right: "右" }],
    });
  });

  it("finish snapshots the topic axes used when generating the report", async () => {
    const room = await createClassroom(teacher, "軸快照報告班");
    const oldAxis = { name: "舊軸", left: "舊左", right: "舊右" };
    const newAxis = { name: "新軸", left: "新左", right: "新右" };
    const topicRes = await call(
      `/api/classrooms/${room.classroomId}/topics`,
      jsonInit(teacher, {
        title: "軸快照題",
        statement: "先有舊軸",
        prompts: [],
        axes: [oldAxis],
        sourceLang: "zh",
        axesLang: "zh",
      }),
    );
    expect(topicRes.status).toBe(201);
    const topicId = str(await topicRes.json(), "id");
    const started = await call(
      `/api/classrooms/${room.classroomId}/activities`,
      jsonInit(teacher, { topicId, reportAxes: "teacher" }),
    );
    expect(started.status).toBe(201);
    const activityId = str(await started.json(), "activityId");
    const edited = await call(
      `/api/topics/${topicId}`,
      jsonInit(
        teacher,
        { title: "軸快照題", statement: "先有舊軸", prompts: [], axes: [newAxis], sourceLang: "zh", axesLang: "zh" },
        "PATCH",
      ),
    );
    expect(edited.status).toBe(200);
    let axes: unknown;
    const fakeWorkflow = {
      create: async (options: { params: { axes?: unknown } }) => {
        axes = options.params.axes;
      },
    };
    const finished = await callWith(
      { REPORT_WORKFLOW: fakeWorkflow },
      `/api/activities/${activityId}/finish`,
      jsonInit(teacher, {}),
    );
    expect(finished.status).toBe(202);
    expect(axes).toEqual({ count: 1, teacher: [oldAxis] });
  });

  it("keeps personal topic updates scoped to their owner", async () => {
    const created = await call(
      "/api/topics",
      jsonInit(teacher, { title: "個人原題", statement: "原敘述", prompts: [], axes: [] }),
    );
    expect(created.status).toBe(201);
    const id = str(await created.json(), "id");
    const updated = await call(
      `/api/topics/${id}`,
      jsonInit(
        teacher,
        {
          title: "個人新題",
          statement: "新敘述",
          summary: null,
          prompts: ["問"],
          axes: [],
        },
        "PATCH",
      ),
    );
    expect(updated.status).toBe(200);
    expect(TopicSchema.parse(await updated.json())).toMatchObject({
      id,
      title: "個人新題",
      statement: "新敘述",
      prompts: ["問"],
      axes: [],
    });
  });

  it("rejects editing a classroom topic when the caller is not that classroom teacher", async () => {
    const room = await classroomWithActivity(teacher, "隔班驗證");
    const topic = await createClassroomTopic({
      title: "本班題",
      statement: "只能是本班老師修改",
      prompts: [],
      axes: [],
    });
    const res = await call(
      `/api/topics/${topic.id}`,
      jsonInit(
        otherMember,
        {
          title: "外班改",
          statement: "不該成功",
          prompts: [],
          axes: [],
        },
        "PATCH",
      ),
    );
    expect(res.status).toBe(403);
    expect(room.classroomId).not.toBe(classroomId);
  });
});
