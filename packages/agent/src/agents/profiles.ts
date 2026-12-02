import { isJsonValue } from "@earendil-works/chord";
import { BACKGROUND_CONTEXT, type Context } from "@earendil-works/chord/context";
import type { ModelThinkingLevel } from "@earendil-works/pi-ai";
import {
  type AgentChange,
  type Conversation,
  Harness,
  type JsonObject,
  type Registry,
  type SettledSubmissionRecord,
  type Submission,
} from "@earendil-works/pi-durable";
import { MemoryStorage } from "@earendil-works/pi-durable/storage/memory";
import { LANG_NAMES, type Lang } from "@socrates/contract";
import type { LlmEndpoint, LlmTrafficClass } from "@socrates/gateway/endpoint/contract";
const LANG_PLACEHOLDER = "{{lang}}";

export interface AgentProfile<E extends string = string> {
  readonly name: string;
  readonly instructions: string;
  readonly extensions: readonly E[];
  readonly maxTurns: number | undefined;
  readonly trafficClass: LlmTrafficClass;
  readonly thinkingLevel: ModelThinkingLevel;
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

export async function openProfileHarness(
  endpoint: LlmEndpoint,
  registry: Registry,
): Promise<{ harness: Harness; endpoint: LlmEndpoint }> {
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

export interface ProfileModelRef {
  readonly provider: string;
  readonly modelId: string;
}

export type ProfilePhase =
  | { readonly kind: "created"; readonly conversation: Conversation }
  | { readonly kind: "configured"; readonly conversation: Conversation }
  | { readonly kind: "settled"; readonly conversation: Conversation };

export type CreatedProfilePhase = Extract<ProfilePhase, { kind: "created" }>;
export type ConfiguredProfilePhase = Extract<ProfilePhase, { kind: "configured" }>;
export type SettledProfilePhase = Extract<ProfilePhase, { kind: "settled" }>;

function phaseOf(phase: ProfilePhase, kind: "created"): CreatedProfilePhase;
function phaseOf(phase: ProfilePhase, kind: "configured"): ConfiguredProfilePhase;
function phaseOf(phase: ProfilePhase, kind: "settled"): SettledProfilePhase;
function phaseOf(phase: ProfilePhase, kind: ProfilePhase["kind"]): ProfilePhase {
  if (phase.kind !== kind) {
    throw new Error(`profile lifecycle: expected phase "${kind}", got "${phase.kind}"`);
  }
  return phase;
}

export async function createProfileConversation(
  harness: Harness,
  profile: AgentProfile,
  lang: Lang,
  context: Context,
): Promise<CreatedProfilePhase> {
  const conversation = await harness.createConversation(
    { ownership: { kind: "ownerless" }, agent: agentChangeFor(profile, lang) },
    context,
  );
  return { kind: "created", conversation };
}

export async function configureProfileModel(
  phase: ProfilePhase,
  model: ProfileModelRef,
  context: Context,
): Promise<ConfiguredProfilePhase> {
  const created = phaseOf(phase, "created");
  await created.conversation.configure({ model: { provider: model.provider, modelId: model.modelId } }, context);
  return { kind: "configured", conversation: created.conversation };
}

export async function submitProfileInput(
  phase: ProfilePhase,
  input: string,
  context: Context,
): Promise<{ phase: ConfiguredProfilePhase; submission: Submission }> {
  const configured = phaseOf(phase, "configured");
  const submission = await configured.conversation.submit({ type: "input", content: input }, context);
  return { phase: configured, submission };
}

export async function settleProfileSubmission(
  phase: ProfilePhase,
  submission: Submission,
  context: Context,
): Promise<{ phase: SettledProfilePhase; settled: SettledSubmissionRecord }> {
  const configured = phaseOf(phase, "configured");
  const settled = await submission.wait(context);
  return { phase: { kind: "settled", conversation: configured.conversation }, settled };
}

export type SettledInputSubmission = SettledSubmissionRecord & {
  readonly type: "input";
  readonly status: "done";
};

export async function readProfileAnswer(
  phase: ProfilePhase,
  settled: SettledInputSubmission,
  context: Context,
): Promise<ReturnType<Conversation["entries"]>> {
  const settledPhase = phaseOf(phase, "settled");
  return settledPhase.conversation.entries({ maxEntryId: settled.answer, order: "descending" }, 20, undefined, context);
}

export type ProfileResult =
  | { readonly kind: "text"; readonly text: string; readonly conversation: Conversation }
  | { readonly kind: "payload"; readonly payload: JsonObject; readonly conversation: Conversation }
  | { readonly kind: "failed"; readonly reason: string; readonly conversation: Conversation };

export async function runProfile(
  harness: Harness,
  endpoint: LlmEndpoint,
  profile: AgentProfile,
  input: string,
  teacherId: string | null,
  options: RunProfileOptions = {},
): Promise<ProfileResult> {
  const created = await createProfileConversation(harness, profile, options.lang ?? "zh", BACKGROUND_CONTEXT);
  const group = endpoint.groupOf(teacherId, profile.trafficClass);
  const configured = await configureProfileModel(
    created,
    { provider: group.provider, modelId: group.id },
    BACKGROUND_CONTEXT,
  );
  const { submission } = await submitProfileInput(configured, input, BACKGROUND_CONTEXT);
  const { phase: settledPhase, settled } = await settleProfileSubmission(configured, submission, BACKGROUND_CONTEXT);
  if (settled.status !== "done" || settled.type !== "input") {
    const reason =
      settled.status === "done" ? `submission_type_${settled.type}` : `submission_${settled.status}:${settled.reason}`;
    return { kind: "failed", reason, conversation: settledPhase.conversation };
  }
  const answer = await readProfileAnswer(settledPhase, settled, BACKGROUND_CONTEXT);
  if (options.submitTool) {
    for (const entry of answer.items) {
      const payload = toolCallPayload(entry, options.submitTool);
      if (payload) {
        return { kind: "payload", payload, conversation: settledPhase.conversation };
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
  return { kind: "text", text, conversation: settledPhase.conversation };
}
