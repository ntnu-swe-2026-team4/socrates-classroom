import { applyD1Migrations } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { fauxAssistantMessage, fauxText } from "@earendil-works/pi-ai";
import { processTopicTranslationJobs } from "@socrates/classroom/services/topic-translation-jobs";
import { ReportStatusResponseSchema, StoredAdminJsonCodec } from "@socrates/contract";
import { sharedEndpoint } from "@socrates/gateway/endpoint";
import { all, one, run } from "@socrates/lib/d1";
import { beforeAll, expect, inject, it } from "vitest";
import { FIXTURE_PASSWORD, seedFixture } from "../src/seed";
import { call, cookieOf, createClassroom, field, must, rows, scopedEnv, startActivity, str } from "./helpers";

const url = "/api/admin/topics";
const migrations = inject("d1Migrations");
const original = {
  title: "A public debate topic",
  statement: "Public libraries should lend tools.",
  summary: "Consider equitable access.",
  prompts: ["What resources should libraries share?"],
  axes: [{ name: "Access and cost", left: "Access", right: "Cost" }],
  sourceLang: "en",
};

let admin: string;
let teacher: string;

function json(method: string, body: unknown, cookie?: string): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(body),
  };
}

async function login(email: string) {
  const response = await call("/api/auth/login", json("POST", { email, password: FIXTURE_PASSWORD }));
  expect(response.status).toBe(200);
  return cookieOf(response);
}

async function createTopic(title: string) {
  const response = await call(url, json("POST", { ...original, title }, admin));
  expect(response.status).toBe(201);
  return response.json();
}

async function topicIds(path: string, cookie: string) {
  const response = await call(path, { headers: { Cookie: cookie } });
  expect(response.status).toBe(200);
  return rows(await response.json()).map((topic) => str(topic, "id"));
}

async function audit(id: string) {
  return all(env.DB, "SELECT actor_id, action FROM admin_actions WHERE target = $target ORDER BY id", {
    target: `topic:${id}`,
  });
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
  admin = await login("admin@socrates.tw");
  teacher = await login("demo@socrates.tw");
});

it.each([
  ["GET", url],
  ["POST", url],
  ["PATCH", `${url}/missing`],
  ["DELETE", `${url}/missing`],
  ["POST", `${url}/missing/retry`],
])("guards %s %s for anonymous and non-admin callers", async (method, path) => {
  const init = method === "PATCH" || (method === "POST" && path === url) ? json(method, original) : { method };
  expect((await call(path, init)).status).toBe(401);
  const headers = new Headers(init.headers);
  headers.set("Cookie", teacher);
  expect((await call(path, { ...init, headers })).status).toBe(403);
});

