import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { beforeAll, describe, expect, inject, test, vi } from "vitest";
import { run } from "@socrates/lib/d1";
import { call, cookieOf, scopedEnv, str, workerFetch } from "./helpers";

const migrations = inject("d1Migrations");
const json = { "Content-Type": "application/json" };

const SHELL = `<!doctype html>
<html lang="zh-Hant">
  <head>
    <meta charset="UTF-8" />
    <title>詰問 · 蘇格拉底對話教室</title>
    <script id="theme-bootstrap">var __theme = localStorage.getItem("theme") || "light";</script>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`;

const assetsShell = {
  fetch: async (request: Request): Promise<Response> => {
    const url = new URL(request.url);
    if (url.pathname === "/favicon.ico") return new Response("icon");
    if (request.method === "HEAD")
      return new Response(null, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } });
    return new Response(SHELL, { headers: { "Content-Type": "text/html; charset=utf-8" } });
  },
};

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
});

async function signup(
  email: string,
  stored?: string,
  opts: { verify?: boolean; ip?: string } = {},
): Promise<{ id: string; session: string }> {
  const res = await call("/api/auth/signup", {
    method: "POST",
    headers: { ...json, "CF-Connecting-IP": opts.ip ?? "198.51.100.7" },
    body: JSON.stringify({ email, password: "Pw7qx9Kz2Vt!mQe", name: email.split("@")[0], tosAccepted: true }),
  });
  expect(res.status).toBe(200);
  const id = str(await res.json(), "id");
  if (opts.verify !== false) {
    await run(env.DB, "UPDATE users SET email_verified_at = $at WHERE id = $id", {
      id,
      at: new Date().toISOString(),
    });
  }
  if (stored !== undefined) {
    await run(env.DB, "UPDATE users SET preferences = $p WHERE id = $id", { id, p: stored });
  }
  return { id, session: cookieOf(res) };
}

const navigate = (session: string | undefined, path = "/classroom") =>
  workerFetch(
    scopedEnv({ ASSETS: assetsShell }),
    new Request(`http://worker.test${path}`, {
      headers: session ? { Cookie: session } : {},
    }),
  );

const htmlOf = async (res: Response): Promise<string> => await res.text();

const PREFS_ISLAND = /<script type="application\/json" id="bootstrap-prefs">([\s\S]+?)<\/script>/;

const prefsPayloadOf = (html: string): unknown => JSON.parse(html.match(PREFS_ISLAND)?.[1] ?? "");

