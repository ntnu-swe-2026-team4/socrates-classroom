import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import {
  BackgroundTaskSchema,
  ReportStatusResponseSchema,
  TopicGenerationBackgroundTaskSchema,
} from "@socrates/contract";
import { processPendingTopicTasks } from "@socrates/classroom/services/background-tasks";
import { one, run } from "@socrates/lib/d1";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { inject } from "vitest";
import { z } from "zod";
import { seedFixture } from "../src/seed";
import {
  call,
  callWith,
  classroomWithActivity,
  cookieOf,
  registerStudent,
  settleBackgroundWork,
  settledTopicDrafts,
  settledTopicTask,
} from "./helpers";

const migrations = inject("d1Migrations");

let teacher: string;

async function login(email: string): Promise<string> {
  const res = await call("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "demo-demo" }),
  });
  expect(res.status).toBe(200);
  return cookieOf(res);
}

function jsonInit(cookie: string, body: unknown, ip = "198.51.100.201"): RequestInit {
  return {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie, "CF-Connecting-IP": ip },
    body: JSON.stringify(body),
  };
}

async function listedTasks(cookie: string) {
  const res = await call("/api/background-tasks", { headers: { Cookie: cookie } });
  expect(res.status).toBe(200);
  return z.array(BackgroundTaskSchema).parse(await res.json());
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
  teacher = await login("demo@socrates.tw");
});

