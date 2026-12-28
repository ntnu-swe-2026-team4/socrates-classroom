import type { SimpleStreamOptions } from "@earendil-works/pi-ai";

export const WORKERS_AI_PROVIDER = "cloudflare-workers-ai";

const AI_GATEWAY_PROVIDER = "cloudflare-ai-gateway";
const AI_GATEWAY_WORKERS_AI_PREFIX = "workers-ai/";

const TOOLLESS_WORKERS_AI_MODELS: ReadonlySet<string> = new Set(["@cf/openai/gpt-oss-20b"]);

function workersAiModelOf(providerId: string, modelId: string): string | undefined {
  if (providerId === WORKERS_AI_PROVIDER) return modelId;
  if (providerId === AI_GATEWAY_PROVIDER && modelId.startsWith(AI_GATEWAY_WORKERS_AI_PREFIX)) {
    return modelId.slice(AI_GATEWAY_WORKERS_AI_PREFIX.length);
  }
  return undefined;
}

export function supportsTools(providerId: string, modelId: string): boolean {
  const workersAiModel = workersAiModelOf(providerId, modelId);
  return workersAiModel === undefined || !TOOLLESS_WORKERS_AI_MODELS.has(workersAiModel);
}

export function requireSingleTool(name: string, options?: SimpleStreamOptions): SimpleStreamOptions {
  return {
    ...options,
    async onPayload(payload, model) {
      const body = (await options?.onPayload?.(payload, model)) ?? payload;
      if (!body || typeof body !== "object" || !("tools" in body) || !Array.isArray(body.tools)) return body;
      if (body.tools.length !== 1 || body.tools[0]?.function?.name !== name) return body;
      if ("tool_choice" in body && body.tool_choice !== undefined && body.tool_choice !== "auto") return body;
      const workers = model.api === "cloudflare-ai" || model.provider === WORKERS_AI_PROVIDER;
      if (!workers && !(model.api === "openai-completions" && model.provider === "openrouter")) return body;
      return { ...body, tool_choice: { type: "function", function: { name } } };
    },
  };
}
