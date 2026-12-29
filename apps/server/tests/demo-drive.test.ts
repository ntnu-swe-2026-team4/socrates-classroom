import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { beforeAll, expect, inject, test } from "vitest";
import { StoredTeacherReportCodec } from "@socrates/contract";
import { seedDemo, verifyDemo, type DemoSocket, type SeedPorts } from "../src/demo-drive";
import { must, scopedEnv, workerFetch } from "./helpers";

async function seed(): Promise<void> {
  const response = await workerFetch(
    env,
    new Request("http://worker.test/api/dev/seed", {
      method: "POST",
      headers: { "x-seed-token": env.SEED_TOKEN ?? "" },
    }),
  );
  expect(response.status).toBe(200);
}

const migrations = inject("d1Migrations");

function wrapSocket(socket: WebSocket): DemoSocket {
  socket.accept();
  return {
    send: (text) => socket.send(text),
    close: () => socket.close(),
    onMessage: (listener) =>
      socket.addEventListener("message", (event) => {
        if (typeof event.data === "string") listener(event.data);
      }),
    onClose: (listener) => socket.addEventListener("close", () => listener()),
  };
}

function ports(options: { env?: unknown; production?: boolean } = {}): SeedPorts {
  const targetEnv = options.env ?? env;
  return {
    token: env.SEED_TOKEN ?? "",
    production: options.production,
    http: (path, init) => workerFetch(targetEnv, new Request(`http://worker.test${path}`, init)),
    connect: async (path, cookie) => {
      const response = await workerFetch(
        env,
        new Request(`http://worker.test${path}`, {
          headers: {
            Upgrade: "websocket",
            "Sec-WebSocket-Protocol": "socrates.v2",
            Origin: "http://worker.test",
            Cookie: cookie,
          },
        }),
      );
      expect(response.status).toBe(101);
      return wrapSocket(must(response.webSocket, "chat websocket"));
    },
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  };
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
});

test("seedDemo drives the real pipeline: dialogues, finish and a ready report", async () => {
  await seed();
  const result = await seedDemo(ports());
  expect(result.activityId).toBe("a_fx_philosophy");
  expect(result.spoken.map((entry) => entry.email)).toEqual([
    "chen@socrates.tw",
    "student-a@socrates.tw",
    "student-b@socrates.tw",
  ]);
  expect(result.spoken.every((entry) => entry.turns === 3 && entry.participantId.startsWith("p_"))).toBe(true);

  const activity = await env.DB.prepare("SELECT finished_at FROM activities WHERE id = 'a_fx_philosophy'").first<{
    finished_at: string | null;
  }>();
  expect(activity?.finished_at).not.toBeNull();

  const report = await env.DB.prepare(
    "SELECT status, teacher_report, student_reports FROM reports WHERE activity_id = 'a_fx_philosophy'",
  ).first<{ status: string; teacher_report: string | null; student_reports: string | null }>();
  expect(report?.status).toBe("ready");
  expect(report?.teacher_report).not.toBeNull();
  expect(report?.student_reports).not.toBeNull();
}, 180_000);

test("a second seedDemo run regenerates everything after resetting the demo classroom", async () => {
  await seed();
  const result = await seedDemo(ports());
  expect(result.activityId).toBe("a_fx_philosophy");
  const episode = await env.DB.prepare("SELECT run_episode FROM reports WHERE activity_id = 'a_fx_philosophy'").first<{
    run_episode: number;
  }>();
  expect(episode?.run_episode).toBeGreaterThan(2);
}, 180_000);

test("verifyDemo is all green right after a full demo seed", async () => {
  await seedDemo(ports());
  const drivePorts = ports();
  const result = await verifyDemo(drivePorts);
  expect(result.steps).toHaveLength(5);
  expect(result.ok).toBe(true);
  expect(result.steps.map((step) => step.name)).toEqual(["login", "classroom", "dialogue", "report", "dashboard"]);
  expect(result.steps.every((step) => step.detail.length > 0)).toBe(true);
  const stored = await env.DB.prepare(
    "SELECT teacher_report FROM reports WHERE activity_id = 'a_fx_philosophy'",
  ).first<{ teacher_report: string }>();
  const teacherReport = StoredTeacherReportCodec.decode(JSON.parse(must(stored?.teacher_report, "teacher report")));
  const classReport = must(teacherReport.classReport, "class report");
  expect(classReport.axes).toEqual([]);
  expect(classReport.emergentAxes.length).toBeGreaterThan(0);
  const report = must(
    result.steps.find((step) => step.name === "report"),
    "report step",
  );
  expect(report.detail).toContain(`${classReport.axes.length + classReport.emergentAxes.length} axes`);
}, 240_000);

test("verifyDemo is green against a production seed with the parked admin", async () => {
  const productionEnv = scopedEnv({ ENVIRONMENT: "production" });
  const drivePorts = ports({ env: productionEnv, production: true });
  await seedDemo(drivePorts);
  const admin = await env.DB.prepare("SELECT disabled_at FROM users WHERE id = 'u_fx_admin'").first<{
    disabled_at: string | null;
  }>();
  expect(admin?.disabled_at).not.toBeNull();
  const result = await verifyDemo(drivePorts);
  expect(result.ok).toBe(true);
  const login = must(
    result.steps.find((step) => step.name === "login"),
    "login step",
  );
  expect(login.detail).toContain("admin parked");
  const dashboard = must(
    result.steps.find((step) => step.name === "dashboard"),
    "dashboard step",
  );
  expect(dashboard.detail).toContain("admin parked");
}, 240_000);

test("verifyDemo flags a broken demo when the reset ran without dialogues", async () => {
  const drivePorts = { ...ports(), timeouts: { turnMs: 4_000, reportMs: 4_000 } };
  const seeded = await drivePorts.http("/api/dev/seed", {
    method: "POST",
    headers: { "x-seed-token": drivePorts.token },
  });
  expect(seeded.status).toBe(200);

  const result = await verifyDemo(drivePorts);
  expect(result.ok).toBe(false);
  const failed = Object.fromEntries(result.steps.map((step) => [step.name, step.ok]));
  expect(failed.login).toBe(true);
  expect(failed.classroom).toBe(true);
  expect(failed.dialogue).toBe(false);
  expect(failed.report).toBe(false);
  expect(failed.dashboard).toBe(false);
  const dialogue = must(
    result.steps.find((step) => step.name === "dialogue"),
    "dialogue step",
  );
  expect(dialogue.detail).toContain("transcript of");
}, 120_000);
