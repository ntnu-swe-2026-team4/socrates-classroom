import { profileTextOf, runProfile } from "@socrates/agent/agents/profiles";
import {
  ApiError,
  type BackgroundTask,
  type BackgroundTaskErrorCode,
  type Lang,
  type ReportBackgroundTask,
  StoredTopicGenerationPayloadCodec,
  StoredTopicGenerationResultCodec,
  type TopicDraft,
  type TopicGenerationBackgroundTask,
  TopicGenAxesSchema,
  TopicGenSchema,
} from "@socrates/contract";
import { all, fail, isAnonymousUser, newId, nowIso, one, run } from "@socrates/lib";
import type { Db } from "@socrates/lib/d1";
import { z } from "zod";
import { retryReport } from "../report-launch";
import { CLASSROOM_PROFILES, openClassroomHarness } from "../profiles";
import { topicGenInput } from "../prompts/inputs";
import type { ClassroomPorts } from "../orpc/ports";
import { activityAccess, axesFromJson, classroomAccess, matchSystemTopicDraft } from "./members";

interface TopicTaskRow {
  id: string;
  user_id: string;
  classroom_id: string | null;
  kind: "topic_generation";
  status: "pending" | "running" | "ready" | "failed";
  progress: number;
  title: string;
  lang: Lang;
  payload: string;
  result: string | null;
  error_code: BackgroundTaskErrorCode | null;
  created_at: string;
  updated_at: string;
}

const TOPIC_TASK_COLUMNS = `id, user_id, classroom_id, kind, status, progress, title, lang, payload, result,
  error_code, created_at, updated_at`;

export function mockTopics(direction: string) {
  return {
    topics: [1, 2, 3].map((n) => ({
      title: `${direction}（提案 ${n}）`,
      statement: `針對「${direction}」設計的蘇格拉底式討論提案 ${n}：先給定一個具體兩難情境，再邀請學生表態與辯護。`,
      prompts: ["你的直覺判斷是什麼？為什麼？", "如果條件改變，你的判斷還成立嗎？"],
      axes: [
        { name: "價值取捨", left: "重視原則與規則", right: "重視結果與福祉" },
        { name: `情境考量 ${n}`, left: "維持現狀", right: "承擔改變風險" },
      ],
    })),
  };
}

