import {
  fauxProvider,
  type Api,
  type AssistantMessage,
  type AssistantMessageEvent,
  type Credential,
  type CredentialInfo,
  type CredentialStore,
  type FauxProviderHandle,
  type Model,
  type Models,
  type MutableModels,
  type Provider,
  type SimpleStreamOptions,
  type StreamOptions,
  type TranscriptContext,
} from "@earendil-works/pi-ai";
import { builtinModels } from "@earendil-works/pi-ai/providers/all";
import { createAI } from "agents/models/pi-ai";
import { openAICompletionsApi } from "@earendil-works/pi-ai/compat";
import { createModels, createProvider } from "@earendil-works/pi-ai/models";
import { lazyStream } from "@earendil-works/pi-ai/api/lazy";
import { gatewayConfig } from "../../gateway/config.gen";
import { providerModelOf, type AvailabilityEntry } from "../../gateway/gateway-schema";
import { isKeyedCredential, Router } from "../../gateway/router";
import { aiRunOf } from "../../pi/ai-run";
import type {
  LlmEndpoint,
  LlmEndpointPorts,
  LlmGroupMember,
  LlmOneShot,
  LlmTrafficClass,
  LlmVerdict,
} from "./contract";

export type { LlmEndpoint, LlmTrafficClass } from "./contract";

const GROUP_PROVIDER_ID = "socrates";
const GROUP_API = "socrates-group";
const TEACHER_SCOPE_PREFIX = "teacher:";
const TRAFFIC_CLASSES: readonly LlmTrafficClass[] = ["interactive", "judgment", "batch"];

export const PROVIDER_ENV_NAMES = new Set(
  Object.values(gatewayConfig.providers).flatMap((def) => (def.baseUrlEnv ? [def.baseUrlEnv] : [])),
);

const EMPTY_CREDENTIAL_STORE: CredentialStore = {
  async read(): Promise<Credential | undefined> {
    return undefined;
  },
  async list(): Promise<readonly CredentialInfo[]> {
    return [];
  },
  async modify(): Promise<Credential | undefined> {
    return undefined;
  },
  async delete(): Promise<void> {},
};

export class NoAvailableModelError extends Error {
  constructor() {
    super("no_available_model");
    this.name = "no_available_model";
  }
}

interface DecidedMember {
  provider: string;
  credential: string;
}

interface GroupScope {
  teacherId: string | null;
  trafficClass: LlmTrafficClass;
}

interface ModelsBundle {
  models: MutableModels;
  default: Model<Api>;
  faux: FauxProviderHandle | null;
}

interface GroupContext {
  models: MutableModels;
  router: Router;
  ports: LlmEndpointPorts;
  fallback: () => Model<Api>;
  faux: () => FauxProviderHandle | null;
}

export function authContextOf(ports: LlmEndpointPorts) {
  return {
    env: async (name: string) => (PROVIDER_ENV_NAMES.has(name) ? ports.envSecretOf(name) : undefined),
    fileExists: async (_path: string) => false,
  };
}

export function groupModelIdOf(teacherId: string | null, trafficClass: LlmTrafficClass): string {
  return teacherId === null ? trafficClass : `${TEACHER_SCOPE_PREFIX}${teacherId}:${trafficClass}`;
}

export function parseGroupModelId(id: string): GroupScope | null {
  const direct = TRAFFIC_CLASSES.find((trafficClass) => trafficClass === id);
  if (direct) return { teacherId: null, trafficClass: direct };
  if (!id.startsWith(TEACHER_SCOPE_PREFIX)) return null;
  const separator = id.lastIndexOf(":");
  if (separator <= TEACHER_SCOPE_PREFIX.length) return null;
  const trafficClass = TRAFFIC_CLASSES.find((candidate) => candidate === id.slice(separator + 1));
  if (!trafficClass) return null;
  const teacherId = id.slice(TEACHER_SCOPE_PREFIX.length, separator);
  return teacherId ? { teacherId, trafficClass } : null;
}

function bindingModelOf(entry: AvailabilityEntry): string | undefined {
  const def = gatewayConfig.providers[entry.provider];
  if (def?.kind !== "binding") return undefined;
  return entry.model ?? def.models?.[0]?.id;
}

