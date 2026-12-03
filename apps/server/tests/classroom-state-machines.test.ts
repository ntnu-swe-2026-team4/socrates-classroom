import { env } from "cloudflare:workers";
import { applyD1Migrations, evictDurableObject, runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import { beforeAll, describe, expect, inject, it } from "vitest";
import { z } from "zod";
import { one, run } from "@socrates/lib/d1";
import { nowIso } from "@socrates/lib";
import type { EntryRecord } from "@earendil-works/pi-durable";
import { ApiError, type StudentLive } from "@socrates/contract";
import { conversationIdOf, entryIdOf } from "@socrates/dialogue/ws/protocol";
import {
  completeReport,
  failPendingReport,
  isReportStatusTransition,
  isTerminalReportStatus,
  REPORT_STATUSES,
  resetReport,
} from "@socrates/classroom/report-store";
import { ATTEMPTS_KEY, AXES_PLAN_KEY, EPISODE_KEY, ReportRunSuperseded } from "@socrates/classroom/report-runner";
import {
  createGuestParticipant,
  displayKindOf,
  effectiveParticipantKind,
  ensureParticipant,
  memberOfClassroomSql,
  participantKindCaseSql,
} from "@socrates/classroom/services/members";
import {
  appendLiveEntries,
  backfillTargets,
  normalizeLiveRow,
  studentLiveStatusOf,
} from "@socrates/classroom/services/activity-live";
import { gatewayConfig } from "@socrates/gateway/gateway/config.gen";
import { seedFixture } from "../src/seed";
import {
  call,
  classroomWithActivity,
  cookieOf,
  dbThatFailsReportReset,
  dbThatFinishesBeforeParticipantInsert,
  dbThatResetsBeforeReportWrite,
  pointRunnerDb,
  field,
  joinGuest,
  probeReportGenerate,
  rows,
  speak,
  str,
} from "./helpers";

let teacherCookie: string;
const migrations = inject("d1Migrations");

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
});

async function reportRow(activityId: string): Promise<{
  status: string;
  run_episode: number;
  teacher_report: string | null;
  student_reports: string | null;
  updated_at: string;
} | null> {
  return await one(
    env.DB,
    "SELECT status, run_episode, teacher_report, student_reports, updated_at FROM reports WHERE activity_id = $id",
    {
      id: activityId,
    },
  );
}

async function finishActivity(activityId: string, ip: string): Promise<void> {
  const finish = await call(`/api/activities/${activityId}/finish`, {
    method: "POST",
    headers: { Cookie: teacherCookie, "CF-Connecting-IP": ip },
  });
  expect(finish.status).toBe(204);
}

describe("reports.status transition table", () => {
  const legal = new Set([
    "none>pending",
    "pending>ready",
    "pending>partial",
    "pending>failed",
    "pending>pending",
    "partial>pending",
    "failed>pending",
  ]);

  it("classifies every (from, to) pair exactly once", () => {
    for (const from of [...REPORT_STATUSES, "none"] as const) {
      for (const to of REPORT_STATUSES) {
        expect(isReportStatusTransition(from, to), `${from}->${to}`).toBe(legal.has(`${from}>${to}`));
      }
    }
  });

  it("only ready, partial and failed are terminal", () => {
    for (const status of REPORT_STATUSES) {
      expect(isTerminalReportStatus(status)).toBe(status !== "pending");
    }
    expect(isTerminalReportStatus("none")).toBe(false);
    expect(isTerminalReportStatus("bogus")).toBe(false);
  });
});

