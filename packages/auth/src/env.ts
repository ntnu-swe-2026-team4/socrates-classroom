import type { R2Bucket } from "@cloudflare/workers-types";
import type { MailPath, RateLimitEnv, RequestVars, SessionEnv } from "@socrates/lib";
import type { Context } from "hono";

export interface IdentityEnv extends SessionEnv, MailPath {
  AVATARS: R2Bucket;
  BYOK_ENC_KEY?: string;
  PUBLIC_BASE_URL?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  FACEBOOK_APP_ID?: string;
  FACEBOOK_APP_SECRET?: string;
}

export interface AppEnv extends RequestVars {
  Bindings: IdentityEnv & RateLimitEnv["Bindings"];
}

export type Ctx = Context<AppEnv>;