function firstResolvable(models: MutableModels): Model<Api> | undefined {
  for (const provider of models.getProviders()) {
    const model = models.getModels(provider.id)[0];
    if (model) return model;
  }
  return undefined;
}

function registerDgx(baseUrl: string | undefined, models: MutableModels): void {
  const def = gatewayConfig.providers["dgx-spark"];
  if (def?.kind !== "openai-completions" || !baseUrl) return;
  const model = def.models?.[0];
  if (!model) return;
  if (model.contextWindow === undefined || model.maxTokens === undefined) {
    throw new Error("providers.config.yaml: dgx-spark model requires contextWindow and maxTokens");
  }
  const provider = createProvider({
    id: "dgx-spark",
    name: "dgx-spark",
    baseUrl,
    auth: {
      apiKey: {
        name: "DGX (team-hosted, keyless)",
        resolve: async () => ({ auth: { apiKey: "keyless" }, source: "keyless" }),
      },
    },
    models: [
      {
        id: model.id,
        name: model.id,
        api: "openai-completions",
        provider: "dgx-spark",
        baseUrl,
        reasoning: model.reasoning ?? false,
        input: model.input ?? ["text"],
        contextWindow: model.contextWindow,
        maxTokens: model.maxTokens,
        cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
        ...(def.compat ? { compat: def.compat } : {}),
      },
    ],
    api: { "openai-completions": openAICompletionsApi() },
  });
  models.setProvider(provider);
}

function fauxBundleOf(ports: LlmEndpointPorts): ModelsBundle {
  const tokensPerSecond = ports.fauxTokensPerSecond;
  const faux = fauxProvider(tokensPerSecond ? { tokensPerSecond, tokenSize: { min: 2, max: 4 } } : {});
  const models = createModels();
  models.setProvider(faux.provider);
  return { models, default: faux.getModel(), faux };
}

function modelsBundleOf(ports: LlmEndpointPorts): ModelsBundle {
  if (ports.mode === "mock") return fauxBundleOf(ports);
  if (!ports.ai) throw new Error("AI binding is not configured; set LLM_PROVIDER=mock for offline dev");

  const models = builtinModels({
    credentials: EMPTY_CREDENTIAL_STORE,
    authContext: authContextOf(ports),
  });
  const ai = createAI({ binding: ports.ai, id: "default", collectLog: false, skipCache: true });
  const [head, ...legs] = [...gatewayConfig.defaults.availability]
    .sort((a, b) => a.priority - b.priority)
    .map((entry) => bindingModelOf(entry))
    .filter((id): id is string => id !== undefined);

  let fallbackHead: Model<Api> | undefined;
  if (head) {
    const primary = ai(head, { fallback: legs });
    const wrapped = {
      ...ai.provider,
      getModels: () => ai.provider.getModels().map((model) => (model.id === head ? primary : model)),
    };
    for (const [id, def] of Object.entries(gatewayConfig.providers)) {
      if (def.kind === "binding") models.setProvider({ ...wrapped, id, name: `${wrapped.name} (${id})` });
    }
    models.setProvider(wrapped);
    const headEntry = [...gatewayConfig.defaults.availability]
      .sort((a, b) => a.priority - b.priority)
      .find((entry) => bindingModelOf(entry) === head);
    fallbackHead = headEntry ? models.getModel(headEntry.provider, head) : undefined;
  }
  registerDgx(ports.dgxBaseUrl, models);
  return { models, default: fallbackHead ?? firstResolvable(models) ?? fauxBundleOf(ports).default, faux: null };
}

async function pickOf(context: GroupContext, scope: GroupScope) {
  const members = await context.ports.keyedMembersOf(scope.teacherId);
  const canServe = (entry: { provider: string; model: string }): boolean =>
    entry.provider !== GROUP_PROVIDER_ID && context.models.getModel(entry.provider, entry.model) !== undefined;
  const decision = await context.router.pick(scope.trafficClass, canServe, members);
  if (!decision && !context.faux()) throw new NoAvailableModelError();
  const decided: DecidedMember | null =
    decision && isKeyedCredential(decision.entry.credential)
      ? { provider: decision.entry.provider, credential: decision.entry.credential }
      : null;
  const member = decision ? context.models.getModel(decision.entry.provider, decision.model) : undefined;
  return { decision, decided, target: member ?? context.fallback() };
}

