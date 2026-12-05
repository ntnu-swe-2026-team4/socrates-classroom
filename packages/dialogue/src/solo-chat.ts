import type { UserInput } from "@earendil-works/pi-durable";
import { DurableObject } from "cloudflare:workers";
import { type PiReceipt, type PiSession, type PiSubmitOptions, ROOT_SESSION } from "agents/harness/pi";
import { Lifecycle, type LifecycleJobContext } from "agents/lifecycle";
import { WebSockets } from "agents/websockets";
import type { DialogueEnv } from "./env";
import { SESSION_COOKIE, accountState, cookieValue, lookupSession } from "@socrates/lib";
import { forkBtw } from "./extensions/btw";
import { DialogueConclusion } from "./conclusion";
import { one, run } from "@socrates/lib";
import type { Lang, SoloTopicId } from "@socrates/contract";
import { normalizeLang, nowIso } from "@socrates/lib";
import { ChatSockets, type ReverifyOutcome, type SocketIdentity } from "./ws/sockets";
import { parseSoloThreadName } from "./thread-name";
import type { Topic } from "./prompts/assemble";
import { parseSoloTopicId, soloTopic } from "./solo-topics";
import { TOPIC_RETRY_MS, emptyTopicCache, topicCached, type TopicCache } from "./topic-cache";
import {
  createDialogueCore,
  RunDeadlineTracker,
  submitOnGroup,
  RUN_DEADLINE_JOB,
  STUDENT_LANG_KEY,
  readTranscript,
  type TranscriptReadout,
} from "./dialogue-core";

export class SoloChat extends DurableObject<DialogueEnv> {
  readonly #sessionModels = new Map<string, { provider: string; id: string }>();
  #topicCache: TopicCache<SoloTopicId> = emptyTopicCache();

  readonly core = createDialogueCore(this.env, {
    credentialOwner: async () => this.#ownerId(),
    getLang: () => this.studentLang(),
    onConclusionProposed: () => this.conclusion.markProposed(),
    getTopic: () => this.topic(),
  });

  readonly tracker = new RunDeadlineTracker(
    () => this.lifecycle,
    this.ctx.storage,
    this.core.harness,
    (session, failureId) => this.sockets.notifyRunFailure(session, failureId),
  );

  readonly conclusion = new DialogueConclusion(this.ctx.storage, this.core.harness);

  readonly sockets: ChatSockets = new ChatSockets(this.core.harness, this.core.registry, {
    authorize: async (request) => {
      const identity = await this.authorize(request);
      if (identity) await this.rememberStudentLang(request, identity);
      return identity;
    },
    submitRoute: (handle, input, options) => this.routeSubmit(handle, input, options),
    canSubmit: (identity) => this.canSubmit(identity),
    openBtw: () => {
      this.conclusion.assertOpen();
      return forkBtw(this.core.harness, this.core.btw);
    },
    revalidate: (identity) => this.revalidate(identity),
    recentRunFailure: (session) => this.tracker.recentRunFailure(session),
    conclude: () => this.conclusion.conclude(),
    conclusionOf: () => this.conclusion.state().kind,
  });

  readonly webSockets = new WebSockets(this.sockets.options());
  readonly lifecycle = Lifecycle.install(this).use(this.webSockets).use(this.core.harness);

  constructor(ctx: DurableObjectState, env: DialogueEnv) {
    super(ctx, env);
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

  async onJob({ job }: LifecycleJobContext): Promise<void> {
    if (job.fn === RUN_DEADLINE_JOB) await this.tracker.checkRun(job);
  }

  #ownerId(): string | null {
    return parseSoloThreadName(this.ctx.id.name)?.userId ?? null;
  }

  private async topic(): Promise<Topic | null> {
    return soloTopic(await this.topicId(), await this.studentLang());
  }