it("publishes both translated languages through the existing job processor", async () => {
  const created = await call(url, json("POST", { ...original, axes: [], summary: null }, admin));
  expect(created.status).toBe(201);
  const id = str(await created.json(), "id");
  await run(
    env.DB,
    "UPDATE topic_translation_jobs SET available_at = CASE target WHEN 'es' THEN 0 ELSE 1 END WHERE topic_id = $id",
    { id },
  );
  const byLang = {
    es: {
      title: "Las bibliotecas",
      statement: "Las bibliotecas deberían prestar herramientas.",
      summary: null,
      prompts: ["¿Qué deberían prestar?"],
    },
    ja: {
      title: "図書館について",
      statement: "図書館は道具を貸し出すべきです。",
      summary: null,
      prompts: ["何を貸し出すべきですか？"],
    },
    de: {
      title: "Bibliotheken",
      statement: "Bibliotheken sollten Werkzeuge verleihen.",
      summary: null,
      prompts: ["Was sollten sie verleihen?"],
    },
    fr: {
      title: "Les bibliothèques",
      statement: "Les bibliothèques devraient prêter des outils.",
      summary: null,
      prompts: ["Que devraient-elles prêter ?"],
    },
    pt: {
      title: "As bibliotecas",
      statement: "As bibliotecas devem emprestar ferramentas.",
      summary: null,
      prompts: ["O que devem emprestar?"],
    },
    ko: {
      title: "도서관에 대해",
      statement: "도서관은 도구를 빌려줘야 합니다.",
      summary: null,
      prompts: ["무엇을 빌려줘야 할까요?"],
    },
    th: { title: "ห้องสมุด", statement: "ห้องสมุดควรให้ยืมเครื่องมือ", summary: null, prompts: ["ควรให้ยืมอะไร?"] },
    zh: {
      title: "公共圖書館",
      statement: "公共圖書館應該出借工具。",
      summary: null,
      prompts: ["圖書館應該出借什麼？"],
    },
  } as const;
  const testEnv = scopedEnv({ FAUX_TOKENS_PER_SECOND: "10000" });
  const faux = must(sharedEndpoint(testEnv).faux, "mock model");
  const responsesByLang = new Map<string, (typeof byLang)[keyof typeof byLang]>(Object.entries(byLang));
  faux.setResponses(
    Array.from({ length: responsesByLang.size }, () => (context) => {
      const prompt = context.messages
        .map((message) => (typeof message.content === "string" ? message.content : JSON.stringify(message.content)))
        .join("\n");
      const target = prompt.match(/"targetLang":"([a-z]+)"/)?.[1];
      return fauxAssistantMessage([fauxText(JSON.stringify(must(responsesByLang.get(target ?? ""), "targetLang")))]);
    }),
  );
  await processTopicTranslationJobs(testEnv);
  await processTopicTranslationJobs(testEnv);
  const adminList = await call(url, { headers: { Cookie: admin, "Accept-Language": "es" } });
  expect(adminList.status).toBe(200);
  expect(rows(await adminList.json()).find((topic) => str(topic, "id") === id)).toMatchObject({
    title: original.title,
    translationStatuses: {
      de: "ready",
      en: "ready",
      es: "ready",
      fr: "ready",
      ja: "ready",
      ko: "ready",
      pt: "ready",
      th: "ready",
      zh: "ready",
    },
  });
  for (const [locale, translation] of [
    ["es", byLang.es],
    ["ja", byLang.ja],
    ["de", byLang.de],
    ["fr", byLang.fr],
    ["pt", byLang.pt],
    ["ko", byLang.ko],
    ["th", byLang.th],
    ["zh-TW", byLang.zh],
  ] as const) {
    const localized = await call("/api/topics", { headers: { Cookie: teacher, "Accept-Language": locale } });
    expect(localized.status).toBe(200);
    expect(rows(await localized.json()).find((topic) => str(topic, "id") === id)).toMatchObject({
      title: translation?.title,
      statement: translation?.statement,
      prompts: translation?.prompts,
    });
  }
});

it("localizes classroom cards for the current activity and falls back to its original text", async () => {
  const { classroomId } = await createClassroom(teacher, "教室原名");
  const id = str(await createTopic("A classroom card topic"), "id");
  const { activityId } = await startActivity(teacher, classroomId, id);
  await run(
    env.DB,
    `INSERT INTO topic_translations (topic_id, lang, title, statement, prompts)
     VALUES ($id, 'es', 'Bibliotecas de herramientas', 'Las bibliotecas deberían prestar herramientas', '[]')`,
    { id },
  );

  const classroomSummary = async (locale: string) => {
    const res = await call("/api/classrooms", { headers: { Cookie: teacher, "Accept-Language": locale } });
    expect(res.status).toBe(200);
    return rows(await res.json()).find((room) => str(room, "id") === classroomId);
  };

  expect(await classroomSummary("es")).toMatchObject({
    name: "教室原名",
    currentActivities: [
      {
        activityId,
        topicTitle: "Bibliotecas de herramientas",
        topicStatement: "Las bibliotecas deberían prestar herramientas",
      },
    ],
  });
  expect(await classroomSummary("zh-TW")).toMatchObject({
    currentActivities: [{ activityId, topicTitle: "A classroom card topic", topicStatement: original.statement }],
  });
  expect((await call(`${url}/${id}`, { method: "DELETE", headers: { Cookie: admin } })).status).toBe(204);
  expect(await classroomSummary("es")).toMatchObject({
    currentActivities: [{ activityId, topicTitle: "Bibliotecas de herramientas" }],
  });
});

