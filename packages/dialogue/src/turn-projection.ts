import { BACKGROUND_CONTEXT } from "@earendil-works/chord/context";
import { type Harness, ROOT_CONVERSATION_ID } from "@earendil-works/pi-durable";
import type { LifecycleJobOutcome, LifecycleJobs } from "agents/lifecycle";
import type { Db } from "@socrates/lib";
import { checkpointOf, projectTurnEvents, projectionHeadOf, turnEventsOf } from "./read-model";
import { parseChatThreadName } from "./thread-name";
import { entryIdOf } from "./ws/protocol";

// Kept identical to the retired LiveProgressProjection job id so pending durable
// jobs on deployed Chat DOs flow straight into this projector instead of orphaning.
export const LIVE_PROGRESS_JOB = "activity-live-progress";

const LIVE_PROGRESS_DELAY_MS = 2_000;
const LIVE_PROGRESS_RETRY_MS = 15_000;
const LIVE_PROGRESS_PAGE_SIZE = 128;

/**
 * Termination phase of the drain job chain: a dispatch that observes a quiet log
 * (nothing new, nothing busy) schedules exactly one confirmation pass before
 * stopping. An annotation entry whose task commits inside the final drain's D1
 * write window would otherwise strand behind the just-advanced checkpoint; the
 * confirmation pass rescans from it. Eviction resets the phase to "drain",
 * which can only cost one extra idempotent pass.
 */
type DrainPhase = "drain" | "confirm";

/**
 * CQRS projection for one Chat DO: tails the root conversation's append-only entry
 * log (the durable outbox — entries commit in the same DO SQLite transactions as the
 * conversation itself) and drains it into the D1 read model. The watermark is the D1
 * checkpoint, advanced atomically with the events it covers, so replays after crash
 * or eviction converge instead of duplicating. The scan runs on the full log by
 * cursor, which is why auto-compaction truncating the active context cannot truncate
 * the read model.
 */
export class TurnProjection {
  #admissions = 0;
  #phase: DrainPhase = "drain";

  constructor(
    private readonly state: DurableObjectState,
    private readonly db: Db,
    private readonly jobs: () => LifecycleJobs,
    private readonly pi: () => Promise<Harness>,
  ) {}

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
    const jobs = this.jobs();
    const existing = jobs.get(LIVE_PROGRESS_JOB);
    // Always push: a settlement notify landing while a quiet confirm-phase dispatch is
    // in flight must supersede that dispatch's stop, or its heal intent would be lost
    // with the job. min() never moves the drive later; the push is one row write.
    const time = Math.min(existing?.time ?? Infinity, Date.now() + LIVE_PROGRESS_DELAY_MS);
    await jobs.push({ fn: LIVE_PROGRESS_JOB, id: LIVE_PROGRESS_JOB, time, singleflight: true });
  }

  async dispatch(): Promise<LifecycleJobOutcome> {
    try {
      const { advanced, busy } = await this.project();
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

  /** Drains to the log tail; used by read-model backfill before a D1-only read. */
  async projectNow(): Promise<void> {
    await this.project();
  }

  private async isRootBusy(pi: Harness): Promise<boolean> {
    const inspection = await pi.inspect(BACKGROUND_CONTEXT);
    return (
      inspection.submissions.some(({ conversationId }) => conversationId === ROOT_CONVERSATION_ID) ||
      inspection.tasks.some(
        ({ record, state }) => record.conversationId === ROOT_CONVERSATION_ID && state.kind !== "blocked",
      )
    );
  }

  /**
   * Drains every entry past the checkpoint. `advanced` reports whether this pass
   * moved the checkpoint (new entries projected); `busy` whether the harness still
   * has live root work (admissions, submissions, unfinished tasks — the emotion /
   * violation tasks that commit their entries after settlement).
   */
  private async project(): Promise<{ advanced: boolean; busy: boolean }> {
    const name = parseChatThreadName(this.state.id.name);
    if (!name) return { advanced: false, busy: false };
    const pi = await this.pi();
    const root = await pi.conversation(ROOT_CONVERSATION_ID, BACKGROUND_CONTEXT);
    let checkpoint = (await checkpointOf(this.db, name.activityId, name.participantId)) ?? 0;
    const start = checkpoint;
    // Turn numbers and annotation timestamps are global to the conversation: seed them from the
    // already-projected prefix so scan windows that start mid-conversation keep continuity.
    const head = await projectionHeadOf(this.db, name.activityId, name.participantId, checkpoint);
    let turn = head.turns;
    let lastUserAt = head.lastUserAt;
    for (;;) {
      const page = await root?.entries(
        { order: "ascending", minEntryId: entryIdOf(checkpoint + 1) },
        LIVE_PROGRESS_PAGE_SIZE,
        undefined,
        BACKGROUND_CONTEXT,
      );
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
        at: Date.now(),
      });
      checkpoint = lastEntryId;
      if (page?.next === undefined) break;
    }
    return { advanced: checkpoint > start, busy: this.#admissions > 0 || (await this.isRootBusy(pi)) };
  }
}
