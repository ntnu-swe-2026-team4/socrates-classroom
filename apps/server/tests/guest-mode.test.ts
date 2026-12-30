import { env } from "cloudflare:workers";
import { applyD1Migrations, runInDurableObject } from "cloudflare:test";
import { beforeAll, describe, expect, inject, it } from "vitest";
import { fauxAssistantMessage, fauxProvider } from "@earendil-works/pi-ai";
import {
  ActivityInfoSchema,
  ActivityLiveSchema,
  GuestSoloSessionSchema,
  ReportStatusResponseSchema,
  SOCRATES_WS_PROTOCOL,
  SoloThreadSchema,
  type ServerMessage,
  type WsRequestFrame,
} from "@socrates/contract";
import { all, batch, one } from "@socrates/lib/d1";
import { encryptKey } from "@socrates/gateway/secret-box";
import { registerTestProvider } from "@socrates/gateway/endpoint/adapter";
import { seedFixture } from "../src/seed";
import {
  call,
  classroomWithActivity,
  cookieOf,
  frames,
  isEventOf,
  isHelloEvent,
  joinGuest,
  latestView,
  must,
  participantIdOf,
  registerStudent,
  routeAgentRequest,
  speak,
  str,
} from "./helpers";

const migrations = inject("d1Migrations");

let teacherCookie: string;
let teacherId: string;

async function connectAgent(
  agent: "solo-chat" | "chat",
  name: string,
  cookie?: string,
  lang?: string,
): Promise<WebSocket> {
  const response = await routeAgentRequest(
    new Request(`https://example.com/agents/${agent}/${name}${lang === undefined ? "" : `?lang=${lang}`}`, {
      headers: {
        Upgrade: "websocket",
        "Sec-WebSocket-Protocol": SOCRATES_WS_PROTOCOL,
        ...(cookie ? { Cookie: cookie } : {}),
      },
    }),
    env,
  );
  expect(response?.status).toBe(101);
  const socket = must(response?.webSocket, `${agent} websocket`);
  socket.accept();
  return socket;
}

function closeCodeOf(socket: WebSocket): Promise<number> {
  return new Promise((resolve) => {
    socket.addEventListener("close", (event) => resolve(event.code), { once: true });
  });
}

function firstAssistant(messages: ServerMessage[]) {
  return latestView(messages)
    ?.entries.flatMap((entry) => entry.model ?? [])
    .find((message) => message.role === "assistant");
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
  teacherCookie = cookieOf(login);
  teacherId = str(await login.json(), "id");
});

