import { ApiError, SECURITY_HEADERS } from "@socrates/contract";
import { localize } from "@socrates/lib/messages";
import { httpStatusOf, normalizeLang } from "@socrates/lib/http";
import { seedFixture } from "./seed";
import { cookieValue, lookupSession, SESSION_COOKIE } from "@socrates/lib/session";
import { classroomEventsUpgrade } from "@socrates/classroom/classroom-events";
import { handleOrpc, restContextOf } from "./orpc";
import type { RestPrincipal } from "@socrates/contract/orpc";
import { isDev } from "./orpc-auth";
import { FAIL_FAST_SECRETS, type Env } from "./env";
import { timingSafeEqual } from "@socrates/lib/crypto";

export type RpcApp = (request: Request, env: Env, ctx?: ExecutionContext) => Promise<Response>;

const API_HEADERS = { "Content-Type": "application/json; charset=utf-8" };

function apiResponse(status: number, body: unknown, dev: boolean, cache: boolean): Response {
  const headers = new Headers({ ...API_HEADERS, ...SECURITY_HEADERS });
  if (cache) headers.set("Cache-Control", "private, no-store");
  if (dev) headers.set("X-Robots-Tag", "noindex, nofollow");
  return new Response(JSON.stringify(body), { status, headers });
}

function withSecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) headers.set(name, value);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
    webSocket: response.webSocket,
  });
}

function errorResponse(error: unknown, lang: ReturnType<typeof normalizeLang>, dev: boolean): Response {
  if (error instanceof ApiError) {
    const status = httpStatusOf(error.status) ?? 500;
    return apiResponse(status, { message: localize(error.code, lang, error.vars), code: error.code }, dev, true);
  }
  console.error("[api] unhandled", error);
  return apiResponse(500, { message: localize("internal_error", lang), code: "internal_error" }, dev, true);
}

function notFoundResponse(lang: ReturnType<typeof normalizeLang>, dev: boolean): Response {
  return apiResponse(404, { message: localize("not_found", lang), code: "not_found" }, dev, true);
}

export function createApp(): RpcApp {
  return async (request, env, ctx) => {
    const url = new URL(request.url);
    const dev = isDev(env);
    const lang = normalizeLang(request.headers.get("Accept-Language") ?? undefined);

    if (request.method === "GET" && url.pathname === "/health") {
      const headers = new Headers({ "Content-Type": "application/json; charset=utf-8", ...SECURITY_HEADERS });
      if (dev) headers.set("X-Robots-Tag", "noindex, nofollow");
      return new Response(
        JSON.stringify(dev ? { ok: true, warnings: FAIL_FAST_SECRETS.filter((key) => !env[key]) } : { ok: true }),
        { headers },
      );
    }

    if (!url.pathname.startsWith("/api/")) return notFoundResponse(lang, dev);

    if (request.method === "POST" && url.pathname === "/api/dev/seed") {
      if (!dev) return notFoundResponse(lang, dev);
      const token = request.headers.get("x-seed-token") ?? "";
      const allowed = !!env.SEED_TOKEN && timingSafeEqual(token, env.SEED_TOKEN);
      if (!allowed) return notFoundResponse(lang, dev);
      await seedFixture(env.DB);
      return apiResponse(200, { seeded: true }, dev, true);
    }

    const lookup = await lookupSession(env, cookieValue(request.headers.get("Cookie") ?? undefined, SESSION_COOKIE));

    const principal: RestPrincipal =
      lookup.kind === "ok"
        ? {
            kind: "ok",
            user: lookup.session.user,
            version: lookup.session.version,
            expiresAt: lookup.session.expiresAt,
          }
        : lookup;

    if (request.method === "GET" && /^\/api\/classrooms\/[^/]+\/events$/.test(url.pathname)) {
      if (principal.kind === "disabled") {
        return apiResponse(403, { message: localize("account_disabled", lang), code: "account_disabled" }, dev, true);
      }
      if (principal.kind !== "ok") {
        return apiResponse(401, { message: localize("unauthorized", lang), code: "unauthorized" }, dev, true);
      }
      if (!principal.user.emailVerified) {
        return apiResponse(403, { message: localize("email_unverified", lang), code: "email_unverified" }, dev, true);
      }
      const classroomId = url.pathname.split("/")[3] ?? "";
      return withSecurityHeaders(
        await classroomEventsUpgrade(
          { db: env.DB, classroomEvents: env.ClassroomEvents },
          classroomId,
          principal.user,
          { version: principal.version, expiresAt: principal.expiresAt },
          request,
        ).catch((error: unknown) => errorResponse(error, lang, dev)),
      );
    }

    const context = restContextOf(request, principal, lang, ctx ? (promise) => ctx.waitUntil(promise) : undefined, dev);
    try {
      const response = await handleOrpc(request, env, context);
      if (response) return withSecurityHeaders(response);
    } catch (error) {
      return errorResponse(error, lang, dev);
    }
    return notFoundResponse(lang, dev);
  };
}
