import type { Ai } from "@cloudflare/workers-types";
import type { Db, RateLimitEnv, RequestVars, SessionEnv } from "@socrates/lib";
import type { Context } from "hono";

export interface DialogueEnv extends SessionEnv {
  AI?: Ai;
  DB: Db;
  LLM_PROVIDER?: string;
  TTS_MODEL?: string;
}

export interface AppEnv extends RequestVars {
  Bindings: DialogueEnv & RateLimitEnv["Bindings"];
}

export type Ctx = Context<AppEnv>;
