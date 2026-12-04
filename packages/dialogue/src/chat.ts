import { type PiReceipt, type PiSession, type PiSubmitOptions, ROOT_SESSION } from "agents/harness/pi";
import type { UserInput } from "@earendil-works/pi-durable";
import { DurableObject } from "cloudflare:workers";
import { Lifecycle, type LifecycleJobContext, type LifecycleJobOutcome } from "agents/lifecycle";
import { WebSockets } from "agents/websockets";
import type { DialogueEnv } from "./env";
import {
  SESSION_COOKIE,
  PARTICIPANT_COOKIE,
  accountState,
  cookieValue,
  lookupParticipant,
  lookupSession,
} from "@socrates/lib";
import type { LiveProgressSink } from "./live-progress-types";
import { LIVE_PROGRESS_JOB, LiveProgressProjection } from "./live-progress";
import { forkBtw } from "./extensions/btw";
import { DialogueConclusion } from "./conclusion";
import { one } from "@socrates/lib";
import { ApiError, type Lang } from "@socrates/contract";
import { normalizeLang } from "@socrates/lib";
import type { Topic } from "./prompts/assemble";
import { parseChatThreadName } from "./thread-name";
import { TOPIC_RETRY_MS, emptyTopicCache, topicCached, type TopicCache } from "./topic-cache";
import { ChatSockets, type ReverifyOutcome, type SocketIdentity } from "./ws/sockets";
import {
  createDialogueCore,
  RunDeadlineTracker,
  submitOnGroup,
  RUN_DEADLINE_JOB,
  STUDENT_LANG_KEY,
  readAllEntries,
  readTranscript,
  type TranscriptReadout,
} from "./dialogue-core";

export { readTranscript, type TranscriptReadout };

class ActivityFinishedError extends Error {
  constructor() {
    super("activity_finished");
    this.name = "ActivityFinished";
  }
}
export interface ChatPorts {
  readonly liveProgressSink: LiveProgressSink;
  readonly teacherOfActivity: (db: D1Database, activityId: string) => Promise<string | null>;
  readonly activityTopicText: (db: D1Database, activityId: string, lang: Lang) => Promise<Topic | null>;
  readonly participantOf: (
    db: D1Database,
    activityId: string,
    participantId: string,
  ) => Promise<{ kind: "member" | "guest" | "teacher"; user_id: string | null } | null>;
}

export class Chat extends DurableObject<DialogueEnv> {
  #teacherId: string | null | undefined;
  #topicCache: TopicCache = emptyTopicCache();
  readonly #sessionModels = new Map<string, { provider: string; id: string }>();

  readonly core = createDialogueCore(this.env, {
    credentialOwner: () => this.teacherId(),
    getLang: () => this.studentLang(),
    getTopic: () => this.topic(),
    onConclusionProposed: () => this.conclusion.markProposed(),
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
    revalidate: (identity) => this.reverify(identity),
    recentRunFailure: (session) => this.tracker.recentRunFailure(session),
    conclude: () => this.conclusion.conclude(),
    conclusionOf: () => this.conclusion.state().kind,
  });

  readonly webSockets = new WebSockets(this.sockets.options());
  readonly lifecycle = Lifecycle.install(this).use(this.webSockets).use(this.core.harness);
  readonly liveProgress: LiveProgressProjection;
  readonly #participantOf: ChatPorts["participantOf"];
  readonly #teacherOfActivity: ChatPorts["teacherOfActivity"];
  readonly #activityTopicText: ChatPorts["activityTopicText"];

