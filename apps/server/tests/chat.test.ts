import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { evictDurableObject, runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import { ROOT_SESSION } from "agents/harness/pi";
import { BACKGROUND_CONTEXT } from "@earendil-works/chord/context";
import {
  fauxAssistantMessage,
  fauxProvider,
  fauxToolCall,
  getCurrentSystemPrompt,
  getCurrentTools,
  type Message,
  type TranscriptContext,
} from "@earendil-works/pi-ai";
import { registerTestProvider } from "@socrates/gateway/endpoint/adapter";
import { readTranscript } from "@socrates/dialogue/chat";
import { ROOT_CONVERSATION_ID, type ConversationId } from "@earendil-works/pi-durable";
import { conversationIdOf } from "@socrates/dialogue/ws/protocol";
import { LANGUAGES, SOCRATES_WS_PROTOCOL, WS_PROTOCOL_MISMATCH_CLOSE } from "@socrates/contract";

import { beforeAll, describe, expect, it, vi } from "vitest";
import { inject } from "vitest";

vi.setConfig({ testTimeout: 15_000 });
import { seedFixture } from "../src/seed";
import { encryptKey } from "@socrates/gateway/secret-box";

import { all, batch, one, run } from "@socrates/lib/d1";
import type { Chat } from "@socrates/dialogue/chat";
import { fauxSocraticReply } from "@socrates/dialogue/dialogue-core";
import { MODE_SKILLS, modeSwitchHint } from "@socrates/dialogue/extensions/socrates-mode";
import {
  SOCRATES_PROMPTS,
  socratesExtension,
  withReplyLanguageOnLastStudentMessage,
} from "@socrates/dialogue/extensions/socrates";
import {
  openingQuestionBlock,
  REPLY_LANGUAGE_LINES,
  topicBlock,
  type Topic,
} from "@socrates/dialogue/prompts/assemble";
import { BTW_THINKING_LEVEL, SOCRATES_THINKING_LEVEL } from "@socrates/dialogue/profiles";
import {
  routeAgentRequest,
  assistantText,
  call,
  classroomWithActivity,
  cookieOf,
  createClassroom,
  errorFrameOf,
  field,
  frames,
  joinGuest,
  latestView,
  must,
  participantIdOf,
  promptInputOf,
  registerStudent,
  resultFrameOf,
  speak,
  startActivity,
  str,
  workerFetch,
} from "./helpers";

let teacherCookie: string;
let classroomCode: string;
let activityId: string;

async function joinStudent(name: string): Promise<{ cookie: string; participantId: string }> {
  const guest = await joinGuest(classroomCode, name);
  return { cookie: guest.cookie, participantId: guest.participantId };
}

async function connect(thread: string, cookie?: string, lang?: string, guidance?: string): Promise<WebSocket> {
  const search = new URLSearchParams();
  if (lang) search.set("lang", lang);
  if (guidance) search.set("guidance", guidance);
  const response = await routeAgentRequest(
    new Request(`https://example.com/agents/chat/${thread}?${search}`, {
      headers: {
        Upgrade: "websocket",
        "Sec-WebSocket-Protocol": SOCRATES_WS_PROTOCOL,
        ...(cookie ? { Cookie: cookie } : {}),
      },
    }),
    env,
  );
  expect(response?.status).toBe(101);
  const socket = must(response?.webSocket, "chat websocket");
  socket.accept();
  return socket;
}

async function saveGuidance(cookie: string, dialogueGuidance: string) {
  const response = await call("/api/me/preferences", {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ dialogueGuidance }),
  });
  expect(response.status).toBe(200);
}

const migrations = inject("d1Migrations");

async function activityTopic(): Promise<Topic> {
  const topic = await one<Topic>(
    env.DB,
    "SELECT t.title, t.statement FROM activities a JOIN topics t ON t.id = a.topic_id WHERE a.id = $id",
    { id: activityId },
  );
  return must(topic, "activity topic");
}

async function sessionContext(thread: string, session: string): Promise<string> {
  const stub = env.Chat.get(env.Chat.idFromName(thread));
  return runInDurableObject(stub, async (instance) =>
    JSON.stringify(await instance.harness.session(session).messages()),
  );
}

async function activityWithTranslatableTopic(name: string) {
  const classroom = await createClassroom(teacherCookie, name);
  const response = await call(`/api/classrooms/${classroom.classroomId}/topics`, {
    method: "POST",
    headers: { "Accept-Language": "zh", "Content-Type": "application/json", Cookie: teacherCookie },
    body: JSON.stringify({ title: "車站的選擇", statement: "應該取消列車嗎？", prompts: ["為什麼？"] }),
  });
  expect(response.status).toBe(201);
  const topicId = str(await response.json(), "id");
  const activity = await startActivity(teacherCookie, classroom.classroomId, topicId);
  return { ...activity, topicId };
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
  const created = await classroomWithActivity(teacherCookie, "WS 班");
  classroomCode = created.code;
  activityId = created.activityId;
});

