import {
  createRegistry,
  Harness,
  type CompactionSettings,
  type EntryRecord,
  type HarnessSettings,
  type Registry,
  type UserInput,
} from "@earendil-works/pi-durable";
import { normalizeViolationType, type ViolationType } from "@socrates/contract";
import { DialoguePromptModeSchema, type DialoguePromptMode } from "@socrates/contract/prompt-mode";
import {
  fauxAssistantMessage,
  fauxText,
  fauxToolCall,
  type AssistantMessage,
  type Message,
  type TextContent,
  type TranscriptContext,
} from "@earendil-works/pi-ai";
import { PiHarness, type PiReceipt, type PiSession, type PiSubmitOptions } from "agents/harness/pi";
import type { Lifecycle, LifecycleJob } from "agents/lifecycle";
import type { DialogueEnv } from "./env";
import { createAvatarExtension } from "./extensions/avatar";
import { guidanceExtension, type GuidanceSource } from "./extensions/guidance";
import { conclusionExtension } from "./extensions/conclusion";
import { createJudgmentExtension } from "./extensions/judgment";
import type { Extension } from "@earendil-works/pi-durable";
import type { ClassifierRun } from "@socrates/agent/clef-prompt";
import { createWebSearchExtension } from "@socrates/agent/extensions/websearch/index";
import { fauxReplayExtension } from "@socrates/agent/faux-replay";
import { websearchPortOf } from "@socrates/gateway/ai-run";
import { portsOf } from "@socrates/gateway/endpoint";
import { createEndpoint } from "@socrates/gateway/endpoint/adapter";
import type { LlmEndpoint, LlmOneShot } from "@socrates/gateway/endpoint/contract";
import { judgmentGatewayOf, type JudgmentGateway } from "@socrates/gateway/judgment";
import { btwExtension } from "./extensions/btw";
import { parseGuardSettings, withLanguageGuard } from "./language-guard";
import { socratesExtension, type LangSource, type TopicSource } from "./extensions/socrates";
import { socratesModeExtension } from "./extensions/socrates-mode";
import { SOCRATES_THINKING_LEVEL } from "./profiles";
import { withoutReplyLanguage } from "./prompts/assemble";
import type { JudgmentKind, Lang } from "@socrates/contract";
import type { WsSettledOutcome } from "@socrates/contract";
import { settlementOf, settledOutcomeOf } from "./run-settlement";

export type BtwExtension = Extension;

export const STUDENT_LANG_KEY = "studentLang";
export const RUN_DEADLINE_JOB = "dialogue-run-deadline";
export const RUN_TIMEOUT_MS = 120_000;
export const FAILURE_REPLAY_MS = 120_000;

export const DIALOGUE_COMPACTION = {
  enabled: true,
  reserveTokens: 8192,
  keepRecentTokens: 8000,
  backgroundTokens: 0,
} as const satisfies CompactionSettings;

export interface DialogueRun {
  session: string;
  operationId: string;
}

export class DialogueDestroyedError extends Error {
  constructor() {
    super("dialogue destroyed");
    this.name = "DialogueDestroyed";
  }
}

export interface RunFailure {
  jobId: string;
  expiresAt: number;
}

export function dialogueHarnessSettings(registry: Registry, except: string): HarnessSettings {
  return {
    get extensions() {
      return registry
        .snapshot()
        .installed()
        .filter((extension) => extension.name !== except);
    },
    retry: { enabled: true, maxRetries: 5, baseDelayMs: 1000 },
    compaction: DIALOGUE_COMPACTION,
    afterFailedRun: "continue",
  };
}

export function failureKey(session: string): string {
  return `dialogue-run-failure:${session}`;
}

function dialogueRunOf(payload: unknown): DialogueRun | null {
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) return null;
  const session = Reflect.get(payload, "session");
  const operationId = Reflect.get(payload, "operationId");
  if (typeof session !== "string" || typeof operationId !== "string") return null;
  return { session, operationId };
}

export type DialogueCredentialScope =
  { readonly kind: "owner"; readonly ownerId: string | null } | { readonly kind: "platform_only" };

export type { DialoguePromptMode };

export function socratesExtensionFor(
  promptMode: DialogueEnv["SOCRATES_PROMPT_MODE"],
  langOf: LangSource,
  topicOf: TopicSource,
): Extension {
  const mode = DialoguePromptModeSchema.parse(promptMode);
  return mode === "legacy" ? socratesExtension(langOf, topicOf) : socratesModeExtension(langOf, topicOf);
}

