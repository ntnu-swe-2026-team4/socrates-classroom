import type { LlmEnv } from "@socrates/gateway/env";
import type { SessionEnv } from "@socrates/lib";

export interface SoloChatStub {
  guidanceLocked(): Promise<boolean>;
  disconnectMember(userId: string): Promise<void>;
}

export interface SoloChatNamespace {
  getByName(name: string): SoloChatStub;
}

export interface DialogueEnv extends SessionEnv, LlmEnv {
  TTS_MODEL?: string;
  SOCRATES_PROMPT_MODE?: string;
  SoloChat: SoloChatNamespace;
  LANGUAGE_GUARD_WINDOW_UNITS?: string;
  LANGUAGE_GUARD_MAX_FOREIGN_SHARE?: string;
  LANGUAGE_GUARD_MAX_RETRIES?: string;
}

export type DialogueCaller = { readonly kind: "user" | "guest"; readonly id: string };
