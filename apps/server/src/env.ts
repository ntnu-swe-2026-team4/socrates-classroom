import type { IdentityEnv } from "@socrates/auth/env";
import type { ClassroomEnv } from "@socrates/classroom/env";
import type { DialogueEnv } from "@socrates/dialogue/env";
import type { RateLimiterBindings, RequestVars } from "@socrates/lib/http";
import type { Context } from "hono";

export type { EmailAddress, EmailMessageBuilder, SendEmailBinding } from "@socrates/lib/mail-types";

export const FAIL_FAST_SECRETS = ["AUTH_SECRET", "BYOK_ENC_KEY"] as const;

export interface Env extends IdentityEnv, ClassroomEnv, DialogueEnv, RateLimiterBindings {
  ASSETS: Fetcher;
  Chat: DurableObjectNamespace<import("@socrates/dialogue/chat").Chat>;
  SoloChat: DurableObjectNamespace<import("@socrates/dialogue/solo-chat").SoloChat>;
  REPORT_WORKFLOW: import("@socrates/classroom/env").ReportWorkflowStarter;
  RateLimiter: DurableObjectNamespace<import("@socrates/auth/rate-limiter").RateLimiter>;
  ClassroomEvents: DurableObjectNamespace<import("@socrates/classroom/classroom-events").ClassroomEvents>;
  RoutingLedger?: DurableObjectNamespace<import("@socrates/gateway/routing-ledger").RoutingLedger>;
  ENVIRONMENT?: string;
  SEED_TOKEN?: string;
}

export interface AppEnv extends RequestVars {
  Bindings: Env;
}

export type Ctx = Context<AppEnv>;
