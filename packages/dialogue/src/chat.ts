import { type PiReceipt, type PiSession, type PiSubmitOptions, ROOT_SESSION } from "agents/harness/pi";
import type { UserInput } from "@earendil-works/pi-durable";
import { DurableObject } from "cloudflare:workers";
import { Lifecycle, type LifecycleJobContext, type LifecycleJobOutcome } from "agents/lifecycle";
import { WebSockets } from "agents/websockets";
import type { DialogueEnv } from "./env";
import { accountStandingOf, one, PRINCIPAL_HEADER, parsePrincipal, type Principal } from "@socrates/lib";
import { LIVE_PROGRESS_JOB, TurnProjection } from "./turn-projection";
import { forkBtw } from "./extensions/btw";
import { guidanceOf, rememberGuidance } from "./student-guidance";
import { DialogueConclusion } from "./conclusion";
import type { Lang } from "@socrates/contract";
import type { Topic } from "./prompts/assemble";
import { parseChatThreadName } from "./thread-name";
import { TOPIC_RETRY_MS, emptyTopicCache, topicCached, type TopicCache } from "./topic-cache";
import { ChatSockets, type ReverifyOutcome, type SocketIdentity, type SubmitContext } from "./ws/sockets";
import { parseSocketLang } from "./ws/connection-state";
import {
  createDialogueCore,
  type DialogueCredentialScope,
  DialogueAlarmGate,
  DialogueDestroyedError,
  RunDeadlineTracker,
  submitOnGroup,
  RUN_DEADLINE_JOB,
  STUDENT_LANG_KEY,
  readTranscript,
  destroyDialogueOf,
  type TranscriptReadout,
} from "./dialogue-core";

export { readTranscript, type TranscriptReadout };

const OPENING_PROMPT_KEY = "openingPromptIndex";

interface OpeningPrompt {
  readonly index: number;
  readonly prompt: string;
}

class ActivityFinishedError extends Error {
  constructor() {
    super("activity_finished");
    this.name = "ActivityFinished";
  }
}
export interface ChatPorts {
  readonly teacherOfActivity: (db: D1Database, activityId: string) => Promise<string | null>;
  readonly activityTopicText: (db: D1Database, activityId: string, lang: Lang) => Promise<Topic | null>;
  readonly participantIsGuest: (db: D1Database, activityId: string, participantId: string) => Promise<boolean>;
}

export class Chat extends DurableObject<DialogueEnv> {
  #teacherId: string | null | undefined;
  #topicCache: TopicCache = emptyTopicCache();
  #destroyed = false;
  #destroyPromise: Promise<void> | null = null;
  readonly #sessionModels = new Map<string, { provider: string; id: string }>();
  readonly #pendingOpeningPrompts = new Map<string, OpeningPrompt>();

  readonly core = createDialogueCore(this.env, {
    credentialScope: () => this.credentialScope(),
    getLang: () => this.studentLang(),
    getGuidance: () => guidanceOf(this.ctx.storage),
    getTopic: () => this.topic(),
    onConclusionProposed: () => this.conclusion.markProposed(),
  });

  readonly tracker = new RunDeadlineTracker(
    () => this.lifecycle,
    this.ctx.storage,
    this.core.harness,
    (session, failureId) => this.sockets.notifyRunFailure(session, failureId),
    (session, operationId, outcome) => {
      this.sockets.notifySettled(session, operationId, outcome);
      void this.projection.schedule();
    },
  );

  readonly conclusion = new DialogueConclusion(this.ctx.storage, this.core.harness);

  readonly sockets: ChatSockets = new ChatSockets(this.core.harness, this.core.registry, {
    authorize: async (request) => {
      const identity = this.principalOf(request);
      if (identity) await this.rememberStudentPreferences(request, identity);
      return identity;
    },
    submitRoute: (handle, input, options, context) => this.routeSubmit(handle, input, options, context),
    canSubmit: (identity) => this.canSubmit(identity),
    openBtw: () => {
      this.assertLive();
      this.conclusion.assertOpen();
      return forkBtw(this.core.harness, this.core.btw);
    },
    recentRunFailure: (session) => this.tracker.recentRunFailure(session),
    connectionsOf: () => this.webSockets.getConnections(),
    conclude: async () => {
      this.assertLive();
      const at = await this.conclusion.conclude();
      await this.projection.schedule();
      return at;
    },
    conclusionOf: () => this.conclusion.state().kind,
  });

  readonly webSockets = new WebSockets(this.sockets.options());
  readonly lifecycle = Lifecycle.install(this).use(this.webSockets).use(this.core.harness);
  readonly alarmGate = new DialogueAlarmGate(this.lifecycle);
  readonly projection: TurnProjection;
  readonly #teacherOfActivity: ChatPorts["teacherOfActivity"];
  readonly #activityTopicText: ChatPorts["activityTopicText"];
  readonly #participantIsGuest: ChatPorts["participantIsGuest"];

