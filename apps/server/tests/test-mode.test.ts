import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { byCodeUnit, ReportStatusResponseSchema, SOCRATES_WS_PROTOCOL } from "@socrates/contract";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { inject } from "vitest";
import { seedFixture } from "../src/seed";
import { one, run } from "@socrates/lib/d1";
import { insertSlots } from "@socrates/classroom/services/activity-slots";

import {
  routeAgentRequest,
  call,
  classroomWithActivity,
  cookieOf,
  field,
  frames,
  joinGuest,
  latestAssistantText,
  latestView,
  num,
  registerStudent,
  rows,
  must,
  optStr,
  speak,
  str,
  systemTopicId,
} from "./helpers";

let teacher: string;
let classroomId: string;
let code: string;
let liveActivityId: string;
let topicId: string;

const migrations = inject("d1Migrations");

function jsonInit(body: unknown, cookie?: string): RequestInit {
  return {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(body),
  };
}

async function newTestActivity(): Promise<string> {
  const res = await call(`/api/classrooms/${classroomId}/activities`, jsonInit({ topicId, mode: "test" }, teacher));
  expect(res.status).toBe(201);
  const created = await res.json();
  expect(str(created, "mode")).toBe("test");
  return str(created, "activityId");
}

interface SlotRow {
  id: string;
  name: string;
  rounds: number;
}

async function slotsOf(activityId: string): Promise<{ maxSlots: number; slots: SlotRow[] }> {
  const res = await call(`/api/activities/${activityId}/slots`, { headers: { Cookie: teacher } });
  expect(res.status).toBe(200);
  const payload = await res.json();
  const slots: unknown = field(payload, "slots");
  return {
    maxSlots: num(payload, "maxSlots"),
    slots: (Array.isArray(slots) ? slots : []).map((slot) => ({
      id: str(slot, "id"),
      name: str(slot, "name"),
      rounds: num(slot, "rounds"),
    })),
  };
}

async function connect(thread: string, cookie: string): Promise<WebSocket> {
  const response = await routeAgentRequest(
    new Request(`https://example.com/agents/chat/${thread}`, {
      headers: { Upgrade: "websocket", "Sec-WebSocket-Protocol": SOCRATES_WS_PROTOCOL, Cookie: cookie },
    }),
    env,
  );
  expect(response?.status).toBe(101);
  const socket = must(response?.webSocket, "test-mode websocket");
  socket.accept();
  return socket;
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
  const login = await call("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "demo@socrates.tw", password: "demo-demo" }),
  });
  expect(login.status).toBe(200);
  teacher = cookieOf(login);
  topicId = await systemTopicId(teacher);
  const created = await classroomWithActivity(teacher, "測試模式班", topicId);
  classroomId = created.classroomId;
  code = created.code;
  liveActivityId = created.activityId;
});

describe("test mode (#134): student entry points", () => {
  it("lists a test activity only for the teacher and never as a student join target", async () => {
    const activityId = await newTestActivity();
    const rooms = rows(await (await call("/api/classrooms", { headers: { Cookie: teacher } })).json());
    const room = rooms.find((entry) => str(entry, "id") === classroomId);
    const current: unknown = room === undefined ? null : field(room, "currentActivities");
    const ids = Array.isArray(current) ? current.map((entry) => str(entry, "activityId")) : [];
    expect(ids).toEqual(expect.arrayContaining([liveActivityId, activityId]));

    const guest = await joinGuest(code, "班碼訪客");
    expect(guest.activityId).toBe(liveActivityId);
    const preview = await call(`/api/join/${code}`);
    expect(preview.status).toBe(200);
    const previewBody = await preview.json();
    const activities = field(previewBody, "activities");
    expect(Array.isArray(activities) ? activities.map((entry) => str(entry, "activityId")) : []).toEqual([
      liveActivityId,
    ]);
  });

  it("students and guests cannot read a test activity, its report, or mint an invite", async () => {
    const activityId = await newTestActivity();
    const student = (await registerStudent(code, "測試外的成員")).cookie;

    const info = await call(`/api/activities/${activityId}`, { headers: { Cookie: student } });
    expect(info.status).toBe(403);
    const report = await call(`/api/activities/${activityId}/report`, { headers: { Cookie: student } });
    expect(report.status).toBe(403);
    const invite = await call(`/api/activities/${activityId}/invites`, {
      method: "POST",
      headers: { Cookie: teacher },
    });
    expect(invite.status).toBe(409);
    expect(str(await invite.json(), "code")).toBe("conflict");
    const finish = await call(`/api/activities/${activityId}/finish`, {
      method: "POST",
      headers: { Cookie: student, "CF-Connecting-IP": "198.51.100.61" },
    });
    expect(finish.status).toBe(403);
  });

  it("an unknown activity mode is rejected at the boundary", async () => {
    const res = await call(`/api/classrooms/${classroomId}/activities`, jsonInit({ topicId, mode: "solo" }, teacher));
    expect(res.status).toBe(422);
  });
});

