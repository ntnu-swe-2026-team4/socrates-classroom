import type { ModelThinkingLevel } from "@earendil-works/pi-ai";
import { createRegistry, type Registry } from "@earendil-works/pi-durable";
import { sharedEndpoint } from "../endpoint";
import type { Env } from "../env";
import { type AgentProfile, openProfileHarness } from "../llm/agents/profiles";
import { createWebSearchExtension, type WebsearchPort } from "../llm/extensions/websearch";
import { websearchPortOf } from "../llm/extensions/websearch/port";
import LOOKUP_RAW from "./prompts/lookup.md?raw";

export type DialogueExtensionName = "websearch";
export type DialogueProfileName = "lookup";

export const DIALOGUE_PROFILES = {
  lookup: {
    name: "lookup",
    instructions: LOOKUP_RAW.trim(),
    extensions: ["websearch"],
    maxTurns: 3,
    trafficClass: "interactive",
    thinkingLevel: "high",
  },
} as const satisfies Record<DialogueProfileName, AgentProfile<DialogueExtensionName>>;

export const SOCRATES_THINKING_LEVEL: ModelThinkingLevel = "low";
export const BTW_THINKING_LEVEL: ModelThinkingLevel = "high";

export function dialogueProfileRegistry(
  profile: AgentProfile<DialogueExtensionName>,
  ports: { websearch?: WebsearchPort } = {},
): Registry {
  const registry = createRegistry();
  if (profile.extensions.includes("websearch")) registry.install(createWebSearchExtension(ports.websearch));
  return registry;
}

export async function openDialogueHarness(env: Env, profileName: DialogueProfileName) {
  const profile = DIALOGUE_PROFILES[profileName];
  const endpoint = sharedEndpoint(env);
  return openProfileHarness(
    endpoint,
    dialogueProfileRegistry(profile, { websearch: env.AI ? websearchPortOf(env.AI) : undefined }),
  );
}