describe("Guest one-click solo trial (#743)", () => {
  it("creates an anonymous user with a unified session, resumes, and rotates the thread", async () => {
    const usersBefore = must(await one<{ n: number }>(env.DB, "SELECT COUNT(*) AS n FROM users"), "users before").n;

    const empty = await call("/api/solo/guest");
    expect(empty.status).toBe(200);
    expect(await empty.json()).toBeNull();

    const started = await call("/api/solo/guest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    expect(started.status).toBe(200);
    const guestCookie = cookieOf(started);
    expect(guestCookie).toMatch(/^socrates_session=/);
    const first = GuestSoloSessionSchema.parse(await started.json());
    expect(first.guestId).toMatch(/^u_/);
    expect(first.threadId).toMatch(/^solo_/);
    const user = must(
      await one<{
        is_anonymous: number;
        email: string | null;
        password_hash: string | null;
        anonymous_expires_at: number;
      }>(env.DB, "SELECT is_anonymous, email, password_hash, anonymous_expires_at FROM users WHERE id = $id", {
        id: first.guestId,
      }),
      "anonymous user",
    );
    expect(user.is_anonymous).toBe(1);
    expect(user.email).toBeNull();
    expect(user.password_hash).toBeNull();
    expect(user.anonymous_expires_at).toBeGreaterThan(Date.now());
    const me = await call("/api/me", { headers: { Cookie: guestCookie } });
    expect(me.status).toBe(200);
    expect(await me.json()).toMatchObject({ id: first.guestId, isAnonymous: true, emailVerified: true });

    const resumedGet = await call("/api/solo/guest", { headers: { Cookie: guestCookie } });
    expect(resumedGet.status).toBe(200);
    expect(GuestSoloSessionSchema.parse(await resumedGet.json())).toEqual(first);

    const resumedPost = await call("/api/solo/guest", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: guestCookie },
      body: JSON.stringify({}),
    });
    expect(resumedPost.status).toBe(200);
    expect(GuestSoloSessionSchema.parse(await resumedPost.json())).toEqual(first);

    const rotated = await call("/api/solo/guest", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: guestCookie },
      body: JSON.stringify({ fresh: true }),
    });
    expect(rotated.status).toBe(200);
    const fresh = GuestSoloSessionSchema.parse(await rotated.json());
    expect(fresh.guestId).toBe(first.guestId);
    expect(fresh.threadId).not.toBe(first.threadId);
    expect(fresh.threadId).toMatch(/^solo_/);

    const usersAfter = must(await one<{ n: number }>(env.DB, "SELECT COUNT(*) AS n FROM users"), "users after").n;
    expect(usersAfter).toBe(usersBefore + 1);
  });

  it("pins the anonymous account guidance on the first solo connection", async () => {
    const started = await call("/api/solo/guest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const cookie = cookieOf(started);
    const session = GuestSoloSessionSchema.parse(await started.json());
    const thread = `${session.guestId}:${session.threadId}`;
    const updated = await call("/api/me/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ dialogueGuidance: "evaluativist" }),
    });
    expect(updated.status).toBe(200);
    const socket = await connectAgent("solo-chat", thread, cookie);
    try {
      await frames(socket).until((list) => list.some(isHelloEvent));
      const stub = env.SoloChat.get(env.SoloChat.idFromName(thread));
      expect(await runInDurableObject(stub, (_instance, state) => state.storage.get("dialogueGuidance"))).toBe(
        "evaluativist",
      );
    } finally {
      socket.close();
    }
  });

  it("completes a guest solo dialogue turn and enforces strict WS isolation", async () => {
    const started = await call("/api/solo/guest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const guestCookie = cookieOf(started);
    const session = GuestSoloSessionSchema.parse(await started.json());
    const guestThread = `${session.guestId}:${session.threadId}`;

    const socket = await connectAgent("solo-chat", guestThread, guestCookie);
    try {
      const rx = frames(socket);
      await rx.until((list) => list.some(isHelloEvent));
      socket.send(JSON.stringify({ id: "w", method: "watch", params: {} } satisfies WsRequestFrame));
      await rx.until((list) => list.some(isEventOf("view")));
      socket.send(
        JSON.stringify({
          id: "g1",
          method: "submit",
          params: { input: "AI 創作能算藝術嗎？" },
        } satisfies WsRequestFrame),
      );
      await rx.until((list) => firstAssistant(list) !== undefined);
      expect(firstAssistant(rx.list)).toBeDefined();
    } finally {
      socket.close();
    }

    const noCookieSocket = await connectAgent("solo-chat", guestThread);
    expect(await closeCodeOf(noCookieSocket)).toBe(1008);

    const wrongThreadSocket = await connectAgent("solo-chat", `${session.guestId}:gsolo_other`, guestCookie);
    expect(await closeCodeOf(wrongThreadSocket)).toBe(1008);

    const memberAsGuestSocket = await connectAgent("solo-chat", guestThread, teacherCookie);
    expect(await closeCodeOf(memberAsGuestSocket)).toBe(1008);

    const memberThreadRes = await call("/api/solo/threads", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: teacherCookie },
      body: JSON.stringify({ title: "Teacher private solo" }),
    });
    const memberThread = SoloThreadSchema.parse(await memberThreadRes.json());
    const guestAsMemberSocket = await connectAgent("solo-chat", `${teacherId}:${memberThread.id}`, guestCookie);
    expect(await closeCodeOf(guestAsMemberSocket)).toBe(1008);
  });

  it("allows guest solo and classroom guest callers on /api/lookup while rejecting unauthenticated callers", async () => {
    const anonLookup = await call("/api/lookup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ term: "正義", lang: "zh" }),
    });
    expect(anonLookup.status).toBe(401);

    const anonTts = await call("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "你好", lang: "zh" }),
    });
    expect(anonTts.status).toBe(401);

    const started = await call("/api/solo/guest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const guestCookie = cookieOf(started);

    const guestLookup = await call("/api/lookup", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: guestCookie },
      body: JSON.stringify({ term: "正義", lang: "zh" }),
    });
    expect(guestLookup.status).toBe(200);

    const { code } = await classroomWithActivity(teacherCookie, "Lookup guest class");
    const participant = await joinGuest(code, "LookupGuest");
    const participantLookup = await call("/api/lookup", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: participant.cookie },
      body: JSON.stringify({ term: "正義", lang: "zh" }),
    });
    expect(participantLookup.status).toBe(200);
  });
});

