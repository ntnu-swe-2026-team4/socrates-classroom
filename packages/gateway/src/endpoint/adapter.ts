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
import { lazyStream } from "@earendil-works/pi-ai/api/lazy";
import { createModels, createProvider } from "@earendil-works/pi-ai/models";
import { builtinModels } from "@earendil-works/pi-ai/providers/all";
import { createAI } from "agents/models/pi-ai";
import { z } from "zod";
import { aiRunOf } from "../ai-run";
import { gatewayConfig } from "../gateway/config.gen";
import type { AvailabilityEntry } from "../gateway/gateway-schema";
import { LEDGER_LEASE_TTL_MS } from "../gateway/ledger";
import { classifyFailure } from "../gateway/failure-class";
import { isKeyedCredential, LEDGER_SETTLE_DEADLINE_MS, Router, type RouteDecision } from "../gateway/router";
import type {
  LlmCredentialRef,
  LlmEndpoint,
  LlmEndpointPorts,
  LlmGroupOptions,
  LlmOneShot,
  LlmStream,
  LlmStreamSettlement,
  LlmTrafficClass,
  LlmVerdict,
} from "./contract";

export type { LlmEndpoint, LlmGroupOptions, LlmTrafficClass } from "./contract";

const GROUP_PROVIDER_ID = "socrates";
const GROUP_API = "socrates-group";
const TEACHER_SCOPE_PREFIX = "teacher:";
const PLATFORM_SCOPE_PREFIX = "platform:";
const TRAFFIC_CLASSES: readonly LlmTrafficClass[] = ["interactive", "judgment", "batch"];
const MUTATION_METHODS = new Set<PropertyKey>(["setProvider", "deleteProvider", "clearProviders"]);
const SORTED_DEFAULT_AVAILABILITY = [...gatewayConfig.defaults.availability].sort((a, b) => a.priority - b.priority);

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

interface GroupScope {
  teacherId: string | null;
  trafficClass: LlmTrafficClass;
  platformOnly?: true;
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
  warnedLookups: Set<string>;
  fallback: Model<Api>;
  faux: FauxProviderHandle | null;
  stallMs: number;
}

export function authContextOf(ports: Pick<LlmEndpointPorts, "envSecretOf">) {
  return {
    env: async (name: string) => (PROVIDER_ENV_NAMES.has(name) ? ports.envSecretOf(name) : undefined),
    fileExists: async (_path: string) => false,
  };
}

export function groupModelIdOf(
  teacherId: string | null,
  trafficClass: LlmTrafficClass,
  options?: LlmGroupOptions,
): string {
  if (options?.platformOnly) return `${PLATFORM_SCOPE_PREFIX}${trafficClass}`;
  return teacherId === null ? trafficClass : `${TEACHER_SCOPE_PREFIX}${teacherId}:${trafficClass}`;
}

