import { OpenAPIHandler } from "@orpc/openapi/fetch";
import { ResponseHeadersPlugin } from "@orpc/server/plugins";
import type { RestContext } from "@socrates/contract/orpc";
import { classroomRouter } from "@socrates/classroom/orpc/router";
import { dialogueRouter } from "@socrates/dialogue/orpc/router";
import type { ClassroomPorts } from "@socrates/classroom/orpc/ports";
import type { DialoguePorts } from "@socrates/dialogue/orpc/ports";
import type { Env } from "./env";

export type { ClassroomPorts, DialoguePorts };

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
): RestContext {
  return {
    lang,
    principal,
    cookieHeader: request.headers.get("Cookie") ?? undefined,
    url: request.url,
    connectingIp: request.headers.get("CF-Connecting-IP") ?? undefined,
    request,
    waitUntil,
    resHeaders: undefined,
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
 * The merged oRPC router serving classroom + dialogue procedures over REST
 * (contract-declared route paths under /api).
 */
export function orpcRouterOf(env: Env, context: RestContext) {
  return {
    ...classroomRouter(classroomPortsOf(env), context),
    ...dialogueRouter(dialoguePortsOf(env), context),
  };
}

export type OrpcHandler = OpenAPIHandler<RestContext>;

/** Handler is constructed once at module load; the router is swapped in per
 * request via `handle`'s options is not supported, so the handler is instead
 * created per request in `handleOrpc` below with the composed router. */
export async function handleOrpc(request: Request, env: Env, context: RestContext): Promise<Response | undefined> {
  const handler = new OpenAPIHandler<RestContext>(orpcRouterOf(env, context), {
    plugins: [new ResponseHeadersPlugin<RestContext>()],
  });
  const { matched, response } = await handler.handle(request, { context });
  return matched ? response : undefined;
}
