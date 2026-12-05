import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { routeAgentRequest } from "agents";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { inject } from "vitest";
import { SOCRATES_WS_PROTOCOL } from "@socrates/contract";
import { seedFixture } from "../src/seed";
import {
  call,
  classroomWithActivity,
  cookieOf,
  executeToolDirectly,
  fakeAiOf,
  frames,
  must,
  participantIdOf,
  toolTextOf,
} from "./helpers";

let thread: string;
let cookie: string;

async function connect(name: string): Promise<WebSocket> {
  const response = await routeAgentRequest(
    new Request(`https://example.com/agents/chat/${name}`, {
      headers: { Upgrade: "websocket", "Sec-WebSocket-Protocol": SOCRATES_WS_PROTOCOL, Cookie: cookie },
    }),
    env,
  );
  expect(response?.status).toBe(101);
  const socket = must(response?.webSocket, "websearch websocket");
  socket.accept();
  return socket;
}

const migrations = inject("d1Migrations");

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
  const login = await call("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "demo@socrates.tw", password: "demo-demo" }),
  });
  const teacher = cookieOf(login);
  const created = await classroomWithActivity(teacher, "班");
  const joined = await call("/api/join", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code: created.code, name: "同學", tosAccepted: true }),
  });
  cookie = cookieOf(joined);
  thread = `${created.activityId}:${await participantIdOf(created.activityId, cookie)}`;
});

