import { BACKGROUND_CONTEXT } from "@earendil-works/chord/context";
import { type Harness, ROOT_CONVERSATION_ID } from "@earendil-works/pi-durable";
import type { LifecycleJobOutcome, LifecycleJobs } from "agents/lifecycle";
import type { Db } from "@socrates/lib";
import { CHAT_PROJECTION_SCAN_INCOMPLETE, CHAT_PROJECTOR_VERSION } from "@socrates/contract";
import { checkpointOf, projectTurnEvents, projectionHeadOf, scanStartOf, turnEventsOf } from "./read-model";
import { parseChatThreadName } from "./thread-name";
import { entryIdOf } from "./ws/protocol";

export const LIVE_PROGRESS_JOB = "activity-live-progress";

const LIVE_PROGRESS_DELAY_MS = 2_000;
const LIVE_PROGRESS_RETRY_MS = 15_000;
const LIVE_PROGRESS_PAGE_SIZE = 128;

type DrainPhase = "drain" | "confirm";

export class TurnProjection {
  #admissions = 0;
  #phase: DrainPhase = "drain";
  #destroyed = false;
  readonly #inFlight = new Set<Promise<unknown>>();

  constructor(
    private readonly state: DurableObjectState,
    private readonly db: Db,
    private readonly jobs: () => LifecycleJobs,
    private readonly pi: () => Promise<Harness>,
  ) {}

  async destroy(): Promise<void> {
    this.#destroyed = true;
    await Promise.allSettled([...this.#inFlight]);
  }

  async trackAdmission<T>(submit: () => Promise<T>): Promise<T> {
    this.#admissions++;
    try {
      await this.schedule();
      return await submit();
    } finally {
      this.#admissions--;
    }
  }

  async schedule(): Promise<void> {
    if (this.#destroyed) return;
    const jobs = this.jobs();
    const existing = jobs.get(LIVE_PROGRESS_JOB);
    const time = Math.min(existing?.time ?? Infinity, Date.now() + LIVE_PROGRESS_DELAY_MS);
    await jobs.push({ fn: LIVE_PROGRESS_JOB, id: LIVE_PROGRESS_JOB, time, singleflight: true });
  }

  async dispatch(): Promise<LifecycleJobOutcome> {
    if (this.#destroyed) return;
    try {
      const { advanced, busy } = await this.project();
      if (this.#destroyed) return;
      if (advanced || busy || this.#admissions > 0) {
        this.#phase = "drain";
        return { rescheduleAt: Date.now() + LIVE_PROGRESS_DELAY_MS };
      }
      if (this.#phase === "drain") {
        this.#phase = "confirm";
        return { rescheduleAt: Date.now() + LIVE_PROGRESS_DELAY_MS };
      }
      this.#phase = "drain";
    } catch (error) {
      console.warn("[turn-projection] drain failed", error instanceof Error ? error.name : typeof error);
      return { rescheduleAt: Date.now() + LIVE_PROGRESS_RETRY_MS };
    }
  }

  async projectNow(): Promise<void> {
    if (this.#destroyed) return;
    await this.project();
  }

  private project(): Promise<{ advanced: boolean; busy: boolean }> {
    if (this.#destroyed) return Promise.resolve({ advanced: false, busy: false });
    const run = this.projectRun();
    this.#inFlight.add(run);
    return run.finally(() => this.#inFlight.delete(run));
  }

  private async isRootBusy(pi: Harness): Promise<boolean> {
    if (this.#destroyed) return false;
    const inspection = await pi.inspect(BACKGROUND_CONTEXT);
    return (
      inspection.submissions.some(({ conversationId }) => conversationId === ROOT_CONVERSATION_ID) ||
      inspection.tasks.some(
        ({ record, state }) => record.conversationId === ROOT_CONVERSATION_ID && state.kind !== "blocked",
      )
    );
  }

  private async projectRun(): Promise<{ advanced: boolean; busy: boolean }> {
    const name = parseChatThreadName(this.state.id.name);
    if (!name) return { advanced: false, busy: false };
    if (this.#destroyed) return { advanced: false, busy: false };
    const pi = await this.pi();
    if (this.#destroyed) return { advanced: false, busy: false };
    const root = await pi.conversation(ROOT_CONVERSATION_ID, BACKGROUND_CONTEXT);
    if (this.#destroyed) return { advanced: false, busy: false };
    const stored = await checkpointOf(this.db, name.activityId, name.participantId);
    if (this.#destroyed) return { advanced: false, busy: false };
    const start = stored?.lastEntryId ?? 0;
    let checkpoint = scanStartOf(stored);
    const head = await projectionHeadOf(this.db, name.activityId, name.participantId, checkpoint);
    if (this.#destroyed) return { advanced: false, busy: false };
    let turn = head.turns;
    let lastUserAt = head.lastUserAt;
    for (;;) {
      if (this.#destroyed) return { advanced: false, busy: false };
      const page = await root?.entries(
        { order: "ascending", minEntryId: entryIdOf(checkpoint + 1) },
        LIVE_PROGRESS_PAGE_SIZE,
        undefined,
        BACKGROUND_CONTEXT,
      );
      if (this.#destroyed) return { advanced: false, busy: false };
      const items = page?.items ?? [];
      const last = items.at(-1);
      const lastEntryId = last ? last.id : checkpoint;
      const events = turnEventsOf(items, { now: Date.now(), firstTurn: turn, lastUserAt: lastUserAt ?? Date.now() });
      for (const event of events) {
        if (event.kind === "message" && event.role === "user") {
          turn = event.turn;
          lastUserAt = event.occurredAt;
        }
      }
      await projectTurnEvents(this.db, {
        activityId: name.activityId,
        participantId: name.participantId,
        events,
        lastEntryId,
        projectorVersion: page?.next === undefined ? CHAT_PROJECTOR_VERSION : CHAT_PROJECTION_SCAN_INCOMPLETE,
        at: Date.now(),
      });
      if (this.#destroyed) return { advanced: false, busy: false };
      checkpoint = lastEntryId;
      if (page?.next === undefined) break;
    }
    return { advanced: checkpoint > start, busy: this.#admissions > 0 || (await this.isRootBusy(pi)) };
  }
}
