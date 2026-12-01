import { routeAgentRequest } from "agents";
import { createApp } from "./app";
import { Chat } from "./dialogue/chat";
import { SoloChat } from "./dialogue/solo-chat";
import { ClassroomEvents } from "./classroom/classroom-events";
import { ReportRunner } from "./classroom/report-runner";
import { RateLimiter } from "./identity/rate-limiter";
import { RoutingLedger } from "./llm/routing-ledger";
import type { Env } from "./env";

export { Chat, SoloChat, ReportRunner, ClassroomEvents, RateLimiter, RoutingLedger };
export type { RpcApp } from "./app";

export default {
  async fetch(request: Request, env: Env, ctx?: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/") || url.pathname === "/health") {
      return createApp().fetch(request, env, ctx);
    }
    try {
      return (await routeAgentRequest(request, env, { cors: false })) ?? new Response("Not found", { status: 404 });
    } catch (error) {
      console.error("chat request failed", error);
      return Response.json({ error: "internal_error" }, { status: 500 });
    }
  },
} satisfies ExportedHandler<Env>;
