import { env } from "cloudflare:workers";
import { applyD1Migrations, evictDurableObject } from "cloudflare:test";
import { beforeAll, describe, expect, inject, it } from "vitest";

import {
  agentUpgrade,
  call,
  classroomWithActivity,
  closeCodeOf,
  cookieOf,
  joinGuest,
  must,
  participantIdOf,
  registerStudent,
  upgradedWebSocket,
} from "./helpers";
import { one } from "@socrates/lib";
import { principalStripHook } from "../src/edge-auth";
import { seedFixture } from "../src/seed";

const migrations = inject("d1Migrations");

let classroomCode: string;
let activityId: string;
let teacherCookie: string;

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
  const created = await classroomWithActivity(teacherCookie, "Edge Auth 班");
  classroomCode = created.code;
  activityId = created.activityId;
});

describe("edge-injected principal upgrades (guest + member)", () => {
  it("a guest connects through the worker entry and receives hello", async () => {
    const guest = await joinGuest(classroomCode, "邊緣訪客");
    const socket = await upgradedWebSocket(
      await agentUpgrade(`/agents/chat/${activityId}:${guest.participantId}`, guest.cookie),
      "guest websocket",
    );
    try {
      await firstFrame(socket, "hello");
    } finally {
      socket.close();
    }
  });

  it("a registered member connects through the worker entry and receives hello", async () => {
    const account = await registerStudent(classroomCode, "邊緣會員");
    const participantId = await participantIdOf(activityId, account.cookie);
    const socket = await upgradedWebSocket(
      await agentUpgrade(`/agents/chat/${activityId}:${participantId}`, account.cookie),
      "member websocket",
    );
    try {
      await firstFrame(socket, "hello");
    } finally {
      socket.close();
    }
  });

  it("a client-supplied principal header authenticates nothing", async () => {
    const guest = await joinGuest(classroomCode, "偽標頭訪客");
    const forged = btoa(JSON.stringify({ kind: "member", userId: "u_fake", version: 1, grantedFor: "x:y" }));
    const response = await agentUpgrade(`/agents/chat/${activityId}:${guest.participantId}`, undefined, {
      "x-socrates-principal": forged,
    });
    expect(response.status).toBe(101);
    const socket = must(response.webSocket, "forged websocket");
    socket.accept();
    expect(await closeCodeOf(socket)).toBe(1008);
  });

  it("anonymous classroom-events upgrade is rejected with 401 and a non-member with 403", async () => {
    const { classroomId } = await classroomWithActivity(teacherCookie, "邊緣事件班");
    const anonymous = await agentUpgrade(`/api/classrooms/${classroomId}/events`);
    expect(anonymous.status).toBe(401);

    const outsider = await registerStudent(classroomCode, "圈外人");
    const nonMember = await agentUpgrade(`/api/classrooms/${classroomId}/events`, outsider.cookie);
    expect(nonMember.status).toBe(403);
  });

  it("a forged principal on the SDK's raw classroom-events route reaches nothing", async () => {
    const { classroomId } = await classroomWithActivity(teacherCookie, "偽標頭事件班");
    const forged = btoa(
      JSON.stringify({
        kind: "member",
        userId: "u_attacker",
        version: 1,
        expiresAt: Date.now() + 60_000,
        grantedFor: classroomId,
        maySubmit: false,
      }),
    );
    const response = await agentUpgrade(`/agents/classroom-events/${classroomId}`, undefined, {
      "x-socrates-principal": forged,
    });
    expect(response.status).toBe(404);
  });

  it("every non-chat agents route is refused at the edge", async () => {
    for (const path of ["/agents/classroom-events/any", "/agents/rate-limiter/any", "/agents/routing-ledger/any"]) {
      const response = await agentUpgrade(path);
      expect(response.status, path).toBe(404);
    }
  });

  it("a client-supplied principal header is stripped from non-upgrade agents requests", async () => {
    const forged = btoa(JSON.stringify({ kind: "member", userId: "u_fake", version: 1, grantedFor: "x:y" }));
    const response = await call("/agents/chat/definitely:not-a-thread", {
      headers: { "x-socrates-principal": forged },
    });
    expect(response.status).not.toBe(101);
  });

  it("principalStripHook deletes the client header and touches nothing else", () => {
    const forged = btoa(JSON.stringify({ kind: "member", userId: "u_fake", version: 1, grantedFor: "x:y" }));
    const carried = new Request("http://worker.test/agents/chat/x:y", { headers: { "x-socrates-principal": forged } });
    const stripped = principalStripHook()(carried);
    expect(stripped.headers.get("x-socrates-principal")).toBeNull();
    expect(stripped.url).toBe(carried.url);
    const clean = new Request("http://worker.test/agents/chat/x:y");
    expect(principalStripHook()(clean)).toBe(clean);
  });
});

