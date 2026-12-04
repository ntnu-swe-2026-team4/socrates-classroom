import type { LlmEnv } from "@socrates/gateway/env";
import type { RateLimitEnv, RequestVars, SessionEnv } from "@socrates/lib";
import type { Context } from "hono";

export interface SoloChatStub {
  disconnectMember(userId: string): Promise<void>;
}

export interface SoloChatNamespace {
  getByName(name: string): SoloChatStub;
}

export interface DialogueEnv extends SessionEnv, LlmEnv {
  TTS_MODEL?: string;
  SoloChat: SoloChatNamespace;
}

export interface AppEnv extends RequestVars {
  Bindings: DialogueEnv & RateLimitEnv["Bindings"];
}

export type Ctx = Context<AppEnv>;
