import { describe, expect, it } from "vitest";
import type { ClassroomEnv, ReportWorkflowParams, ReportWorkflowStarter } from "../src/env";
import { reportInstanceId, startReport } from "../src/report-launch";
import { cannedDbOf } from "./helpers";

type LaunchEnv = Pick<ClassroomEnv, "DB" | "REPORT_WORKFLOW">;

function workflowStarterOf(options: { create?: Error; terminate?: Error } = {}) {
  const created: Array<{ id: string; params: ReportWorkflowParams }> = [];
  const terminated: string[] = [];
  const starter: ReportWorkflowStarter = {
    create: async (request) => {
      if (options.create) throw options.create;
      created.push(request);
      return {};
    },
    get: async (id) => ({
      terminate: async () => {
        if (options.terminate) throw options.terminate;
        terminated.push(id);
      },
    }),
  };
  return { starter, created, terminated };
}

function launchEnvOf(db: LaunchEnv["DB"], starter: ReportWorkflowStarter): LaunchEnv {
  return { DB: db, REPORT_WORKFLOW: starter };
}

describe("startReport crash safety (#737)", () => {
  it("rolls the reserved run back to failed and surfaces the typed launch failure when workflow creation fails", async () => {
    const { db, bound } = cannedDbOf({ firstRow: { run_episode: 3 } });
    const { starter, created } = workflowStarterOf({ create: new Error("workflow_create_down") });
    await expect(startReport(launchEnvOf(db, starter), { activityId: "act-737" })).rejects.toThrow(
      "report_launch_failed",
    );
    expect(created).toHaveLength(0);
    expect(
      bound.some(
        (statement) =>
          statement.sql.includes("status = 'failed'") &&
          statement.values.includes("act-737") &&
          statement.values.includes(3),
      ),
    ).toBe(true);
  });

  it("rethrows the original creation error even when the rollback itself fails", async () => {
    const { db } = cannedDbOf({ firstRow: { run_episode: 1 }, runFailure: new Error("d1_rollback_failed") });
    const { starter } = workflowStarterOf({ create: new Error("workflow_create_down") });
    await expect(startReport(launchEnvOf(db, starter), { activityId: "act-737" })).rejects.toThrow(
      "workflow_create_down",
    );
  });

  it("answers started without compensating when the reclaim CAS misses a newer pending row", async () => {
    const { db, bound } = cannedDbOf({ firstRow: { run_episode: 1 }, runChanges: 0 });
    const { starter, created, terminated } = workflowStarterOf({ create: new Error("superseded launch") });
    await expect(startReport(launchEnvOf(db, starter), { activityId: "act-737" })).resolves.toBe("started");
    expect(created).toHaveLength(0);
    expect(terminated).toHaveLength(0);
    const reclaim = bound.find(
      (statement) =>
        statement.sql.includes("status = 'failed'") &&
        statement.values.includes("act-737") &&
        statement.values.includes(1),
    );
    expect(reclaim).toBeDefined();
  });

  it("leaves the pending row untouched when workflow creation succeeds", async () => {
    const { db, bound } = cannedDbOf({ firstRow: { run_episode: 1 } });
    const { starter, created } = workflowStarterOf();
    await expect(startReport(launchEnvOf(db, starter), { activityId: "act-737" })).resolves.toBe("started");
    expect(created).toEqual([
      {
        id: reportInstanceId("act-737", 1),
        params: { activityId: "act-737", episode: 1, deadlineAt: expect.any(Number) },
      },
    ]);
    expect(bound.some((statement) => statement.sql.includes("status = 'failed'"))).toBe(false);
  });

  it("answers ready without reserving a run or touching the workflow when the report is already ready", async () => {
    const { db, prepared, bound } = cannedDbOf({ firstRow: null });
    const { starter, created } = workflowStarterOf();
    await expect(startReport(launchEnvOf(db, starter), { activityId: "act-737" })).resolves.toBe("ready");
    expect(created).toHaveLength(0);
    expect(prepared).toHaveLength(1);
    expect(bound.some((statement) => statement.sql.includes("status = 'failed'"))).toBe(false);
  });

  it("terminates the previous episode instance before creating the next one", async () => {
    const { db } = cannedDbOf({ firstRow: { run_episode: 2 } });
    const { starter, created, terminated } = workflowStarterOf();
    await expect(startReport(launchEnvOf(db, starter), { activityId: "act-737" })).resolves.toBe("started");
    expect(terminated).toEqual([reportInstanceId("act-737", 1)]);
    expect(created.map((request) => request.id)).toEqual([reportInstanceId("act-737", 2)]);
  });

  it("still creates the new run when terminating the previous instance fails", async () => {
    const { db } = cannedDbOf({ firstRow: { run_episode: 2 } });
    const { starter, created } = workflowStarterOf({ terminate: new Error("terminate_failed") });
    await expect(startReport(launchEnvOf(db, starter), { activityId: "act-737" })).resolves.toBe("started");
    expect(created.map((request) => request.id)).toEqual([reportInstanceId("act-737", 2)]);
  });

  it("rejects an invalid axes plan before reserving a run", async () => {
    const { db, prepared } = cannedDbOf({ firstRow: { run_episode: 1 } });
    const { starter, created } = workflowStarterOf();
    await expect(
      startReport(launchEnvOf(db, starter), { activityId: "act-737", axes: { count: 5, teacher: [] } }),
    ).rejects.toThrow();
    expect(created).toHaveLength(0);
    expect(prepared).toHaveLength(0);
  });
});