export interface DialogueHarnessConfig {
  credentialScope: () => Promise<DialogueCredentialScope>;
  getLang?: () => Promise<Lang>;
  getTopic?: TopicSource;
  getGuidance?: GuidanceSource;
  onConclusionProposed: () => void;
  promptMode?: DialoguePromptMode;
}

export interface DialogueCore {
  registry: Registry;
  endpoint: LlmEndpoint;
  btw: BtwExtension;
  harness: PiHarness;
  credentialScope: DialogueHarnessConfig["credentialScope"];
}

function loggedClassifier(
  classifier: string,
  model: string,
  run: (inputs: Record<string, unknown>) => Promise<unknown>,
): ClassifierRun {
  return async (inputs) => {
    try {
      return await run(inputs);
    } catch (error) {
      console.warn("[classifier] binding failed", {
        classifier,
        model,
        errorName: error instanceof Error ? error.name : typeof error,
      });
      throw error;
    }
  };
}

export function classifierFor(
  oneShot: LlmOneShot | null,
  key: keyof LlmOneShot["models"]["classifiers"],
): ClassifierRun | undefined {
  if (!oneShot) return undefined;
  const model = oneShot.models.classifiers[key];
  return loggedClassifier(key, model, (inputs) => oneShot.run(model, inputs));
}

export function judgmentClassifierFor(gateway: JudgmentGateway | null, kind: JudgmentKind): ClassifierRun | undefined {
  if (!gateway) return undefined;
  return loggedClassifier(kind, gateway.models[kind], (inputs) => gateway.run(kind, inputs));
}

export function createDialogueCore(env: DialogueEnv, config: DialogueHarnessConfig): DialogueCore {
  const { credentialScope } = config;
  const registry = createRegistry();
  const endpoint = createEndpoint(
    portsOf(env, async () => {
      const scope = await credentialScope();
      return scope.kind === "owner" ? scope.ownerId : null;
    }),
  );
  const btw = btwExtension(config.getTopic, config.getLang);
  const guardSettings = parseGuardSettings(env);
  if (config.getLang !== undefined && guardSettings === null) {
    console.warn("[language-guard] disabled: invalid LANGUAGE_GUARD_* configuration");
  }
  const models =
    config.getLang !== undefined && guardSettings !== null
      ? withLanguageGuard(endpoint.models, { langOf: config.getLang, settings: guardSettings })
      : endpoint.models;
  const judgment = judgmentGatewayOf(env, endpoint.oneShot);
  const harness = new PiHarness({
    harness: ({ storage, context, onWake }) => {
      const langOf = config.getLang ?? (async () => "zh" as const);
      const topicOf = config.getTopic ?? (async () => null);
      registry.install(socratesExtensionFor(config.promptMode ?? env.SOCRATES_PROMPT_MODE, langOf, topicOf));
      if (config.getGuidance) registry.install(guidanceExtension(langOf, config.getGuidance));
      registry.install(createAvatarExtension(judgmentClassifierFor(judgment, "emotion")));
      registry.install(
        createJudgmentExtension(
          judgmentClassifierFor(judgment, "violation"),
          async (violation) => {
            console.warn("[judgment:sink]", violation.type, violation.source);
          },
          config.getTopic,
        ),
      );
      registry.install(createWebSearchExtension(websearchPortOf(env.AI)));
      registry.install(conclusionExtension(config.onConclusionProposed));
      registry.install(btw);

      const btwName = btw.name;
      return Harness.open(
        storage,
        {
          models,
          registry,
          onWake,
          settings: dialogueHarnessSettings(registry, btwName),
          onReport: (report) =>
            console.warn("[pi]", report.kind, report.error instanceof Error ? report.error.name : typeof report.error),
        },
        context,
      );
    },
    defaults: { model: endpoint.default, thinkingLevel: SOCRATES_THINKING_LEVEL },
  });

  if (endpoint.faux) {
    const reply = (context: TranscriptContext) => fauxSocraticReply(config.getLang, context);
    endpoint.faux.setResponses([reply]);
    registry.install(fauxReplayExtension(endpoint.faux, reply));
  }

  return { registry, endpoint, btw, harness, credentialScope };
}