async function recordKeyedUsageSafe(
  context: GroupContext,
  decided: DecidedMember,
  message: AssistantMessage,
): Promise<void> {
  try {
    await context.ports.recordKeyedUsage(decided, {
      provider: message.provider,
      model: message.model,
      usage: message.usage,
    });
  } catch (error) {
    console.warn("[usage] record failed:", error instanceof Error ? error.message : typeof error);
  }
}

function groupGeneratorOf(
  context: GroupContext,
  scope: GroupScope,
  delegate: (target: Model<Api>, apiKey: string | undefined) => AsyncIterable<AssistantMessageEvent>,
): () => AsyncGenerator<AssistantMessageEvent> {
  return async function* (): AsyncGenerator<AssistantMessageEvent> {
    const { decision, decided, target } = await pickOf(context, scope);
    let verdict: LlmVerdict = "error";
    let settled = false;
    const settleOnce = async (value: LlmVerdict) => {
      if (settled || !decision) return;
      settled = true;
      await context.router.settle(decision, value);
    };
    try {
      let apiKey: string | undefined;
      if (decided) {
        const resolved = await context.ports.keyOf({
          provider: decided.provider,
          model: target.id,
          credential: decided.credential,
        });
        if (resolved === null || resolved === "") throw new Error(`credential_unavailable:${decided.provider}`);
        apiKey = resolved;
      }
      for await (const event of delegate(target, apiKey)) {
        if (event.type === "done") {
          verdict = "ok";
          if (decided) await recordKeyedUsageSafe(context, decided, event.message);
          await settleOnce(verdict);
        } else if (event.type === "error") {
          verdict = event.reason === "aborted" ? "ok" : "error";
          await settleOnce(verdict);
        }
        yield event;
      }
    } finally {
      await settleOnce(verdict);
    }
  };
}

function scopeOf(model: Model<Api>): GroupScope {
  const scope = parseGroupModelId(model.id);
  if (!scope) throw new Error(`unknown group model: ${model.id}`);
  return scope;
}

function makeGroupModel(id: string, fallback: Model<Api>): Model<Api> {
  return {
    id,
    name: id,
    api: GROUP_API,
    provider: GROUP_PROVIDER_ID,
    baseUrl: fallback.baseUrl,
    reasoning: fallback.reasoning,
    input: [...fallback.input],
    contextWindow: fallback.contextWindow,
    maxTokens: fallback.maxTokens,
    cost: { ...fallback.cost },
  };
}

function groupProviderOf(context: GroupContext, materialized: Map<string, Model<Api>>): Provider {
  const fallback = context.fallback();
  const base = createProvider({
    id: GROUP_PROVIDER_ID,
    name: GROUP_PROVIDER_ID,
    baseUrl: fallback.baseUrl,
    auth: {
      apiKey: {
        name: "Socrates group (routed)",
        resolve: async () => ({ auth: {}, source: "routed" }),
      },
    },
    models: [...materialized.values()],
    api: {
      [GROUP_API]: {
        stream: (model: Model<Api>, ctx: TranscriptContext, options?: StreamOptions) =>
          lazyStream(model, async () =>
            groupGeneratorOf(context, scopeOf(model), (target, apiKey) => {
              const { apiKey: _ignored, ...forwarded } = options ?? {};
              return context.models.stream(target, ctx, apiKey === undefined ? forwarded : { ...forwarded, apiKey });
            })(),
          ),
        streamSimple: (model: Model<Api>, ctx: TranscriptContext, options?: SimpleStreamOptions) =>
          lazyStream(model, async () =>
            groupGeneratorOf(context, scopeOf(model), (target, apiKey) => {
              const { apiKey: _ignored, ...forwarded } = options ?? {};
              return context.models.streamSimple(
                target,
                ctx,
                apiKey === undefined ? forwarded : { ...forwarded, apiKey },
              );
            })(),
          ),
      },
    },
  });
  return {
    ...base,
    getModels: () => [...materialized.values()],
    getAllModels: () => [...materialized.values()],
  };
}

