import {
  fauxProvider,
  type Api,
  type AssistantMessage,
  type AssistantMessageEvent,
  type Credential,
  type CredentialInfo,
  type CredentialStore,
  type FauxProviderHandle,
  type MutableModels,
  type Model,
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
import {
  ADMIN_CREDENTIAL_PREFIX,
  TEACHER_CREDENTIAL_PREFIX,
  isAdminCredential,
  isKeyedCredential,
  isTeacherCredential,
  Router,
} from "../../gateway/router";
import { keyedLegsOf } from "../../pi/credentials";
import { recordKeyedUsage } from "../../gateway/usage";
import { aiRunOf } from "../../pi/ai-run";
import { decryptKey } from "../../auth-crypto";
import { one } from "../../db/d1";
import type { Env } from "../../env";
import type {
  LlmClassroomProvider,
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
const UNROUTED_KEY = "unrouted";
const TRAFFIC_CLASSES: readonly LlmTrafficClass[] = ["interactive", "judgment", "batch"];

const PROVIDER_ENV_NAMES = new Set(
  Object.values(gatewayConfig.providers).flatMap((def) => (def.baseUrlEnv ? [def.baseUrlEnv] : [])),
);

interface KeyRow {
  key_enc: string;
}

export class NoAvailableModelError extends Error {
  constructor() {
    super("no_available_model");
    this.name = "no_available_model";
  }
}

const sharedByEnv = new WeakMap<Env, LlmEndpoint>();

export function sharedEndpoint(env: Env): LlmEndpoint {
  let endpoint = sharedByEnv.get(env);
  if (!endpoint) {
    endpoint = createEndpoint(portsOf(env));
    sharedByEnv.set(env, endpoint);
  }
  return endpoint;
}

export function portsOf(env: Env): LlmEndpointPorts {
  return {
    get mode() {
      return env.LLM_PROVIDER === "mock" ? ("mock" as const) : ("live" as const);
    },
    get ai() {
      return env.AI ?? null;
    },
    get dgxBaseUrl() {
      return env.DGX_BASE_URL ?? undefined;
    },
    get fauxTokensPerSecond() {
      return env.FAUX_TOKENS_PER_SECOND ? Number(env.FAUX_TOKENS_PER_SECOND) : undefined;
    },
    get ledger() {
      return env.RoutingLedger ?? null;
    },
    classroomTeacherOf: async (classroomId) => {
      const row = await one<{ teacher_id: string }>(env.DB, "SELECT teacher_id FROM classrooms WHERE id = $id", {
        id: classroomId,
      });
      return row?.teacher_id ?? null;
    },
    keyedMembersOf: (teacherId) => keyedLegsOf(env, teacherId),
    recordKeyedUsage: (decided, sample) => recordKeyedUsage(env, decided, sample),
    keyOf: async (member) => {
      const row = isTeacherCredential(member.credential)
        ? await one<KeyRow>(env.DB, "SELECT key_enc FROM teacher_keys WHERE user_id = $uid AND provider_id = $pid", {
            uid: member.credential.slice(TEACHER_CREDENTIAL_PREFIX.length),
            pid: member.provider,
          })
        : isAdminCredential(member.credential)
          ? await one<KeyRow>(env.DB, "SELECT key_enc FROM admin_keys WHERE id = $id", {
              id: member.credential.slice(ADMIN_CREDENTIAL_PREFIX.length),
            })
          : null;
      if (!row) return null;
      return decryptKey(env, row.key_enc);
    },
    envSecretOf: (name) => {
      const value = Reflect.get(env, name);
      return typeof value === "string" ? value : undefined;
    },
  };
}

interface DecidedMember {
  provider: string;
  credential: string;
}

export function authContextOf(ports: LlmEndpointPorts) {
  return {
    env: async (name: string) => (PROVIDER_ENV_NAMES.has(name) ? ports.envSecretOf(name) : undefined),
    fileExists: async (_path: string) => false,
  };
}

export interface MemberKeySource {
  keyOf: LlmEndpointPorts["keyOf"];
  keyedMembersOf: LlmEndpointPorts["keyedMembersOf"];
}

export function memberCredentialStore(
  keys: MemberKeySource,
  decided: () => DecidedMember | null,
  teacherOf: () => Promise<string | null>,
): CredentialStore {
  return {
    async read(providerId: string): Promise<Credential | undefined> {
      const decision = decided();
      if (!decision || decision.provider !== providerId) return undefined;
      const key = await keys.keyOf({ provider: providerId, model: "", credential: decision.credential });
      return key === null ? undefined : { type: "api_key", key };
    },
    async list(): Promise<readonly CredentialInfo[]> {
      const members = await keys.keyedMembersOf(await teacherOf());
      const seen = new Set<string>();
      const infos: CredentialInfo[] = [];
      for (const member of members) {
        if (seen.has(member.provider)) continue;
        seen.add(member.provider);
        infos.push({ providerId: member.provider, type: "api_key" });
      }
      return infos;
    },
    async modify(): Promise<Credential | undefined> {
      return undefined;
    },
    async delete(): Promise<void> {},
  };
}

interface ModelsBundle {
  models: MutableModels;
  default: Model<Api>;
  faux: FauxProviderHandle | null;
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

function modelsBundleOf(ports: LlmEndpointPorts, credentials: CredentialStore): ModelsBundle {
  if (ports.mode === "mock") return fauxBundleOf(ports);
  if (!ports.ai) throw new Error("AI binding is not configured; set LLM_PROVIDER=mock for offline dev");

  const models = builtinModels({
    credentials,
    authContext: authContextOf(ports),
  });
  // Routing through AI Gateway id "default" bills Workers AI inference from the prepaid
  // credits; collectLog:false and skipCache:true pin zero retention in code — the ZDR
  // boundary must not depend on the gateway's dashboard state.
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

interface GroupContext {
  models: MutableModels;
  router: Router;
  ports: LlmEndpointPorts;
  decided: { current: DecidedMember | null };
  teacherOf: () => Promise<string | null>;
  fallback: () => Model<Api>;
  faux: () => FauxProviderHandle | null;
}

async function pickOf(context: GroupContext, trafficClass: LlmTrafficClass) {
  const members = await context.ports.keyedMembersOf(await context.teacherOf());
  const canServe = (entry: { provider: string; model: string }): boolean =>
    context.models.getModel(entry.provider, entry.model) !== undefined;
  const decision = await context.router.pick(trafficClass, canServe, members);
  if (!decision && !context.faux()) throw new NoAvailableModelError();
  const decided =
    decision && isKeyedCredential(decision.entry.credential)
      ? { provider: decision.entry.provider, credential: decision.entry.credential }
      : null;
  context.decided.current = decided;
  const member = decision ? context.models.getModel(decision.entry.provider, decision.model) : undefined;
  return { decision, decided, target: member ?? context.fallback() };
}

function groupGeneratorOf(
  context: GroupContext,
  trafficClass: LlmTrafficClass,
  delegate: (target: Model<Api>) => AsyncIterable<AssistantMessageEvent>,
): () => AsyncGenerator<AssistantMessageEvent> {
  return async function* (): AsyncGenerator<AssistantMessageEvent> {
    const { decision, decided, target } = await pickOf(context, trafficClass);
    let verdict: LlmVerdict = "error";
    try {
      for await (const event of delegate(target)) {
        if (event.type === "done") {
          verdict = "ok";
          if (decided) recordKeyedUsageInBackground(context, decided, event.message);
        } else if (event.type === "error") verdict = event.reason === "aborted" ? "ok" : "error";
        yield event;
      }
    } finally {
      context.decided.current = null;
      if (decision) await context.router.settle(decision, verdict);
    }
  };
}

function recordKeyedUsageInBackground(context: GroupContext, decided: DecidedMember, message: AssistantMessage): void {
  void context.ports
    .recordKeyedUsage(decided, { provider: message.provider, model: message.model, usage: message.usage })
    .catch((error) => {
      console.warn("[usage] record failed:", error instanceof Error ? error.message : typeof error);
    });
}

function trafficClassOf(model: Model<Api>): LlmTrafficClass {
  const found = TRAFFIC_CLASSES.find((trafficClass) => trafficClass === model.id);
  if (!found) throw new Error(`unknown group model: ${model.id}`);
  return found;
}

function groupProviderOf(context: GroupContext): Provider {
  const fallback = context.fallback();
  const contextWindow = fallback.contextWindow;
  const maxTokens = fallback.maxTokens;
  if (contextWindow === undefined || maxTokens === undefined) {
    throw new Error("group model requires the default model's context window");
  }
  return createProvider({
    id: GROUP_PROVIDER_ID,
    name: GROUP_PROVIDER_ID,
    auth: {
      apiKey: {
        name: "socrates group",
        resolve: async () => ({ auth: { apiKey: UNROUTED_KEY }, source: "keyless" }),
      },
    },
    models: TRAFFIC_CLASSES.map((trafficClass) => ({
      id: trafficClass,
      name: trafficClass,
      api: GROUP_API,
      provider: GROUP_PROVIDER_ID,
      baseUrl: fallback.baseUrl,
      reasoning: false,
      input: ["text"],
      contextWindow,
      maxTokens,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    })),
    api: {
      [GROUP_API]: {
        stream: (model: Model<Api>, ctx: TranscriptContext, options?: StreamOptions) =>
          lazyStream(model, async () =>
            groupGeneratorOf(context, trafficClassOf(model), (target) => context.models.stream(target, ctx, options))(),
          ),
        streamSimple: (model: Model<Api>, ctx: TranscriptContext, options?: SimpleStreamOptions) =>
          lazyStream(model, async () =>
            groupGeneratorOf(context, trafficClassOf(model), (target) =>
              context.models.streamSimple(target, ctx, options),
            )(),
          ),
      },
    },
  });
}

function platformMemberOf(entry: AvailabilityEntry): LlmGroupMember | null {
  const def = gatewayConfig.providers[entry.provider];
  if (!def) return null;
  return { provider: entry.provider, model: entry.model ?? providerModelOf(def), credential: entry.credential };
}

async function membersOf(context: GroupContext, trafficClass: LlmTrafficClass): Promise<LlmGroupMember[]> {
  const keyed = await context.ports.keyedMembersOf(await context.teacherOf());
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

export function createEndpoint(ports: LlmEndpointPorts): LlmEndpoint {
  const router = new Router({ ai: ports.ai, ledger: ports.ledger, secretOf: ports.envSecretOf });
  const decided: { current: DecidedMember | null } = { current: null };
  let teacherOf: () => Promise<string | null> = async () => null;
  const bundle = modelsBundleOf(
    ports,
    memberCredentialStore(
      { keyOf: ports.keyOf, keyedMembersOf: ports.keyedMembersOf },
      () => decided.current,
      () => teacherOf(),
    ),
  );
  const context: GroupContext = {
    models: bundle.models,
    router,
    ports,
    decided,
    teacherOf: () => teacherOf(),
    fallback: () => bundle.default,
    faux: () => bundle.faux,
  };
  const groupProvider = groupProviderOf(context);
  bundle.models.setProvider(groupProvider);

  const endpoint: LlmEndpoint = {
    models: bundle.models,
    default: bundle.default,
    faux: bundle.faux,
    oneShot: oneShotOf(ports),
    classroomProvider: (classroomId: string): LlmClassroomProvider => {
      teacherOf = () => ports.classroomTeacherOf(classroomId);
      return {
        classroomId,
        provider: groupProvider,
        modelOf: (trafficClass) => bundle.models.getModel(GROUP_PROVIDER_ID, trafficClass),
        membersOf: (trafficClass) => membersOf(context, trafficClass),
      };
    },
    groupOf: async (teacherId, trafficClass) => {
      teacherOf = async () => teacherId;
      const model = bundle.models.getModel(GROUP_PROVIDER_ID, trafficClass);
      if (!model) return undefined;
      return {
        id: `${GROUP_PROVIDER_ID}/${trafficClass}`,
        strategy: "order",
        members: await membersOf(context, trafficClass),
        model,
      };
    },
    capacityOf: async (teacherId, trafficClass) => {
      const members = await ports.keyedMembersOf(teacherId);
      return router.budget(trafficClass, members);
    },
  };
  return endpoint;
}