export class RunDeadlineTracker {
  readonly #getLifecycle: () => Lifecycle;
  readonly #storage: DurableObjectStorage;
  readonly #harness: PiHarness;
  readonly #notifyRunFailure: (session: string, jobId: string) => void;
  readonly #notifySettled: (session: string, operationId: string, outcome: WsSettledOutcome) => void;
  readonly #runChecks = new Map<string, Promise<void>>();
  readonly #sessionGates = new Map<string, Promise<unknown>>();
  readonly #waitAborts = new Set<() => void>();
  #destroyed = false;

  get destroyed(): boolean {
    return this.#destroyed;
  }

  constructor(
    getLifecycle: () => Lifecycle,
    storage: DurableObjectStorage,
    harness: PiHarness,
    notifyRunFailure: (session: string, jobId: string) => void,
    notifySettled: (session: string, operationId: string, outcome: WsSettledOutcome) => void,
  ) {
    this.#getLifecycle = getLifecycle;
    this.#storage = storage;
    this.#harness = harness;
    this.#notifyRunFailure = notifyRunFailure;
    this.#notifySettled = notifySettled;
  }

  get lifecycle(): Lifecycle {
    return this.#getLifecycle();
  }

  runDeadlineJobs(session: string): LifecycleJob[] {
    return this.lifecycle.jobs
      .list()
      .filter((job) => job.fn === RUN_DEADLINE_JOB && dialogueRunOf(job.payload)?.session === session);
  }