it("exposes only system topics and records the actor for a creation with queued translations", async () => {
  const personal = await call("/api/topics", json("POST", original, teacher));
  expect(personal.status).toBe(201);
  const personalId = str(await personal.json(), "id");
  const body = await createTopic(original.title);
  const id = str(body, "id");
  expect(body).toMatchObject({
    ...original,
    classroomId: null,
    translationStatuses: { en: "ready", es: "pending", zh: "pending" },
  });
  expect(await topicIds(url, admin)).toContain(id);
  expect(await topicIds(url, admin)).not.toContain(personalId);
  expect(await topicIds("/api/topics", teacher)).toContain(id);
  for (const [method, path] of [
    ["PATCH", `${url}/${personalId}`],
    ["DELETE", `${url}/${personalId}`],
    ["POST", `${url}/${personalId}/retry`],
  ] as const) {
    const init = method === "PATCH" ? json(method, original, admin) : { method, headers: { Cookie: admin } };
    expect((await call(path, init)).status).toBe(404);
  }
  expect(await audit(personalId)).toEqual([]);
  expect(await audit(id)).toEqual([{ actor_id: "u_fx_admin", action: "system_topic.create" }]);
});

it("requeues failed targets once and revokes older work when the source is edited", async () => {
  const id = str(await createTopic("Original work"), "id");
  await run(
    env.DB,
    `UPDATE topic_translation_jobs SET status = 'failed', available_at = NULL, attempts = 4, last_error = 'invalid_output' WHERE topic_id = $id AND target = 'es'`,
    { id },
  );
  await run(
    env.DB,
    `UPDATE topic_translation_jobs SET status = 'running', available_at = NULL, attempts = 1, lease_token = 'old-lease', lease_until = $until WHERE topic_id = $id AND target = 'zh'`,
    { id, until: Date.now() + 60_000 },
  );
  const request = { method: "POST", headers: { Cookie: admin } };
  const retry = await call(`${url}/${id}/retry`, request);
  expect(retry.status).toBe(202);
  expect(await retry.json()).toEqual({ queued: 1 });
  expect(await (await call(`${url}/${id}/retry`, request)).json()).toEqual({ queued: 0 });
  expect(
    await one(env.DB, "SELECT status, lease_token FROM topic_translation_jobs WHERE topic_id = $id AND target = 'zh'", {
      id,
    }),
  ).toEqual({ status: "running", lease_token: "old-lease" });
  await run(
    env.DB,
    `INSERT INTO topic_translations (topic_id, lang, title, statement, prompts) VALUES ($id, 'es', 'Tema antiguo', 'Antiguo', '[]')`,
    { id },
  );
  const edited = await call(
    `${url}/${id}`,
    json("PATCH", { ...original, title: "Revised work", summary: null, axes: [] }, admin),
  );
  expect(edited.status).toBe(200);
  expect(await edited.json()).toMatchObject({
    id,
    title: "Revised work",
    axes: [],
    translationStatuses: { en: "ready", es: "pending", zh: "pending" },
  });
  expect(await one(env.DB, "SELECT summary FROM topics WHERE id = $id", { id })).toEqual({ summary: null });
  expect(
    await one(env.DB, "SELECT title FROM topic_translations WHERE topic_id = $id AND lang = 'es'", { id }),
  ).toBeNull();
  expect(
    await one(env.DB, "SELECT status, lease_token FROM topic_translation_jobs WHERE topic_id = $id AND target = 'zh'", {
      id,
    }),
  ).toEqual({ status: "pending", lease_token: null });
  expect((await audit(id)).map((entry) => entry.action)).toEqual([
    "system_topic.create",
    "system_topic.retry",
    "system_topic.update",
  ]);
});

