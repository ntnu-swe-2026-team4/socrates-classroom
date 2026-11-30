import {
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
import type { Env } from "../../env";
import { createEndpoint } from "../endpoint/adapter";
import { portsOf } from "../../endpoint";
import type { LlmEndpoint, LlmTrafficClass } from "../endpoint/contract";

const LANG_PLACEHOLDER = "{{lang}}";

export class NoAvailableModelError extends Error {
  constructor() {
    super("no_available_model");
    this.name = "no_available_model";
  }
}

export interface AgentProfile {
  name: string;
  instructions: string;
  extensions: string[];
  maxTurns: number | undefined;
  trafficClass: LlmTrafficClass;
  thinkingLevel: ModelThinkingLevel;
}

export function instructionsFor(profile: AgentProfile, lang: Lang): string {
  return profile.instructions.replaceAll(LANG_PLACEHOLDER, LANG_NAMES[lang]);
}

function agentChangeFor(profile: AgentProfile, lang: Lang): AgentChange {
  return {
    instructions: instructionsFor(profile, lang) || undefined,
    ...(profile.maxTurns !== undefined ? { maxTurns: profile.maxTurns } : {}),
    thinkingLevel: profile.thinkingLevel,
  };
}

/**
 * The harness uses the endpoint's models registry: registry subscriptions and
 * faux state are per-instance; a second copy sees neither.
 */
export interface ProfileRuntime {
  endpoint: LlmEndpoint;
  env: Env;
}

export async function openProfileHarness(
  env: Env,
  registry: Registry,
  teacherOf?: () => Promise<string | null>,
): Promise<{ harness: Harness; runtime: ProfileRuntime; teacherId: string | null }> {
  const endpoint = createEndpoint(portsOf(env));
  const harness = await Harness.open(new MemoryStorage(), { models: endpoint.models, registry }, BACKGROUND_CONTEXT);
  return {
    harness,
    runtime: { endpoint, env },
    teacherId: teacherOf ? await teacherOf() : null,
  };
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
  runtime: ProfileRuntime,
  profile: AgentProfile,
  input: string,
  teacherId: string | null,
  options: RunProfileOptions = {},
): Promise<{ text: string; payload: JsonObject | null; conversation: Conversation }> {
  const conversation = await harness.createConversation(
    { ownership: { kind: "ownerless" }, agent: agentChangeFor(profile, options.lang ?? "zh") },
    BACKGROUND_CONTEXT,
  );
  const group = await runtime.endpoint.groupOf(teacherId, profile.trafficClass);
  const model = group?.model ?? runtime.endpoint.default;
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
