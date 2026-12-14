import type { LlmEnv } from "@socrates/gateway/env";
import type { SessionEnv } from "@socrates/lib";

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

export type DialogueCaller = { readonly kind: "user"; readonly userId: string } | { readonly kind: "guest" };
