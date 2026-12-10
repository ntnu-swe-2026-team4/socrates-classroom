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
import { aiRunOf } from "../ai-run";
import { gatewayConfig } from "../gateway/config.gen";
import type { AvailabilityEntry } from "../gateway/gateway-schema";
import { LEDGER_LEASE_TTL_MS } from "../gateway/ledger";
import { classifyFailure } from "../gateway/failure-class";
import { isKeyedCredential, Router, type RouteDecision } from "../gateway/router";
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
  fallback: Model<Api>;
  faux: FauxProviderHandle | null;
  /** Provider-silence ceiling for group streams: thinking TTFT included, lease-TTL-scale. */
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

/** How a group turn can start: routed through the ledger, on the faux/fallback member, or not at all. */
type PickAvailability =
  | { kind: "routed"; decision: RouteDecision; member: Model<Api> }
  | { kind: "fallback"; member: Model<Api> }
  | { kind: "none" };

async function pickOf(context: GroupContext, scope: GroupScope): Promise<PickAvailability> {
  const members = scope.platformOnly ? [] : await context.ports.keyedMembersOf(scope.teacherId);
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

async function recordKeyedUsageSafe(
  context: GroupContext,
  decided: LlmCredentialRef,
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

const decidedOf = (decision: RouteDecision): LlmCredentialRef => ({
  provider: decision.entry.provider,
  credential: decision.entry.credential,
});

const carriesUsage = (message: AssistantMessage): boolean => message.usage.totalTokens > 0;

/**
 * Settle lifecycle of one group stream: `open` while events flow, then exactly one terminal
 * transition. Terminal events settle in event order; the
 * finally covers every other exit (throw, consumer `.return()`, stream ending without a
 * terminal event). One stall guard covers the remaining way a stream dies: no event — before
 * the first token (whose legitimate case is a thinking model's slow TTFT) or mid-stream — for
 * the stall window, which is lease-TTL-scale so slow thinking is never killed. Firing aborts
 * the provider request, so a consumer's pending `next()` unwinds
 * instead of hanging forever. A consumer abandoning iteration without `.return()` has no
 * pull-backpressure signal at this layer (pi's forwardStream pump drains this generator
 * eagerly — verified in pi-ai 1.5.0): it surfaces as the caller's `AbortSignal` (linked into
 * the same abort source, the explicit channel) or as provider silence above. Verdicts are
 * monotonic: first terminator wins, later settles of the opposite polarity are
 * attribution-only (the DO records the verdict without a slot and the other polarity only
 * resets/re-arms cooldown counters).
 */
type StreamSettle = { kind: "open" } | { kind: "settling"; completion: Promise<void> } | { kind: "settled" };

/** Provider-silence ceiling, aligned with the lease TTL: the resource horizon, not an aggressive
 * short timeout that kills 65s thinking models. */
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

  /** One abort source for the provider request: the caller's signal plus the stall guard. */
  const stall = new AbortController();
  const abortFromCaller = (): void => {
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

  // The pick RPCs before the guard are deadline-bounded or fail-open at the router and are not
  // the stall guard's concern.
  if (!stall.signal.aborted) timer = setTimeout(fireStall, context.stallMs);
  try {
    const apiKey = await resolveApiKey(context, decided);
    if (stall.signal.aborted) {
      await settleOnce("ok");
      stall.signal.throwIfAborted();
    }
    for await (const event of delegate(picked.member, apiKey, stall.signal)) {
      disarm();
      if (!stall.signal.aborted) timer = setTimeout(fireStall, context.stallMs);
      if (event.type === "done") {
        if (decided) await recordKeyedUsageSafe(context, decided, event.message);
        await settleOnce("ok");
      } else if (event.type === "error") {
        if (decided && event.reason === "error" && carriesUsage(event.error)) {
          await recordKeyedUsageSafe(context, decided, event.error);
        }
        if (event.reason === "aborted") await settleOnce("ok");
        else {
          const { failureClass, retryAfterMs } = classifyFailure(event.error);
          await settleOnce(failureClass, retryAfterMs);
        }
      }
      yield event;
    }
  } finally {
    disarm();
    callerSignal?.removeEventListener("abort", abortFromCaller);
    await settleOnce("general");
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

function oneShotOf(ports: LlmEndpointPorts): LlmOneShot | null {
  if (!ports.ai) return null;
  return {
    run: aiRunOf(ports.ai),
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
      const members = await ports.keyedMembersOf(teacherId);
      return router.budget(trafficClass, members);
    },
  };
  if (bundle.faux !== null) mutableByEndpoint.set(endpoint, bundle.models);
  return endpoint;
}
