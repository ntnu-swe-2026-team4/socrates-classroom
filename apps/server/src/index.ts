import { routeAgentRequest } from "agents";
import { createApp } from "./app";
import { Chat as DialogueChat } from "@socrates/dialogue/chat";
import { SoloChat as DialogueSoloChat } from "@socrates/dialogue/solo-chat";
import { appendLiveEntries, saveLiveProgress } from "@socrates/classroom/services/activity-live";
import { participantOf } from "@socrates/classroom/services/members";
import { ClassroomEvents } from "@socrates/classroom/classroom-events";
import { ReportRunner } from "@socrates/classroom/report-runner";
import { RateLimiter } from "@socrates/auth/rate-limiter";
import { RoutingLedger } from "@socrates/gateway/routing-ledger";
import type { LiveProgressSink } from "@socrates/dialogue/live-progress-types";
import type { Env } from "./env";

function liveProgressSinkOf(): LiveProgressSink {
  return {
    append: (progress, entries) => appendLiveEntries(progress, entries),
    save: (db, activityId, participantId, progress) => saveLiveProgress(db, activityId, participantId, progress),
  };
}

export class Chat extends DialogueChat {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env, { liveProgressSink: liveProgressSinkOf(), participantOf });
  }
}

export class SoloChat extends DialogueSoloChat {}

export { ReportRunner, ClassroomEvents, RateLimiter, RoutingLedger };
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
