import { RateLimiter } from "@socrates/auth/rate-limiter";
import { ClassroomEvents } from "@socrates/classroom/classroom-events";
import { ReportWorkflow } from "@socrates/classroom/report-workflow";
import { activityTopicText, participantIsGuest, teacherOfActivity } from "@socrates/classroom/services/members";
import { Chat as DialogueChat } from "@socrates/dialogue/chat";
import { SoloChat } from "@socrates/dialogue/solo-chat";
import { RoutingLedger } from "@socrates/gateway/routing-ledger";
import { SECURITY_HEADERS, SOCRATES_WS_PROTOCOL, requestedProtocols } from "@socrates/contract";
import { routeAgentRequest } from "agents";
import { experimental_registerOpenTelemetry } from "agents/observability";
import { env as bindings } from "cloudflare:workers";
import { principalConnectHook, principalStripHook } from "./edge-auth";
import { createApp } from "./app";
import { serveSpaShell } from "./bootstrap-shell";
import type { Env } from "./env";
import { processTopicTranslationJobs } from "@socrates/classroom/services/topic-translation-jobs";
import { processPendingTopicTasks } from "@socrates/classroom/services/background-tasks";
import { sweepExpiredAnonymousAccounts } from "@socrates/lib";

if (
  bindings.SOCRATES_LOCAL_TRACES === "true" &&
  bindings.ENVIRONMENT === "dev" &&
  bindings.LLM_PROVIDER === "mock" &&
  !bindings.AI
) {
  try {
    experimental_registerOpenTelemetry();
  } catch {
    console.warn("Local Workers tracing is unavailable");
  }
}

const apiApp = createApp();

function withSecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) headers.set(name, value);
  if (response.webSocket) {
    return new Response(null, { status: response.status, headers, webSocket: response.webSocket });
  }
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export class Chat extends DialogueChat {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env, { teacherOfActivity, activityTopicText, participantIsGuest });
  }
}

export { SoloChat, ReportWorkflow, ClassroomEvents, RateLimiter, RoutingLedger };
export type { RpcApp } from "./app";

export default {
  async fetch(request: Request, env: Env, ctx?: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/") || url.pathname === "/health") {
      return apiApp(request, env, ctx);
    }
    if (!url.pathname.startsWith("/agents/")) {
      return serveSpaShell(request, env);
    }
    try {
      const response = await routeAgentRequest(request, env, {
        cors: false,
        onBeforeConnect: principalConnectHook(env),
        onBeforeRequest: principalStripHook(),
      });
      if (response === null) return withSecurityHeaders(new Response("Not found", { status: 404 }));
      if (response.status === 101 && response.webSocket && requestedProtocols(request).has(SOCRATES_WS_PROTOCOL)) {
        return new Response(null, {
          status: 101,
          webSocket: response.webSocket,
          headers: { "Sec-WebSocket-Protocol": SOCRATES_WS_PROTOCOL, ...SECURITY_HEADERS },
        });
      }
      return withSecurityHeaders(response);
    } catch (error) {
      console.error("chat request failed", error);
      return withSecurityHeaders(Response.json({ error: "internal_error" }, { status: 500 }));
    }
  },
  async scheduled(_controller: ScheduledController, env: Env): Promise<void> {
    await Promise.all([
      processTopicTranslationJobs(env),
      processPendingTopicTasks(env),
      sweepExpiredAnonymousAccounts(env.DB),
    ]);
  },
} satisfies ExportedHandler<Env>;