  constructor(ctx: DurableObjectState, env: DialogueEnv, ports: ChatPorts) {
    super(ctx, env);
    this.#teacherOfActivity = ports.teacherOfActivity;
    this.#activityTopicText = ports.activityTopicText;
    this.#participantIsGuest = ports.participantIsGuest;
    this.projection = new TurnProjection(
      this.ctx,
      this.env.DB,
      () => this.lifecycle.jobs,
      () => this.core.harness.pi(),
    );
  }

  get harness() {
    return this.core.harness;
  }

  get registry() {
    return this.core.registry;
  }

  get models() {
    return this.core.endpoint.models;
  }

  get btw() {
    return this.core.btw;
  }

  async onStart(): Promise<void> {
    await this.sockets.reattach(this.webSockets.getConnections(), (identity) => this.revalidate(identity));
    for (const job of this.lifecycle.jobs.list()) {
      if (job.fn === RUN_DEADLINE_JOB) this.ctx.waitUntil(this.tracker.checkRun(job));
    }
  }

  async alarm(): Promise<void> {
    await this.alarmGate.handle();
  }

  async onJob({ job }: LifecycleJobContext): Promise<LifecycleJobOutcome> {
    if (job.fn === RUN_DEADLINE_JOB) await this.tracker.checkRun(job);
    if (job.fn === LIVE_PROGRESS_JOB) return this.projection.dispatch();
  }

  async projectAll(): Promise<void> {
    await this.projection.projectNow();
  }

  private async credentialScope(): Promise<DialogueCredentialScope> {
    const name = parseChatThreadName(this.ctx.id.name);
    if (!name) return { kind: "platform_only" };
    if (await this.#participantIsGuest(this.env.DB, name.activityId, name.participantId)) {
      return { kind: "platform_only" };
    }
    const ownerId = await this.teacherId();
    if (ownerId === null) return { kind: "platform_only" };
    const standing = await accountStandingOf(this.env.DB, ownerId);
    if (!standing.byokOwner) return { kind: "platform_only" };
    return { kind: "owner", ownerId };
  }

  private async teacherId(): Promise<string | null> {
    if (this.#teacherId === undefined) {
      const name = parseChatThreadName(this.ctx.id.name);
      this.#teacherId = name ? await this.#teacherOfActivity(this.env.DB, name.activityId) : null;
    }
    return this.#teacherId;
  }

  private async topic(): Promise<Topic | null> {
    const topic = await this.baseTopic();
    if (!topic) return topic;
    const pending = this.#pendingOpeningPrompts.values().next().value;
    if (pending !== undefined) return { ...topic, openingPrompt: pending.prompt };
    const index = await this.ctx.storage.get<number>(OPENING_PROMPT_KEY);
    const openingPrompt = index === undefined ? undefined : topic.prompts?.[index];
    return openingPrompt === undefined ? topic : { ...topic, openingPrompt };
  }

