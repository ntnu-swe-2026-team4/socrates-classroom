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
