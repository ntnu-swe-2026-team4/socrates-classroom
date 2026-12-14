import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import type { WsRequestFrame } from "@socrates/contract";
import { readTranscript } from "@socrates/dialogue/chat";
import { beforeAll, expect, inject, it } from "vitest";
import { seedFixture } from "../src/seed";
import {
  agentUpgrade,
  call,
  classroomWithActivity,
  cookieOf,
  errorFrameOf,
  frames,
  isEventOf,
  isHelloEvent,
  latestView,
  must,
  participantIdOf,
  registerStudent,
  resultFrameOf,
  str,
  systemTopicId,
  upgradedWebSocket,
} from "./helpers";

beforeAll(async () => {
  await applyD1Migrations(env.DB, inject("d1Migrations"));
  await seedFixture(env.DB);
});

async function openChat(thread: string, cookie: string) {
  const socket = await upgradedWebSocket(await agentUpgrade(`/agents/chat/${thread}`, cookie), "student chat");
  const rx = frames(socket);
  await rx.until((messages) => messages.some(isHelloEvent));
  async function request(frame: WsRequestFrame) {
    socket.send(JSON.stringify(frame));
    await rx.until((messages) => messages.some((event) => event.type === "response" && event.id === frame.id));
    return rx.list;
  }
  return { socket, rx, request };
}

it("#572 keeps history readable while a classroom ban blocks new actions on live and reconnected chats", async () => {
  const login = await call("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "demo@socrates.tw", password: "demo-demo" }),
  });
  expect(login.status).toBe(200);
  const teacher = cookieOf(login);
  const room = await classroomWithActivity(teacher, "Live restrictions", await systemTopicId(teacher));
  const student = await registerStudent(room.code, "Student with history");
  const thread = `${room.activityId}:${await participantIdOf(room.activityId, student.cookie)}`;
  const root = await openChat(thread, student.cookie);
  const side = await openChat(thread, student.cookie);
  try {
    const initial = await root.request({ id: "initial", method: "submit", params: { input: "My first idea." } });
    expect(resultFrameOf(initial, "initial", "submit")).toBeDefined();
    await root.rx.until((messages) => messages.some(isEventOf("settled")));
    const fork = await side.request({ id: "fork", method: "btw", params: {} });
    const { session } = must(resultFrameOf(fork, "fork", "btw"), "side session").value;

    const path = `/api/classrooms/${room.classroomId}/bans`;
    const created = await call(path, {
      method: "POST",
      headers: { Cookie: teacher, "Content-Type": "application/json" },
      body: JSON.stringify({ userId: student.userId, reason: "Private moderation note" }),
    });
    expect(created.status).toBe(201);
    const banId = str(await created.json(), "id");
    const rejected = { code: "ClassroomBanned", message: "classroom_banned" };
    for (const channel of [root, side]) {
      const response = await channel.request({ id: "send", method: "submit", params: { input: "Blocked" } });
      expect(errorFrameOf(response, "send")?.error).toEqual(rejected);
    }
    const conclude = await root.request({ id: "end", method: "conclude", params: {} });
    expect(errorFrameOf(conclude, "end")?.error).toEqual(rejected);

    const replay = await openChat(thread, student.cookie);
    try {
      const history = await replay.request({ id: "read", method: "watch", params: {} });
      expect(resultFrameOf(history, "read", "watch")).toBeDefined();
      await replay.rx.until((messages) => messages.some(isEventOf("view")));
      const transcript = readTranscript(must(latestView(history), "student history").entries);
      expect(transcript.messages.filter((message) => message.role === "user").map((message) => message.text)).toEqual([
        "My first idea.",
      ]);
      const denied = await replay.request({ id: "new", method: "btw", params: {} });
      expect(errorFrameOf(denied, "new")?.error).toEqual(rejected);
      const old = await replay.request({ id: "resume", method: "btw", params: { session } });
      expect(resultFrameOf(old, "resume", "btw")?.value).toEqual({ session });
    } finally {
      replay.socket.close();
    }

    const lifted = await call(`${path}/${banId}/revoke`, { method: "POST", headers: { Cookie: teacher } });
    expect(lifted.status).toBe(200);
    const resumed = await root.request({ id: "again", method: "submit", params: { input: "Another idea." } });
    expect(resultFrameOf(resumed, "again", "submit")).toBeDefined();
    await root.rx.until((messages) => messages.filter(isEventOf("settled")).length >= 2);
  } finally {
    root.socket.close();
    side.socket.close();
  }
}, 20_000);