describe("chat core (real DO + real WebSocket + faux model)", () => {
  it("Socrates' prompt is the one written in the student's language", async () => {
    for (const lang of LANGUAGES.map(({ lang }) => lang)) {
      const extension = socratesExtension(() => lang);
      const section = must(extension.sections?.[0], "socrates section");
      expect(section.key).toBe("preamble");
      const prompt: unknown = await section.render(promptInputOf(), BACKGROUND_CONTEXT);
      expect(prompt).toBe(SOCRATES_PROMPTS[lang]);
    }
    expect(new Set(Object.values(SOCRATES_PROMPTS)).size).toBe(LANGUAGES.length);
  });

  it("the topic section renders the activity's topic block, and nothing without a topic", async () => {
    const topic = { title: "代理孕母", statement: "契約應該被遵守嗎？" };
    const withTopic = must(
      socratesExtension(
        () => "zh",
        async () => topic,
      ).sections?.[1],
      "socrates topic section",
    );
    expect(withTopic.key).toBe("topic");
    expect(await withTopic.render(promptInputOf(), BACKGROUND_CONTEXT)).toBe(topicBlock(topic.title, topic.statement));
    const withOpening = must(
      socratesExtension(
        () => "zh",
        async () => ({ ...topic, openingPrompt: "你會拉桿嗎？" }),
      ).sections?.[1],
      "socrates topic section with opening question",
    );
    expect(await withOpening.render(promptInputOf(), BACKGROUND_CONTEXT)).toBe(
      `${topicBlock(topic.title, topic.statement)}\n\n${openingQuestionBlock("你會拉桿嗎？")}`,
    );
    const without = must(socratesExtension(() => "zh").sections?.[1], "socrates topic section without topic");
    expect(await without.render(promptInputOf(), BACKGROUND_CONTEXT)).toBeUndefined();
  });

  it("Socrates' run context carries the activity's topic (#162)", async () => {
    const student = await registerStudent(classroomCode, "辯題生");
    await saveGuidance(student.cookie, "absolutist");
    const thread = `${activityId}:${await participantIdOf(activityId, student.cookie)}`;
    const socket = await connect(thread, student.cookie, "zh");
    const rx = frames(socket);
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
    socket.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "view"));
    socket.send(JSON.stringify({ id: "s1", method: "submit", params: { input: "我同意" } }));
    await rx.until((f) => latestView(f)?.entries.some((entry) => entry.kind === "pi.assistant") === true);
    socket.close();

    const topic = await activityTopic();
    expect(await sessionContext(thread, ROOT_SESSION)).toContain("先用白話說明這裡沒有標準答案");
    expect(await sessionContext(thread, ROOT_SESSION)).toContain(
      JSON.stringify(topicBlock(topic.title, topic.statement)).slice(1, -1),
    );
  });

  it("the opening question displayed before the first reply reaches Socrates' context (#805)", async () => {
    const classroom = await createClassroom(teacherCookie, "開場題班");
    const created = await call(`/api/classrooms/${classroom.classroomId}/topics`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: teacherCookie },
      body: JSON.stringify({
        title: "開場題目",
        statement: "一輛失控電車即將撞上五個人。",
        prompts: ["你的直覺是拉還是不拉？", "如果車上的人是你認識的呢？"],
      }),
    });
    expect(created.status).toBe(201);
    const topicId = str(await created.json(), "id");
    const started = await startActivity(teacherCookie, classroom.classroomId, topicId, "live");
    const guest = await joinGuest(started.code, "開場學生");
    const thread = `${started.activityId}:${guest.participantId}`;
    const stub = env.Chat.get(env.Chat.idFromName(thread));
    const socket = await connect(thread, guest.cookie);
    const rx = frames(socket);
    try {
      await rx.until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
      socket.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
      await rx.until((f) => f.some((m) => m.type === "event" && m.event === "view"));
      socket.send(
        JSON.stringify({
          id: "s1",
          method: "submit",
          params: { input: "我會拉桿，因為五條命多於一條。", openingPromptIndex: 1 },
        }),
      );
      await rx.until((f) => latestView(f)?.entries.some((entry) => entry.kind === "pi.assistant") === true);
    } finally {
      socket.close();
    }

    expect(await runInDurableObject(stub, (_instance, state) => state.storage.get<number>("openingPromptIndex"))).toBe(
      1,
    );
    const context = await sessionContext(thread, ROOT_SESSION);
    expect(context).toContain("如果車上的人是你認識的呢？");
    expect(context).not.toContain("你的直覺是拉還是不拉？");
  });

  it("a resumed thread without a stored opening prompt ignores openingPromptIndex (#805)", async () => {
    const classroom = await createClassroom(teacherCookie, "續談開場班");
    const created = await call(`/api/classrooms/${classroom.classroomId}/topics`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: teacherCookie },
      body: JSON.stringify({
        title: "續談題目",
        statement: "先前的對話已經開始了。",
        prompts: ["不應注入的舊題目", "另一個舊題目"],
      }),
    });
    expect(created.status).toBe(201);
    const topicId = str(await created.json(), "id");
    const started = await startActivity(teacherCookie, classroom.classroomId, topicId, "live");
    const guest = await joinGuest(started.code, "續談學生");
    const thread = `${started.activityId}:${guest.participantId}`;
    const stub = env.Chat.get(env.Chat.idFromName(thread));
    const socket = await connect(thread, guest.cookie);
    const rx = frames(socket);
    const submit = async (id: string, params: Record<string, unknown>, answers: number) => {
      socket.send(JSON.stringify({ id, method: "submit", params }));
      await rx.until((f) => f.some((m) => m.type === "response" && m.ok && m.id === id));
      await rx.until(
        (f) => (latestView(f)?.entries.filter((entry) => entry.kind === "pi.assistant").length ?? 0) >= answers,
      );
    };
    try {
      await rx.until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
      socket.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
      await rx.until((f) => f.some((m) => m.type === "event" && m.event === "view"));
      await submit("s1", { input: "第一句" }, 1);
      expect(
        await runInDurableObject(stub, (_instance, state) => state.storage.get<number>("openingPromptIndex")),
      ).toBeUndefined();
      await submit("s2", { input: "第二句", openingPromptIndex: 0 }, 2);
    } finally {
      socket.close();
    }
    expect(
      await runInDurableObject(stub, (_instance, state) => state.storage.get<number>("openingPromptIndex")),
    ).toBeUndefined();
    const context = await sessionContext(thread, ROOT_SESSION);
    expect(context).not.toContain("不應注入的舊題目");
    expect(context).not.toContain("The student was shown this opening question on screen before their first reply");
  });

  it("an out-of-range openingPromptIndex is never persisted in DO storage (#805)", async () => {
    const classroom = await createClassroom(teacherCookie, "越界開場班");
    const created = await call(`/api/classrooms/${classroom.classroomId}/topics`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: teacherCookie },
      body: JSON.stringify({
        title: "越界題目",
        statement: "只有一個開場提示。",
        prompts: ["唯一可用的開場提示"],
      }),
    });
    expect(created.status).toBe(201);
    const topicId = str(await created.json(), "id");
    const started = await startActivity(teacherCookie, classroom.classroomId, topicId, "live");
    const guest = await joinGuest(started.code, "越界學生");
    const thread = `${started.activityId}:${guest.participantId}`;
    const stub = env.Chat.get(env.Chat.idFromName(thread));
    const socket = await connect(thread, guest.cookie);
    const rx = frames(socket);
    try {
      await rx.until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
      socket.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
      await rx.until((f) => f.some((m) => m.type === "event" && m.event === "view"));
      socket.send(
        JSON.stringify({
          id: "s1",
          method: "submit",
          params: { input: "我會拉桿。", openingPromptIndex: 3 },
        }),
      );
      await rx.until((f) => latestView(f)?.entries.some((entry) => entry.kind === "pi.assistant") === true);
    } finally {
      socket.close();
    }
    expect(
      await runInDurableObject(stub, (_instance, state) => state.storage.get<number>("openingPromptIndex")),
    ).toBeUndefined();
    const context = await sessionContext(thread, ROOT_SESSION);
    expect(context).not.toContain("唯一可用的開場提示");
  });

  it("joining students see the requested topic translation on the preview and activity page", async () => {
    const activity = await activityWithTranslatableTopic("進場譯文班");
    const guest = await joinGuest(activity.code, "西文進場生");
    const invite = await call(`/api/activities/${activity.activityId}/invites`, {
      method: "POST",
      headers: { Cookie: teacherCookie },
    });
    expect(invite.status).toBe(200);
    const classroomInvite = await call(`/api/classrooms/${activity.classroomId}/invites`, {
      method: "POST",
      headers: { Cookie: teacherCookie, "Content-Type": "application/json" },
      body: JSON.stringify({ scope: "activity_guest", activityId: activity.activityId }),
    });
    expect(classroomInvite.status).toBe(201);
    const headers = { "Accept-Language": "es", Cookie: guest.cookie };
    const paths = [
      `/api/join/${activity.code}`,
      `/api/activities/${activity.activityId}`,
      `/api/invites/${str(await invite.json(), "token")}`,
      `/api/classroom-invites/${str(await classroomInvite.json(), "token")}`,
    ];
    for (const path of paths) {
      const response = await call(path, { headers });
      expect(response.status).toBe(200);
      const body: unknown = await response.json();
      const activities = field(body, "activities");
      const topic = path.startsWith("/api/join/")
        ? Array.isArray(activities)
          ? field(activities[0], "topic")
          : undefined
        : field(body, "topic");
      expect(topic, path).toMatchObject({ title: "車站的選擇" });
    }

    await run(
      env.DB,
      `INSERT INTO topic_translations (topic_id, lang, title, statement, prompts)
       VALUES ($id, 'es', 'La decisión en la estación', '¿Deberíamos cancelar el tren?', '["¿Por qué?"]')`,
      { id: activity.topicId },
    );

    for (const path of paths) {
      const response = await call(path, { headers });
      expect(response.status).toBe(200);
      const body: unknown = await response.json();
      const activities = field(body, "activities");
      const topic = path.startsWith("/api/join/")
        ? Array.isArray(activities)
          ? field(activities[0], "topic")
          : undefined
        : field(body, "topic");
      expect(topic, path).toMatchObject({
        title: "La decisión en la estación",
        statement: "¿Deberíamos cancelar el tren?",
        prompts: ["¿Por qué?"],
      });
    }
  });

  it("the next Socrates turn reads a recently completed translation in the same dialogue", async () => {
    const activity = await activityWithTranslatableTopic("對話譯文班");
    const guest = await joinGuest(activity.code, "英文題目生");
    const thread = `${activity.activityId}:${guest.participantId}`;
    const socket = await connect(thread, guest.cookie, "en");
    const rx = frames(socket);
    const submit = async (id: string, input: string, answers: number) => {
      socket.send(JSON.stringify({ id, method: "submit", params: { input } }));
      await rx.until((f) => f.some((m) => m.type === "response" && m.ok && m.id === id));
      await rx.until(
        (f) => (latestView(f)?.entries.filter((entry) => entry.kind === "pi.assistant").length ?? 0) >= answers,
      );
    };
    try {
      await rx.until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
      socket.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
      await rx.until((f) => f.some((m) => m.type === "event" && m.event === "view"));
      await submit("original", "I am unsure.", 1);
      expect(await sessionContext(thread, ROOT_SESSION)).toContain("車站的選擇");

      await run(
        env.DB,
        `INSERT INTO topic_translations (topic_id, lang, title, statement, prompts)
         VALUES ($id, 'en', 'The decision at the station', 'Should we cancel the train?', '["Why?"]')`,
        { id: activity.topicId },
      );

      await submit("translated", "I think we should.", 2);
      expect(await sessionContext(thread, ROOT_SESSION)).toContain(
        "## Topic: The decision at the station\\nShould we cancel the train?",
      );
    } finally {
      socket.close();
    }
  });

  it("leaves guidance unset for an existing classroom dialogue after a member chooses a preference", async () => {
    const { cookie } = await registerStudent(classroomCode, "既有對話");
    const participantId = await participantIdOf(activityId, cookie);
    const thread = `${activityId}:${participantId}`;
    await speak(thread, cookie, "我認為公平很重要。");
    await saveGuidance(cookie, "evaluativist");
    const socket = await connect(thread, cookie, "en", "absolutist");
    try {
      await frames(socket).until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
      const stub = env.Chat.getByName(thread);
      expect(
        await runInDurableObject(stub, (_instance, state) => state.storage.get("dialogueGuidance")),
      ).toBeUndefined();
      expect(
        await one(env.DB, "SELECT dialogue_guidance FROM activity_participants WHERE id = $id", { id: participantId }),
      ).toEqual({ dialogue_guidance: null });
    } finally {
      socket.close();
    }
  });

  it("pins the student's first valid guidance in the dialogue and teacher report regardless of later preferences", async () => {
    const { cookie } = await registerStudent(classroomCode, "引導量");
    const participantId = await participantIdOf(activityId, cookie);
    const thread = `${activityId}:${participantId}`;
    const stub = env.Chat.get(env.Chat.idFromName(thread));
    const visit = async (viewer: string) => {
      const socket = await connect(thread, viewer, "en", "evaluativist");
      await frames(socket).until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
      socket.close();
    };
    const readChoice = () =>
      runInDurableObject<Chat, unknown>(stub, async (_instance, state) => state.storage.get("dialogueGuidance"));
    await visit(teacherCookie);
    await visit(cookie);
    expect(await readChoice()).toBeUndefined();
    await saveGuidance(cookie, "absolutist");
    await visit(cookie);
    await saveGuidance(cookie, "multiplist");
    await visit(cookie);
    expect(await readChoice()).toBe("absolutist");
    expect(
      await one(env.DB, "SELECT dialogue_guidance FROM activity_participants WHERE id = $id", {
        id: participantId,
      }),
    ).toEqual({ dialogue_guidance: "absolutist" });
  });

  it("a student connected with ?lang=en is answered through the English prompt", async () => {
    const student = await joinStudent("英文生");
    const socket = await connect(`${activityId}:${student.participantId}`, student.cookie, "en");
    const rx = frames(socket);
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
    socket.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "view"));
    socket.send(JSON.stringify({ id: "s1", method: "submit", params: { input: "Is it fair?" } }));
    await rx.until((f) => {
      const view = latestView(f);
      return view !== undefined && assistantText(view).includes("You said");
    });
    socket.close();
  });

  it("hydrates the switched posture and keeps all tools available without persisting instructions (#951, #961)", async () => {
    const student = await joinStudent("姿態生");
    const thread = `${activityId}:${student.participantId}`;
    const stub = env.Chat.get(env.Chat.idFromName(thread));
    const requests: Message[][] = [];
    await runInDurableObject(stub, (instance) => {
      must(instance.core.endpoint.faux, "faux model").setResponses([
        fauxAssistantMessage(fauxToolCall("set_mode", { mode: "probing" }), { stopReason: "toolUse" }),
        ({ messages }) => {
          requests.push(messages);
          return fauxAssistantMessage("What makes it fair?");
        },
      ]);
    });
    const socket = await connect(thread, student.cookie, "en");
    try {
      const rx = frames(socket);
      await rx.until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
      socket.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
      await rx.until((f) => f.some((m) => m.type === "event" && m.event === "view"));
      socket.send(JSON.stringify({ id: "s1", method: "submit", params: { input: "I support it." } }));
      await rx.until((f) => {
        const view = latestView(f);
        return view !== undefined && assistantText(view).includes("What makes it fair?");
      });
      const captured = requests[0] ?? [];
      expect(getCurrentTools(captured).map((entry) => entry.name)).toEqual(
        expect.arrayContaining(["set_mode", "propose_conclusion", "report_violation"]),
      );
      const prompt = getCurrentSystemPrompt(captured);
      expect(prompt).toContain(modeSwitchHint("probing", "en"));
      expect(prompt).not.toContain(MODE_SKILLS.probing.en);
      const tool = captured.find((message) => message.role === "toolResult" && message.toolName === "set_mode");
      expect(tool).toMatchObject({ isError: false, content: [{ text: MODE_SKILLS.probing.en }] });
      const transcript = await sessionContext(thread, ROOT_SESSION);
      expect(transcript).toContain("set_mode");
      expect(transcript).not.toContain("# Mode: probing");
    } finally {
      socket.close();
    }
  });

  it("the reply language rides on the request's last student message only, never the transcript (#429)", async () => {
    const student = await joinStudent("錨定生");
    const thread = `${activityId}:${student.participantId}`;
    const stub = env.Chat.get(env.Chat.idFromName(thread));
    const requested: string[] = [];
    const capture = (context: TranscriptContext) => {
      const last = context.messages.filter((message) => message.role === "user").at(-1);
      requested.push(typeof last?.content === "string" ? last.content : JSON.stringify(last?.content));
      return fauxSocraticReply(undefined, context);
    };
    const replyVia = async (lang: string, input: string, answers: number) => {
      await runInDurableObject<Chat, void>(stub, (instance) => {
        must(instance.core.endpoint.faux, "faux model").setResponses([capture]);
      });
      const socket = await connect(thread, student.cookie, lang);
      const rx = frames(socket);
      await rx.until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
      socket.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
      await rx.until((f) => f.some((m) => m.type === "event" && m.event === "view"));
      for (let attempt = 0; ; attempt++) {
        const id = `${input}-${attempt}`;
        socket.send(JSON.stringify({ id, method: "submit", params: { input } }));
        await rx.until((f) => f.some((m) => Reflect.get(m, "id") === id));
        if (rx.list.find((m) => Reflect.get(m, "id") === id)?.type === "response") break;
        expect(attempt).toBeLessThan(50);
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      await rx.until(
        (f) => (latestView(f)?.entries.filter((entry) => entry.kind === "pi.assistant").length ?? 0) >= answers,
      );
      socket.close();
      return must(requested.splice(0).at(-1), "captured request");
    };

    expect(await replyVia("zh-TW", "我同意", 1)).toBe(`我同意\n\n${REPLY_LANGUAGE_LINES.zh}`);
    expect(await replyVia("en", "Is it fair?", 2)).toBe(`Is it fair?\n\n${REPLY_LANGUAGE_LINES.en}`);

    const context = await sessionContext(thread, ROOT_SESSION);
    for (const line of Object.values(REPLY_LANGUAGE_LINES)) expect(context).not.toContain(line);
  });

  it("the reply language line is appended to the last student message alone", () => {
    const messages: Message[] = [
      { role: "user", content: "第一句", timestamp: 1 },
      fauxAssistantMessage("為什麼？"),
      { role: "user", content: [{ type: "text", text: "第二句" }], timestamp: 2 },
    ];
    const anchored = withReplyLanguageOnLastStudentMessage(messages, "es");
    expect(anchored[0]).toBe(messages[0]);
    expect(anchored[1]).toBe(messages[1]);
    expect(anchored[2]).toEqual({
      role: "user",
      content: [
        { type: "text", text: "第二句" },
        { type: "text", text: REPLY_LANGUAGE_LINES.es },
      ],
      timestamp: 2,
    });
    expect(withReplyLanguageOnLastStudentMessage([], "zh")).toEqual([]);
  });

  it.each(["ja", "ja-JP"])("remembers Japanese for ?lang=%s across invalid reconnects", async (locale) => {
    const student = await joinStudent(`日本語-${locale}`);
    const thread = `${activityId}:${student.participantId}`;
    const stub = env.Chat.get(env.Chat.idFromName(thread));

    for (const lang of [locale, "it", "english", undefined]) {
      const socket = await connect(thread, student.cookie, lang);
      try {
        await frames(socket).until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
        const saved = await runInDurableObject(stub, (_instance, state) => state.storage.get<string>("studentLang"));
        expect(saved, `lang=${lang}`).toBe("ja");
      } finally {
        socket.close();
      }
    }
  });

  it("the student's connection sets the language; a watching teacher's does not", async () => {
    const student = await joinStudent("語言生");
    const thread = `${activityId}:${student.participantId}`;
    const stub = env.Chat.get(env.Chat.idFromName(thread));
    const langNow = () =>
      runInDurableObject<Chat, unknown>(stub, async (_instance, state) => state.storage.get<string>("studentLang"));

    const own = await connect(thread, student.cookie, "en");
    await frames(own).until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
    expect(await langNow()).toBe("en");

    const teacher = await connect(thread, teacherCookie, "es");
    await frames(teacher).until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
    expect(await langNow()).toBe("en");

    const unsupported = await connect(thread, student.cookie, "it");
    await frames(unsupported).until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
    expect(await langNow()).toBe("en");
    unsupported.close();

    own.close();
    teacher.close();
  });

  it("WS upgrade → hello → watch → submit → answer lands in transcript", async () => {
    const student = await joinStudent("小明");
    const thread = `${activityId}:${student.participantId}`;
    const socket = await connect(thread, student.cookie);
    const rx = frames(socket);
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
    socket.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "view"));

    socket.send(JSON.stringify({ id: "s1", method: "submit", params: { input: "正義是什麼？" } }));
    await rx.until((f) => f.some((m) => m.type === "response" && m.ok && m.id === "s1"));
    await rx.until((f) => {
      const view = latestView(f);
      return view !== undefined && assistantText(view).includes("正義是什麼");
    });

    const view = must(latestView(rx.list), "latest view");
    const roles = view.entries.map((entry) => entry.model?.[0]?.role ?? entry.kind);
    expect(roles).toContain("user");
    expect(roles).toContain("assistant");
    expect(assistantText(view)).toContain("直覺判斷");
    socket.close();
  });

  it("routes classroom dialogue through the classroom teacher's gateway when the student has their own gateway", async () => {
    const [teacher] = await all<{ id: string }>(env.DB, "SELECT id FROM users WHERE email = 'demo@socrates.tw'");
    const student = await registerStudent(classroomCode, "額度生");
    const provider = "activity-gateway";
    if (teacher === undefined) throw new Error("fixture teacher missing");
    const enc = await encryptKey(env, "sk-test-teacher");
    const params = { teacher: teacher.id, student: student.userId, provider, enc, now: new Date().toISOString() };
    await batch(env.DB, [
      {
        sql: `INSERT INTO teacher_keys (user_id, provider_id, key_enc, last4, sort_order, updated_at)
              VALUES ($teacher, $provider, $enc, 'xxxx', 0, $now), ($student, $provider, $enc, 'xxxx', 0, $now)`,
        params,
      },
      {
        sql: `INSERT INTO teacher_key_models (user_id, provider_id, model, sort_order, updated_at)
              VALUES ($teacher, $provider, 'teacher-model', 0, $now), ($student, $provider, 'student-model', 0, $now)`,
        params,
      },
    ]);

    const thread = `${activityId}:${await participantIdOf(activityId, student.cookie)}`;
    const stub = env.Chat.get(env.Chat.idFromName(thread));
    await runInDurableObject(stub, (instance) => {
      const faux = fauxProvider({ provider, models: [{ id: "teacher-model" }, { id: "student-model" }] });
      faux.setResponses([fauxAssistantMessage("Why?")]);
      registerTestProvider(instance.core.endpoint, faux.provider);
    });
    const socket = await connect(thread, student.cookie);
    try {
      const rx = frames(socket);
      await rx.until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
      socket.send(JSON.stringify({ id: "s1", method: "submit", params: { input: "正義是什麼？" } }));
      await expect
        .poll(
          () => all(env.DB, "SELECT user_id, model FROM teacher_key_usage WHERE provider_id = $provider", { provider }),
          { timeout: 5000 },
        )
        .toEqual([{ user_id: teacher.id, model: "teacher-model" }]);
    } finally {
      socket.close();
    }
  });

  it("an admin keyed member carries the turn and its usage lands in the platform pool (#356)", async () => {
    const student = await registerStudent(classroomCode, "歸因生");
    const provider = "admin-gateway";
    const now = new Date().toISOString();
    const enc = await encryptKey(env, "sk-or-v1-adminattr");
    await batch(env.DB, [
      {
        sql: `INSERT INTO admin_keys (id, provider_id, key_enc, last4, sort_order, updated_at, monthly_quota_usd, zdr_status, zdr_verified_at)
              VALUES ('ak_attr', $provider, $enc, 'attr', 0, $now, 5, 'approved', strftime('%Y-%m-%d','now'))`,
        params: { provider, enc, now },
      },
      {
        sql: `INSERT INTO admin_key_models (admin_key_id, model, sort_order, updated_at)
              VALUES ('ak_attr', 'admin-model', 0, $now)`,
        params: { now },
      },
    ]);

    const thread = `${activityId}:${await participantIdOf(activityId, student.cookie)}`;
    const stub = env.Chat.get(env.Chat.idFromName(thread));
    await runInDurableObject(stub, (instance) => {
      const faux = fauxProvider({ provider, models: [{ id: "admin-model" }] });
      faux.setResponses([fauxAssistantMessage("Why?")]);
      registerTestProvider(instance.core.endpoint, faux.provider);
    });
    const socket = await connect(thread, student.cookie);
    try {
      const rx = frames(socket);
      await rx.until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
      socket.send(JSON.stringify({ id: "s1", method: "submit", params: { input: "正義是什麼？" } }));
      await expect
        .poll(
          () =>
            all(env.DB, "SELECT admin_key_id, model FROM admin_key_usage WHERE provider_id = $provider", { provider }),
          { timeout: 5000 },
        )
        .toEqual([{ admin_key_id: "ak_attr", model: "admin-model" }]);
      expect(
        await all(env.DB, "SELECT user_id FROM teacher_key_usage WHERE provider_id = $provider", { provider }),
      ).toEqual([]);
    } finally {
      socket.close();
    }
  });

  it("reconnect after disconnect: transcript restored persistently from pi storage", async () => {
    const student = await joinStudent("阿華");
    const thread = `${activityId}:${student.participantId}`;
    const socket = await connect(thread, student.cookie);
    const rx = frames(socket);
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
    socket.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "view"));
    socket.send(JSON.stringify({ id: "s1", method: "submit", params: { input: "第一個問題" } }));
    await rx.until((f) => {
      const view = latestView(f);
      return view !== undefined && assistantText(view).includes("第一個問題");
    });
    socket.close();

    await evictDurableObject(env.Chat.get(env.Chat.idFromName(thread)));

    const again = await connect(thread, student.cookie);
    const rx2 = frames(again);
    await rx2.until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
    again.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
    await rx2.until((f) => f.some((m) => m.type === "event" && m.event === "view"));
    const view = must(latestView(rx2.list), "latest view");
    expect(assistantText(view)).toContain("第一個問題");
    again.close();
  });

  it("hibernated socket survives eviction and is reused: first frame is not 1008 (#authorized restored on reattach)", async () => {
    const student = await joinStudent("冬眠本人");
    const thread = `${activityId}:${student.participantId}`;
    const socket = await connect(thread, student.cookie);
    const rx = frames(socket);
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
    socket.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "view"));

    await evictDurableObject(env.Chat.get(env.Chat.idFromName(thread)));

    socket.send(JSON.stringify({ id: "post-evict", method: "submit", params: { input: "驅逐後的第一句" } }));
    await rx.until((f) => f.some((m) => m.type === "response" && m.ok && m.id === "post-evict"));
    expect(socket.readyState).toBe(WebSocket.OPEN);
    socket.close();
  }, 20_000);

  it("an orphaned deadline job for a never-submitted run fires silently after eviction (#597)", async () => {
    const student = await joinStudent("孤兒任務");
    const thread = `${activityId}:${student.participantId}`;
    const stub = env.Chat.get(env.Chat.idFromName(thread));
    const socket = await connect(thread, student.cookie);
    const isFailure = (frame: ReturnType<typeof frames>["list"][number]) =>
      frame.type === "event" && frame.event === "run_failed";
    try {
      const rx = frames(socket);
      socket.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
      await rx.until((f) => f.some((m) => m.type === "event" && m.event === "view"));
      await runInDurableObject(stub, async (instance) => {
        await instance.lifecycle.jobs.push({
          fn: "dialogue-run-deadline",
          time: Date.now() + 120_000,
          payload: { session: ROOT_SESSION, operationId: crypto.randomUUID() },
        });
      });
      await evictDurableObject(stub);
      expect(await runDurableObjectAlarm(stub)).toBe(true);
      await expect
        .poll(
          () =>
            runInDurableObject(stub, (instance) =>
              instance.lifecycle.jobs.list().some((job) => job.fn === "dialogue-run-deadline"),
            ),
          { timeout: 5_000 },
        )
        .toBe(false);
      socket.send(JSON.stringify({ id: "after-alarm", method: "watch", params: {} }));
      await rx.until((f) => f.some((m) => m.type === "response" && m.ok && m.id === "after-alarm"));
      expect(rx.list.filter(isFailure)).toHaveLength(0);
      expect(latestView(rx.list)?.entries).toHaveLength(0);
    } finally {
      socket.close();
    }
  }, 20_000);

  it("does not replay the previous failure after eviction when a newer run was admitted", async () => {
    const student = await joinStudent("重啟後的新一輪");
    const thread = `${activityId}:${student.participantId}`;
    const stub = env.Chat.get(env.Chat.idFromName(thread));
    let socket: WebSocket | undefined;

    try {
      await runInDurableObject<Chat, void>(stub, async (instance, state) => {
        const chat = instance;
        await chat.lifecycle.start();
        await chat.lifecycle.disableAlarms();
        const operationId = crypto.randomUUID();
        state.storage.kv.put(`dialogue-run-failure:${ROOT_SESSION}`, {
          jobId: "previous-failure",
          expiresAt: Date.now() + 120_000,
        });
        await chat.lifecycle.jobs.push({
          fn: "dialogue-run-deadline",
          time: Date.now() + 120_000,
          payload: { session: ROOT_SESSION, operationId },
        });
        const session = chat.harness.session(ROOT_SESSION);
        const receipt = await session.submit("正義是什麼？".repeat(100), { operationId, whenBusy: "reject" });
        expect(receipt.accepted).toBe(true);
        expect(await session.busy()).toBe(true);
        await chat.harness.dispose();
      });

      await evictDurableObject(stub);
      socket = await connect(thread, student.cookie);
      const rx = frames(socket);
      socket.send(JSON.stringify({ id: "after-restart", method: "watch", params: {} }));
      await rx.until((f) => f.some((m) => m.type === "response" && m.ok && m.id === "after-restart"));
      expect(latestView(rx.list)?.entries.some((entry) => entry.kind === "pi.user")).toBe(true);
      expect(rx.list.filter((m) => m.type === "event" && m.event === "run_failed")).toHaveLength(0);

      socket.send(JSON.stringify({ id: "abort-new-run", method: "abort", params: {} }));
      await rx.until((f) => f.some((m) => m.type === "response" && m.ok && m.id === "abort-new-run"));
      await expect
        .poll(
          () =>
            runInDurableObject(stub, (instance) =>
              instance.lifecycle.jobs.list().some((job) => job.fn === "dialogue-run-deadline"),
            ),
          { timeout: 5_000 },
        )
        .toBe(false);
      socket.send(JSON.stringify({ id: "after-abort", method: "watch", params: {} }));
      await rx.until((f) => f.some((m) => m.type === "response" && m.ok && m.id === "after-abort"));
      expect(rx.list.filter((m) => m.type === "event" && m.event === "run_failed")).toHaveLength(0);
    } finally {
      socket?.close();
      await runInDurableObject(stub, (instance) => instance.harness.session(ROOT_SESSION).abort());
    }
  }, 20_000);

  it("reports a dialogue run deadline while the original run is still active", async () => {
    const student = await joinStudent("回覆逾時");
    const thread = `${activityId}:${student.participantId}`;
    const stub = env.Chat.get(env.Chat.idFromName(thread));
    const socket = await connect(thread, student.cookie);
    try {
      const rx = frames(socket);
      socket.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
      await rx.until((f) => f.some((m) => m.type === "event" && m.event === "view"));

      const deadline = await runInDurableObject<Chat, unknown>(stub, async (instance) => {
        const chat = instance;
        must(instance.core.endpoint.faux, "faux model").setResponses([
          fauxAssistantMessage("這段回應刻意很長，讓 run 在 deadline 觸發時仍在串流。".repeat(200)),
        ]);
        const session = chat.harness.session(ROOT_SESSION);
        const receipt = await session.submit("正義是什麼？".repeat(100), { whenBusy: "reject" });
        expect(receipt.accepted).toBe(true);
        expect(await session.busy()).toBe(true);
        const time = Date.now() + 1_000;
        await chat.lifecycle.jobs.push({
          fn: "dialogue-run-deadline",
          time,
          payload: { session: ROOT_SESSION, operationId: receipt.operationId },
        });
        return time;
      });

      await rx.until((f) => f.some((m) => m.type === "event" && m.event === "run_failed"));
      await rx.until((f) =>
        f.some((m) => m.type === "event" && m.event === "settled" && m.outcome.status === "unanswered"),
      );
      expect(Date.now()).toBeGreaterThanOrEqual(Number(deadline));
      expect(
        await runInDurableObject<Chat, unknown>(stub, (instance) => instance.harness.session(ROOT_SESSION).busy()),
      ).toBe(true);
    } finally {
      socket.close();
      await runInDurableObject(stub, (instance) => instance.harness.session(ROOT_SESSION).abort());
    }

    const reconnected = await connect(thread, student.cookie);
    try {
      const replayed = frames(reconnected);
      reconnected.send(JSON.stringify({ id: "replay", method: "watch", params: {} }));
      await replayed.until((f) => f.some((m) => m.type === "response" && m.ok && m.id === "replay"));
      expect(replayed.list.filter((m) => m.type === "event" && m.event === "run_failed")).toHaveLength(1);
    } finally {
      reconnected.close();
    }
  }, 20_000);

  it("a removed participant reconnects → the edge re-verifies the grant and refuses (1008), even though the old socket hibernated", async () => {
    const student = await joinStudent("被移出的學生");
    const thread = `${activityId}:${student.participantId}`;
    const socket = await connect(thread, student.cookie);
    const rx = frames(socket);
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
    socket.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "view"));

    await run(env.DB, "DELETE FROM activity_participants WHERE activity_id = $aid AND id = $pid", {
      aid: activityId,
      pid: student.participantId,
    });
    await evictDurableObject(env.Chat.get(env.Chat.idFromName(thread)));

    const again = await connect(thread, student.cookie);
    const reconnected = frames(again);
    await reconnected.until((f) => f.length > 0 || again.readyState === WebSocket.CLOSED);
    expect(reconnected.list.some((m) => m.type === "event" && m.event === "hello")).toBe(false);
    expect(again.readyState).toBe(WebSocket.CLOSED);
    again.close();
  }, 20_000);

  it("submit bounds: empty string / over 2000 chars → error frame, nothing enters the transcript", async () => {
    const student = await joinStudent("邊界本人");
    const thread = `${activityId}:${student.participantId}`;
    const socket = await connect(thread, student.cookie);
    const rx = frames(socket);
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
    socket.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "view"));
    socket.send(JSON.stringify({ id: "empty", method: "submit", params: { input: "   " } }));
    await rx.until((f) => f.some((m) => m.type === "response" && m.ok === false && m.id === "empty"));
    socket.send(JSON.stringify({ id: "huge", method: "submit", params: { input: "x".repeat(2001) } }));
    await rx.until((f) => f.some((m) => m.type === "response" && m.ok === false && m.id === "huge"));
    expect(latestView(rx.list)?.entries.some((entry) => entry.kind === "pi.user")).toBe(false);
    socket.close();
  });

  it("a second submit during a run is rejected (ConversationBusy error frame); the connection is unaffected", async () => {
    const student = await joinStudent("小美");
    const thread = `${activityId}:${student.participantId}`;
    const socket = await connect(thread, student.cookie);
    const rx = frames(socket);
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
    socket.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "view"));
    socket.send(JSON.stringify({ id: "a", method: "submit", params: { input: "問題 A" } }));
    socket.send(JSON.stringify({ id: "b", method: "submit", params: { input: "問題 B" } }));
    await rx.until((f) => f.some((m) => m.type === "response" && m.ok === false && m.id === "b"));
    const busy = rx.list.find((m) => m.type === "response" && m.ok === false && m.id === "b");
    expect(busy?.type === "response" && !busy.ok ? busy.error.code : undefined).toBe("ConversationBusy");
    await rx.until((f) => f.some((m) => m.type === "response" && m.ok && m.id === "a"));
    expect(socket.readyState).toBe(WebSocket.OPEN);
    socket.close();
  }, 20_000);

  it("abort op: replies with a result (one of the three values); connection unaffected", async () => {
    const student = await joinStudent("阿捷");
    const thread = `${activityId}:${student.participantId}`;
    const socket = await connect(thread, student.cookie);
    const rx = frames(socket);
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
    socket.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "view"));
    socket.send(JSON.stringify({ id: "q", method: "submit", params: { input: "長問題" } }));
    await rx.until((f) => f.some((m) => m.type === "response" && m.ok && m.id === "q"));
    socket.send(JSON.stringify({ id: "ab", method: "abort", params: {} }));
    await rx.until((f) => f.some((m) => m.type === "response" && m.ok && m.id === "ab"));
    const abortResult = must(resultFrameOf(rx.list, "ab", "abort"), "abort result frame");
    expect(abortResult.value).toEqual({ aborted: expect.any(Boolean) });
    expect(socket.readyState).toBe(WebSocket.OPEN);
    socket.close();
  }, 20_000);

  it("entries op: replies with paged items; limit takes effect", async () => {
    const student = await joinStudent("阿查");
    const thread = `${activityId}:${student.participantId}`;
    const socket = await connect(thread, student.cookie);
    const rx = frames(socket);
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
    socket.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "view"));
    socket.send(JSON.stringify({ id: "q", method: "submit", params: { input: "正義是什麼？" } }));
    await rx.until((f) => {
      const view = latestView(f);
      return view?.entries.some((entry) => entry.kind === "pi.assistant" && assistantText(view).length > 0) ?? false;
    });
    socket.send(JSON.stringify({ id: "e1", method: "entries", params: { query: { order: "ascending" }, limit: 100 } }));
    await rx.until((f) => f.some((m) => m.type === "response" && m.ok && m.id === "e1"));
    const pageFrame = must(resultFrameOf(rx.list, "e1", "entries"), "entries page frame");
    const pageItems: unknown = pageFrame.value.items;
    const kinds = (Array.isArray(pageItems) ? pageItems : []).map((entry) => str(entry, "kind"));
    expect(kinds).toContain("pi.user");
    expect(kinds).toContain("pi.assistant");
    socket.send(JSON.stringify({ id: "e2", method: "entries", params: { query: { order: "ascending" }, limit: 1 } }));
    await rx.until((f) => f.some((m) => m.type === "response" && m.ok && m.id === "e2"));
    const singleFrame = must(resultFrameOf(rx.list, "e2", "entries"), "entries page frame");
    const singleItems: unknown = singleFrame.value.items;
    expect((Array.isArray(singleItems) ? singleItems : []).length).toBeLessThanOrEqual(1);
    socket.close();
  }, 20_000);

  it("authorization: no cookie / non-member / another student's thread → rejected (1008, no hello)", async () => {
    const owner = await joinStudent("本人");
    const peer = await joinStudent("同學");
    const thread = `${activityId}:${owner.participantId}`;

    const noCookie = await connect(thread);
    const r1 = frames(noCookie);
    await r1.until((f) => f.length > 0 || noCookie.readyState === WebSocket.CLOSED);
    expect(r1.list.some((m) => m.type === "event" && m.event === "hello")).toBe(false);
    noCookie.close();

    const stranger = await joinStudent("路人");
    const strangerThread = `${activityId}:${stranger.participantId}`;
    const asPeer = await connect(strangerThread, peer.cookie);
    const r2 = frames(asPeer);
    await r2.until((f) => f.length > 0 || asPeer.readyState === WebSocket.CLOSED);
    expect(r2.list.some((m) => m.type === "event" && m.event === "hello")).toBe(false);
    asPeer.close();
  });

  it("transcript guard: externally agents-routed path → 404 (the DO's onRequest only accepts internal shortcuts)", async () => {
    const student = await joinStudent("逐字稿本人");
    const thread = `${activityId}:${student.participantId}`;
    const res = await routeAgentRequest(
      new Request(`https://example.com/agents/chat/${thread}/transcript`, {
        headers: { Cookie: student.cookie },
      }),
      env,
    );
    expect(res?.status).toBe(404);
  });

  it("an unauthenticated upgrade is refused: a watch sent before close gets no view or hello", async () => {
    const owner = await joinStudent("賽窗本人");
    const thread = `${activityId}:${owner.participantId}`;
    const socket = await connect(thread);
    const rx = frames(socket);
    socket.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
    await rx.until((f) => f.length > 0 || socket.readyState === WebSocket.CLOSED);
    expect(rx.list.some((m) => m.type === "event" && m.event === "view")).toBe(false);
    expect(rx.list.some((m) => m.type === "event" && m.event === "hello")).toBe(false);
    socket.close();
  });

  it("disabled account: the push closes the open socket and reconnects are rejected", async () => {
    const account = await registerStudent(classroomCode, "停用本人");
    const participantId = await participantIdOf(activityId, account.cookie);
    const thread = `${activityId}:${participantId}`;
    const socket = await connect(thread, account.cookie);
    const rx = frames(socket);
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "hello"));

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

    socket.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
    await rx.until(() => socket.readyState === WebSocket.CLOSED);
    expect(rx.list.some((m) => m.type === "event" && m.event === "view")).toBe(false);

    const again = await connect(thread, account.cookie);
    const reconnected = frames(again);
    await reconnected.until((f) => f.length > 0 || again.readyState === WebSocket.CLOSED);
    expect(reconnected.list.some((m) => m.type === "event" && m.event === "hello")).toBe(false);
    again.close();
  });

  it("authorization: a teacher may observe a student thread (hello arrives)", async () => {
    const student = await joinStudent("被觀察");
    const thread = `${activityId}:${student.participantId}`;
    const socket = await connect(thread, teacherCookie);
    const rx = frames(socket);
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
    socket.close();
  });
});