describe("background tasks", () => {
  it("starts AI topic generation as a persistent task that survives reload and excludes non-owners", async () => {
    const classroom = await classroomWithActivity(teacher, "背景主題班");
    const unknown = await call("/api/background-tasks");
    expect(unknown.status).toBe(401);

    const response = await call(
      "/api/topics/generate",
      jsonInit(teacher, { direction: "誠實與善意", classroomId: classroom.classroomId }, "198.51.100.202"),
    );
    expect(response.status).toBe(202);
    const pending = TopicGenerationBackgroundTaskSchema.parse(await response.json());
    expect(pending.status).toBe("pending");
    expect(pending.classroomId).toBe(classroom.classroomId);

    const immediate = await listedTasks(teacher);
    expect(immediate.map((task) => task.id)).toContain(pending.id);
    await settleBackgroundWork();

    const reloaded = await listedTasks(teacher);
    const settled = reloaded.find((task) => task.id === pending.id);
    expect(settled).toMatchObject({ kind: "topic_generation", status: "ready", progress: 100 });
    if (settled?.kind !== "topic_generation") throw new Error("task missing");
    expect(settled.drafts?.length).toBeGreaterThan(0);

    const student = await registerStudent(classroom.code, "背景生");
    expect((await listedTasks(student.cookie)).filter((task) => task.kind === "report_generation")).toEqual([]);
    const forbidden = await call(
      "/api/topics/generate",
      jsonInit(student.cookie, { direction: "不該成功", classroomId: classroom.classroomId }, "198.51.100.203"),
    );
    expect(forbidden.status).toBe(403);
  });

  it("records generation failure, exposes the reason, and retries in place", async () => {
    const failed = await callWith(
      { LLM_PROVIDER: "", AI: undefined },
      "/api/topics/generate",
      jsonInit(teacher, { direction: "失敗後重試" }, "198.51.100.204"),
    );
    const task = await settledTopicTask(teacher, failed);
    expect(task.status).toBe("failed");
    expect(task.error?.code).toBe("llm_unavailable");
    expect(task.drafts).toBeNull();

    const retried = await callWith(
      { LLM_PROVIDER: "mock" },
      "/api/background-tasks/retry",
      jsonInit(teacher, { kind: "topic_generation", id: task.id }, "198.51.100.205"),
    );
    expect(retried.status).toBe(200);
    const retryTask = BackgroundTaskSchema.parse(await retried.json());
    expect(retryTask).toMatchObject({ id: task.id, kind: "topic_generation", status: "pending" });
    await settleBackgroundWork();

    const settled = await listedTasks(teacher);
    const ready = settled.find((entry) => entry.id === task.id);
    expect(ready).toMatchObject({ kind: "topic_generation", status: "ready" });
    if (ready?.kind !== "topic_generation") throw new Error("task missing");
    expect(ready.drafts?.length).toBeGreaterThan(0);

    const student = await registerStudent((await classroomWithActivity(teacher, "他人重試班")).code, "他人生");
    const otherRetry = await call(
      "/api/background-tasks/retry",
      jsonInit(student.cookie, { kind: "topic_generation", id: task.id }, "198.51.100.206"),
    );
    expect(otherRetry.status).toBe(404);
    const notFailed = await call(
      "/api/background-tasks/retry",
      jsonInit(teacher, { kind: "topic_generation", id: task.id }, "198.51.100.207"),
    );
    expect(notFailed.status).toBe(409);
  });

  it("lists report generation as the same background task model and retries failed reports", async () => {
    const created = await classroomWithActivity(teacher, "背景報告班");
    const finished = await call(
      `/api/activities/${created.activityId}/finish`,
      jsonInit(teacher, {}, "198.51.100.208"),
    );
    expect(finished.status).toBe(202);
    const listed = await listedTasks(teacher);
    const reportTask = listed.find(
      (task) => task.kind === "report_generation" && task.activityId === created.activityId,
    );
    expect(reportTask).toMatchObject({
      kind: "report_generation",
      classroomId: created.classroomId,
      activityId: created.activityId,
    });
    if (!reportTask) throw new Error("report task missing");

    const failed = await classroomWithActivity(teacher, "背景報告失敗班");
    const at = new Date().toISOString();
    await run(env.DB, `UPDATE activities SET finished_at = $at WHERE id = $id`, { id: failed.activityId, at });
    await run(
      env.DB,
      `INSERT INTO reports (activity_id, status, run_episode, failure_code, created_at, updated_at)
       VALUES ($id, 'failed', 1, 'generation_failed', $at, $at)
       ON CONFLICT(activity_id) DO UPDATE SET status = 'failed', failure_code = 'generation_failed',
         teacher_report = NULL, student_reports = NULL, progress = 0, updated_at = excluded.updated_at`,
      { id: failed.activityId, at },
    );
    const failedListed = await listedTasks(teacher);
    const failedTask = failedListed.find(
      (task) => task.kind === "report_generation" && task.activityId === failed.activityId,
    );
    expect(failedTask).toMatchObject({ status: "failed", error: { code: "generation_failed" } });

    const retried = await call(
      "/api/background-tasks/retry",
      jsonInit(teacher, { kind: "report_generation", id: failed.activityId }, "198.51.100.209"),
    );
    expect(retried.status).toBe(200);
    const retriedTask = BackgroundTaskSchema.parse(await retried.json());
    expect(retriedTask).toMatchObject({ kind: "report_generation", activityId: failed.activityId });

    await vi.waitFor(
      async () => {
        const res = await call(`/api/activities/${failed.activityId}/report`, {
          headers: { Cookie: teacher },
        });
        const body = ReportStatusResponseSchema.parse(await res.json());
        expect(["ready", "partial"]).toContain(body.status);
      },
      { timeout: 60_000, interval: 500 },
    );
    const settled = (await listedTasks(teacher)).find((task) => task.id === failed.activityId);
    expect(settled).toMatchObject({ kind: "report_generation", status: "ready", progress: 100 });
    expect(await one(env.DB, "SELECT status FROM reports WHERE activity_id = $id", { id: failed.activityId })).toEqual({
      status: "ready",
    });
  }, 90_000);

  it("exposes report progress from reports.progress while generating and maps terminal states", async () => {
    const created = await classroomWithActivity(teacher, "背景報告進度班");
    const at = new Date().toISOString();
    await run(env.DB, `UPDATE activities SET finished_at = $at WHERE id = $id`, { id: created.activityId, at });
    await run(
      env.DB,
      `INSERT INTO reports (activity_id, status, run_episode, progress, created_at, updated_at)
       VALUES ($id, 'pending', 1, 0, $at, $at)
       ON CONFLICT(activity_id) DO UPDATE SET status = 'pending', run_episode = 1, progress = 0,
         started_at = NULL, failure_code = NULL, updated_at = excluded.updated_at`,
      { id: created.activityId, at },
    );
    const reportTaskOf = async () => {
      const tasks = await listedTasks(teacher);
      return tasks.find((task) => task.kind === "report_generation" && task.activityId === created.activityId);
    };
    expect(await reportTaskOf()).toMatchObject({ status: "pending", progress: 0 });

    await run(
      env.DB,
      `UPDATE reports SET status = 'generating', started_at = $at, progress = 42, updated_at = $at
       WHERE activity_id = $id`,
      { id: created.activityId, at },
    );
    expect(await reportTaskOf()).toMatchObject({ kind: "report_generation", status: "running", progress: 42 });

    await run(env.DB, `UPDATE reports SET progress = 73, updated_at = $at WHERE activity_id = $id`, {
      id: created.activityId,
      at,
    });
    expect(await reportTaskOf()).toMatchObject({ status: "running", progress: 73 });

    await run(
      env.DB,
      `UPDATE reports SET status = 'ready', progress = 0, failure_code = NULL, updated_at = $at
       WHERE activity_id = $id`,
      { id: created.activityId, at },
    );
    expect(await reportTaskOf()).toMatchObject({ status: "ready", progress: 100, error: null });

    await run(
      env.DB,
      `UPDATE reports SET status = 'failed', failure_code = 'generation_failed', progress = 0, updated_at = $at
       WHERE activity_id = $id`,
      { id: created.activityId, at },
    );
    expect(await reportTaskOf()).toMatchObject({
      status: "failed",
      progress: 0,
      error: { code: "generation_failed" },
    });
  });

  it("scheduled sweep finishes pending tasks and fails stale running ones", async () => {
    const user = await one<{ id: string }>(env.DB, "SELECT id FROM users WHERE email = $email", {
      email: "demo@socrates.tw",
    });
    if (!user) throw new Error("teacher missing");
    const now = Date.now();
    const at = new Date(now).toISOString();
    const old = new Date(now - 30 * 60_000).toISOString();
    const payload = JSON.stringify({ v: 1, data: { direction: "電車難題" } });
    await run(
      env.DB,
      `INSERT INTO background_tasks (id, user_id, classroom_id, kind, status, progress, title, lang, payload,
         result, error_code, created_at, updated_at)
       VALUES ('bg_sched_pending', $uid, NULL, 'topic_generation', 'pending', 0, '電車難題', 'zh', $payload,
         NULL, NULL, $at, $at)`,
      { uid: user.id, payload, at },
    );
    await run(
      env.DB,
      `INSERT INTO background_tasks (id, user_id, classroom_id, kind, status, progress, title, lang, payload,
         result, error_code, created_at, updated_at)
       VALUES ('bg_sched_stale', $uid, NULL, 'topic_generation', 'running', 50, '擱置', 'zh', $payload,
         NULL, NULL, $old, $old)`,
      { uid: user.id, payload, old },
    );
    await processPendingTopicTasks(env);
    expect(
      await one(env.DB, "SELECT status, error_code, progress FROM background_tasks WHERE id = 'bg_sched_pending'"),
    ).toEqual({ status: "ready", error_code: null, progress: 100 });
    expect(
      await one(env.DB, "SELECT status, error_code, progress FROM background_tasks WHERE id = 'bg_sched_stale'"),
    ).toEqual({ status: "failed", error_code: "generation_failed", progress: 0 });
  });

  it("serializes list output with both task kinds and keeps the settled topic drafts readable", async () => {
    const second = await call("/api/topics/generate", jsonInit(teacher, { direction: "電車難題" }, "198.51.100.210"));
    const drafts = await settledTopicDrafts(teacher, second);
    expect(drafts[0]?.id).toBe("t_fx_trolley");
    const tasks = await listedTasks(teacher);
    expect(tasks.some((task) => task.kind === "topic_generation")).toBe(true);
    expect(tasks.some((task) => task.kind === "report_generation")).toBe(true);
    expect(tasks.every((task) => task.progress >= 0 && task.progress <= 100)).toBe(true);
  });
});