  recentRunFailure(session: string): string | undefined {
    if (this.#destroyed) return undefined;
    const key = failureKey(session);
    const failure = this.#storage.kv.get<RunFailure>(key);
    if (!failure) return undefined;
    if (failure.expiresAt <= Date.now()) {
      this.#storage.kv.delete(key);
      return undefined;
    }
    if (this.runDeadlineJobs(session).some((job) => job.id !== failure.jobId)) return undefined;
    return failure.jobId;
  }

  async #withSession<T>(session: string, work: () => Promise<T>): Promise<T> {
    const gate = this.#sessionGates.get(session) ?? Promise.resolve();
    const run = gate.then(work, work);
    const release = run.then(
      () => undefined,
      () => undefined,
    );
    this.#sessionGates.set(session, release);
    try {
      return await run;
    } finally {
      if (this.#sessionGates.get(session) === release) this.#sessionGates.delete(session);
    }
  }

  checkRun(job: LifecycleJob): Promise<void> {
    if (this.#destroyed) return Promise.resolve();
    const current = this.#runChecks.get(job.id);
    if (current !== undefined) return current;
    const check = this.settleRun(job).finally(() => this.#runChecks.delete(job.id));
    this.#runChecks.set(job.id, check);
    return check;
  }

  async destroy(): Promise<void> {
    this.#destroyed = true;
    for (const abort of [...this.#waitAborts]) abort();
    this.#waitAborts.clear();
    for (;;) {
      const pending = [...this.#sessionGates.values(), ...this.#runChecks.values()];
      if (pending.length === 0) return;
      await Promise.allSettled(pending);
    }
  }

  private async settleRun(job: LifecycleJob): Promise<void> {
    if (this.#destroyed) return;
    const run = dialogueRunOf(job.payload);
    if (run === null) return;
    const { session, operationId } = run;
    const handle = this.#harness.session(session);
    let deadlineHit = false;
    const wait = new AbortController();
    const abortWait = () => wait.abort();
    const timer = setTimeout(
      () => {
        deadlineHit = true;
        wait.abort();
      },
      Math.max(1_000, job.time - Date.now()),
    );
    this.#waitAborts.add(abortWait);
    const result = await handle
      .wait(operationId, wait.signal)
      .catch(() => undefined)
      .finally(() => {
        clearTimeout(timer);
        this.#waitAborts.delete(abortWait);
      });
    if (this.#destroyed) return;
    await this.#withSession(session, async () => {
      if (this.#destroyed) return;
      if (!this.lifecycle.jobs.get(job.id)) return;
      const settlement = settlementOf(result);
      if (settlement === "never_submitted") {
        await this.lifecycle.jobs.cancel(job.id);
        return;
      }
      this.#notifySettled(session, operationId, settledOutcomeOf(result, deadlineHit));
      if (settlement === "failed") {
        this.#storage.kv.put(failureKey(session), {
          jobId: job.id,
          expiresAt: Date.now() + FAILURE_REPLAY_MS,
        } satisfies RunFailure);
        this.#notifyRunFailure(session, job.id);
      } else {
        this.#storage.kv.delete(failureKey(session));
      }
      if (this.#destroyed) return;
      await this.lifecycle.jobs.cancel(job.id);
    });
  }

  async submitWithDeadline(
    handle: PiSession,
    input: UserInput,
    options: PiSubmitOptions,
    waitUntil: (promise: Promise<unknown>) => void,
  ): Promise<PiReceipt> {
    const operationId = options.operationId ?? crypto.randomUUID();
    return await this.#withSession(handle.id, async () => {
      if (this.#destroyed) throw new DialogueDestroyedError();
      const olderJobs = this.runDeadlineJobs(handle.id);
      const receipt = await handle.submit(input, { ...options, operationId });
      if (this.#destroyed) throw new DialogueDestroyedError();
      const job = await this.lifecycle.jobs.push({
        fn: RUN_DEADLINE_JOB,
        time: Date.now() + RUN_TIMEOUT_MS,
        payload: { session: handle.id, operationId } satisfies DialogueRun,
      });
      if (this.#destroyed) throw new DialogueDestroyedError();
      await Promise.all(olderJobs.map((older) => this.lifecycle.jobs.cancel(older.id).catch(() => undefined)));
      if (this.#destroyed) throw new DialogueDestroyedError();
      this.#storage.kv.delete(failureKey(handle.id));
      waitUntil(this.checkRun(job));
      return receipt;
    });
  }
}

export async function submitOnGroup(
  { endpoint, credentialScope }: DialogueCore,
  sessionModels: Map<string, { provider: string; id: string }>,
  handle: PiSession,
  input: UserInput,
  options: PiSubmitOptions,
  doSubmit: (handle: PiSession, input: UserInput, options: PiSubmitOptions) => Promise<PiReceipt>,
  assertAlive: () => void = () => undefined,
): Promise<PiReceipt> {
  assertAlive();
  const scope = await credentialScope();
  assertAlive();
  const model =
    scope.kind === "platform_only"
      ? endpoint.groupOf(null, "interactive", { platformOnly: true })
      : endpoint.groupOf(scope.ownerId, "interactive");
  const current = sessionModels.get(handle.id);
  if (current?.provider !== model.provider || current?.id !== model.id) {
    await handle.setModel({ provider: model.provider, id: model.id });
    sessionModels.set(handle.id, { provider: model.provider, id: model.id });
  }
  assertAlive();
  return doSubmit(handle, input, options);
}

const FAUX_QUESTIONS = {
  zh: (said: string) => `你提到「${said}」。先別急著找標準答案——你的直覺判斷是什麼？為什麼？`,
  en: (said: string) => `You said "${said}". What is your first judgment, and why?`,
  es: (said: string) => `Has dicho «${said}». ¿Cuál es tu primera impresión y por qué?`,
  ja: (said: string) => `「${said}」と言いましたね。直感ではどう判断しますか？その理由は何ですか？`,
  de: (said: string) => `Du hast „${said}“ gesagt. Was ist dein erstes Urteil und warum?`,
  fr: (said: string) => `Tu as dit « ${said} ». Quel est ton premier jugement, et pourquoi ?`,
  pt: (said: string) => `Você disse "${said}". Qual é o seu primeiro julgamento e por quê?`,
  ko: (said: string) => `"${said}"라고 하셨네요. 처음 드는 판단은 무엇이며 그 이유는 무엇인가요?`,
  th: (said: string) => `คุณพูดว่า "${said}" คำตัดสินแรกของคุณคืออะไร และเพราะอะไร`,
} satisfies Record<Lang, (said: string) => string>;

const FAUX_VIOLATION_PATTERN = /python|排序|數學|程式/;
const FAUX_DIAGRAM_PATTERN = /示意圖|diagram/i;
const FAUX_DIAGRAM_SVG_ZH = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 240">',
  "  <title>兩種立場的對比</title>",
  "  <defs>",
  '    <linearGradient id="faux-gradient"><stop offset="0" stop-color="#e2e8f0"/><stop offset="1" stop-color="#cbd5e1"/></linearGradient>',
  '    <marker id="faux-arrow" refX="1" refY="1" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L6 3L0 6z" fill="#334155"/></marker>',
  '    <symbol id="faux-node" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8" fill="none" stroke="#334155"/></symbol>',
  "  </defs>",
  '  <rect x="40" y="40" width="240" height="120" fill="url(#faux-gradient)" stroke="#334155" rx="8"/>',
  '  <text x="160" y="105" font-family="sans-serif" font-size="20" text-anchor="middle" fill="#334155">立場 A</text>',
  '  <rect x="360" y="40" width="240" height="120" fill="url(#faux-gradient)" stroke="#334155" rx="8"/>',
  '  <text x="480" y="105" font-family="sans-serif" font-size="20" text-anchor="middle" fill="#334155">立場 B</text>',
  '  <line x1="280" y1="100" x2="360" y2="100" stroke="#334155" marker-end="url(#faux-arrow)"/>',
  '  <use href="#faux-node" x="300" y="160" width="20" height="20"/>',
  "</svg>",
].join("\n");
const FAUX_DIAGRAM_SVG_EN = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 240">',
  "  <title>Contrast of two positions</title>",
  "  <defs>",
  '    <linearGradient id="faux-gradient"><stop offset="0" stop-color="#e2e8f0"/><stop offset="1" stop-color="#cbd5e1"/></linearGradient>',
  '    <marker id="faux-arrow" refX="1" refY="1" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L6 3L0 6z" fill="#334155"/></marker>',
  '    <symbol id="faux-node" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8" fill="none" stroke="#334155"/></symbol>',
  "  </defs>",
  '  <rect x="40" y="40" width="240" height="120" fill="url(#faux-gradient)" stroke="#334155" rx="8"/>',
  '  <text x="160" y="105" font-family="sans-serif" font-size="20" text-anchor="middle" fill="#334155">Position A</text>',
  '  <rect x="360" y="40" width="240" height="120" fill="url(#faux-gradient)" stroke="#334155" rx="8"/>',
  '  <text x="480" y="105" font-family="sans-serif" font-size="20" text-anchor="middle" fill="#334155">Position B</text>',
  '  <line x1="280" y1="100" x2="360" y2="100" stroke="#334155" marker-end="url(#faux-arrow)"/>',
  '  <use href="#faux-node" x="300" y="160" width="20" height="20"/>',
  "</svg>",
].join("\n");

export async function fauxSocraticReply(
  langOf: (() => Lang | Promise<Lang>) | undefined,
  context: TranscriptContext,
): Promise<AssistantMessage> {
  const last = context.messages.filter((message) => message.role !== "system").at(-1);
  const said = last?.role === "user" ? withoutReplyLanguage(textOf(last.content)) : "";
  if (FAUX_VIOLATION_PATTERN.test(said)) {
    return fauxAssistantMessage([fauxToolCall("report_violation", { type: "off_topic", excerpt: said })], {
      stopReason: "toolUse",
    });
  }
  if (FAUX_DIAGRAM_PATTERN.test(said)) {
    const lang = await (langOf?.() ?? "zh");
    return lang === "en"
      ? fauxAssistantMessage([
          fauxText(
            `You said "${said}". The diagram below contrasts the two positions.\n\n\`\`\`svg\n${FAUX_DIAGRAM_SVG_EN}\n\`\`\``,
          ),
        ])
      : fauxAssistantMessage([
          fauxText(`你提到「${said}」。下面的示意圖對比兩種立場。\n\n\`\`\`svg\n${FAUX_DIAGRAM_SVG_ZH}\n\`\`\``),
        ]);
  }
  if (/我說完了|I'm done/.test(said)) {
    return fauxAssistantMessage([fauxToolCall("propose_conclusion", {})], { stopReason: "toolUse" });
  }
  const lang = await (langOf?.() ?? "zh");
  return fauxAssistantMessage([fauxText(FAUX_QUESTIONS[lang](said))]);
}

function textOf(content: Message["content"]): string {
  if (typeof content === "string") return content;
  return content
    .filter((part): part is TextContent => part.type === "text")
    .map((part) => part.text)
    .join("");
}

export function entryTextOf(entry: { model?: readonly Message[] }): string {
  return textOf(entry.model?.[0]?.content ?? "");
}

export function entryTimestampOf(entry: { model?: readonly Message[] }): number | undefined {
  const timestamp = entry.model?.[0]?.timestamp;
  return typeof timestamp === "number" && Number.isFinite(timestamp) ? timestamp : undefined;
}

export interface TranscriptReadout {
  messages: Array<{ role: "user" | "assistant"; turn: number; text: string }>;
  violations: Array<{ turn: number; type: ViolationType; excerpt: string }>;
}

export function readTranscript(items: readonly EntryRecord[]): TranscriptReadout {
  const messages: Array<{ role: "user" | "assistant"; turn: number; text: string }> = [];
  const violations: Array<{ turn: number; type: ViolationType; excerpt: string }> = [];
  let turn = 0;
  for (const entry of items) {
    if (entry.kind === "pi.user") {
      turn += 1;
      messages.push({ role: "user", turn, text: entryTextOf(entry) });
    } else if (entry.kind === "pi.assistant") {
      messages.push({ role: "assistant", turn, text: entryTextOf(entry) });
    } else if (entry.kind === "app.violation") {
      const data = entry.data;
      const type =
        typeof data === "object" && data !== null && !Array.isArray(data) ? Reflect.get(data, "type") : undefined;
      const excerpt =
        typeof data === "object" && data !== null && !Array.isArray(data) ? Reflect.get(data, "excerpt") : undefined;
      violations.push({
        turn,
        type: normalizeViolationType(type),
        excerpt: typeof excerpt === "string" ? excerpt : "",
      });
    }
  }
  return { messages, violations };
}

export async function abortAllSessions(harness: PiHarness): Promise<void> {
  let sessions: Awaited<ReturnType<PiHarness["sessions"]["list"]>> = [];
  try {
    sessions = await harness.sessions.list();
  } catch (error) {
    console.warn(
      "[dialogue] session listing failed during teardown",
      error instanceof Error ? error.name : typeof error,
    );
    return;
  }
  for (const info of sessions) {
    await harness
      .session(info.id)
      .abort()
      .catch(() => undefined);
  }
}

export class DialogueAlarmGate {
  readonly #lifecycle: Pick<Lifecycle, "alarm">;
  readonly #inFlight = new Set<Promise<void>>();
  #closed = false;

  constructor(lifecycle: Pick<Lifecycle, "alarm">) {
    this.#lifecycle = lifecycle;
  }

  async handle(): Promise<void> {
    if (this.#closed) return;
    const running = this.#lifecycle.alarm();
    this.#inFlight.add(running);
    try {
      await running;
    } finally {
      this.#inFlight.delete(running);
    }
  }

  async drain(): Promise<void> {
    this.#closed = true;
    for (;;) {
      const pending = [...this.#inFlight];
      if (pending.length === 0) return;
      await Promise.allSettled(pending);
    }
  }
}

export interface DialogueDestroyTarget {
  readonly ctx: DurableObjectState;
  readonly harness: PiHarness;
  readonly lifecycle: Pick<Lifecycle, "disableAlarms">;
  readonly tracker: { destroy(): Promise<void> };
  readonly sockets: { disconnectAll(): Promise<void>; destroy?(): void };
  readonly alarms?: { drain(): Promise<void> };
  readonly projection?: { destroy(): Promise<void> };
  readonly conclusion?: { destroy(): Promise<void> };
}

export async function destroyDialogueOf(target: DialogueDestroyTarget): Promise<void> {
  const { ctx, harness, lifecycle, tracker, sockets, alarms, projection, conclusion } = target;
  sockets.destroy?.();
  const projectionDone = projection?.destroy() ?? Promise.resolve();
  const conclusionDone = conclusion?.destroy() ?? Promise.resolve();
  const trackerDone = tracker.destroy();
  const alarmsDone = lifecycle.disableAlarms().catch((error) => {
    console.warn("[dialogue] alarm teardown failed", error instanceof Error ? error.name : typeof error);
  });
  const gateDone = alarms?.drain() ?? Promise.resolve();
  await sockets.disconnectAll().catch((error) => {
    console.warn("[dialogue] socket teardown failed", error instanceof Error ? error.name : typeof error);
  });
  await Promise.allSettled([trackerDone, projectionDone, conclusionDone, alarmsDone, gateDone]);
  await abortAllSessions(harness);
  await harness.dispose().catch((error) => {
    console.warn("[dialogue] harness dispose failed", error instanceof Error ? error.name : typeof error);
  });
  await ctx.storage.deleteAll();
  await ctx.storage.deleteAlarm();
}
