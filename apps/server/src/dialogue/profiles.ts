import { createRegistry, type Registry } from "@earendil-works/pi-durable";
import type { ModelThinkingLevel } from "@earendil-works/pi-ai";
import type { Env } from "../env";
import type { AgentProfile } from "../llm/agents/profiles";
import { openProfileHarness } from "../llm/agents/profiles";
import { socratesExtension } from "./extensions/socrates";
import { createAvatarExtension } from "./extensions/avatar";
import { createJudgmentExtension } from "./extensions/judgment";
import { createWebSearchExtension } from "./extensions/websearch";
import LOOKUP_RAW from "./prompts/lookup.md?raw";

export type DialogueProfileName = "socrates" | "lookup";

function instructionsOf(asset: string): string {
  return asset.trim();
}

export const DIALOGUE_PROFILES: Record<DialogueProfileName, AgentProfile> = {
  socrates: {
    name: "socrates",
    instructions: "",
    extensions: ["socrates", "avatar", "judgment", "websearch"],
    maxTurns: 8,
    trafficClass: "interactive",
    thinkingLevel: "low",
  },
  lookup: {
    name: "lookup",
    instructions: instructionsOf(LOOKUP_RAW),
    extensions: ["websearch"],
    maxTurns: 3,
    trafficClass: "interactive",
    thinkingLevel: "high",
  },
};

export const BTW_THINKING_LEVEL: ModelThinkingLevel = "high";

export function dialogueProfileRegistry(profile: AgentProfile, env: Env): Registry {
  const registry = createRegistry();
  if (profile.extensions.includes("socrates")) registry.install(socratesExtension());
  if (profile.extensions.includes("avatar")) registry.install(createAvatarExtension(env.AI));
  if (profile.extensions.includes("judgment")) {
    registry.install(
      createJudgmentExtension(env.AI, async (violation) => {
        console.warn("[judgment:sink]", violation.type, violation.source);
      }),
    );
  }
  if (profile.extensions.includes("websearch")) registry.install(createWebSearchExtension(env.AI));
  return registry;
}

export async function openDialogueHarness(
  env: Env,
  profileName: Exclude<DialogueProfileName, "socrates">,
  teacherOf?: () => Promise<string | null>,
) {
  const profile = DIALOGUE_PROFILES[profileName];
  return openProfileHarness(env, dialogueProfileRegistry(profile, env), teacherOf);
}
