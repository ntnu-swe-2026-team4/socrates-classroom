import { OpenAPIHandler } from "@orpc/openapi/fetch";
import { ResponseHeadersPlugin } from "@orpc/server/plugins";
import { ORPCError } from "@orpc/client";
import { ApiError } from "@socrates/contract";
import { localize } from "@socrates/lib/messages";
import { ZodError } from "zod";
import { fail } from "@socrates/lib";
import type { RestContext, RestMeta } from "@socrates/contract/orpc";
import { classroomRouter } from "@socrates/classroom/orpc/router";
import { dialogueRouter } from "@socrates/dialogue/orpc/router";
import { authRouter } from "@socrates/auth/orpc/router";
import type { AuthPorts } from "@socrates/auth/orpc/ports";
import type { ClassroomPorts } from "@socrates/classroom/orpc/ports";
import type { DialoguePorts } from "@socrates/dialogue/orpc/ports";
import type { Env } from "./env";
import { authDevHandlersOf, authPortsOf, handleOAuthRedirects } from "./orpc-auth";

export type { ClassroomPorts, DialoguePorts, AuthPorts };

/**
 * Build the per-request oRPC context snapshot from the Worker request. The
 * session lookup and email-verified gate run before this function is called
 * (see app.ts); the snapshot carries the resolved principal onward.
 */
export function restContextOf(
  request: Request,
  principal: RestContext["principal"],
  lang: RestContext["lang"],
  waitUntil: ((promise: Promise<unknown>) => void) | undefined,
  dev: boolean,
): RestContext {
  const resHeaders = new Headers({ "Cache-Control": "private, no-store" });
  if (dev) resHeaders.set("X-Robots-Tag", "noindex, nofollow");
  return {
    lang,
    principal,
    cookieHeader: request.headers.get("Cookie") ?? undefined,
    url: request.url,
    connectingIp: request.headers.get("CF-Connecting-IP") ?? undefined,
    request,
    waitUntil,
    resHeaders,
  };
}

/** Ports wired from the Worker Env for the classroom domain (narrow view). */
export function classroomPortsOf(env: Env): ClassroomPorts {
  return {
    db: env.DB,
    chat: env.Chat,
    classroomEvents: env.ClassroomEvents,
    llm: env,
    rateLimiter: env,
    publicBaseUrl: env.PUBLIC_BASE_URL,
    authSecret: env.AUTH_SECRET ?? "",
    environment: env.ENVIRONMENT,
  };
}

/** Ports wired from the Worker Env for the dialogue domain (narrow view). */
export function dialoguePortsOf(env: Env): DialoguePorts {
  return {
    db: env.DB,
    llm: env,
    soloChat: env.SoloChat,
    rateLimiter: env,
    connectingIp: undefined,
    authSecret: env.AUTH_SECRET ?? "",
    environment: env.ENVIRONMENT,
  };
}

/**
 * The merged oRPC router serving auth + classroom + dialogue procedures over
 * REST (contract-declared route paths under /api).
 */
export function orpcRouterOf(env: Env, context: RestContext) {
  const ports = authPortsOf(env);
  return {
    ...authRouter(ports, context, authDevHandlersOf(ports, context)),
    ...classroomRouter(classroomPortsOf(env), context),
    ...dialogueRouter(dialoguePortsOf(env), context),
  };
}

export type OrpcHandler = OpenAPIHandler<RestContext>;

/** Meta gate run before input validation: mirrors the old Hono guard ordering
 * (auth checks fire before zod validation) using the contract's RestMeta. */
function metaGateOf(context: RestContext) {
  return async (options: { procedure: unknown; next: () => Promise<unknown> }) => {
    const meta = (options.procedure as { "~orpc"?: { meta?: RestMeta } })["~orpc"]?.meta;
    if (meta && (meta.auth === "user" || meta.auth === "admin")) {
      const principal = context.principal;
      if (principal.kind === "disabled") fail(403, "account_disabled");
      if (principal.kind !== "ok") fail(401, "unauthorized");
      if (meta.gate === "verified" && !principal.user.emailVerified) fail(403, "email_unverified");
      if (meta.auth === "admin" && !principal.user.isAdmin) fail(403, "forbidden");
    }
    return options.next();
  };
}

/** Handler is constructed once at module load; the router is swapped in per
 * request via `handle`'s options is not supported, so the handler is instead
 * created per request in `handleOrpc` below with the composed router. */
export async function handleOrpc(request: Request, env: Env, context: RestContext): Promise<Response | undefined> {
  const oauth = await handleOAuthRedirects(request, authPortsOf(env), context);
  if (oauth) return oauth;
  const handler = new OpenAPIHandler<RestContext>(orpcRouterOf(env, context), {
    plugins: [new ResponseHeadersPlugin<RestContext>()],
    clientInterceptors: [metaGateOf(context)],
    interceptors: [
      async ({ context: interceptorContext, next }) => {
        try {
          return await next();
        } catch (error) {
          if (error instanceof ZodError) {
            throw new ORPCError("validation", {
              status: 422,
              message: localize("validation", interceptorContext.lang),
            });
          }
          if (error instanceof ApiError) {
            throw new ORPCError(error.code, {
              status: error.status,
              message: localize(error.code, interceptorContext.lang, error.vars),
            });
          }
          if (error instanceof ORPCError && error.code === "BAD_REQUEST" && !error.defined) {
            throw new ORPCError("validation", {
              status: 422,
              message: localize("validation", interceptorContext.lang),
            });
          }
          throw error;
        }
      },
    ],
    rootInterceptors: [
      async ({ next }) => {
        const result = await next();
        if (result.matched && result.response.status === 200 && result.response.body === undefined) {
          return { ...result, response: { ...result.response, status: 204 } };
        }
        return result;
      },
    ],
  });
  const { matched, response } = await handler.handle(request, { context, prefix: "/api" });
  return matched ? response : undefined;
}
