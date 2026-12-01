import {
  createRegistry,
  Harness,
  type AgentChange,
  type Conversation,
  type Registry,
  type Submission,
} from "@earendil-works/pi-durable";
import { isJsonValue } from "@earendil-works/chord";
import { BACKGROUND_CONTEXT } from "@earendil-works/chord/context";
import type { ModelThinkingLevel } from "@earendil-works/pi-ai";
import { MemoryStorage } from "@earendil-works/pi-durable/storage/memory";
import { LANG_NAMES, type Lang } from "@socrates/shared";
import type { JsonObject } from "@earendil-works/pi-durable";
import STUDENT_REPORT_RAW from "../../classroom/prompts/student-report.md?raw";
import CLASS_REPORT_RAW from "../../classroom/prompts/class-report.md?raw";
import CLASS_REPORT_AXES_RAW from "../../classroom/prompts/class-report-axes.md?raw";
import STUDENT_INDICATORS_RAW from "../../classroom/prompts/student-indicators.md?raw";
import STUDENT_ENGAGEMENT_RAW from "../../classroom/prompts/student-engagement.md?raw";
import LOOKUP_RAW from "../../dialogue/prompts/lookup.md?raw";
import TOPIC_GEN_RAW from "../../classroom/prompts/topic-gen.md?raw";
import type { Env } from "../../env";
import { createEndpoint } from "../../llm/endpoint/adapter";
import type { LlmEndpoint, LlmTrafficClass } from "../../llm/endpoint/contract";
import { portsOf } from "../../endpoint";

export { NoAvailableModelError } from "../../llm/endpoint/adapter";
import { socratesExtension } from "../../dialogue/extensions/socrates";
import { createAvatarExtension } from "../../dialogue/extensions/avatar";
import { createJudgmentExtension } from "../../dialogue/extensions/judgment";
import { createWebSearchExtension } from "../../dialogue/extensions/websearch";
import {
  reportSubmitAxesExtension,
  reportSubmitEngagementExtension,
  reportSubmitExtension,
  reportSubmitIndicatorsExtension,
} from "../../classroom/extensions/report-submit";

export type ProfileName =
  | "socrates"
  | "topic-gen"
  | "student-report"
  | "student-indicators"
  | "student-engagement"
  | "class-report"
  | "class-report-axes"
  | "lookup";

const LANG_PLACEHOLDER = "{{lang}}";

function instructionsOf(asset: string): string {
  return asset.trim();
}

export interface AgentProfile {
  name: ProfileName;
  instructions: string;
  extensions: string[];
  maxTurns: number | undefined;
  trafficClass: LlmTrafficClass;
  thinkingLevel: ModelThinkingLevel;
}

