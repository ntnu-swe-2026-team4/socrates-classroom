import { RateLimiter } from "@socrates/auth/rate-limiter";
import { ClassroomEvents } from "@socrates/classroom/classroom-events";
import { ReportWorkflow } from "@socrates/classroom/report-workflow";
import { activityTopicText, teacherOfActivity } from "@socrates/classroom/services/members";
import { Chat as DialogueChat } from "@socrates/dialogue/chat";
import { SoloChat } from "@socrates/dialogue/solo-chat";
import { RoutingLedger } from "@socrates/gateway/routing-ledger";
import { SOCRATES_WS_PROTOCOL, requestedProtocols } from "@socrates/contract";
import { routeAgentRequest } from "agents";
import { principalConnectHook, principalStripHook } from "./edge-auth";
import { createApp } from "./app";
import { serveSpaShell } from "./bootstrap-shell";
import type { Env } from "./env";
import { processTopicTranslationJobs } from "@socrates/classroom/services/topic-translation-jobs";

const apiApp = createApp();

const SHELL_FAILURE_HTML = `<!doctype html><html lang="zh-Hant"><head><meta charset="UTF-8"><title>載入失敗</title></head><body><p>頁面載入失敗，請重新整理。</p></body></html>`;

export class Chat extends DialogueChat {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env, { teacherOfActivity, activityTopicText });
  }
}

export { SoloChat, ReportWorkflow, ClassroomEvents, RateLimiter, RoutingLedger };
export type { RpcApp } from "./app";

export default {
  async fetch(request: Request, env: Env, ctx?: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/") || url.pathname === "/health") {
      return apiApp.fetch(request, env, ctx);
    }
    if (!url.pathname.startsWith("/agents/")) {
      try {
        return await serveSpaShell(request, env);
      } catch (error) {
        console.error("shell bootstrap failed", error);
        return new Response(SHELL_FAILURE_HTML, {
          status: 503,
          headers: { "Content-Type": "text/html; charset=utf-8", "Retry-After": "5" },
        });
      }
    }
    try {
      const response = await routeAgentRequest(request, env, {
        cors: false,
        onBeforeConnect: principalConnectHook(env),
        onBeforeRequest: principalStripHook(),
      });
      if (response === null) return new Response("Not found", { status: 404 });
      // RFC 6455 subprotocol negotiation: the browser fails any handshake whose requested subprotocols go
      // unacknowledged, so the 101 MUST echo socrates.v2 back when the client offered it.
      if (response.status === 101 && response.webSocket && requestedProtocols(request).has(SOCRATES_WS_PROTOCOL)) {
        return new Response(null, {
          status: 101,
          webSocket: response.webSocket,
          headers: { "Sec-WebSocket-Protocol": SOCRATES_WS_PROTOCOL },
        });
      }
      return response;
    } catch (error) {
      console.error("chat request failed", error);
      return Response.json({ error: "internal_error" }, { status: 500 });
    }
  },
  async scheduled(_controller: ScheduledController, env: Env): Promise<void> {
    await processTopicTranslationJobs(env);
  },
} satisfies ExportedHandler<Env>;