  private async topicId(): Promise<SoloTopicId | null> {
    const cached = topicCached(this.#topicCache, Date.now());
    if (!cached.stale) return cached.topic;
    const name = parseSoloThreadName(this.ctx.id.name);
    if (!name) {
      this.#topicCache = { kind: "loaded", topic: null };
      return null;
    }
    try {
      const row = await one<{ topic_id: string | null }>(
        this.env.DB,
        "SELECT topic_id FROM solo_threads WHERE id = $id AND user_id = $uid",
        { id: name.threadId, uid: name.userId },
      );
      const topic = parseSoloTopicId(row?.topic_id);
      this.#topicCache = { kind: "loaded", topic };
      return topic;
    } catch (error) {
      console.warn("[solo-chat] topic load failed", error instanceof Error ? error.name : typeof error);
      this.#topicCache = { kind: "failed", retryAt: Date.now() + TOPIC_RETRY_MS };
      return null;
    }
  }

  private async studentLang(): Promise<Lang> {
    return (await this.ctx.storage.get<Lang>(STUDENT_LANG_KEY)) ?? "zh";
  }

  private async rememberStudentLang(request: Request, identity: SocketIdentity): Promise<void> {
    const lang = new URL(request.url).searchParams.get("lang");
    if (!lang || !/^(zh|en|es)\b/i.test(lang) || !this.canSubmit(identity)) return;
    await this.ctx.storage.put(STUDENT_LANG_KEY, normalizeLang(lang));
  }

  private async routeSubmit(handle: PiSession, input: UserInput, options: PiSubmitOptions): Promise<PiReceipt> {
    this.conclusion.assertOpen();
    const receipt = await submitOnGroup(this.core, this.#sessionModels, handle, input, options, (h, inp, opt) =>
      this.tracker.submitWithDeadline(h, inp, opt, (p) => this.ctx.waitUntil(p)),
    );
    const name = parseSoloThreadName(this.ctx.id.name);
    if (receipt.accepted && name) {
      await run(this.env.DB, "UPDATE solo_threads SET updated_at = $now WHERE id = $id AND user_id = $uid", {
        id: name.threadId,
        uid: name.userId,
        now: nowIso(),
      }).catch((error) => console.warn("[solo-chat] failed to touch thread updated_at", error));
    }
    return receipt;
  }

  async transcript(): Promise<TranscriptReadout> {
    return readTranscript(await this.core.harness.session(ROOT_SESSION).messages());
  }

  private canSubmit(identity: SocketIdentity): boolean {
    const name = parseSoloThreadName(this.ctx.id.name);
    return (
      identity.kind === "member" &&
      name !== null &&
      name.userId === identity.userId &&
      name.threadId === identity.participantId
    );
  }

  private async threadExists(userId: string, threadId: string): Promise<boolean> {
    const thread = await one<{ id: string }>(
      this.env.DB,
      "SELECT id FROM solo_threads WHERE id = $id AND user_id = $uid",
      {
        id: threadId,
        uid: userId,
      },
    );
    return thread !== null;
  }

  private async authorize(request: Request): Promise<SocketIdentity | null> {
    const name = parseSoloThreadName(this.ctx.id.name);
    if (!name) return null;

    const cookie = request.headers.get("Cookie") ?? "";
    const lookup = await lookupSession(this.env, cookieValue(cookie, SESSION_COOKIE));
    if (lookup.kind !== "ok" || lookup.session.user.id !== name.userId) return null;
    if (!lookup.session.user.emailVerified) return null;
    if (!(await this.threadExists(name.userId, name.threadId))) return null;

    return {
      kind: "member",
      userId: lookup.session.user.id,
      participantId: name.threadId,
      version: lookup.session.version,
    };
  }

  private async revalidate(identity: SocketIdentity): Promise<ReverifyOutcome> {
    if (identity.kind !== "member" || !this.canSubmit(identity)) return "revoked";
    try {
      const [state, exists] = await Promise.all([
        accountState(this.env.DB, identity.userId),
        this.threadExists(identity.userId, identity.participantId),
      ]);
      if (!state || state.disabled || state.version !== identity.version || !exists) return "revoked";
      return "member";
    } catch {
      return "error";
    }
  }
}