  constructor(ctx: DurableObjectState, env: DialogueEnv, ports: ChatPorts) {
    super(ctx, env);
    this.#participantOf = ports.participantOf;
    this.#teacherOfActivity = ports.teacherOfActivity;
    this.#activityTopicText = ports.activityTopicText;
    this.liveProgress = new LiveProgressProjection(
      this.ctx,
      this.env.DB,
      () => this.lifecycle.jobs,
      () => this.core.harness.pi(),
      ports.liveProgressSink,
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
    await this.sockets.reattach(this.webSockets.getConnections(), (identity) => this.reverify(identity));
    for (const job of this.lifecycle.jobs.list()) {
      if (job.fn === RUN_DEADLINE_JOB) this.ctx.waitUntil(this.tracker.checkRun(job));
    }
  }

  async onJob({ job }: LifecycleJobContext): Promise<LifecycleJobOutcome> {
    if (job.fn === RUN_DEADLINE_JOB) await this.tracker.checkRun(job);
    if (job.fn === LIVE_PROGRESS_JOB) return this.liveProgress.dispatch();
  }

  async scheduleLiveProgress(): Promise<void> {
    await this.liveProgress.schedule();
  }

  private async teacherId(): Promise<string | null> {
    if (this.#teacherId === undefined) {
      const name = parseChatThreadName(this.ctx.id.name);
      this.#teacherId = name ? await this.#teacherOfActivity(this.env.DB, name.activityId) : null;
    }
    return this.#teacherId;
  }

  private async topic(): Promise<Topic | null> {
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

  private async studentLang(): Promise<Lang> {
    return (await this.ctx.storage.get<Lang>(STUDENT_LANG_KEY)) ?? "zh";
  }

  private async rememberStudentLang(request: Request, identity: SocketIdentity): Promise<void> {
    const lang = new URL(request.url).searchParams.get("lang");
    if (!lang || !/^(zh|en|es)\b/i.test(lang) || !(await this.canSubmit(identity))) return;
    await this.ctx.storage.put(STUDENT_LANG_KEY, normalizeLang(lang));
  }

  private async routeSubmit(handle: PiSession, input: UserInput, options: PiSubmitOptions): Promise<PiReceipt> {
    this.conclusion.assertOpen();
    const name = parseChatThreadName(this.ctx.id.name);
    const activity = name
      ? await one<{ finished_at: string | null; mode: string }>(
          this.env.DB,
          "SELECT finished_at, mode FROM activities WHERE id = $id",
          { id: name.activityId },
        )
      : null;
    if (activity?.finished_at) throw new ActivityFinishedError();

    return submitOnGroup(this.core, this.#sessionModels, handle, input, options, async (h, inp, opt) => {
      const submit = () => this.tracker.submitWithDeadline(h, inp, opt, (p) => this.ctx.waitUntil(p));
      if (activity?.mode !== "live" || h.id !== ROOT_SESSION) return submit();
      return this.liveProgress.trackAdmission(submit);
    });
  }

  async transcript(): Promise<TranscriptReadout> {
    return readTranscript(await readAllEntries(this.core.harness.session(ROOT_SESSION)));
  }

  private participantPort(db: D1Database, activityId: string, participantId: string) {
    return this.#participantOf(db, activityId, participantId);
  }

  private async canSubmit(identity: SocketIdentity): Promise<boolean> {
    const name = parseChatThreadName(this.ctx.id.name);
    if (!name || identity.participantId !== name.participantId) return false;
    const participant = await this.participantPort(this.env.DB, name.activityId, name.participantId);
    if (!participant) return false;
    return identity.kind === "member" ? participant.user_id === identity.userId : participant.user_id === null;
  }

  private async authorize(request: Request): Promise<SocketIdentity | null> {
    const raw = decodeURIComponent(new URL(request.url).pathname.split("/chat/").at(-1) ?? "");
    const name = parseChatThreadName(raw);
    if (!name) return null;
    const cookie = request.headers.get("Cookie") ?? "";
    const lookup = await lookupSession(this.env, cookieValue(cookie, SESSION_COOKIE));
    if (lookup.kind === "ok") {
      if (!lookup.session.user.emailVerified) return null;
      const identity: SocketIdentity = {
        kind: "member",
        userId: lookup.session.user.id,
        participantId: name.participantId,
        version: lookup.session.version,
      };
      return (await this.activityPermitsThread(name.activityId, name.participantId, lookup.session.user.id))
        ? identity
        : null;
    }
    if (lookup.kind !== "missing") return null;
    const held = await lookupParticipant(this.env, cookieValue(cookie, PARTICIPANT_COOKIE));
    if (!held || held.activityId !== name.activityId || held.participantId !== name.participantId) return null;
    const participant = await this.participantPort(this.env.DB, name.activityId, name.participantId);
    if (participant?.kind !== "guest" || participant.user_id !== null) return null;
    return { kind: "guest", participantId: name.participantId };
  }

  private async reverify(identity: SocketIdentity): Promise<ReverifyOutcome> {
    const name = parseChatThreadName(this.ctx.id.name);
    if (!name || identity.participantId !== name.participantId) return "revoked";
    try {
      if (identity.kind === "guest") {
        const participant = await this.participantPort(this.env.DB, name.activityId, name.participantId);
        return participant?.kind === "guest" && participant.user_id === null ? "member" : "revoked";
      }
      const state = await accountState(this.env.DB, identity.userId);
      if (!state || state.disabled || state.version !== identity.version) return "revoked";
      return (await this.activityPermitsThread(name.activityId, name.participantId, identity.userId))
        ? "member"
        : "revoked";
    } catch (error) {
      return error instanceof ApiError ? "revoked" : "error";
    }
  }

  private async activityPermitsThread(activityId: string, participantId: string, userId: string): Promise<boolean> {
    const matching = await one(
      this.env.DB,
      `SELECT 1 FROM activities a JOIN classrooms c ON c.id = a.classroom_id
       LEFT JOIN activity_participants p ON p.activity_id = a.id AND p.id = $pid
       WHERE a.id = $aid AND (c.teacher_id = $uid OR (
         a.mode = 'live' AND p.user_id = $uid AND (p.kind = 'guest' OR EXISTS (
           SELECT 1 FROM members m WHERE m.classroom_id = c.id AND m.user_id = $uid
         ))
       ))`,
      { aid: activityId, pid: participantId, uid: userId },
    );
    return matching !== null;
  }

  async disconnectMember(userId: string): Promise<void> {
    await this.sockets.disconnectUser(userId);
  }
}
