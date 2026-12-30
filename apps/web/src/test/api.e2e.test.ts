import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { LANGUAGES } from "@socrates/contract";
import { QueryClient } from "@tanstack/react-query";
import { client, persistActivityId } from "@/api";
import { documentLang } from "@/api/client";
import { login, logout, signup } from "@/api/session";
import { stt } from "@/api/voice";
import { meOf } from "@/api/me";
import { isApiPath, must, validateMockResponse } from "./helpers";
import { ApiError } from "@/api";

type Handler = (path: string, init: RequestInit) => Response | Promise<Response>;
const handler = vi.fn<Handler>();

function lastCall(): [path: string, init: RequestInit] {
  const call = handler.mock.calls.at(-1);
  if (call === undefined) throw new Error("handler was not called");
  return call;
}

function lastCallN(n: number): [path: string, init: RequestInit] {
  const call = handler.mock.calls[n];
  if (call === undefined) throw new Error(`handler call ${n} missing`);
  return call;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

beforeEach(() => {
  localStorage.clear();
  handler.mockReset();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = input instanceof Request ? input.url : String(input);
      const parsed = new URL(url, "http://localhost");
      const path = parsed.pathname + parsed.search;
      const headers = new Headers(input instanceof Request ? input.headers : init?.headers);
      const contentType = headers.get("Content-Type") ?? "";
      const raw = input instanceof Request ? await input.arrayBuffer() : (init?.body ?? new ArrayBuffer(0));
      const bytes =
        raw instanceof ArrayBuffer
          ? new Uint8Array(raw)
          : raw instanceof Uint8Array
            ? raw
            : new TextEncoder().encode(String(raw));
      const text = new TextDecoder().decode(bytes);
      const body = contentType.includes("application/json") ? text : bytes;
      const flatHeaders: Record<string, string> = Object.fromEntries(headers);
      if (contentType.includes("application/json")) flatHeaders["Content-Type"] = contentType;
      const method = input instanceof Request ? input.method : (init?.method ?? "GET");
      const response = await handler(path, {
        method,
        headers: flatHeaders,
        body,
        credentials: init?.credentials,
      });
      return isApiPath(path) ? validateMockResponse(path, { method }, response) : response;
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("oRPC client contract (browser-side actual code)", () => {
  test("me: GET /api/me with cookie and Accept-Language", async () => {
    handler.mockReturnValue(json({ id: "u1", name: "小明", isAdmin: false, emailVerified: false, isAnonymous: false }));
    document.documentElement.lang = "zh-TW";
    const user = await client.me.get();
    expect(user?.name).toBe("小明");
    const [path, init] = lastCall();
    expect(path).toBe("/api/me");
    expect(init.credentials).toBe("include");
    expect(new Headers(init.headers).get("Accept-Language")).toBe("zh");
  });

  test("documentLang derives every contract language from document.documentElement.lang", () => {
    for (const { locale, lang } of LANGUAGES) {
      document.documentElement.lang = locale;
      expect(documentLang()).toBe(lang);
    }
    document.documentElement.lang = "ja-JP";
    expect(documentLang()).toBe("ja");
    document.documentElement.lang = "zh-Hant";
    expect(documentLang()).toBe("zh");
  });

  test("topic language selection follows the query language even when the document uses a different locale", async () => {
    handler.mockReturnValue(json([]));
    document.documentElement.lang = "zh-TW";
    await client.classrooms.topics({ id: "c1" }, { context: { lang: "es" } });
    const [path, init] = lastCall();
    expect(path).toBe("/api/classrooms/c1/topics");
    expect(new Headers(init.headers).get("Accept-Language")).toBe("es");
  });

  test("join: POST /api/join contract shape + activity id persisted", async () => {
    handler.mockReturnValue(json({ kind: "guest", activityId: "a_1", participantId: "p_1" }));
    const payload = await client.join.join({ code: "socrat", name: "小明", tosAccepted: true });
    if (payload.kind !== "guest") throw new Error("expected guest join result");
    persistActivityId(payload.activityId);
    expect(payload.activityId).toBe("a_1");
    expect(payload.participantId).toBe("p_1");
    const [path, init] = lastCall();
    expect(path).toBe("/api/join");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({ code: "socrat", name: "小明", tosAccepted: true });
    expect(localStorage.getItem("socrates_activity")).toBe("a_1");
  });

  test("activity invites: create, preview and join hit the right paths", async () => {
    handler.mockImplementation((path, init) => {
      if (path === "/api/activities/a_1/invites" && init.method === "POST")
        return json({
          token: "t1",
          activityId: "a_1",
          url: "https://x/join/abcdef",
          createdAt: "2026-01-01T00:00:00.000Z",
          expiresAt: null,
        });
      if (init.method === "POST")
        return json({ activityId: "a_1", participantId: "p_2", displayName: "訪客", kind: "guest" });
      return json({
        token: "t1",
        activityId: "a_1",
        classroomName: "班",
        topic: { id: "t", title: "題", statement: "述", prompts: [], axes: [], classroomId: null },
        status: "active",
        finishedAt: null,
      });
    });
    await client.invites.create({ id: "a_1" });
    expect(lastCallN(0)[0]).toBe("/api/activities/a_1/invites");
    expect(lastCallN(0)[1].method).toBe("POST");

    await client.invites.preview({ token: "t1" });
    expect(lastCallN(1)[0]).toBe("/api/invites/t1");

    const joined = await client.invites.join({ token: "t1", name: "訪客", tosAccepted: true });
    if (joined.kind === "teacher") throw new Error("expected participant join result");
    persistActivityId(joined.activityId);
    expect(joined.participantId).toBe("p_2");
    const [path, init] = lastCallN(2);
    expect(path).toBe("/api/invites/t1/join");
    expect(JSON.parse(String(init.body))).toEqual({ name: "訪客", tosAccepted: true });
  });

  test("error mapping: 422 tos_required → ApiError.code", async () => {
    handler.mockImplementation(() => json({ message: "需要同意使用條款才能進入。", code: "tos_required" }, 422));
    await expect(client.join.join({ code: "socrat", name: "小明", tosAccepted: true })).rejects.toMatchObject({
      code: "tos_required",
      message: "需要同意使用條款才能進入。",
    });
    try {
      await client.join.join({ code: "socrat", name: "小明", tosAccepted: false });
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      expect(error.code).toBe("tos_required");
      const tosCall = handler.mock.calls.at(-1);
      if (tosCall === undefined) throw new Error("missing tos fetch call");
      expect(JSON.parse(String(tosCall[1].body)).tosAccepted).toBe(false);
    }
  });

  test("stt: multipart upload, returns {text}", async () => {
    handler.mockReturnValue(json({ text: "我認為應該拉桿" }));
    const text = await stt(new Blob([new Uint8Array([1])], { type: "audio/webm" }));
    expect(text).toBe("我認為應該拉桿");
    const [path] = lastCallN(0);
    expect(path).toBe("/api/stt");
  });

  test("topic library: scope filter, batch copy, and delete map to the contract routes", async () => {
    handler.mockImplementation((path, init) => {
      const method = init.method ?? "GET";
      if (path === "/api/topics?scope=personal" && method === "GET") return json([]);
      if (path === "/api/topics/copy" && method === "POST") {
        return json({ topics: [], created: 0 });
      }
      if (path === "/api/topics/t_1" && method === "DELETE") return new Response(null, { status: 204 });
      throw new Error(`Unexpected request: ${method} ${path}`);
    });
    await client.topics.list({ scope: "personal" });
    expect(lastCallN(0)[0]).toBe("/api/topics?scope=personal");

    await client.topics.copyMany({ classroomId: "c_1", topicIds: ["t_1"] });
    expect(lastCallN(1)[0]).toBe("/api/topics/copy");
    expect(lastCallN(1)[1].method).toBe("POST");
    expect(JSON.parse(String(lastCallN(1)[1].body))).toEqual({ classroomId: "c_1", topicIds: ["t_1"] });

    await client.topics.remove({ id: "t_1" });
    expect(lastCallN(2)[0]).toBe("/api/topics/t_1");
    expect(lastCallN(2)[1].method).toBe("DELETE");
  });

  test("classroom topics: create classroom, list/add/copy topics, start activity", async () => {
    handler.mockImplementation((path, init) => {
      if (path === "/api/classrooms" && init.method === "POST")
        return json({ classroomId: "c_1", code: "abcdef", url: "https://x/join/abcdef" }, 201);
      if (path === "/api/classrooms/c_1/topics" && init.method === "POST")
        return json({ id: "t_1", classroomId: "c_1", title: "題", statement: "述", prompts: [], axes: [] }, 201);
      if (path === "/api/topics/t_1/copy")
        return json({ id: "t_2", classroomId: "c_2", title: "題", statement: "述", prompts: [], axes: [] }, 201);
      if (path === "/api/classrooms/c_1/activities")
        return json(
          {
            classroomId: "c_1",
            code: "abcdef",
            url: "https://x/join/abcdef",
            activityId: "a_1",
            mode: "live",
            joinCode: "ghjkmn",
            joinUrl: "https://x/join/ghjkmn",
            idleTimeoutMinutes: 5,
          },
          201,
        );
      return json([]);
    });

    const classroom = await client.classrooms.create({ name: "班" });
    expect(lastCallN(0)[0]).toBe("/api/classrooms");
    expect(JSON.parse(String(lastCallN(0)[1].body))).toEqual({ name: "班" });
    expect(classroom.classroomId).toBe("c_1");

    await client.classrooms.topics({ id: "c_1" });
    expect(lastCallN(1)[0]).toBe("/api/classrooms/c_1/topics");

    const topic = (await client.classrooms.createTopic({ id: "c_1", title: "題", statement: "述", prompts: [] })).body;
    expect(topic.classroomId).toBe("c_1");
    expect(lastCallN(2)[0]).toBe("/api/classrooms/c_1/topics");
    expect(lastCallN(2)[1].method).toBe("POST");

    const copy = (await client.topics.copy({ id: "t_1", classroomId: "c_2" })).body;
    expect(copy.id).toBe("t_2");
    expect(lastCallN(3)[0]).toBe("/api/topics/t_1/copy");
    expect(JSON.parse(String(lastCallN(3)[1].body))).toEqual({ classroomId: "c_2" });

    const started = (await client.classrooms.startActivity({ id: "c_1", topicId: "t_1", mode: "live" })).body;
    expect(started.activityId).toBe("a_1");
    expect(lastCallN(4)[0]).toBe("/api/classrooms/c_1/activities");
    expect(JSON.parse(String(lastCallN(4)[1].body))).toEqual({ topicId: "t_1", mode: "live" });
    await client.classrooms.startActivity({
      id: "c_1",
      topicId: "t_1",
      mode: "live",
      reportAxes: "teacher",
    });
    expect(lastCallN(5)[0]).toBe("/api/classrooms/c_1/activities");
    expect(JSON.parse(String(lastCallN(5)[1].body))).toEqual({
      topicId: "t_1",
      mode: "live",
      reportAxes: "teacher",
    });
  });

  test("finish: POST 202 with detailed status envelope", async () => {
    handler.mockReturnValue(json({ status: "started" }, 202));
    await expect(client.activity.finish({ id: "a_1" })).resolves.toMatchObject({
      status: 202,
      body: { status: "started" },
    });
    const [path, init] = lastCall();
    expect(path).toBe("/api/activities/a_1/finish");
    expect(init.method).toBe("POST");
  });

  test("setIdleTimeout: PUT the minutes and read back the saved threshold", async () => {
    handler.mockReturnValue(json({ idleTimeoutMinutes: 12 }));
    await expect(client.activity.setIdleTimeout({ id: "a_1", idleTimeoutMinutes: 12 })).resolves.toEqual({
      idleTimeoutMinutes: 12,
    });
    const [path, init] = lastCall();
    expect(path).toBe("/api/activities/a_1/idle-timeout");
    expect(init.method).toBe("PUT");
    expect(JSON.parse(String(init.body))).toEqual({ idleTimeoutMinutes: 12 });
  });

  test("setEngagementVisibility: PUT both flags and read back the saved visibility", async () => {
    handler.mockReturnValue(json({ classReport: true, student: false }));
    await expect(
      client.activity.setEngagementVisibility({ id: "a_1", classReport: true, student: false }),
    ).resolves.toEqual({
      classReport: true,
      student: false,
    });
    const [path, init] = lastCall();
    expect(path).toBe("/api/activities/a_1/engagement-visibility");
    expect(init.method).toBe("PUT");
    expect(JSON.parse(String(init.body))).toEqual({ classReport: true, student: false });
  });

  test("login and logout announce the session change for cross-tab sync", async () => {
    handler.mockImplementation((path) => {
      if (path === "/api/auth/login")
        return json({ id: "u1", name: "小明", isAdmin: false, emailVerified: false, isAnonymous: false });
      return new Response(null, { status: 204 });
    });
    localStorage.removeItem("socrates_session_changed");
    await login("a@b.co", "password123");
    expect(localStorage.getItem("socrates_session_changed")).not.toBeNull();
    localStorage.removeItem("socrates_session_changed");
    await logout();
    expect(localStorage.getItem("socrates_session_changed")).not.toBeNull();
  });

  test("logout clears the term history and activity leftovers", async () => {
    handler.mockReturnValue(new Response(null, { status: 204 }));
    localStorage.setItem("socrates_terms", JSON.stringify([{ term: "正義", at: "2026-11-21T00:00:00.000Z" }]));
    localStorage.setItem("socrates_activity", "a_1");
    await logout();
    expect(localStorage.getItem("socrates_terms")).toBeNull();
    expect(localStorage.getItem("socrates_activity")).toBeNull();
  });

  test("meOf treats an identity failure as logged out and caches success", async () => {
    handler.mockReturnValue(json({ message: "壞了", code: "internal_error" }, 500));
    const failing = new QueryClient();
    expect(await meOf(failing)).toBeNull();

    handler.mockReturnValue(json({ id: "u1", name: "小明", isAdmin: false, emailVerified: false, isAnonymous: false }));
    const caching = new QueryClient();
    expect((await meOf(caching))?.id).toBe("u1");
    handler.mockClear();
    await meOf(caching);
    expect(handler).toHaveBeenCalledTimes(0);
    failing.clear();
    caching.clear();
  });

  test("authProviders and notifications hit their read endpoints", async () => {
    handler.mockImplementation((path) => {
      if (path === "/api/auth/providers") return json({ providers: ["google"] });
      return json({
        items: [{ id: "n1", title: "維護公告", body: "", createdAt: "2026-01-01T00:00:00.000Z" }],
        unread: null,
      });
    });
    const providers = await client.auth.providers();
    expect(providers.providers).toEqual(["google"]);
    expect(lastCallN(0)[0]).toBe("/api/auth/providers");

    const feed = await client.notifications.list();
    expect(must(feed.items[0], "notification item").title).toBe("維護公告");
    expect(feed.unread).toBeNull();
    expect(lastCallN(1)[0]).toBe("/api/notifications");
  });

  test("signup posts the consented account and announces the session", async () => {
    handler.mockReturnValue(
      json({
        id: "u2",
        name: "小明",
        isAdmin: false,
        emailVerified: false,
        isAnonymous: false,
        classroomId: "c-default",
      }),
    );
    localStorage.removeItem("socrates_session_changed");
    const user = await signup({
      name: "小明",
      email: "new@example.com",
      password: "Pw7qx9Kz2Vt!mQe",
      tosAccepted: true,
    });
    expect(user.id).toBe("u2");
    expect(user.classroomId).toBe("c-default");
    const [path, init] = lastCall();
    expect(path).toBe("/api/auth/signup");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({
      name: "小明",
      email: "new@example.com",
      password: "Pw7qx9Kz2Vt!mQe",
      tosAccepted: true,
    });
    expect(localStorage.getItem("socrates_session_changed")).not.toBeNull();
  });

  test("signup surfaces email_taken as an ApiError", async () => {
    handler.mockReturnValue(json({ message: "這個 Email 已經註冊過。", code: "email_taken" }, 409));
    await expect(
      signup({ name: "小明", email: "dup@example.com", password: "Pw7qx9Kz2Vt!mQe", tosAccepted: true }),
    ).rejects.toMatchObject({ code: "email_taken" });
  });

  test("teacher key model delete resolves on a 204 with an empty body", async () => {
    handler.mockReturnValue(new Response(null, { status: 204 }));
    await expect(client.teacherKeys.modelRemove({ provider: "openai", model: "gpt-4o" })).resolves.toBeUndefined();
    const [path, init] = lastCall();
    expect(path).toBe("/api/settings/keys/openai/models/gpt-4o");
    expect(init.method).toBe("DELETE");
  });

  test("teacher key model delete encodes a model id that contains a slash", async () => {
    handler.mockReturnValue(new Response(null, { status: 204 }));
    await client.teacherKeys.modelRemove({ provider: "openrouter", model: "anthropic/claude-haiku-4.5" });
    expect(lastCallN(0)[0]).toBe("/api/settings/keys/openrouter/models/anthropic%2Fclaude-haiku-4.5");
  });

  test("activityInfo serializes the optional participantId without residue", async () => {
    handler.mockImplementation(() =>
      json({
        id: "a_1",
        classroomId: "c_1",
        classroomName: "X",
        participantId: null,
        participantKind: null,
        joinCode: null,
        joinUrl: null,
        mode: "live",
        idleTimeoutMinutes: 5,
        topic: { id: "t_1", title: "T", statement: "S", prompts: [], axes: [], classroomId: null },
        status: "active",
        finishedAt: null,
      }),
    );
    await client.activity.info({ id: "a_1", participantId: undefined });
    expect(lastCallN(0)[0]).toBe("/api/activities/a_1");
    await client.activity.info({ id: "a_1", participantId: "p_9" });
    expect(lastCallN(1)[0]).toBe("/api/activities/a_1?participantId=p_9");
  });

  test("createActivitySlots passes the count through unclamped (the server owns the 1-6 bounds)", async () => {
    handler.mockImplementation(() => json({ activityId: "a_1", mode: "test", maxSlots: 6, slots: [] }, 201));
    await client.activity.createSlots({ id: "a_1", count: 9 });
    const [path, init] = lastCall();
    expect(path).toBe("/api/activities/a_1/slots");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({ count: 9 });
  });

  test("adminActions serializes filter params into the query string and omits empty ones", async () => {
    handler.mockImplementation(() => json({ items: [], nextCursor: null }));
    await client.platform.actions({ cursor: 42, since: "2026-12-01T00:00:00.000Z", target: "admin_key" });
    expect(lastCallN(0)[0]).toBe("/api/admin/actions?cursor=42&since=2026-12-01T00%3A00%3A00.000Z&target=admin_key");
    await client.platform.actions({});
    expect(lastCallN(1)[0]).toBe("/api/admin/actions");
  });

  test("identities: GET /api/me/identities", async () => {
    handler.mockReturnValue(
      json({
        email: { email: "t@example.com", verified: true },
        pendingEmail: null,
        oauth: {},
        methods: ["email"],
        reauthExpiresAt: null,
      }),
    );
    await client.me.identities.get();
    expect(lastCall()[0]).toBe("/api/me/identities");
  });

  test("reauthWithPassword: POST /api/auth/reauth/password", async () => {
    handler.mockReturnValue(json({ expiresAt: "2026-11-22T10:10:00.000Z" }));
    const result = await client.auth.reauthPassword({ password: "secret-pass" });
    expect(result.expiresAt).toBe("2026-11-22T10:10:00.000Z");
    const [path, init] = lastCall();
    expect(path).toBe("/api/auth/reauth/password");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({ password: "secret-pass" });
  });

  test("startOAuthReauth: POST reauth start returns the authorize url with returnTo", async () => {
    handler.mockReturnValue(json({ url: "https://accounts.google.com/x" }));
    const started = await client.auth.reauthOauthStart({ provider: "google", returnTo: "/settings?section=account" });
    expect(started.url).toBe("https://accounts.google.com/x");
    const [path, init] = lastCall();
    expect(path).toBe("/api/auth/reauth/oauth/google/start");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({ returnTo: "/settings?section=account" });
  });

  test("startIdentityBind: POST /api/me/identities/oauth/:provider/start omits an absent returnTo", async () => {
    handler.mockReturnValue(json({ url: "https://www.facebook.com/x" }));
    await client.me.identities.oauthStart({ provider: "facebook" });
    const [path, init] = lastCall();
    expect(path).toBe("/api/me/identities/oauth/facebook/start");
    expect(String(init.body)).toBe("");
  });

  test("bindEmail: POST /api/me/identities/email passes the email for server-side normalization", async () => {
    handler.mockReturnValue(json({ email: "bound@example.com", verified: false }));
    const result = await client.me.identities.bindEmail({ email: "Bound@Example.com", password: "Pw7qx9Kz2Vt!mQe" });
    expect(result.verified).toBe(false);
    const [path, init] = lastCall();
    expect(path).toBe("/api/me/identities/email");
    expect(JSON.parse(String(init.body))).toEqual({ email: "Bound@Example.com", password: "Pw7qx9Kz2Vt!mQe" });
  });

  test("unbindIdentity: DELETE /api/me/identities/:method", async () => {
    handler.mockReturnValue(new Response(null, { status: 204 }));
    await client.me.identities.unbind({ method: "google" });
    const [path, init] = lastCall();
    expect(path).toBe("/api/me/identities/google");
    expect(init.method).toBe("DELETE");
  });
});