describe("test mode (#134): teacher slots", () => {
  it("creates 1–6 slots, caps the total, and rejects look-alike endpoints elsewhere", async () => {
    const activityId = await newTestActivity();
    const created = await call(`/api/activities/${activityId}/slots`, jsonInit({ count: 3 }, teacher));
    expect(created.status).toBe(201);
    const createdBody = await created.json();
    expect(num(createdBody, "maxSlots")).toBe(6);
    const createdSlots = rows(field(createdBody, "slots"));
    expect(createdSlots).toHaveLength(3);
    expect(new Set(createdSlots.map((slot) => str(slot, "id"))).size).toBe(3);
    expect(new Set(createdSlots.map((slot) => str(slot, "name"))).size).toBe(3);

    const overCap = await call(`/api/activities/${activityId}/slots`, jsonInit({ count: 4 }, teacher));
    expect(overCap.status).toBe(409);
    const zero = await call(`/api/activities/${activityId}/slots`, jsonInit({ count: 0 }, teacher));
    expect(zero.status).toBe(422);

    const student = (await registerStudent(code, "不能開 slot 的成員")).cookie;
    const listDenied = await call(`/api/activities/${activityId}/slots`, { headers: { Cookie: student } });
    expect(listDenied.status).toBe(403);
    const createDenied = await call(`/api/activities/${activityId}/slots`, jsonInit({ count: 1 }, student));
    expect(createDenied.status).toBe(403);

    const liveSlots = await call(`/api/activities/${liveActivityId}/slots`, { headers: { Cookie: teacher } });
    expect(liveSlots.status).toBe(409);
  });

  it("#736: a slot request built on a stale count writes nothing", async () => {
    const activityId = await newTestActivity();
    expect((await call(`/api/activities/${activityId}/slots`, jsonInit({ count: 1 }, teacher))).status).toBe(201);
    const owner = await one<{ teacher_id: string }>(env.DB, "SELECT teacher_id FROM classrooms WHERE id = $cid", {
      cid: classroomId,
    });
    const inserted = await insertSlots(env.DB, {
      activityId,
      userId: must(owner, "classroom").teacher_id,
      ids: ["p_stale_a", "p_stale_b"],
      names: ["過期 1", "過期 2"],
      taken: 0,
      at: new Date().toISOString(),
    });
    expect(inserted).toBe(false);
    expect((await slotsOf(activityId)).slots).toHaveLength(1);
  });

  it("#736: concurrent slot requests either create all their slots or none", async () => {
    const activityId = await newTestActivity();
    const responses = await Promise.all(
      Array.from({ length: 4 }, () => call(`/api/activities/${activityId}/slots`, jsonInit({ count: 2 }, teacher))),
    );
    const statuses = responses.map((response) => response.status);
    expect(statuses.every((status) => status === 201 || status === 409)).toBe(true);
    const created = statuses.filter((status) => status === 201).length;
    expect(created).toBeGreaterThan(0);
    const { slots } = await slotsOf(activityId);
    expect(slots).toHaveLength(created * 2);
    expect(new Set(slots.map((slot) => slot.name)).size).toBe(slots.length);
  });

  it("slot names skip display names already taken in the activity", async () => {
    const activityId = await newTestActivity();
    const at = new Date().toISOString();
    await run(
      env.DB,
      `INSERT INTO activity_participants (activity_id, id, user_id, kind, display_name, tos_accepted_at, joined_at)
       VALUES ($aid, $pid, NULL, 'guest', '測試 2', $at, $at)`,
      { aid: activityId, pid: "p_slotcollide", at },
    );

    const created = await call(`/api/activities/${activityId}/slots`, jsonInit({ count: 3 }, teacher));
    expect(created.status).toBe(201);
    const createdSlots = rows(field(await created.json(), "slots"));
    expect(createdSlots.map((slot) => str(slot, "name")).sort(byCodeUnit)).toEqual(["測試 1", "測試 3", "測試 4"]);
  });

  it("the teacher reads a slot through GET /activities/:id?participantId=…", async () => {
    const activityId = await newTestActivity();
    await call(`/api/activities/${activityId}/slots`, jsonInit({ count: 2 }, teacher));
    const { slots } = await slotsOf(activityId);

    const mine = await call(`/api/activities/${activityId}?participantId=${slots[0]?.id}`, {
      headers: { Cookie: teacher },
    });
    expect(mine.status).toBe(200);
    const infoBody = await mine.json();
    expect(str(infoBody, "mode")).toBe("test");
    expect(optStr(infoBody, "participantId")).toBe(slots[0]?.id);

    const student = (await registerStudent(code, "偷看 slot 的成員")).cookie;
    const denied = await call(`/api/activities/${activityId}?participantId=${slots[0]?.id}`, {
      headers: { Cookie: student },
    });
    expect(denied.status).toBe(403);
  });
});