  private async baseTopic(): Promise<Topic | null> {
    const cached = topicCached(this.#topicCache, Date.now());
    if (!cached.stale) return cached.topic;
    const name = parseChatThreadName(this.ctx.id.name);
    if (!name) {
      this.#topicCache = { kind: "loaded", topic: null };
      return null;
    }
    try {
      const topic = await this.#activityTopicText(this.env.DB, name.activityId, await this.studentLang());
      this.#topicCache = emptyTopicCache();
      return topic;
    } catch (error) {
      console.warn("[chat] topic load failed", error instanceof Error ? error.name : typeof error);
      this.#topicCache = { kind: "failed", retryAt: Date.now() + TOPIC_RETRY_MS };
      return null;
    }
  }

  private async openingPromptCandidate(handle: PiSession, context?: SubmitContext): Promise<OpeningPrompt | undefined> {
    if (this.#destroyed) return undefined;
    if (handle.id !== ROOT_SESSION) return undefined;
    const index = context?.openingPromptIndex;
    if (index === undefined || !Number.isInteger(index) || index < 0) return undefined;
    if ((await this.ctx.storage.get<number>(OPENING_PROMPT_KEY)) !== undefined) return undefined;
    if (this.#destroyed) return undefined;
    const name = parseChatThreadName(this.ctx.id.name);
    if (!name) return undefined;
    const entries = await handle.messages();
    if (this.#destroyed) return undefined;
    if (entries.some((entry) => entry.kind === "pi.user" || entry.kind === "pi.assistant")) return undefined;
    let topic: Topic | null;
    try {
      topic = await this.#activityTopicText(this.env.DB, name.activityId, await this.studentLang());
    } catch (error) {
      console.warn("[chat] opening prompt topic load failed", error instanceof Error ? error.name : typeof error);
      return undefined;
    }
    if (this.#destroyed) return undefined;
    const prompts = topic?.prompts ?? [];
    if (index >= prompts.length) return undefined;
    const prompt = prompts[index];
    return prompt === undefined ? undefined : { index, prompt };
  }

  private async studentLang(): Promise<Lang> {
    return (await this.ctx.storage.get<Lang>(STUDENT_LANG_KEY)) ?? "zh";
  }

  private assertLive(): void {
    if (this.#destroyed) throw new DialogueDestroyedError();
  }

  private async rememberStudentPreferences(request: Request, identity: SocketIdentity): Promise<void> {
    if (this.#destroyed || !(await this.canSubmit(identity))) return;
    const lang = parseSocketLang(new URL(request.url).searchParams.get("lang"));
    if (lang !== undefined) await this.ctx.storage.put(STUDENT_LANG_KEY, lang);
    const thread = parseChatThreadName(this.ctx.id.name);
    if (thread) await rememberGuidance(this.ctx, this.core.harness, this.env.DB, identity, thread.activityId);
  }

  private async routeSubmit(
    handle: PiSession,
    input: UserInput,
    options: PiSubmitOptions,
    context?: SubmitContext,
  ): Promise<PiReceipt> {
    this.assertLive();
    this.conclusion.assertOpen();
    const name = parseChatThreadName(this.ctx.id.name);
    const activity = name
      ? await one<{ finished_at: string | null; mode: string }>(
          this.env.DB,
          "SELECT finished_at, mode FROM activities WHERE id = $id",
          { id: name.activityId },
        )
      : null;
    this.assertLive();
    if (activity?.finished_at) throw new ActivityFinishedError();
    const candidate = await this.openingPromptCandidate(handle, context);
    this.assertLive();
    const pending = candidate !== undefined && !this.#pendingOpeningPrompts.has(handle.id) ? candidate : undefined;
    if (pending !== undefined) this.#pendingOpeningPrompts.set(handle.id, pending);
    try {
      return await submitOnGroup(
        this.core,
        this.#sessionModels,
        handle,
        input,
        options,
        async (h, inp, opt) => {
          const submit = () => this.tracker.submitWithDeadline(h, inp, opt, (p) => this.ctx.waitUntil(p));
          const receipt = h.id !== ROOT_SESSION ? await submit() : await this.projection.trackAdmission(submit);
          if (pending !== undefined && receipt.accepted && !this.#destroyed) {
            await this.ctx.storage.put(OPENING_PROMPT_KEY, pending.index);
          }
          return receipt;
        },
        () => this.assertLive(),
      );
    } finally {
      if (pending !== undefined && this.#pendingOpeningPrompts.get(handle.id) === pending) {
        this.#pendingOpeningPrompts.delete(handle.id);
      }
    }
  }

  private principalOf(request: Request): SocketIdentity | null {
    const name = parseChatThreadName(this.ctx.id.name);
    if (!name) return null;
    const principal: Principal | null = parsePrincipal(request.headers.get(PRINCIPAL_HEADER));
    if (!principal || principal.grantedFor !== this.ctx.id.name) return null;
    if (principal.kind === "guest") return { kind: "guest", participantId: name.participantId };
    return {
      kind: "member",
      userId: principal.userId,
      participantId: name.participantId,
      version: principal.version,
      expiresAt: principal.expiresAt,
      maySubmit: principal.maySubmit,
    };
  }

  private async canSubmit(identity: SocketIdentity): Promise<boolean> {
    const name = parseChatThreadName(this.ctx.id.name);
    if (name === null || identity.participantId !== name.participantId) return false;
    if (identity.kind === "guest") return true;
    if (!identity.maySubmit) return false;
    return (await accountStandingOf(this.env.DB, identity.userId)).active;
  }

  private async revalidate(identity: SocketIdentity): Promise<ReverifyOutcome> {
    const name = parseChatThreadName(this.ctx.id.name);
    if (!name || identity.participantId !== name.participantId) return "revoked";
    return (await this.canSubmit(identity)) ? "member" : "revoked";
  }

  async disconnectMember(userId: string): Promise<void> {
    await this.sockets.disconnectUser(userId);
  }

  destroyData(): Promise<void> {
    if (this.#destroyPromise) return this.#destroyPromise;
    this.#destroyed = true;
    const teardown = destroyDialogueOf({
      ctx: this.ctx,
      harness: this.core.harness,
      lifecycle: this.lifecycle,
      tracker: this.tracker,
      sockets: this.sockets,
      alarms: this.alarmGate,
      projection: this.projection,
      conclusion: this.conclusion,
    }).catch((error: unknown) => {
      this.#destroyPromise = null;
      throw error;
    });
    this.#destroyPromise = teardown;
    return teardown;
  }
}
