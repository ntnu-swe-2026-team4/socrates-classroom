import { RateLimiter } from "@socrates/auth/rate-limiter";
import { ClassroomEvents } from "@socrates/classroom/classroom-events";
import { ReportRunner } from "@socrates/classroom/report-runner";
import { appendLiveEntries, saveLiveProgress } from "@socrates/classroom/services/activity-live";
import { activityTopicText, participantOf, teacherOfActivity } from "@socrates/classroom/services/members";
import { Chat as DialogueChat } from "@socrates/dialogue/chat";
import { SoloChat } from "@socrates/dialogue/solo-chat";
import { RoutingLedger } from "@socrates/gateway/routing-ledger";
import { routeAgentRequest } from "agents";
import { principalConnectHook, principalStripHook } from "./edge-auth";
import { createApp } from "./app";
import type { Env } from "./env";
import { processTopicTranslationJobs } from "@socrates/classroom/services/topic-translation-jobs";

const apiApp = createApp();

export class Chat extends DialogueChat {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env, {
      liveProgressSink: { append: appendLiveEntries, save: saveLiveProgress },
      teacherOfActivity,
      activityTopicText,
      participantOf,
    });
  }
}

export { SoloChat, ReportRunner, ClassroomEvents, RateLimiter, RoutingLedger };
export type { RpcApp } from "./app";

export default {
  async fetch(request: Request, env: Env, ctx?: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/") || url.pathname === "/health") {
      return apiApp.fetch(request, env, ctx);
    }
    try {
      return (
        (await routeAgentRequest(request, env, {
          cors: false,
          onBeforeConnect: principalConnectHook(env),
          onBeforeRequest: principalStripHook(),
        })) ?? new Response("Not found", { status: 404 })
      );
    } catch (error) {
      console.error("chat request failed", error);
      return Response.json({ error: "internal_error" }, { status: 500 });
    }
  },
  async scheduled(_controller: ScheduledController, env: Env): Promise<void> {
    await processTopicTranslationJobs(env);
  },
} satisfies ExportedHandler<Env>;
