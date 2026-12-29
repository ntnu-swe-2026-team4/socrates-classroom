import { ORPCError } from "@orpc/client";
import { OpenAPIHandler } from "@orpc/openapi/fetch";
import { ValidationError } from "@orpc/server";
import { ResponseHeadersPlugin } from "@orpc/server/plugins";
import type { AuthContext, AuthPorts } from "@socrates/auth/orpc/ports";
import { createAuthRouter } from "@socrates/auth/orpc/router";
import type { ClassroomContext, ClassroomPorts } from "@socrates/classroom/orpc/ports";
import { createClassroomRouter } from "@socrates/classroom/orpc/router";
import { ApiError, schemaApiErrorOf } from "@socrates/contract";
import { isRestMeta, type RestContext, type RestMeta } from "@socrates/contract/orpc";
import type { DialogueContext, DialoguePorts } from "@socrates/dialogue/orpc/ports";
import { dialogueCallerIdentifierOf } from "@socrates/dialogue/orpc/ports";
import { createDialogueRouter } from "@socrates/dialogue/orpc/router";
import { fail } from "@socrates/lib";
import { enforceRestRateLimit } from "@socrates/lib/http";
import { localize } from "@socrates/lib/messages";
import { ZodError } from "zod";
import type { Env } from "./env";
import { authDevHandlers, authPortsOf, handleOAuthRedirects } from "./orpc-auth";

export type { AuthPorts, ClassroomPorts, DialoguePorts };

export interface ServerOrpcContext extends AuthContext, ClassroomContext, DialogueContext {}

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
    idempotencyKey: request.headers.get("Idempotency-Key") ?? undefined,
    waitUntil,
    resHeaders,
  };
}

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

export function dialoguePortsOf(env: Env): DialoguePorts {
  return {
    db: env.DB,
    llm: env,
    soloChat: env.SoloChat,
    rateLimiter: env,
    authSecret: env.AUTH_SECRET ?? "",
    environment: env.ENVIRONMENT,
  };
}

function enforceRestMeta(context: RestContext, meta: RestMeta): void {
  const principal = context.principal;
  if (meta.auth === "user" || meta.auth === "admin") {
    if (principal.kind === "disabled") fail(403, "account_disabled");
    if (principal.kind !== "ok") fail(401, "unauthorized");
    if (meta.auth === "admin" && (!principal.user.isAdmin || principal.user.isAnonymous)) fail(403, "forbidden");
    if (meta.gate === "claimed" && principal.user.isAnonymous) fail(403, "forbidden");
    if (meta.gate === "verified" && !principal.user.emailVerified) fail(403, "email_unverified");
    return;
  }
  if (meta.gate === "verified" && principal.kind === "ok" && !principal.user.emailVerified) {
    fail(403, "email_unverified");
  }
}

const serverRouter = {
  ...createAuthRouter(authDevHandlers),
  ...createClassroomRouter(),
  ...createDialogueRouter(),
};

const openApiHandler = new OpenAPIHandler<ServerOrpcContext>(serverRouter, {
  plugins: [new ResponseHeadersPlugin<ServerOrpcContext>()],
  clientInterceptors: [
    async ({ context, procedure, next }) => {
      const meta = procedure["~orpc"].meta;
      if (isRestMeta(meta)) {
        enforceRestMeta(context, meta);
        await enforceRestRateLimit(
          context.authPorts.rateLimiter,
          context.principal,
          context.connectingIp,
          meta.rateLimit,
          () => dialogueCallerIdentifierOf(context),
        );
      }
      return next();
    },
  ],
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
          const issues = error.cause instanceof ValidationError ? error.cause.issues : [];
          const declared = schemaApiErrorOf(issues);
          if (declared) {
            throw new ORPCError(declared.code, {
              status: declared.status,
              message: localize(declared.code, interceptorContext.lang, declared.vars),
            });
          }
          throw new ORPCError("validation", {
            status: 422,
            message: localize("validation", interceptorContext.lang),
          });
        }
        if (error instanceof ORPCError) {
          throw error;
        }
        console.error("[api] unhandled", error);
        throw new ORPCError("internal_error", {
          status: 500,
          message: localize("internal_error", interceptorContext.lang),
        });
      }
    },
  ],
});

export type OrpcHandler = typeof openApiHandler;

export async function handleOrpc(request: Request, env: Env, context: RestContext): Promise<Response | undefined> {
  const authPorts = authPortsOf(env);
  const oauth = await handleOAuthRedirects(request, authPorts, context);
  if (oauth) return oauth;
  const serverContext: ServerOrpcContext = {
    ...context,
    authPorts,
    classroomPorts: classroomPortsOf(env),
    dialoguePorts: dialoguePortsOf(env),
  };
  const { matched, response } = await openApiHandler.handle(request, { context: serverContext, prefix: "/api" });
  return matched ? response : undefined;
}