export function withGeneratedTopicIds(
  topics: Array<{ title: string; statement: string; prompts: string[]; axes?: unknown }>,
  sourceLang: Lang,
): TopicDraft[] {
  return topics.map((topic) => {
    const axes = TopicGenAxesSchema.safeParse(topic.axes);
    return {
      id: newId("gen_"),
      title: topic.title,
      statement: topic.statement,
      prompts: topic.prompts,
      axes: axes.success ? axes.data : [],
      sourceLang,
      axesSourceLang: sourceLang,
    };
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sanitizeGeneratedTopics(raw: unknown): unknown {
  if (!isRecord(raw) || !Array.isArray(raw.topics)) return raw;
  return {
    ...raw,
    topics: raw.topics.map((topic) => {
      if (!isRecord(topic)) return topic;
      if (topic.axes === undefined || TopicGenAxesSchema.safeParse(topic.axes).success) return topic;
      const rest = { ...topic };
      delete rest.axes;
      return rest;
    }),
  };
}

export function topicDraftsFromGeneratedText(text: string, sourceLang: Lang): TopicDraft[] {
  const gen = TopicGenSchema.safeParse(sanitizeGeneratedTopics(JSON.parse(text)));
  if (!gen.success) throw new Error("schema_mismatch");
  return withGeneratedTopicIds(gen.data.topics, sourceLang);
}

async function generateTopicDrafts(
  env: ClassroomPorts["llm"],
  userId: string,
  direction: string,
  lang: Lang,
): Promise<TopicDraft[]> {
  const matched = await matchSystemTopicDraft({ env, lang }, userId, direction);
  if (matched) return [matched];
  if (env.LLM_PROVIDER === "mock") return withGeneratedTopicIds(mockTopics(direction).topics, "zh");
  if (!env.AI) fail(502, "llm_unavailable");
  try {
    const platformOnly = await isAnonymousUser(env.DB, userId);
    const { harness, endpoint } = await openClassroomHarness(env, "topic-gen");
    const result = await runProfile(
      harness,
      endpoint,
      CLASSROOM_PROFILES["topic-gen"],
      topicGenInput(direction, lang),
      platformOnly ? null : userId,
      platformOnly ? { platformOnly: true } : {},
    );
    return topicDraftsFromGeneratedText(profileTextOf(result), lang);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    console.error("[topics/generate] failed", error instanceof Error ? error.name : typeof error);
    fail(502, "llm_unavailable");
  }
}

function payloadOf(row: TopicTaskRow): { direction: string } {
  try {
    const parsed = StoredTopicGenerationPayloadCodec.safeParse(JSON.parse(row.payload));
    return parsed.success ? parsed.data : { direction: row.title };
  } catch {
    return { direction: row.title };
  }
}

function draftsOf(row: TopicTaskRow): TopicDraft[] | null {
  if (row.status !== "ready" || row.result === null) return null;
  try {
    const parsed = StoredTopicGenerationResultCodec.safeParse(JSON.parse(row.result));
    return parsed.success ? parsed.data.drafts : null;
  } catch {
    return null;
  }
}

function taskOfTopicRow(row: TopicTaskRow): TopicGenerationBackgroundTask {
  return {
    id: row.id,
    kind: "topic_generation",
    status: row.status,
    progress: row.progress,
    title: payloadOf(row).direction,
    classroomId: row.classroom_id,
    direction: payloadOf(row).direction,
    drafts: draftsOf(row),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    error: row.error_code === null ? null : { code: row.error_code },
  };
}

export async function topicTaskById(db: Db, userId: string, id: string): Promise<TopicGenerationBackgroundTask | null> {
  const row = await one<TopicTaskRow>(
    db,
    `SELECT ${TOPIC_TASK_COLUMNS} FROM background_tasks WHERE id = $id AND user_id = $uid AND kind = 'topic_generation'`,
    { id, uid: userId },
  );
  return row === null ? null : taskOfTopicRow(row);
}

export async function createTopicGenerationTask(
  ports: ClassroomPorts,
  user: { id: string },
  input: { direction: string; classroomId?: string },
  lang: Lang,
): Promise<TopicGenerationBackgroundTask> {
  if (input.classroomId) {
    const { isTeacher } = await classroomAccess(ports.db, input.classroomId, user);
    if (!isTeacher) fail(403, "forbidden");
  }
  const id = newId("bg_");
  const at = nowIso();
  const payload = JSON.stringify(z.encode(StoredTopicGenerationPayloadCodec, { direction: input.direction }));
  const row = await one<TopicTaskRow>(
    ports.db,
    `INSERT INTO background_tasks (id, user_id, classroom_id, kind, status, progress, title, lang, payload,
       result, error_code, created_at, updated_at)
     VALUES ($id, $uid, $cid, 'topic_generation', 'pending', 0, $title, $lang, $payload, NULL, NULL, $at, $at)
     RETURNING ${TOPIC_TASK_COLUMNS}`,
    {
      id,
      uid: user.id,
      cid: input.classroomId ?? null,
      title: input.direction,
      lang,
      payload,
      at,
    },
  );
  if (!row) fail(500, "internal_error");
  return taskOfTopicRow(row);
}

export async function runTopicGenerationTask(env: ClassroomPorts["llm"], taskId: string): Promise<void> {
  const claimed = await one<TopicTaskRow>(
    env.DB,
    `UPDATE background_tasks
     SET status = 'running', progress = 50, updated_at = $at
     WHERE id = $id AND kind = 'topic_generation' AND status = 'pending'
     RETURNING ${TOPIC_TASK_COLUMNS}`,
    { id: taskId, at: nowIso() },
  );
  if (!claimed) return;
  try {
    const { direction } = payloadOf(claimed);
    const drafts = await generateTopicDrafts(env, claimed.user_id, direction, claimed.lang);
    const result = JSON.stringify(z.encode(StoredTopicGenerationResultCodec, { drafts }));
    await run(
      env.DB,
      `UPDATE background_tasks
       SET status = 'ready', progress = 100, result = $result, error_code = NULL, updated_at = $at
       WHERE id = $id AND status = 'running'`,
      { id: taskId, result, at: nowIso() },
    );
  } catch (error) {
    console.error("[background-tasks] topic generation failed", error instanceof Error ? error.message : typeof error);
    const code: BackgroundTaskErrorCode =
      error instanceof ApiError && error.code === "llm_unavailable" ? "llm_unavailable" : "generation_failed";
    await run(
      env.DB,
      `UPDATE background_tasks
       SET status = 'failed', progress = 0, result = NULL, error_code = $code, updated_at = $at
       WHERE id = $id AND status = 'running'`,
      { id: taskId, code, at: nowIso() },
    );
  }
}

const STALE_TASK_MS = 15 * 60_000;
const SCHEDULED_TASK_BATCH = 4;

export async function processPendingTopicTasks(env: ClassroomPorts["llm"]): Promise<void> {
  const now = Date.now();
  await run(
    env.DB,
    `UPDATE background_tasks
     SET status = 'failed', progress = 0, result = NULL, error_code = 'generation_failed', updated_at = $at
     WHERE kind = 'topic_generation' AND status = 'running' AND updated_at < $cutoff`,
    { at: new Date(now).toISOString(), cutoff: new Date(now - STALE_TASK_MS).toISOString() },
  );
  const pending = await all<{ id: string }>(
    env.DB,
    `SELECT id FROM background_tasks
     WHERE kind = 'topic_generation' AND status = 'pending'
     ORDER BY created_at, id LIMIT $limit`,
    { limit: SCHEDULED_TASK_BATCH },
  );
  await Promise.allSettled(pending.map((row) => runTopicGenerationTask(env, row.id)));
}

export async function retryForgottenTopicTask(
  db: Db,
  userId: string,
  id: string,
): Promise<TopicGenerationBackgroundTask> {
  const row = await one<TopicTaskRow>(
    db,
    `SELECT ${TOPIC_TASK_COLUMNS} FROM background_tasks WHERE id = $id AND user_id = $uid AND kind = 'topic_generation'`,
    { id, uid: userId },
  );
  if (!row) fail(404, "not_found");
  if (row.status !== "failed") fail(409, "conflict");
  const at = nowIso();
  const updated = await one<TopicTaskRow>(
    db,
    `UPDATE background_tasks
     SET status = 'pending', progress = 0, result = NULL, error_code = NULL, updated_at = $at
     WHERE id = $id AND user_id = $uid AND status = 'failed'
     RETURNING ${TOPIC_TASK_COLUMNS}`,
    { id, uid: userId, at },
  );
  if (!updated) fail(409, "conflict");
  return taskOfTopicRow(updated);
}

interface ReportTaskRow {
  id: string;
  classroom_id: string;
  status: string;
  progress: number;
  failure_code: string | null;
  created_at: string;
  updated_at: string;
  topic_title: string;
}

function reportStatusOf(status: string): ReportBackgroundTask["status"] {
  if (status === "generating") return "running";
  if (status === "ready" || status === "partial") return "ready";
  if (status === "failed") return "failed";
  return "pending";
}

function reportErrorOf(row: ReportTaskRow): ReportBackgroundTask["error"] {
  if (row.status !== "failed") return null;
  return {
    code: row.failure_code === "generation_timeout" ? "generation_timeout" : "generation_failed",
  };
}

function taskOfReportRow(row: ReportTaskRow): ReportBackgroundTask {
  const status = reportStatusOf(row.status);
  return {
    id: row.id,
    kind: "report_generation",
    status,
    progress: status === "ready" ? 100 : status === "failed" ? 0 : row.progress,
    title: row.topic_title,
    classroomId: row.classroom_id,
    activityId: row.id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    error: reportErrorOf(row),
  };
}

const REPORT_TASK_SQL = `SELECT a.id, a.classroom_id, r.status, r.progress, r.failure_code, r.created_at, r.updated_at,
  COALESCE(v.title, t.title) AS topic_title
  FROM reports r
  JOIN activities a ON a.id = r.activity_id
  JOIN classrooms c ON c.id = a.classroom_id
  JOIN topics t ON t.id = a.topic_id
  LEFT JOIN topic_translations v ON v.topic_id = t.id AND v.lang = $lang
  WHERE a.finished_at IS NOT NULL`;

export async function reportTaskById(
  db: Db,
  userId: string,
  activityId: string,
  lang: Lang,
): Promise<ReportBackgroundTask | null> {
  const row = await one<ReportTaskRow>(db, `${REPORT_TASK_SQL} AND a.id = $id AND c.teacher_id = $uid`, {
    id: activityId,
    uid: userId,
    lang,
  });
  return row === null ? null : taskOfReportRow(row);
}

export async function listBackgroundTasks(db: Db, userId: string, lang: Lang): Promise<BackgroundTask[]> {
  const reportRows = await all<ReportTaskRow>(
    db,
    `${REPORT_TASK_SQL} AND c.teacher_id = $uid ORDER BY r.updated_at DESC, a.id DESC LIMIT 20`,
    { uid: userId, lang },
  );
  const topicRows = await all<TopicTaskRow>(
    db,
    `SELECT ${TOPIC_TASK_COLUMNS} FROM background_tasks
     WHERE user_id = $uid AND kind = 'topic_generation'
     ORDER BY updated_at DESC, id DESC LIMIT 20`,
    { uid: userId },
  );
  const tasks: BackgroundTask[] = [...reportRows.map(taskOfReportRow), ...topicRows.map(taskOfTopicRow)];
  return [...tasks].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id)).slice(0, 30);
}

export async function retryReportTask(
  ports: ClassroomPorts,
  user: { id: string; name: string; isAdmin: boolean; emailVerified: boolean; isAnonymous?: boolean },
  activityId: string,
  lang: Lang,
): Promise<ReportBackgroundTask> {
  const existing = await reportTaskById(ports.db, user.id, activityId, lang);
  if (!existing) fail(404, "not_found");
  if (existing.status !== "failed") fail(409, "conflict");
  const { activity, classroom } = await activityAccess(ports.db, activityId, { user });
  if (classroom.teacher_id !== user.id) fail(403, "forbidden");
  if (!activity.finished_at) fail(409, "conflict");
  const teacherAxes = activity.report_axes === "teacher" ? axesFromJson(activity.topic_axes) : null;
  await retryReport(ports.llm, {
    activityId: activity.id,
    ...(teacherAxes ? { axes: { count: teacherAxes.length, teacher: teacherAxes } } : {}),
  });
  const task = await reportTaskById(ports.db, user.id, activityId, lang);
  if (!task) fail(404, "not_found");
  return task;
}