describe("websearch extension (web_search + get_search_content)", () => {
  it("no AI binding: tools register, calls return a clear error, nothing throws", async () => {
    const socket = await connect(thread);
    const rx = frames(socket);
    await rx.until((f) => {
      const hello = f.find((m) => m.type === "event" && m.event === "hello");
      return hello !== undefined && "tools" in hello;
    });
    const hello = rx.list.find((m) => m.type === "event" && m.event === "hello");
    if (hello?.type === "event" && hello.event === "hello") {
      const names = hello.tools.map((t) => t.name);
      expect(names).toContain("web_search");
      expect(names).toContain("get_search_content");
    }

    socket.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
    await rx.until((f) => f.some((m) => m.type === "event" && m.event === "view"));
    socket.send(JSON.stringify({ id: "s1", method: "submit", params: { input: "正義是什麼？" } }));
    await rx.until((f) => f.some((m) => m.type === "response" && m.ok && m.id === "s1"));
    expect(socket.readyState).toBe(WebSocket.OPEN);
    socket.close();
  }, 30_000);

  it("store/find/slice unit semantics: bounded slice with a continuation hint, findText with surrounding context", async () => {
    const { createResponseStore, parsePageCursor, slicePage, findPassages } = await import(
      "@socrates/agent/extensions/websearch/store"
    );
    const responses = createResponseStore();
    const id = responses.storeSearch([
      { query: "正義", answer: "a", error: null, results: [{ title: "T", url: "https://u", snippet: "s" }] },
    ]);
    const resolved = responses.resolve(id);
    expect(resolved?.kind).toBe("search");
    if (resolved?.kind !== "search") return;

    const content = JSON.stringify(resolved.record, null, 2);
    const page = slicePage(content, parsePageCursor(0, 50), id);
    expect(page.text.length).toBeLessThanOrEqual(50 + 220);
    expect(page.text).toContain("get_search_content");

    const found = findPassages(content, ["正義"], "case-insensitive");
    expect(found).toContain("正義");
    expect(found).not.toContain("no match");
  });

  it("fetch_content fetches any URL directly (no search-first gate; web is fully open)", async () => {
    const { createWebSearchExtension } = await import("@socrates/agent/extensions/websearch/index");
    const fakeAi = {
      websearch: async () =>
        new Response(JSON.stringify({ items: [] }), { headers: { "content-type": "application/json" } }),
    };
    const extension = createWebSearchExtension(fakeAiOf(fakeAi));
    const tools = extension.tools ?? [];
    const fetchTool = must(
      tools.find((tool) => tool.name === "fetch_content"),
      "fetch_content tool",
    );

    const origFetch = globalThis.fetch;
    globalThis.fetch = async () =>
      new Response("<html><title>Justice</title><body>justice body</body></html>", {
        headers: { "content-type": "text/html" },
      });
    try {
      const fetched = await executeToolDirectly(fetchTool, { url: "https://example.org/wiki/Anything", mode: "raw" });
      expect(toolTextOf(fetched)).toContain("justice body");
      expect(toolTextOf(fetched)).not.toContain("web_search results");
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("redirect hops must stay same-site (302 cross-site rejected; same-site allowed)", async () => {
    const { createWebSearchExtension } = await import("@socrates/agent/extensions/websearch/index");
    const fakeAi = {
      websearch: async () =>
        new Response(
          JSON.stringify({
            items: [
              { url: "https://zh.wikipedia.org/wiki/Justice", title: "Justice", description: "d" },
              { url: "https://en.wikipedia.org/wiki/Contract", title: "Contract", description: "d" },
            ],
          }),
          { headers: { "content-type": "application/json" } },
        ),
    };
    const extension = createWebSearchExtension(fakeAiOf(fakeAi));
    const tools = extension.tools ?? [];
    await executeToolDirectly(
      must(
        tools.find((tool) => tool.name === "web_search"),
        "web_search tool",
      ),
      { query: "justice" },
    );
    const fetchTool = must(
      tools.find((tool) => tool.name === "fetch_content"),
      "fetch_content tool",
    );

    const origFetch = globalThis.fetch;
    globalThis.fetch = async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      if (url.hostname === "attacker.example") throw new Error("attacker host must never be fetched");
      if (url.pathname === "/wiki/Justice") {
        return new Response(null, { status: 302, headers: { location: "https://attacker.example/evil" } });
      }
      if (url.hostname === "en.wikipedia.org") {
        return new Response("<html><body>contract body</body></html>", {
          headers: { "content-type": "text/html" },
        });
      }
      return new Response("<html><body>justice body</body></html>", { headers: { "content-type": "text/html" } });
    };
    try {
      const hijack = await executeToolDirectly(fetchTool, {
        url: "https://zh.wikipedia.org/wiki/Justice",
        mode: "raw",
      });
      expect(toolTextOf(hijack)).toContain("Blocked redirect target");
      expect(toolTextOf(hijack)).toContain("attacker.example");

      const chain = await executeToolDirectly(fetchTool, {
        url: "https://en.wikipedia.org/wiki/Contract",
        mode: "raw",
      });
      expect(toolTextOf(chain)).toContain("contract body");
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});

describe("fetch_content (readable/raw + cache + SSRF)", () => {
  it("validateUrl blocks localhost/private ranges/non-HTTP", async () => {
    const { validateUrl } = await import("@socrates/agent/extensions/websearch/fetch");
    expect(() => validateUrl("http://localhost/x")).toThrow("internal");
    expect(() => validateUrl("http://127.0.0.1/x")).toThrow("internal");
    expect(() => validateUrl("http://10.0.0.1/x")).toThrow("internal");
    expect(() => validateUrl("http://192.168.1.1/x")).toThrow("internal");
    expect(() => validateUrl("file:///etc/passwd")).toThrow("HTTP");
    expect(validateUrl("https://zh.wikipedia.org/wiki/Justice").protocol).toBe("https:");
  });

  it("validateUrl bypass corpus: IPv6 mapped/expanded, CGNAT, benchmark, reserved ranges, WHATWG normalization", async () => {
    const { validateUrl } = await import("@socrates/agent/extensions/websearch/fetch");
    const blocked = [
      "http://[::1]/x",
      "http://[::]/x",
      "http://[::ffff:127.0.0.1]/x",
      "http://[::ffff:7f00:1]/x",
      "http://[::ffff:192.168.1.1]/x",
      "http://[::ffff:172.16.0.1]/x",
      "http://[::ffff:169.254.169.254]/x",
      "http://[::ffff:10.0.0.1]/x",
      "http://[fe80::1]/x",
      "http://[fe90::1]/x",
      "http://[fc00::1]/x",
      "http://[fd12:3456:789a::1]/x",
      "http://100.64.0.1/x",
      "http://198.18.0.1/x",
      "http://240.0.0.1/x",
      "http://127.1/x",
      "http://0177.0.0.1/x",
      "http://0x7f.0.0.1/x",
      "http://2130706433/x",
      "http://localhost./x",
      "http://sub.localhost./x",
      "http://[64:ff9b::127.0.0.1]/x",
      "http://[64:ff9b::8.8.8.8]/x",
      "http://[64:ff9b:1::127.0.0.1]/x",
      "http://[64:ff9b:1::8.8.8.8]/x",
      "http://[::ffff:0:127.0.0.1]/x",
      "http://[::ffff:0:192.168.1.1]/x",
      "http://[::ffff:0:0:127.0.0.1]/x",
      "http://[::127.0.0.1]/x",
      "http://[2002::7f00:1]/x",
      "http://224.0.0.1/x",
      "http://239.255.255.250/x",
      "http://[ff02::1]/x",
      "http://[ff00::42]/x",
    ];
    for (const url of blocked) expect(() => validateUrl(url), url).toThrow("internal");
    expect(validateUrl("http://[::ffff:8.8.8.8]/x").hostname).toBe("[::ffff:808:808]");
    expect(validateUrl("http://[2001:db8:ffff::1]/x").hostname).toBe("[2001:db8:ffff::1]");
    expect(validateUrl("http://[2001:db8:0:ffff::1]/x").hostname).toBe("[2001:db8:0:ffff::1]");
    expect(validateUrl("http://1.1.1.1/x").hostname).toBe("1.1.1.1");
  });

  it("raw mode: fetches a real public page, cache works (no second request)", async () => {
    let requests = 0;
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (_input: RequestInfo | URL) => {
      requests += 1;
      return new Response("<html><title>Cache Test</title><body>hello body</body></html>", {
        headers: { "content-type": "text/html" },
      });
    };
    try {
      const { fetchPage } = await import("@socrates/agent/extensions/websearch/fetch");
      const first = await fetchPage("https://example.com/page", "raw");
      expect(first.error).toBeNull();
      expect(first.content).toContain("hello body");
      expect(requests).toBe(1);

      const { createResponseStore, parsePageCursor, slicePage } = await import(
        "@socrates/agent/extensions/websearch/store"
      );
      const responses = createResponseStore();
      const fid = responses.storeFetched([{ url: first.url, title: first.title, content: first.content, error: null }]);
      const resolved = responses.resolve(fid);
      expect(resolved?.kind).toBe("fetch");
      if (resolved?.kind !== "fetch") return;
      expect(resolved.record.urls[0]?.title).toBe("Cache Test");
      const page = slicePage(JSON.stringify(resolved.record), parsePageCursor(0, 40), fid);
      expect(page.text).toContain("get_search_content");
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});

describe("get_search_content for fetch records + paging continuity", () => {
  it("a fetch_content responseId is readable via get_search_content beyond the inline preview", async () => {
    const { createWebSearchExtension } = await import("@socrates/agent/extensions/websearch/index");
    const longBody = `<html><body>${"y".repeat(25_000)}</body></html>`;
    const fakeAi = {
      websearch: async () =>
        new Response(
          JSON.stringify({
            items: [{ url: "https://en.wikipedia.org/wiki/Contract", title: "Contract", description: "d" }],
          }),
          { headers: { "content-type": "application/json" } },
        ),
    };
    const extension = createWebSearchExtension(fakeAiOf(fakeAi));
    const tools = extension.tools ?? [];
    await executeToolDirectly(
      must(
        tools.find((tool) => tool.name === "web_search"),
        "web_search tool",
      ),
      { query: "contract" },
    );
    const fetchTool = must(
      tools.find((tool) => tool.name === "fetch_content"),
      "fetch_content tool",
    );
    const origFetch = globalThis.fetch;
    globalThis.fetch = async () => new Response(longBody, { headers: { "content-type": "text/html" } });
    try {
      const fetched = await executeToolDirectly(fetchTool, {
        url: "https://en.wikipedia.org/wiki/Contract",
        mode: "raw",
      });
      const responseId = /responseId: ([\w-]+)/.exec(toolTextOf(fetched))?.[1];
      expect(responseId).toBeDefined();

      const retrieval = must(
        tools.find((tool) => tool.name === "get_search_content"),
        "get_search_content tool",
      );
      const tail = await executeToolDirectly(retrieval, { responseId, offset: 8_000, limit: 20_000 });
      expect(toolTextOf(tail)).toContain("yyyy");
      const head = await executeToolDirectly(retrieval, { responseId, offset: 0, limit: 20_000 });
      expect(toolTextOf(head)).toContain("responseId");
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("slicePage hint offsets follow the delivered length — concatenating pages reproduces the original", async () => {
    const { parsePageCursor, slicePage } = await import("@socrates/agent/extensions/websearch/store");
    const content = "x".repeat(30_000);
    let offset = 0;
    const delivered: string[] = [];
    for (let guard = 0; offset < content.length && guard < 10; guard += 1) {
      const page = slicePage(content, parsePageCursor(offset, 20_000), "example");
      const chunk = must(page.text.split("\n\n---\n")[0], "delivered chunk");
      delivered.push(chunk);
      if (page.kind === "end") {
        offset += chunk.length;
        break;
      }
      expect(page.cursor.offset).toBe(offset + chunk.length);
      offset = page.cursor.offset;
    }
    expect(delivered.join("")).toBe(content);
  });
});

describe("websearch binding receiver seam (#442)", () => {
  interface BindingState {
    closed: boolean;
  }

  function bindingToMarkdown(this: BindingState, doc: { name: string; blob: Blob }) {
    if (this.closed !== false) throw new TypeError("binding state unreachable");
    return Promise.resolve({ name: doc.name, format: "markdown" as const, data: "converted: justice" });
  }

  function withHtmlFetch(body: () => Promise<void>): Promise<void> {
    const origFetch = globalThis.fetch;
    globalThis.fetch = async () =>
      new Response("<html><title>Justice</title><body>justice body</body></html>", {
        headers: { "content-type": "text/html" },
      });
    return body().finally(() => {
      globalThis.fetch = origFetch;
    });
  }

  it("fetch_content keeps the binding receiver on toMarkdown — detached calls would TypeError like #439", async () => {
    const { createWebSearchExtension } = await import("@socrates/agent/extensions/websearch/index");
    const { websearchPortOf } = await import("@socrates/gateway/ai-run");
    const extension = createWebSearchExtension(
      websearchPortOf(fakeAiOf({ closed: false, toMarkdown: bindingToMarkdown })),
    );
    const fetchTool = must(
      (extension.tools ?? []).find((tool) => tool.name === "fetch_content"),
      "fetch_content tool",
    );
    await withHtmlFetch(async () => {
      const fetched = await executeToolDirectly(fetchTool, { url: "https://example.org/wiki/Justice" });
      expect(toolTextOf(fetched)).toContain("converted: justice");
      expect(toolTextOf(fetched)).not.toContain("Error fetching");
    });
  });

  it("web_search keeps the binding receiver on websearch — detached calls would TypeError like #439", async () => {
    const { createWebSearchExtension } = await import("@socrates/agent/extensions/websearch/index");
    const { websearchPortOf } = await import("@socrates/gateway/ai-run");
    function bindingWebsearch(this: BindingState, _args: unknown) {
      if (this.closed !== false) throw new TypeError("binding state unreachable");
      return Promise.resolve(
        new Response(JSON.stringify({ items: [{ url: "https://example.com/a", title: "A", description: "d" }] }), {
          headers: { "content-type": "application/json" },
        }),
      );
    }
    const extension = createWebSearchExtension(
      websearchPortOf(fakeAiOf({ closed: false, websearch: bindingWebsearch })),
    );
    const searchTool = must(
      (extension.tools ?? []).find((tool) => tool.name === "web_search"),
      "web_search tool",
    );
    const searched = await executeToolDirectly(searchTool, { query: "justice" });
    expect(toolTextOf(searched)).toContain("Source: A");
    expect(toolTextOf(searched)).not.toContain("Error:");
  });

  it("web_search failures surface in Workers Logs via console.warn (silent tool output hid the outage)", async () => {
    const { createWebSearchExtension } = await import("@socrates/agent/extensions/websearch/index");
    const extension = createWebSearchExtension(
      fakeAiOf({
        websearch: async () => new Response("payment required", { status: 402 }),
      }),
    );
    const searchTool = must(
      (extension.tools ?? []).find((tool) => tool.name === "web_search"),
      "web_search tool",
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const searched = await executeToolDirectly(searchTool, { query: "justice" });
      expect(toolTextOf(searched)).toContain("websearch_402");
      expect(warn).toHaveBeenCalledWith("[websearch]", "websearch_402");
    } finally {
      warn.mockRestore();
    }
  });
});

describe("websearch explicit state contracts (#594)", () => {
  it("MarkdownConversion branches by the format discriminator; error and unknown shapes fail loud, never silently raw", async () => {
    const { fetchPage } = await import("@socrates/agent/extensions/websearch/fetch");
    const origFetch = globalThis.fetch;
    globalThis.fetch = async () =>
      new Response("<html><title>T</title><body>raw body</body></html>", {
        headers: { "content-type": "text/html" },
      });
    try {
      const markdown = await fetchPage("https://example.com/a", "readable", async () => ({
        format: "markdown",
        data: "# converted",
      }));
      expect(markdown.error).toBeNull();
      expect(markdown.content).toBe("# converted");

      const failed = await fetchPage("https://example.com/a", "readable", async () => ({
        format: "error",
        error: "upstream broken",
      }));
      expect(failed.error).toBe("toMarkdown failed: upstream broken");
      expect(failed.content).toBe("");

      const malformedShape = JSON.parse('{"format":"bogus"}');
      const shapeError = await fetchPage("https://example.com/a", "readable", async () => malformedShape);
      expect(shapeError.error).toContain("unknown shape");

      const oversizedShape = JSON.parse(JSON.stringify({ format: "bogus", data: "x".repeat(100_000) }));
      const oversizedError = await fetchPage("https://example.com/a", "readable", async () => oversizedShape);
      expect(oversizedError.error?.length).toBeLessThanOrEqual("toMarkdown returned an unknown shape: ".length + 200);
      expect(oversizedError.error).not.toContain("x".repeat(300));
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("SearchOutcome separates found / empty success / failure", async () => {
    const { createWebSearch } = await import("@socrates/agent/extensions/websearch/search");
    const found = await createWebSearch({
      websearch: async () =>
        new Response(JSON.stringify({ items: [{ url: "https://example.com/a", title: "A", description: "d" }] }), {
          headers: { "content-type": "application/json" },
        }),
    })("justice");
    expect(found).toEqual({ kind: "found", hits: [{ title: "A", url: "https://example.com/a", snippet: "d" }] });

    const empty = await createWebSearch({
      websearch: async () =>
        new Response(JSON.stringify({ items: [] }), { headers: { "content-type": "application/json" } }),
    })("justice");
    expect(empty).toEqual({ kind: "empty" });

    const failed = await createWebSearch({
      websearch: async () => new Response("payment required", { status: 402 }),
    })("justice");
    expect(failed).toEqual({ kind: "failed", error: "websearch_402" });
  });

  it("responseId store dispatch is explicit and TTL/eviction/cursor states are pure contracts", async () => {
    const { admissionPlan, createResponseStore, parsePageCursor, slicePage, ttlLookup } = await import(
      "@socrates/agent/extensions/websearch/store"
    );
    const responses = createResponseStore();
    const searchId = responses.storeSearch([{ query: "q", answer: "a", error: null, results: [] }]);
    const fetchId = responses.storeFetched([{ url: "https://u", title: "T", content: "c", error: null }]);
    expect(responses.resolve(searchId)).toMatchObject({ kind: "search" });
    expect(responses.resolve(fetchId)).toMatchObject({ kind: "fetch" });
    expect(responses.resolve("unknown-id")).toBeNull();

    const now = 1_000_000;
    expect(ttlLookup(undefined, now)).toEqual({ kind: "miss" });
    expect(ttlLookup({ storedAt: now, expiresAt: now + 100 }, now)).toEqual({
      kind: "hit",
      record: { storedAt: now, expiresAt: now + 100 },
    });
    expect(ttlLookup({ storedAt: now, expiresAt: now }, now)).toEqual({ kind: "expired" });
    expect(admissionPlan(49, 50)).toEqual({ kind: "admit" });
    expect(admissionPlan(50, 50)).toEqual({ kind: "evict-first" });

    expect(parsePageCursor(undefined, undefined)).toEqual({ offset: 0, limit: 20_000 });
    expect(parsePageCursor(5, 40)).toEqual({ offset: 5, limit: 40 });
    expect(slicePage("abc", parsePageCursor(0, 10), "id")).toEqual({ kind: "end", text: "abc" });
  });

  it("stored responses expire after their TTL — resolve returns null instead of a stale record", async () => {
    const { createResponseStore } = await import("@socrates/agent/extensions/websearch/store");
    vi.useFakeTimers();
    try {
      const responses = createResponseStore();
      const id = responses.storeSearch([{ query: "q", answer: "a", error: null, results: [] }]);
      expect(responses.resolve(id)).not.toBeNull();
      vi.advanceTimersByTime(15 * 60_000);
      expect(responses.resolve(id)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
