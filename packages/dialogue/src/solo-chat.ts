import type { UserInput } from "@earendil-works/pi-durable";
import { DurableObject } from "cloudflare:workers";
import { type PiReceipt, type PiSession, type PiSubmitOptions, ROOT_SESSION } from "agents/harness/pi";
import { Lifecycle, type LifecycleJobContext } from "agents/lifecycle";
import { WebSockets } from "agents/websockets";
import type { DialogueEnv } from "./env";
import { PRINCIPAL_HEADER, accountStandingOf, parsePrincipal, run, nowIso } from "@socrates/lib";
import { DialogueConclusion } from "./conclusion";
import type { Lang } from "@socrates/contract";
import { guidanceOf, rememberGuidance } from "./student-guidance";
import { forkBtw } from "./extensions/btw";
import { ChatSockets, type ReverifyOutcome, type SocketIdentity } from "./ws/sockets";
import { parseSocketLang } from "./ws/connection-state";
import { parseSoloThreadName } from "./thread-name";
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

export class SoloChat extends DurableObject<DialogueEnv> {
  #destroyed = false;
  #destroyPromise: Promise<void> | null = null;
  readonly #sessionModels = new Map<string, { provider: string; id: string }>();

  readonly core = createDialogueCore(this.env, {
    credentialScope: async () => this.#credentialScope(),
    getLang: () => this.studentLang(),
    getGuidance: () => guidanceOf(this.ctx.storage),
    onConclusionProposed: () => this.conclusion.markProposed(),
  });

  readonly tracker = new RunDeadlineTracker(
    () => this.lifecycle,
    this.ctx.storage,
    this.core.harness,
    (session, failureId) => this.sockets.notifyRunFailure(session, failureId),
    (session, operationId, outcome) => this.sockets.notifySettled(session, operationId, outcome),
  );

  readonly conclusion = new DialogueConclusion(this.ctx.storage, this.core.harness);

  readonly sockets: ChatSockets = new ChatSockets(this.core.harness, this.core.registry, {
    authorize: async (request) => {
      const identity = this.principalOf(request);
      if (identity) await this.rememberStudentPreferences(request, identity);
      return identity;
    },
    submitRoute: (handle, input, options) => this.routeSubmit(handle, input, options),
    canSubmit: (identity) => this.canSubmit(identity),
    openBtw: () => {
      this.assertLive();
      this.conclusion.assertOpen();
      return forkBtw(this.core.harness, this.core.btw);
    },
    recentRunFailure: (session) => this.tracker.recentRunFailure(session),
    connectionsOf: () => this.webSockets.getConnections(),
    conclude: () => {
      this.assertLive();
      return this.conclusion.conclude();
    },
    conclusionOf: () => this.conclusion.state().kind,
  });

  readonly webSockets = new WebSockets(this.sockets.options());
  readonly lifecycle = Lifecycle.install(this).use(this.webSockets).use(this.core.harness);
  readonly alarmGate = new DialogueAlarmGate(this.lifecycle);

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

  async alarm(): Promise<void> {
    await this.alarmGate.handle();
  }

  async onJob({ job }: LifecycleJobContext): Promise<void> {
    if (job.fn === RUN_DEADLINE_JOB) await this.tracker.checkRun(job);
  }

  async #credentialScope(): Promise<DialogueCredentialScope> {
    const name = parseSoloThreadName(this.ctx.id.name);
    if (!name || name.kind === "guest") return { kind: "platform_only" };
    const standing = await accountStandingOf(this.env.DB, name.userId);
    if (!standing.byokOwner) return { kind: "platform_only" };
    return { kind: "owner", ownerId: name.userId };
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
    await rememberGuidance(this.ctx, this.core.harness, this.env.DB, identity);
  }

  private async routeSubmit(handle: PiSession, input: UserInput, options: PiSubmitOptions): Promise<PiReceipt> {
    this.assertLive();
    this.conclusion.assertOpen();
    const receipt = await submitOnGroup(
      this.core,
      this.#sessionModels,
      handle,
      input,
      options,
      (h, inp, opt) => this.tracker.submitWithDeadline(h, inp, opt, (p) => this.ctx.waitUntil(p)),
      () => this.assertLive(),
    );
    this.assertLive();
    const name = parseSoloThreadName(this.ctx.id.name);
    if (receipt.accepted && name?.kind === "member") {
      await run(this.env.DB, "UPDATE solo_threads SET updated_at = $now WHERE id = $id AND user_id = $uid", {
        id: name.threadId,
        uid: name.userId,
        now: nowIso(),
      }).catch((error) => console.warn("[solo-chat] failed to touch thread updated_at", error));
    }
    return receipt;
  }

  async transcript(): Promise<TranscriptReadout> {
    if (this.#destroyed) return { messages: [], violations: [] };
    return readTranscript(await this.core.harness.session(ROOT_SESSION).messages());
  }

  private async canSubmit(identity: SocketIdentity): Promise<boolean> {
    const name = parseSoloThreadName(this.ctx.id.name);
    if (!name || name.threadId !== identity.participantId) return false;
    if (name.kind === "guest") return identity.kind === "guest";
    if (identity.kind !== "member" || !identity.maySubmit || name.userId !== identity.userId) return false;
    return (await accountStandingOf(this.env.DB, identity.userId)).active;
  }

  private principalOf(request: Request): SocketIdentity | null {
    const name = parseSoloThreadName(this.ctx.id.name);
    if (!name) return null;
    const principal = parsePrincipal(request.headers.get(PRINCIPAL_HEADER));
    if (!principal || principal.grantedFor !== this.ctx.id.name) return null;
    if (name.kind === "guest") {
      return principal.kind === "guest" ? { kind: "guest", participantId: name.threadId } : null;
    }
    if (principal.kind !== "member") return null;
    return {
      kind: "member",
      userId: principal.userId,
      participantId: name.threadId,
      version: principal.version,
      expiresAt: principal.expiresAt,
      maySubmit: principal.maySubmit,
    };
  }

  private async revalidate(identity: SocketIdentity): Promise<ReverifyOutcome> {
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
      conclusion: this.conclusion,
    }).catch((error: unknown) => {
      this.#destroyPromise = null;
      throw error;
    });
    this.#destroyPromise = teardown;
    return teardown;
  }
}