export function parseGroupModelId(id: string): GroupScope | null {
  const direct = TRAFFIC_CLASSES.find((trafficClass) => trafficClass === id);
  if (direct) return { teacherId: null, trafficClass: direct };
  if (id.startsWith(PLATFORM_SCOPE_PREFIX)) {
    const trafficClass = TRAFFIC_CLASSES.find((candidate) => candidate === id.slice(PLATFORM_SCOPE_PREFIX.length));
    return trafficClass ? { teacherId: null, trafficClass, platformOnly: true } : null;
  }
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

function fauxBundleOf(tokensPerSecond?: number): ModelsBundle {
  const faux = fauxProvider(tokensPerSecond ? { tokensPerSecond, tokenSize: { min: 2, max: 4 } } : {});
  const models = createModels();
  models.setProvider(faux.provider);
  return { models, default: faux.getModel(), faux };
}

function modelsBundleOf(ports: LlmEndpointPorts): ModelsBundle {
  if (ports.mode === "mock") return fauxBundleOf(ports.fauxTokensPerSecond);

  const models = builtinModels({
    credentials: EMPTY_CREDENTIAL_STORE,
    authContext: authContextOf(ports),
  });
  const ai = createAI({ binding: ports.ai, id: "default", collectLog: false, skipCache: true });
  const bindingMembers = SORTED_DEFAULT_AVAILABILITY.flatMap((entry) => {
    const model = bindingModelOf(entry);
    return model ? [{ provider: entry.provider, model }] : [];
  });
  const [head, ...rest] = bindingMembers;

  let fallbackHead: Model<Api> | undefined;
  if (head) {
    const primary = ai(head.model, { fallback: rest.map((member) => member.model) });
    const wrapped = {
      ...ai.provider,
      getModels: () => ai.provider.getModels().map((model) => (model.id === head.model ? primary : model)),
    };
    for (const [id, def] of Object.entries(gatewayConfig.providers)) {
      if (def.kind === "binding") models.setProvider({ ...wrapped, id, name: `${wrapped.name} (${id})` });
    }
    models.setProvider(wrapped);
    fallbackHead = models.getModel(head.provider, head.model);
  }
  return { models, default: fallbackHead ?? firstResolvable(models) ?? fauxBundleOf().default, faux: null };
}

type PickAvailability =
  | { kind: "routed"; decision: RouteDecision; member: Model<Api> }
  | { kind: "fallback"; member: Model<Api> }
  | { kind: "none" };

const LOOKUP_ERROR_NAMES = new Set([
  "Error",
  "TypeError",
  "RangeError",
  "ReferenceError",
  "SyntaxError",
  "AbortError",
  "TimeoutError",
]);

async function availableKeyedMembers(context: GroupContext, teacherId: string | null, trafficClass: LlmTrafficClass) {
  try {
    return await context.ports.keyedMembersOf(teacherId, trafficClass);
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    const errorName = LOOKUP_ERROR_NAMES.has(name) ? name : "unknown";
    const warning = `${trafficClass}:${errorName}`;
    if (!context.warnedLookups.has(warning)) {
      context.warnedLookups.add(warning);
      console.warn("[gateway] keyed member lookup failed, using platform candidates only", { trafficClass, errorName });
    }
    return [];
  }
}

async function pickOf(context: GroupContext, scope: GroupScope): Promise<PickAvailability> {
  const members = scope.platformOnly ? [] : await availableKeyedMembers(context, scope.teacherId, scope.trafficClass);
  const canServe = (entry: { provider: string; model: string }): boolean =>
    entry.provider !== GROUP_PROVIDER_ID && context.models.getModel(entry.provider, entry.model) !== undefined;
  const decision = await context.router.pick(scope.trafficClass, canServe, members);
  if (decision) {
    const member = context.models.getModel(decision.entry.provider, decision.model);
    if (!member) {
      await context.router.release(decision);
      return { kind: "none" };
    }
    return { kind: "routed", decision, member };
  }
  if (!context.faux) return { kind: "none" };
  return { kind: "fallback", member: context.fallback };
}

async function resolveApiKey(context: GroupContext, decided: LlmCredentialRef | null): Promise<string | undefined> {
  if (!decided) return undefined;
  const resolved = await context.ports.keyOf(decided);
  if (!resolved?.trim()) throw new Error(`credential_unavailable:${decided.provider}`);
  return resolved;
}

async function accountWithinDeadline(
  ports: LlmEndpointPorts,
  record: (signal: AbortSignal) => Promise<void>,
): Promise<void> {
  const controller = new AbortController();
  const deadline = ports.usageDeadlineMs ?? LEDGER_SETTLE_DEADLINE_MS;
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    await Promise.race([
      record(controller.signal),
      new Promise<void>((resolve) => {
        timer = setTimeout(() => {
          controller.abort();
          console.warn("[usage] record deadline exceeded");
          resolve();
        }, deadline);
      }),
    ]);
  } catch {
    console.warn("[usage] record failed");
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}

async function recordUsageSafe(
  context: GroupContext,
  scope: GroupScope,
  decision: RouteDecision,
  event: Extract<AssistantMessageEvent, { type: "done" | "error" }>,
): Promise<void> {
  const message = event.type === "done" ? event.message : event.error;
  const { model, usage } = message;
  const { ports } = context;
  if (isKeyedCredential(decision.entry.credential)) {
    if (event.type === "error" && (event.reason !== "error" || !carriesUsage(message))) return;
    await accountWithinDeadline(ports, () =>
      ports.recordKeyedUsage(decidedOf(decision), { provider: message.provider, model, usage }),
    );
  } else if (decision.entry.credential === "platform" && ports.mode === "live" && carriesUsage(message)) {
    await accountWithinDeadline(ports, () =>
      ports.recordPlatformUsage(scope.teacherId, scope.trafficClass, {
        provider: decision.entry.provider,
        model,
        usage,
      }),
    );
  }
}

const decidedOf = (decision: RouteDecision): LlmCredentialRef => ({
  provider: decision.entry.provider,
  credential: decision.entry.credential,
});

const carriesUsage = (message: AssistantMessage): boolean => message.usage.totalTokens > 0;

type StreamSettle = { kind: "open" } | { kind: "settling"; completion: Promise<void> } | { kind: "settled" };

export const STREAM_PROVIDER_STALL_MS = LEDGER_LEASE_TTL_MS;

async function* groupStream(
  context: GroupContext,
  scope: GroupScope,
  delegate: (
    target: Model<Api>,
    apiKey: string | undefined,
    signal: AbortSignal,
  ) => AsyncIterable<AssistantMessageEvent>,
  callerSignal: AbortSignal | undefined,
  onStall?: () => void,
): AsyncGenerator<AssistantMessageEvent> {
  const picked = await pickOf(context, scope);
  if (picked.kind === "none") throw new NoAvailableModelError();
  const decision = picked.kind === "routed" ? picked.decision : null;
  const decided = decision && isKeyedCredential(decision.entry.credential) ? decidedOf(decision) : null;
  let settled: StreamSettle = { kind: "open" };
  let timer: ReturnType<typeof setTimeout> | null = null;
  let callerAborted = callerSignal?.aborted === true;

  const disarm = (): void => {
    if (timer === null) return;
    clearTimeout(timer);
    timer = null;
  };
  const settleOnce = async (verdict: LlmVerdict, retryAfterMs: number | null = null): Promise<void> => {
    if (settled.kind === "settled") return;
    if (settled.kind === "settling") return settled.completion;
    disarm();
    const completion = decision
      ? context.router.settle(decision, verdict, retryAfterMs).then(() => {})
      : Promise.resolve();
    settled = { kind: "settling", completion };
    await completion;
    settled = { kind: "settled" };
  };

  const stall = new AbortController();
  const abortFromCaller = (): void => {
    callerAborted = true;
    disarm();
    stall.abort(callerSignal?.reason);
  };
  if (callerSignal) {
    if (callerSignal.aborted) stall.abort(callerSignal.reason);
    else callerSignal.addEventListener("abort", abortFromCaller, { once: true });
  }
  const fireStall = (): void => {
    timer = null;
    if (settled.kind !== "open" || stall.signal.aborted) return;
    onStall?.();
    void settleOnce("general");
    stall.abort();
  };

  if (!stall.signal.aborted) timer = setTimeout(fireStall, context.stallMs);
  try {
    const apiKey = await resolveApiKey(context, decided);
    if (stall.signal.aborted) {
      await settleOnce("ok");
      stall.signal.throwIfAborted();
    }
    for await (const event of delegate(picked.member, apiKey, stall.signal)) {
      disarm();
      if (event.type === "done" || event.type === "error") {
        const failure = event.type === "error" && event.reason !== "aborted" ? classifyFailure(event.error) : null;
        const settle = () => settleOnce(failure?.failureClass ?? "ok", failure?.retryAfterMs);
        if (decision?.entry.credential === "platform") {
          await Promise.all([settle(), recordUsageSafe(context, scope, decision, event)]);
        } else {
          if (decision) await recordUsageSafe(context, scope, decision, event);
          await settle();
        }
      } else if (!stall.signal.aborted) {
        timer = setTimeout(fireStall, context.stallMs);
      }
      yield event;
    }
  } finally {
    disarm();
    callerSignal?.removeEventListener("abort", abortFromCaller);
    await settleOnce(callerAborted ? "ok" : "general");
  }
}

function openGroupStream(
  context: GroupContext,
  model: Model<Api>,
  transcript: TranscriptContext,
  options?: SimpleStreamOptions,
): LlmStream {
  let outcome: LlmStreamSettlement = { kind: "settled" };
  let complete: (result: LlmStreamSettlement) => void = () => {};
  const settled = new Promise<LlmStreamSettlement>((resolve) => {
    complete = resolve;
  });
  const events = lazyStream(
    model,
    async () =>
      groupStream(
        context,
        scopeOf(model),
        (target, apiKey, signal) =>
          context.models.streamSimple(target, transcript, { ...forwardApiKey(options, apiKey), signal }),
        options?.signal,
        () => {
          outcome = { kind: "provider_stall" };
        },
      ),
    { onResult: () => complete(outcome) },
    options?.signal,
  );
  return { events, settled };
}

function forwardApiKey<T extends StreamOptions>(
  options: T | undefined,
  apiKey: string | undefined,
): (Omit<T, "apiKey"> & { apiKey?: string }) | { apiKey?: string } {
  if (!options) return apiKey === undefined ? {} : { apiKey };
  const { apiKey: _ignored, ...rest } = options;
  return apiKey === undefined ? rest : { ...rest, apiKey };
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
  const base = createProvider({
    id: GROUP_PROVIDER_ID,
    name: GROUP_PROVIDER_ID,
    baseUrl: context.fallback.baseUrl,
    auth: {
      apiKey: {
        name: "Socrates group (routed)",
        resolve: async () => ({ auth: {}, source: "routed" }),
      },
    },
    models: [...materialized.values()],
    api: {
      stream: (model: Model<Api>, ctx: TranscriptContext, options?: StreamOptions) =>
        lazyStream(model, async () =>
          groupStream(
            context,
            scopeOf(model),
            (target, apiKey, signal) =>
              context.models.stream(target, ctx, { ...forwardApiKey(options, apiKey), signal }),
            options?.signal,
          ),
        ),
      streamSimple: (model: Model<Api>, ctx: TranscriptContext, options?: SimpleStreamOptions) =>
        lazyStream(model, async () =>
          groupStream(
            context,
            scopeOf(model),
            (target, apiKey, signal) =>
              context.models.streamSimple(target, ctx, { ...forwardApiKey(options, apiKey), signal }),
            options?.signal,
          ),
        ),
    },
  });
  return {
    ...base,
    getModels: () => [...materialized.values()],
    getAllModels: () => [...materialized.values()],
  };
}

function readonlyModelsFacade(models: MutableModels, ensureGroupModel: (id: string) => Model<Api> | undefined): Models {
  const getModel: Models["getModel"] = (provider, id) =>
    provider === GROUP_PROVIDER_ID ? ensureGroupModel(id) : models.getModel(provider, id);
  const getModelOfType: Models["getModelOfType"] = (type, provider, id) => {
    if (type === "chat" && provider === GROUP_PROVIDER_ID) ensureGroupModel(id);
    return models.getModelOfType(type, provider, id);
  };
  const bound = new Map<PropertyKey, unknown>([
    ["getModel", getModel],
    ["getModelOfType", getModelOfType],
  ]);
  return new Proxy(models, {
    has(target, property) {
      return !MUTATION_METHODS.has(property) && Reflect.has(target, property);
    },
    get(target, property) {
      if (MUTATION_METHODS.has(property)) return undefined;
      if (bound.has(property)) return bound.get(property);
      const value: unknown = Reflect.get(target, property, target);
      if (typeof value !== "function") return value;
      const fn: unknown = value.bind(target);
      bound.set(property, fn);
      return fn;
    },
  });
}

const classifierUsage = z.object({
  usage: z.object({ input_tokens: z.int().nonnegative(), output_tokens: z.int().nonnegative() }),
});

async function recordClassifierUsage(ports: LlmEndpointPorts, model: string, result: unknown): Promise<void> {
  if (ports.mode !== "live") return;
  const counts = classifierUsage.safeParse(result);
  if (!counts.success) return;
  const { input_tokens: input, output_tokens: output } = counts.data.usage;
  const totalTokens = input + output;
  if (!Number.isSafeInteger(totalTokens) || totalTokens === 0) return;
  await accountWithinDeadline(ports, async (signal) => {
    let teacherId: string | null = null;
    try {
      teacherId = (await ports.classifierOwner?.()) ?? null;
    } catch {
      console.warn("[usage] classifier scope unavailable");
    }
    if (signal.aborted) return;
    await ports.recordPlatformUsage(teacherId, "judgment", {
      provider: "workers-ai",
      model,
      usage: { input, output, totalTokens, cacheRead: 0, cacheWrite: 0 },
    });
  });
}

function oneShotOf(ports: LlmEndpointPorts): LlmOneShot | null {
  if (!ports.ai) return null;
  const run = aiRunOf(ports.ai);
  const { classifiers, voice } = gatewayConfig;
  return {
    async run(model, inputs) {
      const result = await run(model, inputs);
      if (model === classifiers.emotion || model === classifiers.violation) {
        await recordClassifierUsage(ports, model, result);
      }
      return result;
    },
    models: { voice, classifiers },
  };
}

const mutableByEndpoint = new WeakMap<LlmEndpoint, MutableModels>();

export function registerTestProvider(endpoint: LlmEndpoint, provider: Provider): void {
  const mutable = mutableByEndpoint.get(endpoint);
  if (!mutable) throw new Error("unknown endpoint instance");
  mutable.setProvider(provider);
}

export function createEndpoint(ports: LlmEndpointPorts): LlmEndpoint {
  const router = new Router({
    ai: ports.ai ?? null,
    ledger: ports.ledger ?? null,
    secretOf: ports.envSecretOf,
    settleDeadlineMs: ports.settleDeadlineMs,
  });
  const bundle = modelsBundleOf(ports);
  const context: GroupContext = {
    models: bundle.models,
    router,
    ports,
    warnedLookups: new Set(),
    fallback: bundle.default,
    faux: bundle.faux,
    stallMs: ports.streamProviderStallMs ?? STREAM_PROVIDER_STALL_MS,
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
  for (const trafficClass of TRAFFIC_CLASSES) {
    ensureGroupModel(trafficClass);
    ensureGroupModel(`${PLATFORM_SCOPE_PREFIX}${trafficClass}`);
  }
  bundle.models.setProvider(groupProviderOf(context, materialized));
  const models = readonlyModelsFacade(bundle.models, ensureGroupModel);

  const endpoint: LlmEndpoint = {
    models,
    default: bundle.default,
    faux: bundle.faux,
    oneShot: oneShotOf(ports),
    openStream: (model, transcript, options) => openGroupStream(context, model, transcript, options),
    groupOf: (teacherId, trafficClass, options) =>
      ensureGroupModel(groupModelIdOf(teacherId, trafficClass, options)) ?? bundle.default,
    capacityOf: async (teacherId, trafficClass) => {
      const members = await availableKeyedMembers(context, teacherId, trafficClass);
      return router.budget(trafficClass, members);
    },
  };
  if (bundle.faux !== null) mutableByEndpoint.set(endpoint, bundle.models);
  return endpoint;
}