it("preserves activities and reports across edits and deletion, while blocking new starts after deletion", async () => {
  const { classroomId } = await createClassroom(teacher, "System topic lifecycle");
  const id = str(await createTopic("Original activity topic"), "id");
  const first = await startActivity(teacher, classroomId, id, "test");
  await run(
    env.DB,
    `INSERT INTO topic_translations (topic_id, lang, title, statement, summary, prompts, axes)
    SELECT id, 'es', 'Tema original de la actividad', statement, summary, prompts, axes FROM topics WHERE id = $id`,
    { id },
  );
  await run(
    env.DB,
    "INSERT INTO reports (activity_id, status, teacher_report, student_reports, created_at, updated_at) VALUES ($id, 'ready', $teacher, '{}', $at, $at)",
    {
      id: first.activityId,
      teacher: JSON.stringify({ topicTitle: "Original activity topic", classReport: null }),
      at: new Date().toISOString(),
    },
  );
  const update = await call(
    `${url}/${id}`,
    json("PATCH", { ...original, title: "New activity topic", axes: [] }, admin),
  );
  expect(update.status).toBe(200);
  const next = await startActivity(teacher, classroomId, id, "test");
  const request = { method: "DELETE", headers: { Cookie: admin } };
  expect((await call(`${url}/${id}`, request)).status).toBe(204);
  expect((await call(`${url}/${id}`, request)).status).toBe(204);
  expect(await topicIds("/api/topics", teacher)).not.toContain(id);
  expect(await topicIds(url, admin)).not.toContain(id);
  expect((await call(`/api/classrooms/${classroomId}/activities`, json("POST", { topicId: id }, teacher))).status).toBe(
    404,
  );
  const options = { headers: { Cookie: teacher, "Accept-Language": "en" } };
  const report = await call(`/api/activities/${first.activityId}/report`, options);
  expect(report.status).toBe(200);
  const settled = ReportStatusResponseSchema.parse(await report.json());
  if (settled.status === "pending" || settled.status === "generating" || settled.status === "failed") {
    throw new Error("unreachable: report should be settled");
  }
  expect(settled.report).toMatchObject({ topicTitle: "Original activity topic", students: [] });
  const firstActivity = await call(`/api/activities/${first.activityId}`, options);
  expect(firstActivity.status).toBe(200);
  expect(field(await firstActivity.json(), "topic")).toMatchObject({
    title: "Original activity topic",
    axes: original.axes,
  });
  const translatedActivity = await call(`/api/activities/${first.activityId}`, {
    headers: { Cookie: teacher, "Accept-Language": "es" },
  });
  expect(translatedActivity.status).toBe(200);
  expect(field(await translatedActivity.json(), "topic")).toMatchObject({ title: "Tema original de la actividad" });
  const nextActivity = await call(`/api/activities/${next.activityId}`, options);
  expect(nextActivity.status).toBe(200);
  expect(field(await nextActivity.json(), "topic")).toMatchObject({ title: "New activity topic", axes: [] });
  expect((await audit(id)).map((entry) => entry.action)).toEqual([
    "system_topic.create",
    "system_topic.update",
    "system_topic.delete",
  ]);
  const [deleteAuditRow] = await all(
    env.DB,
    "SELECT before_json, after_json FROM admin_actions WHERE target = $target AND action = 'system_topic.delete'",
    { target: `topic:${id}` },
  );
  const deleteAudit = must(deleteAuditRow, "delete audit entry");
  expect(StoredAdminJsonCodec.decode(JSON.parse(String(deleteAudit.before_json)))).toMatchObject({
    title: "New activity topic",
  });
  expect(StoredAdminJsonCodec.decode(JSON.parse(String(deleteAudit.after_json)))).toMatchObject({
    title: "New activity topic",
    deletedAt: expect.any(String),
  });
});

it("preserves an administrator's edits when the development fixtures are seeded again", async () => {
  const fixtureId = "t_fx_ai_rights";
  const edited = await call(`${url}/${fixtureId}`, json("PATCH", { ...original, title: "Edited fixture" }, admin));
  expect(edited.status).toBe(200);
  await seedFixture(env.DB);
  expect(await one(env.DB, "SELECT title FROM topics WHERE id = $id", { id: fixtureId })).toEqual({
    title: "Edited fixture",
  });
  expect(await topicIds(url, admin)).toContain(fixtureId);
});
