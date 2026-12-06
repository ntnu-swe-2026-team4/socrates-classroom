// Models that cannot call tools (#670). Every dialogue and report feature that relies on a tool (propose_conclusion,
// report_violation, web search, the report submit_* tools) silently stops working on these, so they are kept out of
// BYOK catalogs and the platform chain.
//
// Workers AI: a model is listed only after a live test showed it failing to call a tool. A missing `tool_choice` in
// the model page's input schema is not evidence: gpt-oss-120b and llama-4-scout have none and still return
// `tool_calls`. Test method and results: docs/reference/providers.md, section "不支援 tool 的模型". pi's catalog has no
// tool-capability field, so every model not listed here is assumed to support tools.
export const WORKERS_AI_PROVIDER = "cloudflare-workers-ai";

// pi's AI Gateway provider serves the same Workers AI models through the gateway's unified API as `workers-ai/<id>`.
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