describe("Guest BYOK cost guardrail (#743)", () => {
  it("guest solo chat never consumes teacher or admin BYOK keys", async () => {
    const provider = "guest-solo-byok-guard";
    const now = new Date().toISOString();
    const enc = await encryptKey(env, "sk-guest-guard-key");
    await batch(env.DB, [
      {
        sql: `INSERT INTO admin_keys (id, provider_id, key_enc, last4, sort_order, updated_at, monthly_quota_usd, zdr_status, zdr_verified_at)
              VALUES ('ak_guest_solo', $provider, $enc, 'gsol', 0, $now, 10, 'approved', strftime('%Y-%m-%d','now'))`,
        params: { provider, enc, now },
      },
      {
        sql: `INSERT INTO admin_key_models (admin_key_id, model, sort_order, updated_at)
              VALUES ('ak_guest_solo', 'admin-guard-model', 0, $now)`,
        params: { now },
      },
      {
        sql: `INSERT INTO teacher_keys (user_id, provider_id, key_enc, last4, sort_order, updated_at)
              VALUES ($teacherId, $provider, $enc, 'tgrd', 0, $now)`,
        params: { teacherId, provider, enc, now },
      },
      {
        sql: `INSERT INTO teacher_key_models (user_id, provider_id, model, sort_order, updated_at)
              VALUES ($teacherId, $provider, 'teacher-guard-model', 0, $now)`,
        params: { teacherId, provider, now },
      },
    ]);

    const started = await call("/api/solo/guest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const guestCookie = cookieOf(started);
    const session = GuestSoloSessionSchema.parse(await started.json());
    const guestThread = `${session.guestId}:${session.threadId}`;

    const stub = env.SoloChat.get(env.SoloChat.idFromName(guestThread));
    await runInDurableObject(stub, (instance) => {
      const faux = fauxProvider({
        provider,
        models: [{ id: "admin-guard-model" }, { id: "teacher-guard-model" }],
      });
      faux.setResponses([fauxAssistantMessage("BYOK_MUST_NOT_RUN")]);
      registerTestProvider(instance.core.endpoint, faux.provider);
    });

    const socket = await connectAgent("solo-chat", guestThread, guestCookie);
    try {
      const rx = frames(socket);
      await rx.until((list) => list.some(isHelloEvent));
      socket.send(JSON.stringify({ id: "w", method: "watch", params: {} } satisfies WsRequestFrame));
      await rx.until((list) => list.some(isEventOf("view")));
      socket.send(
        JSON.stringify({
          id: "g-byok",
          method: "submit",
          params: { input: "如果規則不公平，應該遵守嗎？" },
        } satisfies WsRequestFrame),
      );
      await rx.until((list) => firstAssistant(list) !== undefined);
      const reply = must(firstAssistant(rx.list), "guest solo assistant reply");
      expect(reply.provider).not.toBe(provider);
      expect(await all(env.DB, "SELECT id FROM admin_key_usage WHERE provider_id = $provider", { provider })).toEqual(
        [],
      );
      expect(await all(env.DB, "SELECT id FROM teacher_key_usage WHERE provider_id = $provider", { provider })).toEqual(
        [],
      );
    } finally {
      socket.close();
    }
  });

  it("classroom guest never consumes teacher or admin BYOK while formal member in the same activity does", async () => {
    const provider = "classroom-guest-byok-guard";
    const now = new Date().toISOString();
    const enc = await encryptKey(env, "sk-class-guard-key");
    await batch(env.DB, [
      {
        sql: `INSERT INTO admin_keys (id, provider_id, key_enc, last4, sort_order, updated_at, monthly_quota_usd, zdr_status, zdr_verified_at)
              VALUES ('ak_guest_class', $provider, $enc, 'gcls', 0, $now, 10, 'approved', strftime('%Y-%m-%d','now'))`,
        params: { provider, enc, now },
      },
      {
        sql: `INSERT INTO admin_key_models (admin_key_id, model, sort_order, updated_at)
              VALUES ('ak_guest_class', 'admin-class-model', 0, $now)`,
        params: { now },
      },
      {
        sql: `INSERT INTO teacher_keys (user_id, provider_id, key_enc, last4, sort_order, updated_at)
              VALUES ($teacherId, $provider, $enc, 'tcls', 0, $now)`,
        params: { teacherId, provider, enc, now },
      },
      {
        sql: `INSERT INTO teacher_key_models (user_id, provider_id, model, sort_order, updated_at)
              VALUES ($teacherId, $provider, 'teacher-class-model', 0, $now)`,
        params: { teacherId, provider, now },
      },
    ]);

    const { activityId, code } = await classroomWithActivity(teacherCookie, "BYOK guardrail class");
    const guest = await joinGuest(code, "BYOK Guest");
    const member = await registerStudent(code, "BYOK Member");
    const memberParticipantId = await participantIdOf(activityId, member.cookie);

    const guestThread = `${activityId}:${guest.participantId}`;
    const guestStub = env.Chat.get(env.Chat.idFromName(guestThread));
    await runInDurableObject(guestStub, (instance) => {
      const faux = fauxProvider({
        provider,
        models: [{ id: "admin-class-model" }, { id: "teacher-class-model" }],
      });
      faux.setResponses([fauxAssistantMessage("BYOK_MUST_NOT_RUN_FOR_GUEST")]);
      registerTestProvider(instance.core.endpoint, faux.provider);
    });

    const guestSocket = await connectAgent("chat", guestThread, guest.cookie);
    try {
      const rx = frames(guestSocket);
      await rx.until((list) => list.some(isHelloEvent));
      guestSocket.send(JSON.stringify({ id: "w", method: "watch", params: {} } satisfies WsRequestFrame));
      await rx.until((list) => list.some(isEventOf("view")));
      guestSocket.send(
        JSON.stringify({ id: "cg1", method: "submit", params: { input: "我支持功利主義。" } } satisfies WsRequestFrame),
      );
      await rx.until((list) => firstAssistant(list) !== undefined);
      const reply = must(firstAssistant(rx.list), "classroom guest reply");
      expect(reply.provider).not.toBe(provider);
      expect(await all(env.DB, "SELECT id FROM teacher_key_usage WHERE provider_id = $provider", { provider })).toEqual(
        [],
      );
      expect(await all(env.DB, "SELECT id FROM admin_key_usage WHERE provider_id = $provider", { provider })).toEqual(
        [],
      );
    } finally {
      guestSocket.close();
    }

    const memberThread = `${activityId}:${memberParticipantId}`;
    const memberStub = env.Chat.get(env.Chat.idFromName(memberThread));
    await runInDurableObject(memberStub, (instance) => {
      const faux = fauxProvider({
        provider,
        models: [{ id: "admin-class-model" }, { id: "teacher-class-model" }],
      });
      faux.setResponses([fauxAssistantMessage("Why do you hold that view?")]);
      registerTestProvider(instance.core.endpoint, faux.provider);
    });

    const memberSocket = await connectAgent("chat", memberThread, member.cookie, "en");
    try {
      const rx = frames(memberSocket);
      await rx.until((list) => list.some(isHelloEvent));
      memberSocket.send(JSON.stringify({ id: "w", method: "watch", params: {} } satisfies WsRequestFrame));
      await rx.until((list) => list.some(isEventOf("view")));
      memberSocket.send(
        JSON.stringify({ id: "cm1", method: "submit", params: { input: "我支持義務論。" } } satisfies WsRequestFrame),
      );
      await rx.until((list) => firstAssistant(list) !== undefined);
      expect(firstAssistant(rx.list)).toMatchObject({ provider, model: "teacher-class-model" });
      await expect
        .poll(() =>
          all(env.DB, "SELECT user_id, model FROM teacher_key_usage WHERE provider_id = $provider", { provider }),
        )
        .toEqual([{ user_id: teacherId, model: "teacher-class-model" }]);
    } finally {
      memberSocket.close();
    }
  }, 15_000);
});

describe("Guest identity across activity info, live board, and teacher report (#743)", () => {
  it("reports participantKind and kind for guests vs formal members", async () => {
    const { activityId, code } = await classroomWithActivity(teacherCookie, "Identity class");
    const guest = await joinGuest(code, "Guest Alice");
    const member = await registerStudent(code, "Member Bob");
    const memberParticipantId = await participantIdOf(activityId, member.cookie);

    const guestInfoRes = await call(`/api/activities/${activityId}`, { headers: { Cookie: guest.cookie } });
    expect(guestInfoRes.status).toBe(200);
    expect(ActivityInfoSchema.parse(await guestInfoRes.json()).participantKind).toBe("guest");

    const memberInfoRes = await call(`/api/activities/${activityId}`, { headers: { Cookie: member.cookie } });
    expect(memberInfoRes.status).toBe(200);
    expect(ActivityInfoSchema.parse(await memberInfoRes.json()).participantKind).toBe("member");

    const liveRes = await call(`/api/activities/${activityId}/live`, { headers: { Cookie: teacherCookie } });
    expect(liveRes.status).toBe(200);
    const live = ActivityLiveSchema.parse(await liveRes.json());
    expect(live.students.find((s) => s.id === guest.participantId)?.kind).toBe("guest");
    expect(live.students.find((s) => s.id === memberParticipantId)?.kind).toBe("member");

    await speak(`${activityId}:${guest.participantId}`, guest.cookie, "我認為 AI 作品可以算是藝術。");
    await speak(`${activityId}:${memberParticipantId}`, member.cookie, "我認為藝術需要人類意圖。");

    const finishRes = await call(`/api/activities/${activityId}/finish`, {
      method: "POST",
      headers: { Cookie: teacherCookie },
    });
    expect(finishRes.status).toBe(202);

    await expect
      .poll(
        async () => {
          const reportRes = await call(`/api/activities/${activityId}/report`, { headers: { Cookie: teacherCookie } });
          if (reportRes.status !== 200) return "pending";
          return ReportStatusResponseSchema.parse(await reportRes.json()).status;
        },
        { timeout: 15_000, interval: 200 },
      )
      .toMatch(/^(ready|partial)$/);

    const finalRes = await call(`/api/activities/${activityId}/report`, { headers: { Cookie: teacherCookie } });
    expect(finalRes.status).toBe(200);
    const settled = ReportStatusResponseSchema.parse(await finalRes.json());
    expect(settled.status === "ready" || settled.status === "partial").toBe(true);
    if ((settled.status === "ready" || settled.status === "partial") && settled.report.role === "teacher") {
      expect(settled.report.students.find((s) => s.participantId === guest.participantId)?.participantKind).toBe(
        "guest",
      );
      expect(settled.report.students.find((s) => s.participantId === memberParticipantId)?.participantKind).toBe(
        "member",
      );
    } else {
      throw new Error("Expected settled teacher report");
    }
  }, 20_000);
});