function readonlyModelsFacade(models: MutableModels, ensureGroupModel: (id: string) => Model<Api> | undefined): Models {
  return new Proxy(models, {
    get(target, property, receiver) {
      if (property === "getModel") {
        return (provider: string, id: string) => {
          if (provider === GROUP_PROVIDER_ID) ensureGroupModel(id);
          return target.getModel(provider, id);
        };
      }
      if (property === "getModelOfType") {
        return (type: Parameters<Models["getModelOfType"]>[0], provider: string, id: string) => {
          if (type === "chat" && provider === GROUP_PROVIDER_ID) ensureGroupModel(id);
          return target.getModelOfType(type, provider, id);
        };
      }
      const value = Reflect.get(target, property, receiver);
      if (
        typeof value === "function" &&
        (property === "setProvider" || property === "deleteProvider" || property === "clearProviders")
      ) {
        return () => undefined;
      }
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

function platformMemberOf(entry: AvailabilityEntry): LlmGroupMember | null {
  const def = gatewayConfig.providers[entry.provider];
  if (!def) return null;
  return { provider: entry.provider, model: entry.model ?? providerModelOf(def), credential: entry.credential };
}

async function membersOf(
  context: GroupContext,
  teacherId: string | null,
  trafficClass: LlmTrafficClass,
): Promise<LlmGroupMember[]> {
  const keyed = await context.ports.keyedMembersOf(teacherId);
  const availability = gatewayConfig.trafficClasses[trafficClass]?.availability ?? "defaults";
  const platform = (availability === "defaults" ? [...gatewayConfig.defaults.availability] : [])
    .sort((a, b) => a.priority - b.priority)
    .map((entry) => platformMemberOf(entry))
    .filter((member): member is LlmGroupMember => member !== null);
  return [...keyed, ...platform];
}

function oneShotOf(ports: LlmEndpointPorts): LlmOneShot {
  return {
    run: (model, inputs) => {
      if (!ports.ai) return Promise.reject(new Error("AI binding is not configured"));
      return aiRunOf(ports.ai)(model, inputs);
    },
    models: { voice: gatewayConfig.voice, classifiers: gatewayConfig.classifiers },
  };
}

const mutableByEndpoint = new WeakMap<LlmEndpoint, MutableModels>();

export function registerTestProvider(endpoint: LlmEndpoint, provider: Provider): void {
  const mutable = mutableByEndpoint.get(endpoint);
  if (!mutable) throw new Error("unknown endpoint instance");
  mutable.setProvider(provider);
}

export function createEndpoint(ports: LlmEndpointPorts): LlmEndpoint {
  const router = new Router({ ai: ports.ai, ledger: ports.ledger, secretOf: ports.envSecretOf });
  const bundle = modelsBundleOf(ports);
  const context: GroupContext = {
    models: bundle.models,
    router,
    ports,
    fallback: () => bundle.default,
    faux: () => bundle.faux,
  };
  const materialized = new Map<string, Model<Api>>();
  const ensureGroupModel = (id: string): Model<Api> | undefined => {
    const existing = materialized.get(id);
    if (existing) return existing;
    if (!parseGroupModelId(id)) return undefined;
    const created = makeGroupModel(id, bundle.default);
    materialized.set(id, created);
    return created;
  };
  for (const trafficClass of TRAFFIC_CLASSES) ensureGroupModel(trafficClass);
  bundle.models.setProvider(groupProviderOf(context, materialized));
  const models = readonlyModelsFacade(bundle.models, ensureGroupModel);

  const endpoint: LlmEndpoint = {
    models,
    default: bundle.default,
    faux: bundle.faux,
    oneShot: oneShotOf(ports),
    groupOf: async (teacherId, trafficClass) => {
      const id = groupModelIdOf(teacherId, trafficClass);
      const model = ensureGroupModel(id);
      if (!model) return undefined;
      return {
        id: `${GROUP_PROVIDER_ID}/${id}`,
        strategy: "order",
        members: await membersOf(context, teacherId, trafficClass),
        model,
      };
    },
    capacityOf: async (teacherId, trafficClass) => {
      const members = await ports.keyedMembersOf(teacherId);
      return router.budget(trafficClass, members);
    },
  };
  mutableByEndpoint.set(endpoint, bundle.models);
  return endpoint;
}
