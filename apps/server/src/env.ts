import type { Ai, R2Bucket } from "@cloudflare/workers-types";
import type { Context } from "hono";
import type { RequestVars } from "@socrates/lib/http";

export interface EmailAddress {
  email: string;
  name: string;
}

export interface EmailMessageBuilder {
  to?: string | EmailAddress | (string | EmailAddress)[];
  cc?: string | EmailAddress | (string | EmailAddress)[];
  bcc?: string | EmailAddress | (string | EmailAddress)[];
  from: string | EmailAddress;
  subject: string;
  html?: string;
  text?: string;
}

export interface SendEmailBinding {
  send(message: EmailMessageBuilder): Promise<{ messageId: string }>;
}

export const FAIL_FAST_SECRETS = ["AUTH_SECRET", "BYOK_ENC_KEY"] as const;

export interface Env {
  DB: D1Database;
  AVATARS: R2Bucket;
  Chat: DurableObjectNamespace<import("@socrates/dialogue/chat").Chat>;
  SoloChat: DurableObjectNamespace<import("@socrates/dialogue/solo-chat").SoloChat>;
  ReportRunner: DurableObjectNamespace<import("@socrates/classroom/report-runner").ReportRunner>;
  RateLimiter: DurableObjectNamespace<import("@socrates/auth/rate-limiter").RateLimiter>;
  ClassroomEvents: DurableObjectNamespace<import("@socrates/classroom/classroom-events").ClassroomEvents>;
  RoutingLedger?: DurableObjectNamespace<import("@socrates/gateway/routing-ledger").RoutingLedger>;
  AI?: Ai;
  PUBLIC_BASE_URL?: string;
  ENVIRONMENT?: string;
  AUTH_SECRET?: string;
  LLM_PROVIDER?: string;
  DGX_BASE_URL?: string;
  TTS_MODEL?: string;
  BYOK_ENC_KEY?: string;
  SEED_TOKEN?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  FACEBOOK_APP_ID?: string;
  FACEBOOK_APP_SECRET?: string;
  FAUX_TOKENS_PER_SECOND?: string;
  SEND_EMAIL?: SendEmailBinding;
  ALERT_FROM_EMAIL?: string;
  ADMIN_ALERT_EMAIL?: string;
}

export interface AppEnv extends RequestVars {
  Bindings: Env;
}

export type Ctx = Context<AppEnv>;
