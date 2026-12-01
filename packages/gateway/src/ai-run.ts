import type { Ai } from "@cloudflare/workers-types";

export type AiRun = (model: string, inputs: Record<string, unknown>) => Promise<unknown>;

export function aiRunOf(ai: Ai): AiRun {
  return (model, inputs) => ai.run(model, inputs);
}

export function websearchPortOf(ai: Ai | undefined) {
  if (!ai) return undefined;
  return {
    websearch: (options: { gatewayId: string; query: string; provider: string; limit: number }) =>
      ai.websearch(options),
    toMarkdown: (doc: { name: string; blob: Blob }) => ai.toMarkdown(doc),
  };
}
