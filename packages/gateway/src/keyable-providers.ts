import { builtinProviders } from "@earendil-works/pi-ai/providers/all";
import { supportsTools } from "./tool-support";

export const keyableProviders = builtinProviders().filter((provider) => provider.auth.apiKey !== undefined);

export function keyableProvider(providerId: string) {
  return keyableProviders.find((provider) => provider.id === providerId);
}

/** The provider's catalog minus models that cannot call tools (#670): what a BYOK key may add as a model entry. */
export function keyableModels(provider: (typeof keyableProviders)[number]) {
  return provider.getModels().filter((model) => supportsTools(provider.id, model.id));
}