describe("report store conditional writes", () => {
  it("resetReport inserts pending for a fresh activity and never resets a ready row", async () => {
    const fresh = await classroomWithActivity(teacherCookie, "報告狀態班 A");
    expect(await resetReport(env.DB, fresh.activityId, 1, nowIso())).toBe("reset");
    expect(await reportRow(fresh.activityId)).toMatchObject({
      status: "pending",
      teacher_report: null,
      student_reports: null,
      run_episode: 1,
    });

    const ready = await classroomWithActivity(teacherCookie, "報告狀態班 B");
    await run(
      env.DB,
      `INSERT INTO reports (activity_id, status, teacher_report, student_reports, created_at, updated_at)
       VALUES ($id, 'ready', '{"topicTitle":"t","classReport":null}', '{"p1":{}}', $at, $at)`,
      { id: ready.activityId, at: nowIso() },
    );
    const before = await reportRow(ready.activityId);
    expect(await resetReport(env.DB, ready.activityId, 1, nowIso())).toBe("already_ready");
    expect(await reportRow(ready.activityId)).toEqual(before);
  });

  it("failPendingReport flips only pending rows of the same episode and clears their data", async () => {
    const created = await classroomWithActivity(teacherCookie, "報告狀態班 C");
    await resetReport(env.DB, created.activityId, 1, nowIso());
    await run(env.DB, "UPDATE reports SET student_reports = '{}' WHERE activity_id = $id", { id: created.activityId });
    expect(await failPendingReport(env.DB, created.activityId, 1, nowIso())).toBe(true);
    expect(await reportRow(created.activityId)).toMatchObject({
      status: "failed",
      teacher_report: null,
      student_reports: null,
    });
    expect(await failPendingReport(env.DB, created.activityId, 1, nowIso())).toBe(false);
    expect(await reportRow(created.activityId)).toMatchObject({ status: "failed" });
  });

  it("completeReport writes only over pending and keeps status and data consistent", async () => {
    const created = await classroomWithActivity(teacherCookie, "報告狀態班 D");
    const classReport = { students: [], unstated: [], axes: [], overview: ["o"] };
    const students = JSON.stringify({ p1: { pseudonym: "學生1" } });

    expect(
      await completeReport(
        env.DB,
        created.activityId,
        1,
        { kind: "ready", classReport },
        { topicTitle: "t", students },
        nowIso(),
      ),
    ).toBe(false);
    expect(await reportRow(created.activityId)).toBeNull();

    await resetReport(env.DB, created.activityId, 1, nowIso());
    expect(
      await completeReport(
        env.DB,
        created.activityId,
        1,
        { kind: "ready", classReport },
        { topicTitle: "t", students },
        nowIso(),
      ),
    ).toBe(true);
    const readyRow = await reportRow(created.activityId);
    expect(readyRow).toMatchObject({ status: "ready" });
    expect(JSON.parse(readyRow?.teacher_report ?? "{}")).toEqual({ topicTitle: "t", classReport });
    expect(readyRow?.student_reports).toBe(students);

    expect(
      await completeReport(env.DB, created.activityId, 1, { kind: "partial" }, { topicTitle: "t", students }, nowIso()),
    ).toBe(false);
    expect((await reportRow(created.activityId))?.status).toBe("ready");
    expect(await failPendingReport(env.DB, created.activityId, 1, nowIso())).toBe(false);
    expect(await resetReport(env.DB, created.activityId, 1, nowIso())).toBe("already_ready");
    expect(await reportRow(created.activityId)).toEqual(readyRow);

    const rerun = await classroomWithActivity(teacherCookie, "報告狀態班 E");
    await resetReport(env.DB, rerun.activityId, 1, nowIso());
    expect(await failPendingReport(env.DB, rerun.activityId, 1, nowIso())).toBe(true);
    expect(await resetReport(env.DB, rerun.activityId, 2, nowIso())).toBe("reset");
    expect(
      await completeReport(env.DB, rerun.activityId, 2, { kind: "partial" }, { topicTitle: "t", students }, nowIso()),
    ).toBe(true);
    const partialRow = await reportRow(rerun.activityId);
    expect(partialRow).toMatchObject({ status: "partial", student_reports: students });
    expect(JSON.parse(partialRow?.teacher_report ?? "{}")).toEqual({ topicTitle: "t", classReport: null });
  });

  it("a stale episode loses the D1 CAS even after a rerun resets status back to pending", async () => {
    const created = await classroomWithActivity(teacherCookie, "集數CAS班");
    expect(await resetReport(env.DB, created.activityId, 1, nowIso())).toBe("reset");

    // Episode 1 finishes generating and its completion write reaches D1 — but
    // at that exact moment a rerun (startReport: DO episode bump + resetReport)
    // lands, leaving status 'pending' under run_episode 2. Only the
    // run_episode guard can reject the stale write; a status guard alone
    // would still match 'pending' and overwrite episode 2's report.
    const stale = {
      kind: "ready" as const,
      classReport: { students: [], unstated: [], axes: [], overview: ["o"] },
    };
    expect(
      await completeReport(
        dbThatResetsBeforeReportWrite(env.DB, created.activityId, 2),
        created.activityId,
        1,
        stale,
        { topicTitle: "t", students: '{"p1":{}}' },
        nowIso(),
      ),
    ).toBe(false);
    expect(await reportRow(created.activityId)).toMatchObject({
      status: "pending",
      run_episode: 2,
      teacher_report: null,
      student_reports: null,
    });

    expect(await failPendingReport(env.DB, created.activityId, 1, nowIso())).toBe(false);
    expect(await reportRow(created.activityId)).toMatchObject({ status: "pending", run_episode: 2 });

    expect(
      await completeReport(env.DB, created.activityId, 2, stale, { topicTitle: "t", students: '{"p1":{}}' }, nowIso()),
    ).toBe(true);
    expect(await reportRow(created.activityId)).toMatchObject({ status: "ready", run_episode: 2 });
  });
});

