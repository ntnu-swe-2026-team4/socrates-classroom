import type { Env as ServerEnv } from "../src/env";
import type { ReportWorkflowParams } from "@socrates/classroom/env";

declare module "cloudflare:test" {
  // The vitest plugin's namespace type loses the DO generic; test code passes
  // the worker env straight into src functions typed on ServerEnv, so pin it.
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
