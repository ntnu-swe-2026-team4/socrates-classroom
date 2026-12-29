import type { Api, AssistantMessage, Model, ThinkingLevel, Tool, TranscriptContext } from "@earendil-works/pi-ai";
import { normalizeContext } from "@earendil-works/pi-ai";
import { builtinProviders } from "@earendil-works/pi-ai/providers/all";
import { createModels } from "@earendil-works/pi-ai/models";
import { modeRequestOptions } from "@socrates/dialogue/extensions/socrates-mode";

export type CompletionOutcome =
  | { readonly kind: "done"; readonly message: AssistantMessage }
  | { readonly kind: "failed"; readonly reason: string };

const modelsByProvider = new Map<string, ReturnType<typeof createModels>>();

export function modelsOf(providerId: string): ReturnType<typeof createModels> {
  const existing = modelsByProvider.get(providerId);
  if (existing) return existing;
  const provider = builtinProviders().find((candidate) => candidate.id === providerId);
  if (!provider) throw new Error(`unknown provider ${providerId}`);
  const models = createModels();
  models.setProvider(provider);
  modelsByProvider.set(providerId, models);
  return models;
}

export function targetModelOf(providerId: string, modelId: string): Model<Api> {
  const models = modelsOf(providerId);
  const model = models.getModel(providerId, modelId);
  if (!model) throw new Error(`provider ${providerId} does not list model ${modelId}`);
  return model;
}

export async function completeOf(
  providerId: string,
  model: Model<Api>,
  apiKey: string,
  context: TranscriptContext,
  effort: ThinkingLevel,
  signal?: AbortSignal,
): Promise<CompletionOutcome> {
  const options = modeRequestOptions(context.messages, { reasoning: effort, apiKey, signal });
  const stream = modelsOf(providerId).streamSimple(model, context, options);
  for await (const event of stream) {
    if (event.type === "done") return { kind: "done", message: event.message };
    if (event.type === "error") return { kind: "failed", reason: event.reason };
  }
  return { kind: "failed", reason: "no_answer" };
}

export function transcriptContextOf(
  systemPrompt: string,
  rest: { messages: TranscriptContext["messages"]; tools?: Tool[] },
): TranscriptContext {
  return normalizeContext({ ...rest, systemPrompt });
}
