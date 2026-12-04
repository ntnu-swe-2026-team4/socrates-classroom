// Models that cannot call tools (#670). Every dialogue and report feature that relies on a tool (propose_conclusion,
// report_violation, web search, the report submit_* tools) silently stops working on these, so they are kept out of
// BYOK catalogs and the platform chain.
//
// Workers AI: the model's input schema has no `tool_choice` (checked 2026-12-04 on each model page's API schema,
// https://developers.cloudflare.com/ai/models/). The pages still say "Function calling: Yes", so that label is not
// used. pi's catalog has no tool-capability field, so other providers are assumed to support tools.
export const WORKERS_AI_PROVIDER = "cloudflare-workers-ai";

// pi's AI Gateway provider serves the same Workers AI models through the gateway's unified API as `workers-ai/<id>`.
const AI_GATEWAY_PROVIDER = "cloudflare-ai-gateway";
const AI_GATEWAY_WORKERS_AI_PREFIX = "workers-ai/";

const TOOLLESS_WORKERS_AI_MODELS: ReadonlySet<string> = new Set([
  "@cf/ibm-granite/granite-4.0-h-micro",
  "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
  "@cf/meta/llama-4-scout-17b-16e-instruct",
  "@cf/mistralai/mistral-small-3.1-24b-instruct",
  "@cf/openai/gpt-oss-120b",
  "@cf/openai/gpt-oss-20b",
  "@cf/qwen/qwen3-30b-a3b-fp8",
]);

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