describe("teacher thread access: observe and abort yes, submit no (SubmitForbidden)", () => {
  it("teacher submit on a student thread is rejected with code SubmitForbidden; abort still allowed", async () => {
    const student = await joinStudent("代打對象");
    const thread = `${activityId}:${student.participantId}`;
    const socket = await connect(thread, teacherCookie);
    const rx = frames(socket);
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
    socket.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "view"));
    socket.send(JSON.stringify({ id: "t1", method: "submit", params: { input: "老師代打" } }));
    await rx.until((f) => f.some((m) => m.type === "response" && m.ok === false && m.id === "t1"));
    const forbidden = rx.list.find((m) => m.type === "response" && m.ok === false && m.id === "t1");
    expect(forbidden?.type === "response" && !forbidden.ok ? forbidden.error.code : undefined).toBe("SubmitForbidden");
    expect(latestView(rx.list)?.entries.some((entry) => entry.kind === "pi.user")).toBe(false);
    socket.send(JSON.stringify({ id: "t2", method: "abort", params: {} }));
    await rx.until((f) => f.some((m) => m.type === "response" && m.ok && m.id === "t2"));
    expect(socket.readyState).toBe(WebSocket.OPEN);
    socket.close();
  }, 20_000);
});

describe("btw side session (#121): a fork of the root that never writes back", () => {
  function userTexts(view: ReturnType<typeof latestView>): string[] {
    return (view?.entries ?? [])
      .filter((entry) => entry.kind === "pi.user")
      .flatMap((entry) => entry.model ?? [])
      .map((message) =>
        typeof message.content === "string"
          ? message.content
          : message.content.map((part) => (part.type === "text" ? part.text : "")).join(""),
      );
  }

  async function rootUserTexts(thread: string): Promise<string[]> {
    const chat = env.Chat.get(env.Chat.idFromName(thread));
    const entries = await runInDurableObject(chat, async (instance) => {
      const pi = await instance.harness.pi();
      const root = await pi.conversation(ROOT_CONVERSATION_ID, BACKGROUND_CONTEXT);
      const page = await root?.entries({ order: "ascending" }, 1000, undefined, BACKGROUND_CONTEXT);
      return [...(page?.items ?? [])];
    });
    return readTranscript(entries)
      .messages.filter((message) => message.role === "user")
      .map((m) => m.text);
  }

  async function opened(thread: string, cookie: string) {
    const socket = await connect(thread, cookie);
    const rx = frames(socket);
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
    return { socket, rx };
  }

  it("student opens a btw session: it sees the root history, its exchange stays out of the root", async () => {
    const student = await joinStudent("副視窗本人");
    const thread = `${activityId}:${student.participantId}`;
    const main = await opened(thread, student.cookie);
    main.socket.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
    await main.rx.until((f) => f.some((m) => m.type === "event" && m.event === "view"));
    main.socket.send(JSON.stringify({ id: "m1", method: "submit", params: { input: "主對話第一句" } }));
    await main.rx.until((f) => {
      const view = latestView(f);
      return view !== undefined && assistantText(view).includes("主對話第一句");
    });

    const side = await opened(thread, student.cookie);
    side.socket.send(JSON.stringify({ id: "b1", method: "btw", params: {} }));
    await side.rx.until((f) => f.some((m) => m.type === "response" && m.ok && m.id === "b1"));
    const openedFrame = must(resultFrameOf(side.rx.list, "b1", "btw"), "btw open result frame");
    const session = str(openedFrame.value, "session");
    expect(session).not.toBe("1");
    expect(userTexts(latestView(side.rx.list))).toContain("主對話第一句");

    const stub = env.Chat.get(env.Chat.idFromName(thread));
    const levels = await runInDurableObject(stub, async (instance) => {
      const pi = await instance.harness.pi();
      const levelOf = async (id: ConversationId) =>
        (await (await pi.conversation(id, BACKGROUND_CONTEXT))?.agent(BACKGROUND_CONTEXT))?.thinkingLevel;
      return { root: await levelOf(ROOT_CONVERSATION_ID), btw: await levelOf(conversationIdOf(session)) };
    });
    expect(levels).toEqual({ root: SOCRATES_THINKING_LEVEL, btw: BTW_THINKING_LEVEL });

    side.socket.send(JSON.stringify({ id: "b2", method: "submit", params: { input: "電車難題是什麼" } }));
    await side.rx.until((f) => f.some((m) => m.type === "response" && m.ok && m.id === "b2"));
    await side.rx.until((f) => {
      const view = latestView(f);
      return view !== undefined && view.entries.filter((entry) => entry.kind === "pi.assistant").length >= 2;
    });
    expect(userTexts(latestView(side.rx.list))).toContain("電車難題是什麼");
    const topic = await activityTopic();
    expect(await sessionContext(thread, session)).toContain(
      JSON.stringify(topicBlock(topic.title, topic.statement)).slice(1, -1),
    );

    expect(userTexts(latestView(main.rx.list))).not.toContain("電車難題是什麼");
    expect(await rootUserTexts(thread)).toEqual(["主對話第一句"]);

    main.socket.close();
    side.socket.close();
  }, 20_000);

  it("a btw side-session round on a keyed member is accounted like the root's (#356)", async () => {
    const student = await registerStudent(classroomCode, "副視窗記帳生");
    const provider = "btw-gateway";
    const now = new Date().toISOString();
    const enc = await encryptKey(env, "sk-or-v1-btwkey");
    await batch(env.DB, [
      {
        sql: `INSERT INTO admin_keys (id, provider_id, key_enc, last4, sort_order, updated_at, monthly_quota_usd, zdr_status, zdr_verified_at)
              VALUES ('ak_btw', $provider, $enc, 'btwa', 0, $now, 5, 'approved', strftime('%Y-%m-%d','now'))`,
        params: { provider, enc, now },
      },
      {
        sql: `INSERT INTO admin_key_models (admin_key_id, model, sort_order, updated_at)
              VALUES ('ak_btw', 'admin-model', 0, $now)`,
        params: { now },
      },
    ]);

    const thread = `${activityId}:${await participantIdOf(activityId, student.cookie)}`;
    const stub = env.Chat.get(env.Chat.idFromName(thread));
    await runInDurableObject(stub, (instance) => {
      const faux = fauxProvider({ provider, models: [{ id: "admin-model" }] });
      faux.setResponses([fauxAssistantMessage("Why?"), fauxAssistantMessage("And?")]);
      registerTestProvider(instance.core.endpoint, faux.provider);
    });

    const main = await opened(thread, student.cookie);
    main.socket.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
    await main.rx.until((f) => f.some((m) => m.type === "event" && m.event === "view"));
    main.socket.send(JSON.stringify({ id: "m1", method: "submit", params: { input: "主對話先開場" } }));
    await main.rx.until((f) => f.some((m) => m.type === "response" && m.ok && m.id === "m1"));

    const side = await opened(thread, student.cookie);
    side.socket.send(JSON.stringify({ id: "b1", method: "btw", params: {} }));
    await side.rx.until((f) => f.some((m) => m.type === "response" && m.ok && m.id === "b1"));
    side.socket.send(JSON.stringify({ id: "b2", method: "submit", params: { input: "副視窗提問" } }));
    await side.rx.until((f) => f.some((m) => m.type === "response" && m.ok && m.id === "b2"));

    await expect
      .poll(
        () =>
          all(env.DB, "SELECT admin_key_id, model FROM admin_key_usage WHERE provider_id = $provider", { provider }),
        { timeout: 5000 },
      )
      .toEqual([
        { admin_key_id: "ak_btw", model: "admin-model" },
        { admin_key_id: "ak_btw", model: "admin-model" },
      ]);
    expect(
      await all(env.DB, "SELECT user_id FROM teacher_key_usage WHERE provider_id = $provider", { provider }),
    ).toEqual([]);
    main.socket.close();
    side.socket.close();
  }, 20_000);

  it("a bound side session that no longer exists rejects messages as UnknownSession instead of forwarding (#595)", async () => {
    const student = await joinStudent("消失的副視窗");
    const thread = `${activityId}:${student.participantId}`;
    const main = await opened(thread, student.cookie);
    main.socket.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
    await main.rx.until((f) => f.some((m) => m.type === "event" && m.event === "view"));
    main.socket.send(JSON.stringify({ id: "m1", method: "submit", params: { input: "主對話第一句" } }));
    await main.rx.until((f) => f.some((m) => m.type === "response" && m.ok && m.id === "m1"));

    const side = await opened(thread, student.cookie);
    side.socket.send(JSON.stringify({ id: "b1", method: "btw", params: {} }));
    await side.rx.until((f) => f.some((m) => m.type === "response" && m.ok && m.id === "b1"));
    const bound = str(must(resultFrameOf(side.rx.list, "b1", "btw"), "btw result frame").value, "session");

    const stub = env.Chat.get(env.Chat.idFromName(thread));
    await runInDurableObject(stub, (instance) => {
      for (const connection of instance.webSockets.getConnections()) {
        const state: Record<string, unknown> =
          typeof connection.state === "object" && connection.state !== null ? { ...connection.state } : {};
        if (state.session === bound) {
          connection.setState({ ...state, session: "999" });
        }
      }
    });
    await evictDurableObject(stub);

    side.socket.send(JSON.stringify({ id: "s2", method: "submit", params: { input: "不存在的副視窗" } }));
    await side.rx.until((f) => f.some((m) => m.type === "response" && m.ok === false && m.id === "s2"));
    const unknownSession = side.rx.list.find((m) => m.type === "response" && m.ok === false && m.id === "s2");
    expect(unknownSession?.type === "response" && !unknownSession.ok ? unknownSession.error.code : undefined).toBe(
      "UnknownSession",
    );
    expect(await rootUserTexts(thread)).toEqual(["主對話第一句"]);
    main.socket.close();
    side.socket.close();
  }, 20_000);

  it("a hibernated btw socket stays bound to its session after eviction", async () => {
    const student = await joinStudent("副視窗冬眠");
    const thread = `${activityId}:${student.participantId}`;
    const main = await opened(thread, student.cookie);
    main.socket.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
    await main.rx.until((f) => f.some((m) => m.type === "event" && m.event === "view"));
    main.socket.send(JSON.stringify({ id: "m1", method: "submit", params: { input: "先說一句" } }));
    await main.rx.until((f) => latestView(f)?.entries.some((entry) => entry.kind === "pi.assistant") === true);
    main.socket.close();
    const side = await opened(thread, student.cookie);
    side.socket.send(JSON.stringify({ id: "b1", method: "btw", params: {} }));
    await side.rx.until((f) => f.some((m) => m.type === "response" && m.ok && m.id === "b1"));
    await side.rx.until((f) => latestView(f)?.entries.some((entry) => entry.kind === "pi.assistant") === true);

    await evictDurableObject(env.Chat.get(env.Chat.idFromName(thread)));

    side.socket.send(JSON.stringify({ id: "b2", method: "submit", params: { input: "驅逐後的副問題" } }));
    await side.rx.until((f) => f.some((m) => m.type === "response" && m.ok && m.id === "b2"));
    expect(await rootUserTexts(thread)).toEqual(["先說一句"]);
    side.socket.close();
  }, 20_000);

  it("btw before any dialogue → NothingToFork; teacher may attach but not open; root id is not a btw session", async () => {
    const student = await joinStudent("副視窗權限");
    const thread = `${activityId}:${student.participantId}`;
    const fresh = await opened(thread, student.cookie);
    fresh.socket.send(JSON.stringify({ id: "b0", method: "btw", params: {} }));
    await fresh.rx.until((f) => f.some((m) => m.type === "response" && m.ok === false && m.id === "b0"));
    const nothingToFork = fresh.rx.list.find((m) => m.type === "response" && m.ok === false && m.id === "b0");
    expect(nothingToFork?.type === "response" && !nothingToFork.ok ? nothingToFork.error.code : undefined).toBe(
      "NothingToFork",
    );
    fresh.socket.send(JSON.stringify({ id: "m1", method: "submit", params: { input: "開場" } }));
    await fresh.rx.until((f) => f.some((m) => m.type === "response" && m.ok && m.id === "m1"));
    fresh.socket.send(JSON.stringify({ id: "b1", method: "btw", params: {} }));
    await fresh.rx.until((f) => f.some((m) => m.type === "response" && m.ok && m.id === "b1"));
    const freshFrame = must(resultFrameOf(fresh.rx.list, "b1", "btw"), "fresh btw result frame");
    const session = str(freshFrame.value, "session");

    const teacher = await opened(thread, teacherCookie);
    teacher.socket.send(JSON.stringify({ id: "t1", method: "btw", params: {} }));
    await teacher.rx.until((f) => f.some((m) => m.type === "response" && m.ok === false && m.id === "t1"));
    const t1Error = teacher.rx.list.find((m) => m.type === "response" && m.ok === false && m.id === "t1");
    expect(t1Error?.type === "response" && !t1Error.ok ? t1Error.error.code : undefined).toBe("SubmitForbidden");
    teacher.socket.send(JSON.stringify({ id: "t2", method: "btw", params: { session: "1" } }));
    await teacher.rx.until((f) => f.some((m) => m.type === "response" && m.ok === false && m.id === "t2"));
    const t2Error = teacher.rx.list.find((m) => m.type === "response" && m.ok === false && m.id === "t2");
    expect(t2Error?.type === "response" && !t2Error.ok ? t2Error.error.code : undefined).toBe("UnknownSession");
    teacher.socket.send(JSON.stringify({ id: "t3", method: "btw", params: { session } }));
    await teacher.rx.until((f) => f.some((m) => m.type === "response" && m.ok && m.id === "t3"));
    const t3Ok = teacher.rx.list.find((m) => m.type === "response" && m.ok && m.id === "t3");
    expect(t3Ok?.type === "response" && t3Ok.ok && t3Ok.method === "btw" ? t3Ok.value : undefined).toMatchObject({
      session,
    });

    fresh.socket.close();
    teacher.socket.close();
  }, 20_000);
});