describe("ReportRunner run state machine", () => {
  async function storageOf<T = unknown>(
    stub: ReturnType<typeof env.ReportRunner.getByName>,
    key: string,
  ): Promise<T | undefined> {
    return runInDurableObject(stub, (_runner, state) => state.storage.get<T>(key));
  }

  it("a rerun starts a new episode, resets attempts, and discards stale-episode generations", async () => {
    const created = await classroomWithActivity(teacherCookie, "重跑班");
    const stub = env.ReportRunner.getByName(created.activityId);
    await runInDurableObject(stub, (_runner, state) => state.storage.put({ [EPISODE_KEY]: 7, [ATTEMPTS_KEY]: 3 }));

    expect(await stub.startReport({ activityId: created.activityId })).toBe("started");
    expect(await storageOf(stub, EPISODE_KEY)).toBe(8);
    expect(await storageOf(stub, ATTEMPTS_KEY)).toBe(0);
    expect(await reportRow(created.activityId)).toMatchObject({
      status: "pending",
      teacher_report: null,
      student_reports: null,
    });

    await expect(
      runInDurableObject(stub, (runner) => probeReportGenerate(runner, created.activityId, 7)),
    ).rejects.toBeInstanceOf(ReportRunSuperseded);
    expect(await reportRow(created.activityId)).toMatchObject({
      status: "pending",
      teacher_report: null,
      student_reports: null,
    });

    await runDurableObjectAlarm(stub);
    await expect.poll(async () => (await reportRow(created.activityId))?.status, { timeout: 30_000 }).toBe("ready");
    expect(await storageOf(stub, EPISODE_KEY)).toBe(8);
  }, 60_000);

  it("startReport on a ready report returns ready and leaves the row untouched", async () => {
    const created = await classroomWithActivity(teacherCookie, "重跑就緒班");
    await run(
      env.DB,
      `INSERT INTO reports (activity_id, status, teacher_report, student_reports, created_at, updated_at)
       VALUES ($id, 'ready', '{"topicTitle":"t","classReport":null}', '{}', $at, $at)`,
      { id: created.activityId, at: nowIso() },
    );
    const before = await reportRow(created.activityId);
    expect(await env.ReportRunner.getByName(created.activityId).startReport({ activityId: created.activityId })).toBe(
      "ready",
    );
    expect(await reportRow(created.activityId)).toEqual(before);
    expect(await storageOf(env.ReportRunner.getByName(created.activityId), EPISODE_KEY)).toBeUndefined();
  });

  it("rerunning from failed resets to pending and regenerates to ready", async () => {
    const created = await classroomWithActivity(teacherCookie, "重跑失敗班");
    await run(
      env.DB,
      `INSERT INTO reports (activity_id, status, created_at, updated_at) VALUES ($id, 'failed', $at, $at)`,
      { id: created.activityId, at: nowIso() },
    );
    const stub = env.ReportRunner.getByName(created.activityId);
    expect(await stub.startReport({ activityId: created.activityId })).toBe("started");
    expect(await reportRow(created.activityId)).toMatchObject({
      status: "pending",
      teacher_report: null,
      student_reports: null,
    });
    await runDurableObjectAlarm(stub);
    await expect.poll(async () => (await reportRow(created.activityId))?.status, { timeout: 30_000 }).toBe("ready");
  }, 60_000);

  it("exhausted attempts mark the pending report failed with cleared data", async () => {
    const created = await classroomWithActivity(teacherCookie, "重試耗盡班");
    const stub = env.ReportRunner.getByName(created.activityId);
    expect(await stub.startReport({ activityId: created.activityId })).toBe("started");
    await runInDurableObject(stub, (_runner, state) =>
      state.storage.put(ATTEMPTS_KEY, gatewayConfig.report.alarmAttempts),
    );
    await runDurableObjectAlarm(stub);
    expect(await reportRow(created.activityId)).toMatchObject({
      status: "failed",
      teacher_report: null,
      student_reports: null,
    });
    expect(await storageOf(stub, ATTEMPTS_KEY)).toBe(gatewayConfig.report.alarmAttempts + 1);
  });

  it("a finished generation cannot overwrite a terminal row", async () => {
    const created = await classroomWithActivity(teacherCookie, "終態保護班");
    const stub = env.ReportRunner.getByName(created.activityId);
    await finishActivity(created.activityId, "203.0.113.10");
    await runDurableObjectAlarm(stub);
    await expect.poll(async () => (await reportRow(created.activityId))?.status, { timeout: 30_000 }).toBe("ready");
    const before = await reportRow(created.activityId);
    const episode = (await storageOf<number>(stub, EPISODE_KEY)) ?? 0;
    await runInDurableObject(stub, (runner) => probeReportGenerate(runner, created.activityId, episode));
    expect(await reportRow(created.activityId)).toEqual(before);
  }, 60_000);

  it("alarm repairs a pending row whose run_episode lags the DO episode (startReport crash window)", async () => {
    // startReport bumped the DO episode to 2, then crashed (eviction / D1
    // failure) before resetReport stamped D1, leaving run_episode 1 in D1.
    // Without the lag repair, every episode-2 completion CAS misses and the
    // report is stranded in pending forever.
    const created = await classroomWithActivity(teacherCookie, "集數修復班");
    await run(
      env.DB,
      `INSERT INTO reports (activity_id, status, run_episode, created_at, updated_at)
       VALUES ($id, 'pending', 1, $at, $at)`,
      { id: created.activityId, at: nowIso() },
    );
    const stub = env.ReportRunner.getByName(created.activityId);
    await runInDurableObject(stub, (_runner, state) =>
      state.storage.put({ [EPISODE_KEY]: 2, [ATTEMPTS_KEY]: 0 }).then(() => state.storage.setAlarm(Date.now())),
    );
    expect(await runDurableObjectAlarm(stub)).toBe(true);
    await expect
      .poll(async () => reportRow(created.activityId), { timeout: 30_000 })
      .toMatchObject({
        status: "ready",
        run_episode: 2,
      });
  }, 60_000);

  it("a generation the alarm chain launches uses the axes plan shipped with the bumped episode", async () => {
    // startReport crashes (eviction / D1 outage) at the D1 reset — after the DO
    // episode bump, before the run's own alarm is scheduled. The old run's
    // rearm/backoff alarm then fires for the new episode; the generation it
    // launches must use the NEW plan, not the plan still left over from the
    // previous run.
    const created = await classroomWithActivity(teacherCookie, "axesPlanCrashClass");
    const guest = await joinGuest(created.code, "axesCrashGuest");
    await speak(`${created.activityId}:${guest.participantId}`, guest.cookie, "I value contracts over sentiment");
    const stub = env.ReportRunner.getByName(created.activityId);
    await resetReport(env.DB, created.activityId, 1, nowIso());
    await runInDurableObject(stub, (_runner, state) =>
      state.storage.put({ [EPISODE_KEY]: 1, [ATTEMPTS_KEY]: 0, [AXES_PLAN_KEY]: { count: 1, teacher: [] } }),
    );
    await runInDurableObject(stub, (runner) => {
      pointRunnerDb(runner, dbThatFailsReportReset(env.DB));
    });
    await expect(
      runInDurableObject(stub, (runner) =>
        runner.startReport({
          activityId: created.activityId,
          axes: { count: 1, teacher: [{ name: "New teacher axis", left: "a", right: "b" }] },
        }),
      ),
    ).rejects.toThrow("d1_unavailable");
    await runInDurableObject(stub, (runner, state) => {
      pointRunnerDb(runner, env.DB);
      return state.storage.setAlarm(Date.now());
    });
    expect(await runDurableObjectAlarm(stub)).toBe(true);
    await expect
      .poll(async () => reportRow(created.activityId), { timeout: 30_000 })
      .toMatchObject({
        status: "ready",
        run_episode: 2,
      });
    const row = await one<{ teacher_report: string | null }>(
      env.DB,
      "SELECT teacher_report FROM reports WHERE activity_id = $id",
      { id: created.activityId },
    );
    const parsed: unknown = JSON.parse(row?.teacher_report ?? "null");
    const teacherReport = z
      .object({ classReport: z.object({ axes: z.array(z.object({ name: z.string() })) }).nullable() })
      .nullable()
      .catch(null)
      .parse(parsed);
    expect(teacherReport?.classReport?.axes.map((axis) => axis.name)).toEqual(["New teacher axis"]);
  }, 60_000);

  it("recovers generation after DO eviction from the persisted episode", async () => {
    const created = await classroomWithActivity(teacherCookie, "驅逐復原班");
    const stub = env.ReportRunner.getByName(created.activityId);
    await finishActivity(created.activityId, "203.0.113.11");
    await evictDurableObject(stub);
    await runDurableObjectAlarm(stub);
    await expect.poll(async () => (await reportRow(created.activityId))?.status, { timeout: 30_000 }).toBe("ready");
    expect(await storageOf(stub, EPISODE_KEY)).toBe(1);
  }, 60_000);
});

