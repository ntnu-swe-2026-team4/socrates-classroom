import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import {
  GuestSoloSessionSchema,
  LOCAL_DEV_SECURITY_HEADERS,
  SECURITY_HEADERS,
  SOCRATES_WS_PROTOCOL,
} from "@socrates/contract";
import { beforeAll, describe, expect, inject, test } from "vitest";
import { call, cookieOf, scopedEnv, workerFetch } from "./helpers";

const SHELL =
  '<!doctype html><html lang="zh-Hant"><head><script id="theme-bootstrap">var t=1;</script></head><body><div id="root"></div></body></html>';

const DEV_SHELL = SHELL.replace("<head>", '<head><script type="module" src="/@vite/client"></script>');

const assetsShell = {
  fetch: async (request: Request): Promise<Response> => {
    const url = new URL(request.url);
    if (url.pathname === "/favicon.ico") return new Response("icon");
    return new Response(SHELL, { headers: { "Content-Type": "text/html; charset=utf-8" } });
  },
};

const devAssetsShell = {
  fetch: async (): Promise<Response> =>
    new Response(DEV_SHELL, { headers: { "Content-Type": "text/html; charset=utf-8" } }),
};

function expectSecurityHeaders(res: Response): void {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    expect(res.headers.get(name), name).toBe(value);
  }
  const csp = res.headers.get("Content-Security-Policy") ?? "";
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp.match(/script-src ([^;]+);/)?.[1]).not.toContain("unsafe-inline");
}

describe("security response headers (#739)", () => {
  test("API responses carry the contract security headers", async () => {
    const health = await call("/health");
    expect(health.status).toBe(200);
    expectSecurityHeaders(health);

    const providers = await call("/api/auth/providers");
    expect(providers.status).toBe(200);
    expectSecurityHeaders(providers);
  });

  test("API error responses carry the security headers", async () => {
    const unauthenticated = await call("/api/classrooms");
    expect(unauthenticated.status).toBe(401);
    expectSecurityHeaders(unauthenticated);

    const unknown = await call("/api/definitely-not-a-route");
    expect(unknown.status).toBe(404);
    expectSecurityHeaders(unknown);
  });

  test("the injected SPA shell carries the security headers", async () => {
    const res = await workerFetch(scopedEnv({ ASSETS: assetsShell }), new Request("http://worker.test/classroom"));
    expect(res.status).toBe(200);
    expectSecurityHeaders(res);
  });

  test("root-level asset passthrough responses carry the security headers", async () => {
    const res = await workerFetch(scopedEnv({ ASSETS: assetsShell }), new Request("http://worker.test/favicon.ico"));
    expect(res.status).toBe(200);
    expectSecurityHeaders(res);
    expect(await res.text()).toBe("icon");
  });

  test("the shell failure page carries the security headers", async () => {
    const broken = {
      fetch: async (): Promise<Response> => {
        throw new Error("assets down");
      },
    };
    const res = await workerFetch(scopedEnv({ ASSETS: broken }), new Request("http://worker.test/classroom"));
    expect(res.status).toBe(503);
    expectSecurityHeaders(res);
  });

  test("the CSP is identical across worker responses so the asset-layer header never conflicts", async () => {
    const health = await call("/health");
    const shell = await workerFetch(scopedEnv({ ASSETS: assetsShell }), new Request("http://worker.test/"));
    expect(health.headers.get("Content-Security-Policy")).toBe(shell.headers.get("Content-Security-Policy"));
    expect(health.headers.get("Content-Security-Policy")).toBe(SECURITY_HEADERS["Content-Security-Policy"]);
  });

  test("the local Vite dev shell relaxes script-src so Vite tooling stays allowed", async () => {
    for (const host of ["localhost", "127.0.0.1"]) {
      const res = await workerFetch(scopedEnv({ ASSETS: devAssetsShell }), new Request(`http://${host}:5173/`));
      expect(res.status).toBe(200);
      for (const [name, value] of Object.entries(LOCAL_DEV_SECURITY_HEADERS)) {
        expect(res.headers.get(name), `${host} ${name}`).toBe(value);
      }
      const csp = res.headers.get("Content-Security-Policy") ?? "";
      expect(csp.match(/script-src ([^;]+);/)?.[1]).toContain("unsafe-inline");
      expect(csp).toContain("frame-ancestors 'none'");
    }
  });

  test("a built shell served from localhost keeps the strict script-src policy", async () => {
    for (const host of ["localhost", "127.0.0.1"]) {
      const res = await workerFetch(scopedEnv({ ASSETS: assetsShell }), new Request(`http://${host}:4173/`));
      expect(res.status).toBe(200);
      expectSecurityHeaders(res);
    }

    const deployed = await workerFetch(scopedEnv({ ASSETS: assetsShell }), new Request("http://worker.test/"));
    const deployedScriptSrc = (deployed.headers.get("Content-Security-Policy") ?? "").match(/script-src ([^;]+);/)?.[1];
    expect(deployedScriptSrc).toBeDefined();
    expect(deployedScriptSrc).not.toContain("unsafe-inline");
  });
});

describe("security response headers on the /agents/* control plane (#739)", () => {
  beforeAll(async () => {
    await applyD1Migrations(env.DB, inject("d1Migrations"));
  });

  test("the agents branch 404 carries the security headers", async () => {
    const res = await workerFetch(env, new Request("http://worker.test/agents/chat"));
    expect(res.status).toBe(404);
    expect(await res.text()).toBe("Not found");
    expectSecurityHeaders(res);
  });

  test("routeAgentRequest responses carry the security headers", async () => {
    const invalidNamespace = await workerFetch(env, new Request("http://worker.test/agents/unknown-namespace/agent"));
    expect(invalidNamespace.status).toBe(400);
    expectSecurityHeaders(invalidNamespace);

    const notImplemented = await workerFetch(env, new Request("http://worker.test/agents/chat/some-thread"));
    expect(notImplemented.status).toBe(404);
    expectSecurityHeaders(notImplemented);
  });

  test("an agents routing failure carries the security headers", async () => {
    const broken = scopedEnv({
      Chat: {
        idFromName: () => {
          throw new Error("routing unavailable");
        },
      },
    });
    const res = await workerFetch(broken, new Request("http://worker.test/agents/chat/some-thread"));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "internal_error" });
    expectSecurityHeaders(res);
  });

  test("the websocket upgrade response carries the security headers", async () => {
    const started = await call("/api/solo/guest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const session = GuestSoloSessionSchema.parse(await started.json());
    const res = await workerFetch(
      env,
      new Request(`http://worker.test/agents/solo-chat/guest:${session.guestId}:${session.threadId}`, {
        headers: {
          Upgrade: "websocket",
          "Sec-WebSocket-Protocol": SOCRATES_WS_PROTOCOL,
          Origin: "http://worker.test",
          Cookie: cookieOf(started),
        },
      }),
    );
    expect(res.status).toBe(101);
    expect(res.headers.get("Sec-WebSocket-Protocol")).toBe(SOCRATES_WS_PROTOCOL);
    expectSecurityHeaders(res);
    res.webSocket?.accept();
    res.webSocket?.close();
  });
});