describe("test mode (#134): parallel dialogues and report", () => {
  it("the slot list shows which slot has ended its discussion (#666)", async () => {
    const activityId = await newTestActivity();
    await call(`/api/activities/${activityId}/slots`, jsonInit({ count: 2 }, teacher));
    const { slots } = await slotsOf(activityId);
    const concludedOf = async (index: number) => {
      const response = await call(`/api/activities/${activityId}/slots`, { headers: { Cookie: teacher } });
      const slot = rows(field(await response.json(), "slots"))[index];
      return field(slot, "concludedAt");
    };
    expect(await concludedOf(0)).toBeNull();

    const socket = await connect(`${activityId}:${must(slots[0], "slot 0").id}`, teacher);
    const rx = frames(socket);
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
    socket.send(JSON.stringify({ id: "w1", method: "watch", params: {} }));
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "view"));
    socket.send(JSON.stringify({ id: "s1", method: "submit", params: { input: "我說完了" } }));
    await rx.until((f) => {
      const entries = latestView(f)?.entries ?? [];
      const proposed = entries.findIndex((entry) => entry.kind === "app.conclusion_proposed");
      return proposed !== -1 && entries.slice(proposed + 1).some((entry) => entry.kind === "pi.assistant");
    });
    expect(await concludedOf(0)).toBeNull();

    socket.send(JSON.stringify({ id: "c1", method: "conclude", params: {} }));
    await rx.until((f) => f.some((m) => m.type === "response" && m.ok && m.id === "c1" && m.method === "conclude"));
    await expect.poll(() => concludedOf(0), { timeout: 15_000, interval: 500 }).toEqual(expect.any(String));
    expect(await concludedOf(1)).toBeNull();
    socket.close();
  }, 30_000);

  it("three slots keep separate transcripts, then finish produces a report without moving the live activity", async () => {
    const activityId = await newTestActivity();
    await call(`/api/activities/${activityId}/slots`, jsonInit({ count: 3 }, teacher));
    const { slots } = await slotsOf(activityId);
    const questions = ["問題甲：正義是什麼？", "問題乙：自由是什麼？", "問題丙：幸福是什麼？"];
    for (const [index, entry] of slots.entries()) {
      await speak(`${activityId}:${entry.id}`, teacher, must(questions[index], `question ${index}`));
    }

    await expect
      .poll(async () => (await slotsOf(activityId)).slots.map((slot) => slot.rounds), {
        timeout: 20_000,
        interval: 500,
      })
      .toEqual([1, 1, 1]);

    const first = await connect(`${activityId}:${slots[0]?.id}`, teacher);
    const rx = frames(first);
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
    first.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "view"));
    const transcript = latestAssistantText(rx.list);
    expect(transcript).toContain("問題甲");
    expect(transcript).not.toContain("問題乙");
    expect(transcript).not.toContain("問題丙");
    first.close();

    const student = (await registerStudent(code, "不能進 slot 的成員")).cookie;
    const intruder = await connect(`${activityId}:${slots[1]?.id}`, student);
    const intruderRx = frames(intruder);
    intruder.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
    await intruderRx.until((f) => f.length > 0 || intruder.readyState === WebSocket.CLOSED);
    expect(intruderRx.list.some((m) => m.type === "event" && m.event === "hello")).toBe(false);
    intruder.close();

    const finish = await call(`/api/activities/${activityId}/finish`, {
      method: "POST",
      headers: { Cookie: teacher, "CF-Connecting-IP": "198.51.100.62" },
    });
    expect(finish.status).toBe(202);

    const report = await vi.waitFor(
      async () => {
        const res = await call(`/api/activities/${activityId}/report`, { headers: { Cookie: teacher } });
        expect(res.status).toBe(200);
        const settled = ReportStatusResponseSchema.parse(await res.json());
        if (settled.status !== "ready" && settled.status !== "partial") throw new Error("report unsettled");
        if (settled.report.role !== "teacher") throw new Error("expected the teacher report");
        return settled.report;
      },
      { timeout: 60_000, interval: 500 },
    );
    expect(report.classReport).not.toBeNull();
    expect(report.students).toHaveLength(3);
    expect(report.students.map((entry) => str(entry, "participantId")).sort(byCodeUnit)).toEqual(
      slots.map((slot) => slot.id).sort(byCodeUnit),
    );
    expect(new Set(report.students.map((entry) => str(entry, "pseudonym"))).size).toBe(3);

    const rooms = rows(await (await call("/api/classrooms", { headers: { Cookie: teacher } })).json());
    const room = rooms.find((entry) => str(entry, "id") === classroomId);
    const current: unknown = room === undefined ? null : field(room, "currentActivities");
    const activeIds = Array.isArray(current) ? current.map((entry) => field(entry, "activityId")) : [];
    expect(activeIds).toContain(liveActivityId);
    expect(activeIds).not.toContain(activityId);
  }, 90_000);
});