export const PROFILES: Record<ProfileName, AgentProfile> = {
  socrates: {
    name: "socrates",
    instructions: "",
    extensions: ["socrates", "avatar", "judgment", "websearch"],
    maxTurns: 8,
    trafficClass: "interactive",
    thinkingLevel: "low",
  },
  "topic-gen": {
    name: "topic-gen",
    instructions: instructionsOf(TOPIC_GEN_RAW),
    extensions: ["websearch"],
    maxTurns: 6,
    trafficClass: "batch",
    thinkingLevel: "high",
  },
  "student-report": {
    name: "student-report",
    instructions: instructionsOf(STUDENT_REPORT_RAW),
    extensions: ["report-submit"],
    maxTurns: 4,
    trafficClass: "batch",
    thinkingLevel: "high",
  },
  "student-indicators": {
    name: "student-indicators",
    instructions: instructionsOf(STUDENT_INDICATORS_RAW),
    extensions: ["report-submit-indicators"],
    maxTurns: 4,
    trafficClass: "batch",
    thinkingLevel: "high",
  },
  "student-engagement": {
    name: "student-engagement",
    instructions: instructionsOf(STUDENT_ENGAGEMENT_RAW),
    extensions: ["report-submit-engagement"],
    maxTurns: 4,
    trafficClass: "batch",
    thinkingLevel: "high",
  },
  "class-report": {
    name: "class-report",
    instructions: instructionsOf(CLASS_REPORT_RAW),
    extensions: ["report-submit"],
    maxTurns: 4,
    trafficClass: "batch",
    thinkingLevel: "low",
  },
  "class-report-axes": {
    name: "class-report-axes",
    instructions: instructionsOf(CLASS_REPORT_AXES_RAW),
    extensions: ["report-submit-axes"],
    maxTurns: 4,
    trafficClass: "batch",
    thinkingLevel: "high",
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

export function profileRegistry(profile: AgentProfile, env: Env): Registry {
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
  if (profile.extensions.includes("report-submit")) registry.install(reportSubmitExtension);
  if (profile.extensions.includes("report-submit-axes")) registry.install(reportSubmitAxesExtension);
  if (profile.extensions.includes("report-submit-indicators")) registry.install(reportSubmitIndicatorsExtension);
  if (profile.extensions.includes("report-submit-engagement")) registry.install(reportSubmitEngagementExtension);
  return registry;
}

export function instructionsFor(name: ProfileName, lang: Lang): string {
  return PROFILES[name].instructions.replaceAll(LANG_PLACEHOLDER, LANG_NAMES[lang]);
}

function agentChangeFor(profile: AgentProfile, lang: Lang): AgentChange {
  return {
    instructions: instructionsFor(profile.name, lang) || undefined,
    ...(profile.maxTurns !== undefined ? { maxTurns: profile.maxTurns } : {}),
    thinkingLevel: profile.thinkingLevel,
  };
}

export async function openProfileHarness(
  env: Env,
  profileName: Exclude<ProfileName, "socrates">,
): Promise<{ harness: Harness; endpoint: LlmEndpoint }> {
  const endpoint = createEndpoint(portsOf(env));
  const registry = profileRegistry(PROFILES[profileName], env);
  const harness = await Harness.open(new MemoryStorage(), { models: endpoint.models, registry }, BACKGROUND_CONTEXT);
  return { harness, endpoint };
}

export interface RunProfileOptions {
  lang?: Lang;
  submitTool?: string;
}

function toolCallPayload(entry: { model?: readonly unknown[] }, toolName: string): JsonObject | null {
  for (const message of entry.model ?? []) {
    if (typeof message !== "object" || message === null) continue;
    if (Reflect.get(message, "role") !== "assistant") continue;
    const content: unknown = Reflect.get(message, "content");
    if (typeof content !== "object" || content === null || !Array.isArray(content)) continue;
    for (const part of content) {
      if (typeof part !== "object" || part === null) continue;
      if (Reflect.get(part, "type") !== "toolCall" || Reflect.get(part, "name") !== toolName) continue;
      let args: unknown = Reflect.get(part, "arguments");
      if (typeof args === "string") {
        try {
          args = JSON.parse(args);
        } catch {
          continue;
        }
      }
      if (args !== null && typeof args === "object" && !Array.isArray(args)) {
        const record: JsonObject = {};
        for (const [key, value] of Object.entries(args)) {
          if (isJsonValue(value)) record[key] = value;
        }
        return record;
      }
    }
  }
  return null;
}

export async function runProfile(
  harness: Harness,
  endpoint: LlmEndpoint,
  profileName: Exclude<ProfileName, "socrates">,
  input: string,
  teacherId: string | null,
  options: RunProfileOptions = {},
): Promise<{ text: string; payload: JsonObject | null; conversation: Conversation }> {
  const profile = PROFILES[profileName];
  const conversation = await harness.createConversation(
    { ownership: { kind: "ownerless" }, agent: agentChangeFor(profile, options.lang ?? "zh") },
    BACKGROUND_CONTEXT,
  );
  const model = endpoint.groupOf(teacherId, profile.trafficClass);
  await conversation.configure({ model: { provider: model.provider, modelId: model.id } }, BACKGROUND_CONTEXT);
  const submission: Submission = await conversation.submit({ type: "input", content: input }, BACKGROUND_CONTEXT);
  const settled = await submission.wait(BACKGROUND_CONTEXT);
  if (settled.status !== "done" || settled.type !== "input") {
    return { text: "", payload: null, conversation };
  }
  const answer = await conversation.entries(
    { maxEntryId: settled.answer, order: "descending" },
    20,
    undefined,
    BACKGROUND_CONTEXT,
  );
  if (options.submitTool) {
    for (const entry of answer.items) {
      const payload = toolCallPayload(entry, options.submitTool);
      if (payload) {
        return { text: "", payload, conversation };
      }
    }
  }
  const message = answer.items[0]?.model?.[0];
  const text =
    message?.role === "assistant"
      ? typeof message.content === "string"
        ? message.content
        : message.content.map((part) => (part.type === "text" ? (part.text ?? "") : "")).join("")
      : "";
  return { text, payload: null, conversation };
}
