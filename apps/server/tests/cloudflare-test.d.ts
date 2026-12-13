import type { Env as ServerEnv } from "../src/env";
import type { ReportWorkflowParams } from "@socrates/classroom/env";

declare module "cloudflare:test" {
  interface ProvidedEnv extends ServerEnv {
    REPORT_WORKFLOW: Workflow<ReportWorkflowParams>;
    Chat: DurableObjectNamespace<import("@socrates/dialogue/chat").Chat>;
    SoloChat: DurableObjectNamespace<import("@socrates/dialogue/solo-chat").SoloChat>;
    RateLimiter: DurableObjectNamespace<import("@socrates/auth/rate-limiter").RateLimiter>;
    RoutingLedger: DurableObjectNamespace<import("@socrates/gateway/routing-ledger").RoutingLedger>;
  }
}

declare global {
  namespace Cloudflare {
    interface Env extends ServerEnv {
      REPORT_WORKFLOW: Workflow<ReportWorkflowParams>;
      Chat: DurableObjectNamespace<import("@socrates/dialogue/chat").Chat>;
      SoloChat: DurableObjectNamespace<import("@socrates/dialogue/solo-chat").SoloChat>;
      RateLimiter: DurableObjectNamespace<import("@socrates/auth/rate-limiter").RateLimiter>;
      RoutingLedger: DurableObjectNamespace<import("@socrates/gateway/routing-ledger").RoutingLedger>;
    }
  }
}