describe("SPA shell bootstrap injection", () => {
  test("authenticated navigation injects the owner-scoped canonical preferences before the theme script", async () => {
    const { id, session } = await signup("bootstrap-dark@socrates.tw", JSON.stringify({ theme: "dark" }));
    const res = await navigate(session);
    expect(res.status).toBe(200);
    const html = await htmlOf(res);
    const match = html.match(PREFS_ISLAND);
    expect(match?.[1]).toBeTypeOf("string");
    expect(prefsPayloadOf(html)).toEqual({ userId: id, preferences: { theme: "dark" } });
    expect(html.indexOf("bootstrap-prefs")).toBeLessThan(html.indexOf("localStorage.getItem"));
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
  });

  test("guest navigation receives the untouched shell", async () => {
    const res = await navigate(undefined);
    expect(res.status).toBe(200);
    const html = await htmlOf(res);
    expect(html).not.toContain('id="bootstrap-prefs"');
    expect(html).toContain("localStorage.getItem");
    expect(res.headers.get("Cache-Control")).toBeNull();
  });

  test("poisoned stored blob is sanitized before injection", async () => {
    const rawBlob =
      '{"__proto__":{"x":1},"theme":"dark","evil":"yes","termHistory":[{"term":"dp","at":"2026-12-07T00:00:00.000Z","junk":1}]}';
    const { id, session } = await signup("bootstrap-poison@socrates.tw", rawBlob);
    const res = await navigate(session);
    const html = await htmlOf(res);
    expect(prefsPayloadOf(html)).toEqual({
      userId: id,
      preferences: {
        theme: "dark",
        termHistory: [{ term: "dp", at: "2026-12-07T00:00:00.000Z" }],
      },
    });
    expect(html).not.toContain("evil");
  });

  test("an email-unverified session is not injected (#437 gate consistency)", async () => {
    const { session } = await signup("bootstrap-unverified@socrates.tw", JSON.stringify({ theme: "dark" }), {
      verify: false,
    });
    const res = await navigate(session);
    expect(res.status).toBe(200);
    expect(await htmlOf(res)).not.toContain('id="bootstrap-prefs"');
  });

  test("script-tag-breaking and non-ASCII characters are unicode-escaped", async () => {
    const term = "</script>&正義";
    const { session } = await signup(
      "bootstrap-xss@socrates.tw",
      JSON.stringify({ termHistory: [{ term, at: "2026-12-07T00:00:00.000Z" }] }),
    );
    const res = await navigate(session);
    const html = await htmlOf(res);
    expect(html).not.toContain("<script>alert(1)");
    expect((html.match(/<script/g) ?? []).length).toBe(2);
    const payload = prefsPayloadOf(html);
    expect(payload).toMatchObject({ preferences: { termHistory: [{ term }] } });
    const islandStart = html.indexOf('id="bootstrap-prefs"');
    expect(html.slice(islandStart, html.indexOf("</script>", islandStart))).toMatch(/^[\x20-\x7e]*$/);
  });

  test("stale and disabled sessions fall back to the raw shell", async () => {
    const stale = await signup("bootstrap-stale@socrates.tw");
    await run(env.DB, "UPDATE users SET session_version = session_version + 1 WHERE id = $id", { id: stale.id });
    const res = await navigate(stale.session);
    expect(await htmlOf(res)).not.toContain('id="bootstrap-prefs"');

    const disabled = await signup("bootstrap-disabled@socrates.tw");
    await run(env.DB, "UPDATE users SET disabled_at = $at WHERE id = $id", {
      id: disabled.id,
      at: new Date().toISOString(),
    });
    const res2 = await navigate(disabled.session);
    expect(await htmlOf(res2)).not.toContain('id="bootstrap-prefs"');
  });

  test("the preferences island is a non-executing JSON script so no CSP hash is needed (#739)", async () => {
    const { session } = await signup("bootstrap-island@socrates.tw", JSON.stringify({ theme: "dark" }));
    const res = await navigate(session);
    const html = await htmlOf(res);
    expect(html).toContain('<script type="application/json" id="bootstrap-prefs">');
    expect(html).not.toContain("window.__PREFS__");
    expect(html.match(/<script(?![^>]*type="application\/json")/g) ?? []).toHaveLength(1);
  });

  test("a logged-in HEAD navigation is not rewritten and does not 503", async () => {
    const { session } = await signup("bootstrap-head@socrates.tw", JSON.stringify({ theme: "dark" }));
    const res = await workerFetch(
      scopedEnv({ ASSETS: assetsShell }),
      new Request("http://worker.test/classroom", { method: "HEAD", headers: { Cookie: session } }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBeNull();
    expect(res.headers.get("Content-Length")).toBeNull();
  });

  test("root-level asset files pass through without transformation", async () => {
    const res = await navigate(undefined, "/favicon.ico");
    expect(await res.text()).toBe("icon");
  });

  test("shell fetch failure serves an HTML retry page, not JSON", async () => {
    const broken = {
      fetch: async (): Promise<Response> => {
        throw new Error("assets down");
      },
    };
    const { session } = await signup("bootstrap-fail@socrates.tw");
    const res = await workerFetch(
      scopedEnv({ ASSETS: broken }),
      new Request("http://worker.test/classroom", { headers: { Cookie: session } }),
    );
    expect(res.status).toBe(503);
    expect(res.headers.get("Content-Type")).toContain("text/html");
    expect(await res.text()).toContain("重新整理");
  });

  test("a preferences write invalidates the cached shell payload immediately (#725 regression)", async () => {
    const { id, session } = await signup("bootstrap-invalidate@socrates.tw", JSON.stringify({ theme: "dark" }), {
      ip: "198.51.100.11",
    });
    expect(prefsPayloadOf(await htmlOf(await navigate(session)))).toEqual({
      userId: id,
      preferences: { theme: "dark" },
    });
    const patched = await call("/api/me/preferences", {
      method: "PATCH",
      headers: { ...json, Cookie: session, "CF-Connecting-IP": "198.51.100.11" },
      body: JSON.stringify({ theme: "light", tourSeen: false }),
    });
    expect(patched.status).toBe(200);
    expect(prefsPayloadOf(await htmlOf(await navigate(session)))).toEqual({
      userId: id,
      preferences: { theme: "light", tourSeen: false },
    });
  });

  test("the shell failure retry page follows Accept-Language across every product locale", async () => {
    const broken = {
      fetch: async (): Promise<Response> => {
        throw new Error("assets down");
      },
    };
    const { session } = await signup("bootstrap-fail-i18n@socrates.tw", undefined, { ip: "198.51.100.10" });
    const failWith = (acceptLanguage?: string) =>
      workerFetch(
        scopedEnv({ ASSETS: broken }),
        new Request("http://worker.test/classroom", {
          headers: { Cookie: session, ...(acceptLanguage ? { "Accept-Language": acceptLanguage } : {}) },
        }),
      );
    const expectHtml = async (acceptLanguage: string | undefined, snippet: string, lang: string) => {
      const res = await failWith(acceptLanguage);
      expect(res.status).toBe(503);
      expect(res.headers.get("Content-Type")).toContain("text/html");
      expect(res.headers.get("Vary")).toBe("Accept-Language");
      const html = await res.text();
      expect(html).toContain(snippet);
      expect(html).toContain(`lang="${lang}"`);
    };
    await expectHtml(undefined, "重新整理", "zh-TW");
    await expectHtml("zh-TW,zh;q=0.9", "重新整理", "zh-TW");
    await expectHtml("zh-CN,zh;q=0.9,en;q=0.8", "重新整理", "zh-TW");
    await expectHtml("zh, en;q=0.5", "重新整理", "zh-TW");
    await expectHtml("zh-Hant, en;q=0.9", "重新整理", "zh-TW");
    await expectHtml("en-US,en;q=0.9", "Please refresh", "en");
    await expectHtml("it-IT,it;q=0.9,en;q=0.5", "Please refresh", "en");
    await expectHtml("es-419,es;q=0.8", "Recarga", "es");
    await expectHtml("es;q=0.5, en;q=0.6, es-MX;q=1", "Recarga", "es");
    await expectHtml("en;q=abc, es;q=0.9", "Recarga", "es");
    await expectHtml("ja-JP,ja;q=0.9", "再読み込み", "ja");
    await expectHtml("en;q=0.1, ja;q=0.9", "再読み込み", "ja");
    await expectHtml("it, ja;q=0.9", "再読み込み", "ja");
    await expectHtml("de-DE,de;q=1", "Bitte lade sie neu", "de");
    await expectHtml("fr-FR,fr;q=0.9", "actualiser", "fr");
    await expectHtml("pt-BR,pt;q=0.9", "Atualize", "pt");
    await expectHtml("ko-KR,ko;q=0.9", "새로 고침", "ko");
    await expectHtml("th-TH,th;q=0.9", "รีเฟรช", "th");
    await expectHtml("*", "重新整理", "zh-TW");
    await expectHtml("it-IT,it;q=1", "重新整理", "zh-TW");
    await expectHtml("en;q=0", "重新整理", "zh-TW");
  });

  test("a differently-cased marker id is still injected instead of silently no-oping (#725)", async () => {
    const mixedCase = {
      fetch: async (): Promise<Response> =>
        new Response(SHELL.replace('id="theme-bootstrap"', 'id="Theme-Bootstrap"'), {
          headers: { "Content-Type": "text/html; charset=utf-8" },
        }),
    };
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const { id, session } = await signup("bootstrap-mixedcase@socrates.tw", JSON.stringify({ theme: "dark" }), {
        ip: "198.51.100.12",
      });
      const res = await workerFetch(
        scopedEnv({ ASSETS: mixedCase }),
        new Request("http://worker.test/classroom", { headers: { Cookie: session } }),
      );
      const html = await htmlOf(res);
      expect(prefsPayloadOf(html)).toEqual({ userId: id, preferences: { theme: "dark" } });
      expect(html.indexOf("bootstrap-prefs")).toBeLessThan(html.indexOf('id="Theme-Bootstrap"'));
      expect(warn.mock.calls.filter(([message]) => String(message).includes("theme-bootstrap"))).toHaveLength(0);
      expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    } finally {
      warn.mockRestore();
    }
  });

  test("the injected shell drops the asset Content-Length that no longer matches the rewritten body", async () => {
    const withLength = {
      fetch: async (): Promise<Response> => {
        const shell = new Response(SHELL, { headers: { "Content-Type": "text/html; charset=utf-8" } });
        shell.headers.set("Content-Length", String(SHELL.length));
        return shell;
      },
    };
    const { session } = await signup("bootstrap-length@socrates.tw", JSON.stringify({ theme: "dark" }), {
      ip: "198.51.100.13",
    });
    const res = await workerFetch(
      scopedEnv({ ASSETS: withLength }),
      new Request("http://worker.test/classroom", { headers: { Cookie: session } }),
    );
    expect(res.headers.get("Content-Length")).toBeNull();
    const html = await htmlOf(res);
    expect(html).toContain('id="bootstrap-prefs"');
    expect(html.length).toBeGreaterThan(SHELL.length);
  });

  test("a shell missing the theme-bootstrap marker passes through with an observability warning", async () => {
    const markerless = {
      fetch: async (): Promise<Response> =>
        new Response(
          '<!doctype html><html lang="zh-Hant"><head><meta charset="UTF-8" /><script id="theme-bootstrap-legacy">var __theme = "light";</script></head><body><div id="root"></div></body></html>',
          { headers: { "Content-Type": "text/html; charset=utf-8" } },
        ),
    };
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const { session } = await signup("bootstrap-markerless@socrates.tw", JSON.stringify({ theme: "dark" }), {
        ip: "198.51.100.8",
      });
      const res = await workerFetch(
        scopedEnv({ ASSETS: markerless }),
        new Request("http://worker.test/classroom", { headers: { Cookie: session } }),
      );
      const html = await res.text();
      expect(html).not.toContain('id="bootstrap-prefs"');
      expect(res.headers.get("Cache-Control")).toBeNull();
      expect(warn).toHaveBeenCalled();
      expect(String(warn.mock.calls.at(-1)?.[0])).toContain("theme-bootstrap");
    } finally {
      warn.mockRestore();
    }
  });

  async function skipTourWithoutLocalInvalidation(id: string) {
    await run(env.DB, "UPDATE users SET preferences = $p, preferences_updated_at = $at WHERE id = $id", {
      id,
      p: JSON.stringify({ tourSeen: true }),
      at: "2025-04-12T17:01:00.000Z",
    });
  }

  test("a change to preferences_updated_at refreshes a snapshot cached after a local PATCH (#725)", async () => {
    const ip = "198.51.100.19";
    const { id, session } = await signup("bootstrap-tour@socrates.tw", JSON.stringify({ tourSeen: false }), { ip });
    const shell = async () => prefsPayloadOf(await htmlOf(await navigate(session)));
    expect(await shell()).toEqual({ userId: id, preferences: { tourSeen: false } });
    for (const tourSeen of [true, false]) {
      const response = await call("/api/me/preferences", {
        method: "PATCH",
        headers: { ...json, Cookie: session, "CF-Connecting-IP": ip },
        body: JSON.stringify({ tourSeen }),
      });
      expect(response.status).toBe(200);
      expect(await shell()).toEqual({ userId: id, preferences: { tourSeen } });
    }
    await skipTourWithoutLocalInvalidation(id);
    expect(await shell()).toEqual({ userId: id, preferences: { tourSeen: true } });
  });

  test("a first preferences_updated_at stamp refreshes a cached snapshot without local invalidation (#725)", async () => {
    const { id, session } = await signup("bootstrap-revision@socrates.tw", JSON.stringify({ tourSeen: false }), {
      ip: "198.51.100.42",
    });
    const shell = async () => prefsPayloadOf(await htmlOf(await navigate(session)));
    expect(await shell()).toEqual({ userId: id, preferences: { tourSeen: false } });
    await skipTourWithoutLocalInvalidation(id);
    expect(await shell()).toEqual({ userId: id, preferences: { tourSeen: true } });
  });

  test("unchanged preferences_updated_at reuses the cached value within the TTL even if the JSON changed", async () => {
    const { id, session } = await signup("bootstrap-cache@socrates.tw", JSON.stringify({ theme: "dark" }), {
      ip: "198.51.100.9",
    });
    expect(prefsPayloadOf(await htmlOf(await navigate(session)))).toEqual({
      userId: id,
      preferences: { theme: "dark" },
    });
    await run(env.DB, "UPDATE users SET preferences = $p WHERE id = $id", {
      id,
      p: JSON.stringify({ theme: "light" }),
    });
    expect(prefsPayloadOf(await htmlOf(await navigate(session)))).toEqual({
      userId: id,
      preferences: { theme: "dark" },
    });
  });
});