describe("push-based revocation closes live sockets without a client message", () => {
  it("account disable instantly disconnects the open chat socket", async () => {
    const account = await registerStudent(classroomCode, "停用即斷");
    const participantId = await participantIdOf(activityId, account.cookie);
    const thread = `${activityId}:${participantId}`;
    const socket = await upgradedWebSocket(await agentUpgrade(`/agents/chat/${thread}`, account.cookie), "chat ws");
    const closed = closeCodeOf(socket);
    await firstFrame(socket, "hello");

    const adminLogin = await call("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@socrates.tw", password: "demo-demo" }),
    });
    expect(adminLogin.status).toBe(200);
    const disabled = await call(`/api/admin/users/${account.userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookieOf(adminLogin) },
      body: JSON.stringify({ disabled: true }),
    });
    expect(disabled.status).toBe(200);

    expect(await closed).toBe(1008);
  });

  it("account disable instantly disconnects the open classroom-events socket", async () => {
    const created = await classroomWithActivity(teacherCookie, "事件停用班");
    const account = await registerStudent(created.code, "事件停用會員");

    const socket = await upgradedWebSocket(
      await agentUpgrade(`/api/classrooms/${created.classroomId}/events`, account.cookie),
      "events ws",
    );
    const closed = closeCodeOf(socket);
    await firstFrame(socket, "ready");

    const adminLogin = await call("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@socrates.tw", password: "demo-demo" }),
    });
    expect(adminLogin.status).toBe(200);
    const disabled = await call(`/api/admin/users/${account.userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookieOf(adminLogin) },
      body: JSON.stringify({ disabled: true }),
    });
    expect(disabled.status).toBe(200);

    expect(await closed).toBe(1008);
  });

  it("deleting a solo thread instantly disconnects its open socket", async () => {
    const account = await registerStudent(classroomCode, "單刪即斷");
    const created = await call("/api/solo/threads", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: account.cookie },
      body: JSON.stringify({ title: "push 刪除" }),
    });
    expect(created.status).toBe(201);
    const createdBody: Record<string, unknown> = await created.json();
    const threadId = String(createdBody.id);

    const socket = await upgradedWebSocket(
      await agentUpgrade(`/agents/solo-chat/${account.userId}:${threadId}`, account.cookie),
      "solo ws",
    );
    const closed = closeCodeOf(socket);
    await firstFrame(socket, "hello");

    const removed = await call(`/api/solo/threads/${threadId}`, {
      method: "DELETE",
      headers: { Cookie: account.cookie },
    });
    expect(removed.status).toBe(204);

    expect(await closed).toBe(1008);
  });

  it("disconnectMember closes a socket even after the DO was evicted (hibernation-safe push)", async () => {
    const account = await registerStudent(classroomCode, "冬眠推送");
    const participantId = await participantIdOf(activityId, account.cookie);
    const thread = `${activityId}:${participantId}`;
    const socket = await upgradedWebSocket(await agentUpgrade(`/agents/chat/${thread}`, account.cookie), "chat ws");
    await firstFrame(socket, "hello");

    await evictDurableObject(env.Chat.get(env.Chat.idFromName(thread)));
    await env.Chat.getByName(thread).disconnectMember(account.userId);

    expect(await closeCodeOf(socket)).toBe(1008);
  });

  it("account disable instantly disconnects the teacher's observer chat sockets", async () => {
    const student = await registerStudent(classroomCode, "觀察者目標");
    const participantId = await participantIdOf(activityId, student.cookie);
    const thread = `${activityId}:${participantId}`;
    const socket = await upgradedWebSocket(
      await agentUpgrade(`/agents/chat/${thread}`, teacherCookie),
      "teacher observer ws",
    );
    const closed = closeCodeOf(socket);
    await firstFrame(socket, "hello");

    const adminLogin = await call("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@socrates.tw", password: "demo-demo" }),
    });
    expect(adminLogin.status).toBe(200);
    const teacher = await one<{ id: string }>(env.DB, "SELECT id FROM users WHERE email = 'demo@socrates.tw'", {});
    const disabled = await call(`/api/admin/users/${must(teacher, "teacher").id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookieOf(adminLogin) },
      body: JSON.stringify({ disabled: true }),
    });
    expect(disabled.status).toBe(200);

    expect(await closed).toBe(1008);
  });
});

function firstFrame(socket: WebSocket, type: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const bail = setTimeout(() => reject(new Error(`no ${type} frame`)), 8_000);
    socket.addEventListener("message", (event) => {
      if (typeof event.data !== "string" || !event.data.includes(`"${type}"`)) return;
      clearTimeout(bail);
      resolve();
    });
  });
}