describe("activity_finished reaches the client as a named error code", () => {
  it("submit after finish → error frame code ActivityFinished (not generic Request failed)", async () => {
    const student = await joinStudent("下課本人");
    const thread = `${activityId}:${student.participantId}`;
    const socket = await connect(thread, student.cookie);
    const rx = frames(socket);
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
    socket.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "view"));
    const finish = await call(`/api/activities/${activityId}/finish`, {
      method: "POST",
      headers: { Cookie: teacherCookie },
    });
    expect(finish.status).toBe(202);
    socket.send(JSON.stringify({ id: "late", method: "submit", params: { input: "遲來的訊息" } }));
    await rx.until((f) => f.some((m) => m.type === "response" && m.ok === false && m.id === "late"));
    const frame = rx.list.find((m) => m.type === "response" && m.ok === false && m.id === "late");
    expect(frame?.type === "response" && !frame.ok ? frame.error : undefined).toMatchObject({
      code: "ActivityFinished",
      message: "activity_finished",
    });
    expect(latestView(rx.list)?.entries.some((entry) => entry.kind === "pi.user")).toBe(false);
    socket.close();
  }, 20_000);
});

describe("WS error-frame hygiene + worker entry CORS", () => {
  it("non-whitelisted error (ZodError from oversized input) yields a generic frame: no code, id echoed", async () => {
    const created = await classroomWithActivity(teacherCookie, "錯誤框架班");
    const joined = await call("/api/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: created.code, name: "超長訊息", tosAccepted: true }),
    });
    expect(joined.status).toBe(200);
    const cookie = cookieOf(joined);
    const socket = await connect(`${created.activityId}:${await participantIdOf(created.activityId, cookie)}`, cookie);
    const rx = frames(socket);
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
    socket.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "view"));
    socket.send(JSON.stringify({ id: "big", method: "submit", params: { input: "字".repeat(2001) } }));
    await rx.until((f) => f.some((m) => m.type === "response" && m.ok === false && m.id === "big"));
    const frame = must(errorFrameOf(rx.list, "big"), "oversized submit error frame");
    expect(frame.error.code).toBe("invalid_params");
    socket.close();
  }, 20_000);

  it("worker entry serves /agents/* and /api/* without CORS headers (cors: false)", async () => {
    const preflight = await call("/agents/chat/whatever", { method: "OPTIONS" });
    expect(preflight.headers.get("access-control-allow-origin")).toBeNull();
    const api = await call("/api/me");
    expect(api.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("worker entry echoes socrates.v2 on the 101 when offered and upgrades without it too (#639)", async () => {
    const created = await classroomWithActivity(teacherCookie, "子協定交涉班");
    const joined = await call("/api/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: created.code, name: "交涉", tosAccepted: true }),
    });
    expect(joined.status).toBe(200);
    const cookie = cookieOf(joined);
    const participant = await participantIdOf(created.activityId, cookie);
    const upgrade = async (headers: Record<string, string>): Promise<Response> =>
      await workerFetch(
        env,
        new Request(`https://example.com/agents/chat/${created.activityId}:${participant}`, { headers }),
      );

    const offered = await upgrade({
      Upgrade: "websocket",
      "Sec-WebSocket-Protocol": SOCRATES_WS_PROTOCOL,
      Cookie: cookie,
    });
    expect(offered.status).toBe(101);
    expect(offered.headers.get("Sec-WebSocket-Protocol")).toBe(SOCRATES_WS_PROTOCOL);
    const socket = must(offered.webSocket, "offered websocket");
    socket.accept();
    const rx = frames(socket);
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
    socket.close();

    const bare = await upgrade({ Upgrade: "websocket", Cookie: cookie });
    expect(bare.status).toBe(101);
    expect(bare.headers.get("Sec-WebSocket-Protocol")).toBeNull();
    const bareSocket = must(bare.webSocket, "bare websocket");
    bareSocket.accept();
    const bareClose = await new Promise<number>((resolve) =>
      bareSocket.addEventListener("close", (event) => resolve(event.code)),
    );
    expect(bareClose).toBe(WS_PROTOCOL_MISMATCH_CLOSE);
  }, 20_000);
});
