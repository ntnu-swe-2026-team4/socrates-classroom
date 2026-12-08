import { isJsonValue } from "@earendil-works/chord/json";
import { BACKGROUND_CONTEXT, type Context } from "@earendil-works/chord/context";
import type { ModelThinkingLevel } from "@earendil-works/pi-ai";
import {
  type AgentChange,
  type Conversation,
  Harness,
  type JsonObject,
  type Registry,
  type SettledSubmissionRecord,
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

export function instructionsFor(profile: { readonly instructions: string }, lang: Lang): string {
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
  platformOnly?: boolean;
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

export type SettledInputSubmission = SettledSubmissionRecord & {
  readonly type: "input";
  readonly status: "done";
};

export interface CreatedConversation {
  configure(model: ProfileModelRef, context: Context): Promise<ConfiguredConversation>;
}

export interface ConfiguredConversation {
  submitAndWait(input: string, context: Context): Promise<SettledRun>;
}

type ProfileAnswer = Awaited<ReturnType<Conversation["entries"]>>;

export interface SettledConversation {
  entries(settled: SettledInputSubmission, context: Context): Promise<ProfileAnswer>;
}

export interface SettledRun extends SettledConversation {
  readonly settled: SettledSubmissionRecord;
  readonly conversation: Conversation;
}

type ProfilePhase = "created" | "configured" | "settled";

type ProfileHandle = CreatedConversation & ConfiguredConversation & SettledConversation;

interface PhaseBox {
  kind: ProfilePhase;
  busy: boolean;
  conversation: Conversation;
}

// The phase records only completed transitions: it moves on after the underlying
// call resolves, so a rejected call leaves the handle retryable and the guard
// never claims a transition that did not happen. `busy` is claimed synchronously
// before the first await, so a concurrent call on the same handle fails loud
// instead of racing past the phase check and double-driving the conversation.
function profileHandle(box: PhaseBox): ProfileHandle {
  const expectPhase = (kind: ProfilePhase): void => {
    if (box.kind !== kind) {
      throw new Error(`profile lifecycle: expected phase "${kind}", got "${box.kind}"`);
    }
  };
  const beginTransition = (kind: ProfilePhase): void => {
    expectPhase(kind);
    if (box.busy) throw new Error(`profile lifecycle: "${kind}" transition already in progress`);
    box.busy = true;
  };
  const handle: ProfileHandle = {
    async configure(model, context) {
      beginTransition("created");
      try {
        await box.conversation.configure({ model: { provider: model.provider, modelId: model.modelId } }, context);
        box.kind = "configured";
      } finally {
        box.busy = false;
      }
      return handle;
    },
    async submitAndWait(input, context) {
      beginTransition("configured");
      try {
        const submission = await box.conversation.submit({ type: "input", content: input }, context);
        const settled = await submission.wait(context);
        box.kind = "settled";
        return { settled, conversation: box.conversation, entries: handle.entries };
      } finally {
        box.busy = false;
      }
    },
    async entries(settled, context) {
      expectPhase("settled");
      return box.conversation.entries({ maxEntryId: settled.answer, order: "descending" }, 20, undefined, context);
    },
  };
  return handle;
}

export async function createProfileConversation(
  harness: Harness,
  profile: AgentProfile,
  lang: Lang,
  context: Context,
): Promise<CreatedConversation> {
  const conversation = await harness.createConversation(
    { ownership: { kind: "ownerless" }, agent: agentChangeFor(profile, lang) },
    context,
  );
  return profileHandle({ kind: "created", busy: false, conversation });
}

export type ProfileResult =
  | { readonly kind: "text"; readonly text: string; readonly conversation: Conversation }
  | { readonly kind: "payload"; readonly payload: JsonObject; readonly conversation: Conversation }
  | { readonly kind: "failed"; readonly reason: string; readonly conversation: Conversation };

/** Decode a text-profile result for route shells: a failed or payload run is an error, never an empty string. */
export function profileTextOf(result: ProfileResult): string {
  if (result.kind === "text") return result.text;
  throw new Error(result.kind === "failed" ? `profile_${result.reason}` : "profile_unexpected_payload");
}

export async function runProfile(
  harness: Harness,
  endpoint: LlmEndpoint,
  profile: AgentProfile,
  input: string,
  teacherId: string | null,
  options: RunProfileOptions = {},
): Promise<ProfileResult> {
  const created = await createProfileConversation(harness, profile, options.lang ?? "zh", BACKGROUND_CONTEXT);
  const group = options.platformOnly
    ? endpoint.groupOf(null, profile.trafficClass, { platformOnly: true })
    : endpoint.groupOf(teacherId, profile.trafficClass);
  const configured = await created.configure({ provider: group.provider, modelId: group.id }, BACKGROUND_CONTEXT);
  const run = await configured.submitAndWait(input, BACKGROUND_CONTEXT);
  if (run.settled.status !== "done" || run.settled.type !== "input") {
    const reason =
      run.settled.status === "done"
        ? `submission_type_${run.settled.type}`
        : `submission_${run.settled.status}:${run.settled.reason}`;
    return { kind: "failed", reason, conversation: run.conversation };
  }
  const answer = await run.entries(run.settled, BACKGROUND_CONTEXT);
  if (options.submitTool) {
    for (const entry of answer.items) {
      const payload = toolCallPayload(entry, options.submitTool);
      if (payload) {
        return { kind: "payload", payload, conversation: run.conversation };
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
  if (text.trim() === "") {
    return { kind: "failed", reason: "empty_answer", conversation: run.conversation };
  }
  return { kind: "text", text, conversation: run.conversation };
}