describe("participant kind rules share one source", () => {
  it("effectiveParticipantKind: a classroom member is always a member", () => {
    expect(effectiveParticipantKind("member", true)).toBe("member");
    expect(effectiveParticipantKind("member", false)).toBe("member");
    expect(effectiveParticipantKind("guest", true)).toBe("member");
    expect(effectiveParticipantKind("guest", false)).toBe("guest");
  });

  it("displayKindOf maps teacher rows to the member display kind", () => {
    expect(displayKindOf("member")).toBe("member");
    expect(displayKindOf("guest")).toBe("guest");
    expect(displayKindOf("teacher")).toBe("member");
  });

  it("the SQL kind case renders the same rule the TS helper encodes", () => {
    expect(participantKindCaseSql(memberOfClassroomSql("e.classroom_id", "$uid"), "$kind")).toBe(
      "CASE WHEN $kind = 'member' OR EXISTS (SELECT 1 FROM members m WHERE m.classroom_id = e.classroom_id AND m.user_id = $uid) THEN 'member' ELSE 'guest' END",
    );
  });
});

describe("join/finish race: finished activities never gain participants", () => {
  async function participantCount(activityId: string): Promise<number> {
    const row = await one<{ n: number }>(
      env.DB,
      "SELECT COUNT(*) AS n FROM activity_participants WHERE activity_id = $aid",
      {
        aid: activityId,
      },
    );
    return row?.n ?? 0;
  }

  it("ensureParticipant and createGuestParticipant refuse a finished activity", async () => {
    const created = await classroomWithActivity(teacherCookie, "遲到班");
    await finishActivity(created.activityId, "203.0.113.12");
    await expect(
      ensureParticipant(env.DB, created.activityId, { id: "u_fx_student_c", name: "陳志豪" }, nowIso()),
    ).rejects.toMatchObject({ code: "activity_finished" });
    await expect(createGuestParticipant(env.DB, created.activityId, "遲到訪客", nowIso())).rejects.toMatchObject({
      code: "activity_finished",
    });
    expect(await participantCount(created.activityId)).toBe(0);
  });

  it("a finish committing between the guard reads and the insert still blocks rostering", async () => {
    const created = await classroomWithActivity(teacherCookie, "交錯班");
    await expect(
      ensureParticipant(
        dbThatFinishesBeforeParticipantInsert(env.DB, created.activityId),
        created.activityId,
        { id: "u_fx_student_c", name: "陳志豪" },
        nowIso(),
      ),
    ).rejects.toBeInstanceOf(ApiError);
    expect(await participantCount(created.activityId)).toBe(0);
    expect(
      (
        await one<{ finished_at: string | null }>(env.DB, "SELECT finished_at FROM activities WHERE id = $id", {
          id: created.activityId,
        })
      )?.finished_at,
    ).not.toBeNull();

    const guestRace = await classroomWithActivity(teacherCookie, "訪客交錯班");
    await expect(
      createGuestParticipant(
        dbThatFinishesBeforeParticipantInsert(env.DB, guestRace.activityId),
        guestRace.activityId,
        "交錯訪客",
        nowIso(),
      ),
    ).rejects.toMatchObject({ code: "activity_finished" });
    expect(await participantCount(guestRace.activityId)).toBe(0);
  });

  it("concurrent join and finish roster nobody after the finish commits", async () => {
    for (const round of [0, 1, 2]) {
      const created = await classroomWithActivity(teacherCookie, `併發班 ${round}`);
      const join = call("/api/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: created.code, name: `併發訪客 ${round}`, tosAccepted: true }),
      });
      const finish = finishActivity(created.activityId, `203.0.113.2${round}`);
      const [joinResponse] = await Promise.all([join, finish]);
      expect([200, 409]).toContain(joinResponse.status);
      const row = await one<{ joined_at: string | null; finished_at: string | null }>(
        env.DB,
        `SELECT p.joined_at, a.finished_at FROM activities a
         LEFT JOIN activity_participants p ON p.activity_id = a.id
         WHERE a.id = $id`,
        { id: created.activityId },
      );
      expect(row?.finished_at).not.toBeNull();
      if (row?.joined_at) {
        expect(joinResponse.status).toBe(200);
        expect(row.joined_at <= (row.finished_at ?? "")).toBe(true);
      } else {
        expect(joinResponse.status).toBe(409);
        expect(str(await joinResponse.json(), "code")).toBe("activity_finished");
      }
    }
  }, 45_000);

  it("classroom invites refuse to redeem against a finished activity", async () => {
    const created = await classroomWithActivity(teacherCookie, "班級邀請收攤班");
    const invite = await call(`/api/classrooms/${created.classroomId}/invites`, {
      method: "POST",
      headers: { Cookie: teacherCookie, "Content-Type": "application/json" },
      body: JSON.stringify({ scope: "activity_guest", activityId: created.activityId }),
    });
    expect(invite.status).toBe(201);
    const token = str(await invite.json(), "token");
    await finishActivity(created.activityId, "203.0.113.30");
    const join = await call(`/api/classroom-invites/${token}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "收攤訪客", tosAccepted: true }),
    });
    expect(join.status).toBe(409);
    expect(str(await join.json(), "code")).toBe("activity_finished");
  });
});

describe("activity-live single status derivation", () => {
  const NOW = 1_800_000_000_000;

  it("studentLiveStatusOf: unknown, not_started, active and idle from one rule", () => {
    expect(studentLiveStatusOf(null, null, NOW)).toBe("unknown");
    expect(studentLiveStatusOf(0, null, NOW)).toBe("not_started");
    expect(studentLiveStatusOf(3, NOW - 60_000, NOW)).toBe("active");
    expect(studentLiveStatusOf(3, NOW - 180_000, NOW)).toBe("idle");
    expect(studentLiveStatusOf(3, null, NOW)).toBe("unknown");
  });

  it("normalizeLiveRow: legacy rows without a projection stay unknown; broken rows are unknown, not idle", () => {
    expect(
      normalizeLiveRow({ rounds: null, last_active_at: null, flags: null, tone: null }, { legacy: true, now: NOW }),
    ).toEqual({
      status: "unknown",
      rounds: null,
      lastActiveAt: null,
      flags: null,
      tone: null,
    });
    expect(
      normalizeLiveRow({ rounds: null, last_active_at: null, flags: null, tone: null }, { legacy: false, now: NOW }),
    ).toEqual({
      status: "not_started",
      rounds: 0,
      lastActiveAt: null,
      flags: [],
      tone: null,
    });
    expect(
      normalizeLiveRow({ rounds: 2, last_active_at: null, flags: "[]", tone: null }, { legacy: false, now: NOW }),
    ).toEqual({
      status: "unknown",
      rounds: null,
      lastActiveAt: null,
      flags: null,
      tone: null,
    });
    expect(
      normalizeLiveRow(
        { rounds: 1, last_active_at: NOW - 1_000, flags: "[]", tone: null },
        { legacy: false, now: NOW },
      ),
    ).toEqual({
      status: "active",
      rounds: 1,
      lastActiveAt: new Date(NOW - 1_000).toISOString(),
      flags: [],
      tone: null,
    });
    const toned = (tone: string, rounds: number | null) =>
      normalizeLiveRow({ rounds, last_active_at: NOW - 1_000, flags: "[]", tone }, { legacy: true, now: NOW }).tone;
    expect(toned("confused", 1)).toBe("confused");
    expect(toned("furious", 1)).toBeNull();
    expect(toned("confused", null)).toBeNull();
  });

  it("appendLiveEntries stamps last-active time even when the user entry has no usable timestamp", () => {
    const entry = (timestamp: number): EntryRecord => ({
      id: entryIdOf(1),
      conversationId: conversationIdOf("1"),
      kind: "pi.user",
      model: [{ role: "user", content: "hi", timestamp }],
    });
    const stamped = appendLiveEntries({ lastEntryId: 0, rounds: 0, lastActiveAt: null, flags: [], tone: null }, [
      entry(1_234),
    ]);
    expect(stamped).toMatchObject({ rounds: 1, lastActiveAt: 1_234 });
    const fallback = appendLiveEntries({ lastEntryId: 0, rounds: 0, lastActiveAt: null, flags: [], tone: null }, [
      entry(Number.NaN),
    ]);
    expect(fallback.rounds).toBe(1);
    expect(fallback.lastActiveAt).not.toBeNull();
    expect(Number.isFinite(fallback.lastActiveAt)).toBe(true);
  });

  it("backfillTargets rotates across buckets and eventually covers every unknown", () => {
    const student = (id: string): StudentLive => ({
      id,
      name: id,
      status: "unknown",
      rounds: null,
      lastActiveAt: null,
      flags: null,
      tone: null,
    });
    for (const [size, limit] of [
      [6, 4],
      [9, 6],
      [10, 8],
      [3, 8],
      [1, 8],
    ] as const) {
      const pending = Array.from({ length: size }, (_, index) => student(`s${index}`));
      const seen = new Set<string>();
      for (let bucket = 0; bucket < size; bucket++) {
        for (const target of backfillTargets(pending, bucket, limit)) seen.add(target.id);
      }
      expect(seen.size, `size=${size} limit=${limit}`).toBe(size);
    }
    expect(backfillTargets([student("a")], 0, 0)).toEqual([]);
    expect(backfillTargets([], 3, 8)).toEqual([]);
  });
});

describe("activity live snapshot with a broken progress row", () => {
  it("reads unknown instead of stuck idle and converges once the projection has entries", async () => {
    const created = await classroomWithActivity(teacherCookie, "卡死復原班");
    const guest = await joinGuest(created.code, "無時間訪客");
    await run(
      env.DB,
      `INSERT INTO activity_live_progress (activity_id, participant_id, last_entry_id, rounds, last_active_at, flags)
       VALUES ($aid, $pid, 0, 2, NULL, '[]')`,
      { aid: created.activityId, pid: guest.participantId },
    );

    const liveBody = async (): Promise<unknown> =>
      await (await call(`/api/activities/${created.activityId}/live`, { headers: { Cookie: teacherCookie } })).json();
    expect(rows(field(await liveBody(), "students"))).toContainEqual({
      id: guest.participantId,
      name: "無時間訪客",
      status: "unknown",
      rounds: null,
      lastActiveAt: null,
      flags: null,
      tone: null,
    });

    await speak(`${created.activityId}:${guest.participantId}`, guest.cookie, "我看契約重於人情");
    await expect
      .poll(
        async () => {
          const students = rows(field(await liveBody(), "students"));
          return students.find(
            (student): student is StudentLive =>
              typeof student === "object" &&
              student !== null &&
              !Array.isArray(student) &&
              field(student, "id") === guest.participantId,
          );
        },
        { timeout: 15_000 },
      )
      .toMatchObject({ status: "active", rounds: 1, lastActiveAt: expect.any(String) });
  }, 30_000);
});
