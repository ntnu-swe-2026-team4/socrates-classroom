import type { Lifecycle, LifecycleJob } from "agents/lifecycle";
import type { PiHarness, PiOperationResult, PiSession } from "agents/harness/pi";
import type { WsSettledOutcome } from "@socrates/contract";
import { describe, expect, it } from "vitest";
import {
  DialogueDestroyedError,
  failureKey,
  RunDeadlineTracker,
  RUN_DEADLINE_JOB,
  type RunFailure,
} from "../src/dialogue-core";
import { ROOT_SESSION } from "agents/harness/pi";

class FakeJobs {
  readonly jobs = new Map<string, LifecycleJob>();
  readonly pushed: LifecycleJob[] = [];
  readonly canceled: string[] = [];
  #seq = 0;
  list(): LifecycleJob[] {
    return [...this.jobs.values()];
  }
  get(id: string): LifecycleJob | undefined {
    return this.jobs.get(id);
  }
  async push(spec: { fn: string; time: number; payload: unknown }): Promise<LifecycleJob> {
    const job = {
      id: `job-${++this.#seq}`,
      capability: "host",
      fn: spec.fn,
      time: spec.time,
      payload: spec.payload,
      retry: undefined,
      singleflight: false,
      exclusive: false,
      recoveryLoop: false,
      createdAt: 0,
    } as LifecycleJob;
    this.jobs.set(job.id, job);
    this.pushed.push(job);
    return job;
  }
  async cancel(id: string): Promise<boolean> {
    this.canceled.push(id);
    return this.jobs.delete(id);
  }
}

class FakeKv {
  readonly map = new Map<string, unknown>();
  get<T>(key: string): T | undefined {
    return this.map.get(key) as T | undefined;
  }
  put(key: string, value: unknown): void {
    this.map.set(key, value);
  }
  delete(key: string): void {
    this.map.delete(key);
  }
}

class FakeSession {
  readonly id = ROOT_SESSION;
  #submittedCount = 0;
  #waitCount = 0;
  readonly #waits = new Map<string, (result: PiOperationResult) => void>();
  async submit(): Promise<{ operationId: string; session: string; accepted: boolean }> {
    this.#submittedCount++;
    return { operationId: "op-1", session: ROOT_SESSION, accepted: true };
  }
  get submitCount(): number {
    return this.#submittedCount;
  }
  get waitCount(): number {
    return this.#waitCount;
  }
  wait(operationId: string, signal?: AbortSignal): Promise<PiOperationResult> {
    this.#waitCount++;
    return new Promise((resolve, reject) => {
      const onAbort = () => reject(new Error("The operation wait was aborted"));
      if (signal?.aborted) {
        onAbort();
        return;
      }
      signal?.addEventListener("abort", onAbort, { once: true });
      this.#waits.set(operationId, (result) => {
        signal?.removeEventListener("abort", onAbort);
        resolve(result);
      });
    });
  }
  waitRegistered(operationId: string): boolean {
    return this.#waits.has(operationId);
  }
  settle(result: PiOperationResult): void {
    this.#waits.get(result.operationId)?.(result);
  }
}

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

async function settleWhenRegistered(session: FakeSession, result: PiOperationResult): Promise<void> {
  while (!session.waitRegistered(result.operationId)) await tick();
  session.settle(result);
}

class FailingSession {
  readonly id = ROOT_SESSION;
  async submit(): Promise<{ operationId: string; session: string; accepted: boolean }> {
    throw new Error("ConversationBusy");
  }
  wait(): Promise<PiOperationResult> {
    return new Promise(() => {});
  }
}

function trackerOf(
  jobs: FakeJobs,
  kv: FakeKv,
  session: (id: string) => object,
  notify: (session: string, jobId: string) => void = () => {},
  notifySettled: (session: string, operationId: string, outcome: WsSettledOutcome) => void = () => {},
): RunDeadlineTracker {
  const lifecycle = { jobs } as unknown as Lifecycle;
  const storage = { kv } as unknown as DurableObjectStorage;
  const harness = { session } as unknown as PiHarness;
  return new RunDeadlineTracker(() => lifecycle, storage, harness, notify, notifySettled);
}

function waitUntilCollector(): { collected: Promise<unknown>[]; waitUntil: (p: Promise<unknown>) => void } {
  const collected: Promise<unknown>[] = [];
  return { collected, waitUntil: (p) => collected.push(p) };
}

describe("RunDeadlineTracker", () => {
  it("pushes the deadline job only after the run is admitted (#597)", async () => {
    const jobs = new FakeJobs();
    const kv = new FakeKv();
    const session = new FakeSession();
    const tracker = trackerOf(jobs, kv, () => session);
    const { collected, waitUntil } = waitUntilCollector();
    const receipt = await tracker.submitWithDeadline(
      session as unknown as PiSession,
      "正義是什麼？",
      { whenBusy: "reject", operationId: "op-1" },
      waitUntil,
    );
    expect(receipt.accepted).toBe(true);
    expect(jobs.pushed).toHaveLength(1);
    expect(session.submitCount).toBe(1);
    expect(collected).toHaveLength(1);
    await settleWhenRegistered(session, { operationId: "op-1", session: ROOT_SESSION, status: "done" });
    await Promise.all(collected);
    expect(jobs.canceled).toEqual([jobs.pushed[0]?.id]);
    expect(kv.map.size).toBe(0);
  });

  it("a rejected or failed submit pushes no deadline job and leaves older jobs intact (#597)", async () => {
    const jobs = new FakeJobs();
    const kv = new FakeKv();
    const tracker = trackerOf(jobs, kv, () => new FailingSession());
    const { collected, waitUntil } = waitUntilCollector();
    await expect(
      tracker.submitWithDeadline(new FailingSession() as unknown as PiSession, "x", { whenBusy: "reject" }, waitUntil),
    ).rejects.toThrow("ConversationBusy");
    expect(jobs.pushed).toHaveLength(0);
    expect(jobs.canceled).toHaveLength(0);
    expect(collected).toHaveLength(0);
    expect(kv.map.size).toBe(0);
  });

  it("an accepted run keeps its deadline job even when stale-job cleanup fails (#597/#598)", async () => {
    const jobs = new FakeJobs();
    const kv = new FakeKv();
    const session = new FakeSession();
    const stale = await jobs.push({
      fn: RUN_DEADLINE_JOB,
      time: Date.now() + 120_000,
      payload: { session: ROOT_SESSION, operationId: "op-stale" },
    });
    const originalCancel = jobs.cancel.bind(jobs);
    jobs.cancel = async (id: string) => {
      if (id === stale.id) throw new Error("cancel failed");
      return originalCancel(id);
    };
    const tracker = trackerOf(jobs, kv, () => session);
    const { collected, waitUntil } = waitUntilCollector();
    const receipt = await tracker.submitWithDeadline(
      session as unknown as PiSession,
      "b",
      { whenBusy: "reject", operationId: "op-1" },
      waitUntil,
    );
    expect(receipt.accepted).toBe(true);
    expect(jobs.pushed).toHaveLength(2);
    const tracked = jobs.pushed[1];
    expect(jobs.get(tracked?.id ?? "")).toBeDefined();
    expect(collected).toHaveLength(1);
    await settleWhenRegistered(session, { operationId: "op-1", session: ROOT_SESSION, status: "done" });
    await Promise.all(collected);
    expect(jobs.canceled).toEqual([tracked?.id]);
    expect(kv.map.size).toBe(0);
  });

  it("an orphan job for a never-submitted run is canceled silently (#597)", async () => {
    const jobs = new FakeJobs();
    const kv = new FakeKv();
    const notified: string[] = [];
    const session = new FakeSession();
    const tracker = trackerOf(
      jobs,
      kv,
      () => session,
      (s, id) => notified.push(`${s}:${id}`),
    );
    const job = await jobs.push({
      fn: RUN_DEADLINE_JOB,
      time: Date.now() + 120_000,
      payload: { session: ROOT_SESSION, operationId: "never-submitted" },
    });
    const checking = tracker.checkRun(job);
    await settleWhenRegistered(session, {
      operationId: "never-submitted",
      session: ROOT_SESSION,
      status: "unanswered",
      reason: "not_found",
    });
    await checking;
    expect(jobs.canceled).toEqual([job.id]);
    expect(notified).toEqual([]);
    expect(kv.map.size).toBe(0);
  });

  it("a timed-out run records the failure, notifies, and cancels its job", async () => {
    const jobs = new FakeJobs();
    const kv = new FakeKv();
    const notified: string[] = [];
    const session = new FakeSession();
    const tracker = trackerOf(
      jobs,
      kv,
      () => session,
      (s, id) => notified.push(`${s}:${id}`),
    );
    const job = await jobs.push({
      fn: RUN_DEADLINE_JOB,
      time: Date.now() + 120_000,
      payload: { session: ROOT_SESSION, operationId: "op-1" },
    });
    const checking = tracker.checkRun(job);
    await settleWhenRegistered(session, {
      operationId: "op-1",
      session: ROOT_SESSION,
      status: "unanswered",
      reason: "timeout",
    });
    await checking;
    const failure = kv.get<RunFailure>(failureKey(ROOT_SESSION));
    expect(failure).toEqual({ jobId: job.id, expiresAt: expect.any(Number) });
    expect(notified).toEqual([`${ROOT_SESSION}:${job.id}`]);
    expect(jobs.canceled).toEqual([job.id]);
  });

  it("a completed run clears any prior failure record", async () => {
    const jobs = new FakeJobs();
    const kv = new FakeKv();
    kv.put(failureKey(ROOT_SESSION), { jobId: "stale", expiresAt: Date.now() + 120_000 });
    const session = new FakeSession();
    const tracker = trackerOf(jobs, kv, () => session);
    const job = await jobs.push({
      fn: RUN_DEADLINE_JOB,
      time: Date.now() + 120_000,
      payload: { session: ROOT_SESSION, operationId: "op-1" },
    });
    const checking = tracker.checkRun(job);
    await settleWhenRegistered(session, { operationId: "op-1", session: ROOT_SESSION, status: "done" });
    await checking;
    expect(kv.map.has(failureKey(ROOT_SESSION))).toBe(false);
    expect(jobs.canceled).toEqual([job.id]);
  });

  it("a run that ends without assistant text records the failure and notifies (#634)", async () => {
    const jobs = new FakeJobs();
    const kv = new FakeKv();
    const notified: string[] = [];
    const settled: WsSettledOutcome[] = [];
    const session = new FakeSession();
    const tracker = trackerOf(
      jobs,
      kv,
      () => session,
      (s, id) => notified.push(`${s}:${id}`),
      (_s, _operationId, outcome) => settled.push(outcome),
    );
    const job = await jobs.push({
      fn: RUN_DEADLINE_JOB,
      time: Date.now() + 120_000,
      payload: { session: ROOT_SESSION, operationId: "op-1" },
    });
    const checking = tracker.checkRun(job);
    await settleWhenRegistered(session, { operationId: "op-1", session: ROOT_SESSION, status: "done", text: "" });
    await checking;
    expect(kv.get<RunFailure>(failureKey(ROOT_SESSION))).toEqual({ jobId: job.id, expiresAt: expect.any(Number) });
    expect(notified).toEqual([`${ROOT_SESSION}:${job.id}`]);
    expect(settled).toEqual([{ status: "unanswered", reason: "empty_reply" }]);
    expect(jobs.canceled).toEqual([job.id]);
  });

  it("concurrent checks of one job coalesce into a single settle (#598)", async () => {
    const jobs = new FakeJobs();
    const kv = new FakeKv();
    const session = new FakeSession();
    const tracker = trackerOf(jobs, kv, () => session);
    const job = await jobs.push({
      fn: RUN_DEADLINE_JOB,
      time: Date.now() + 120_000,
      payload: { session: ROOT_SESSION, operationId: "op-1" },
    });
    const first = tracker.checkRun(job);
    const second = tracker.checkRun(job);
    expect(session.waitCount).toBe(1);
    await settleWhenRegistered(session, { operationId: "op-1", session: ROOT_SESSION, status: "done" });
    await Promise.all([first, second]);
    expect(session.waitCount).toBe(1);
    expect(jobs.canceled).toEqual([job.id]);
    expect(kv.map.size).toBe(0);
  });

  it("a rejected check cleans up and never poisons the next check (#598)", async () => {
    const jobs = new FakeJobs();
    const kv = new FakeKv();
    const notified: string[] = [];
    const session = new FakeSession();
    const tracker = trackerOf(
      jobs,
      kv,
      () => session,
      (s, id) => notified.push(`${s}:${id}`),
    );
    const originalCancel = jobs.cancel.bind(jobs);
    let failCancel = true;
    jobs.cancel = async (id: string) => {
      if (failCancel) {
        failCancel = false;
        throw new Error("cancel failed");
      }
      return originalCancel(id);
    };
    const job = await jobs.push({
      fn: RUN_DEADLINE_JOB,
      time: Date.now() + 120_000,
      payload: { session: ROOT_SESSION, operationId: "op-1" },
    });
    const first = tracker.checkRun(job);
    await settleWhenRegistered(session, {
      operationId: "op-1",
      session: ROOT_SESSION,
      status: "unanswered",
      reason: "timeout",
    });
    await expect(first).rejects.toThrow("cancel failed");
    expect(jobs.canceled).toEqual([]);
    expect(kv.map.has(failureKey(ROOT_SESSION))).toBe(true);

    const second = tracker.checkRun(job);
    await settleWhenRegistered(session, { operationId: "op-1", session: ROOT_SESSION, status: "done" });
    await second;
    expect(session.waitCount).toBe(2);
    expect(jobs.canceled).toEqual([job.id]);
    expect(kv.map.has(failureKey(ROOT_SESSION))).toBe(false);
    expect(notified).toEqual([`${ROOT_SESSION}:${job.id}`]);
  });

  it("concurrent submits serialize per session: an earlier submit never cancels a later push (#597)", async () => {
    const jobs = new FakeJobs();
    const kv = new FakeKv();
    const first = new FakeSession();
    const releasers: Array<() => void> = [];
    let blocked = true;
    first.submit = async () => {
      if (blocked) {
        blocked = false;
        await new Promise<void>((resolve) => releasers.push(resolve));
      }
      return { operationId: "op-1", session: ROOT_SESSION, accepted: true };
    };
    const tracker = trackerOf(jobs, kv, () => first);
    const { collected: collectedA, waitUntil: waitUntilA } = waitUntilCollector();
    const running = tracker.submitWithDeadline(
      first as unknown as PiSession,
      "a",
      { whenBusy: "reject", operationId: "op-a" },
      waitUntilA,
    );
    const { collected: collectedB, waitUntil: waitUntilB } = waitUntilCollector();
    const queued = tracker.submitWithDeadline(
      first as unknown as PiSession,
      "b",
      { whenBusy: "reject", operationId: "op-b" },
      waitUntilB,
    );
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    for (const release of releasers.splice(0)) release();
    const [receiptA, receiptB] = await Promise.all([running, queued]);
    expect(receiptA.accepted).toBe(true);
    expect(receiptB.accepted).toBe(true);
    expect(jobs.pushed).toHaveLength(2);
    const [jobA, jobB] = jobs.pushed;
    expect(jobB?.id).toBe("job-2");
    expect(jobs.get("job-2")).toBeDefined();
    expect(jobs.canceled).toEqual(jobA ? [jobA.id] : []);
    await settleWhenRegistered(first, { operationId: "op-a", session: ROOT_SESSION, status: "done" });
    await settleWhenRegistered(first, { operationId: "op-b", session: ROOT_SESSION, status: "done" });
    await Promise.all([...collectedA, ...collectedB]);
  });

  it("a superseded run's failed deadline decision is suppressed after a newer submit (#597)", async () => {
    const jobs = new FakeJobs();
    const kv = new FakeKv();
    const notified: string[] = [];
    const session = new FakeSession();
    const tracker = trackerOf(
      jobs,
      kv,
      () => session,
      (s, id) => notified.push(`${s}:${id}`),
    );
    const jobA = await jobs.push({
      fn: RUN_DEADLINE_JOB,
      time: Date.now() + 120_000,
      payload: { session: ROOT_SESSION, operationId: "op-a" },
    });
    const checking = tracker.checkRun(jobA);
    const { collected, waitUntil } = waitUntilCollector();
    await tracker.submitWithDeadline(
      session as unknown as PiSession,
      "b",
      { whenBusy: "reject", operationId: "op-b" },
      waitUntil,
    );
    expect(jobs.canceled).toEqual(jobA ? [jobA.id] : []);
    await settleWhenRegistered(session, {
      operationId: "op-a",
      session: ROOT_SESSION,
      status: "unanswered",
      reason: "timeout",
    });
    await checking;
    expect(notified).toEqual([]);
    expect(kv.map.size).toBe(0);
    await settleWhenRegistered(session, { operationId: "op-b", session: ROOT_SESSION, status: "done" });
    await Promise.all(collected);
    expect(notified).toEqual([]);
    expect(kv.map.size).toBe(0);
    expect(jobs.jobs.size).toBe(0);
  });

  it("a completed run emits one settled outcome with the answer text", async () => {
    const jobs = new FakeJobs();
    const kv = new FakeKv();
    const settled: Array<{ session: string; operationId: string; outcome: WsSettledOutcome }> = [];
    const session = new FakeSession();
    const tracker = trackerOf(
      jobs,
      kv,
      () => session,
      () => {},
      (s, op, outcome) => settled.push({ session: s, operationId: op, outcome }),
    );
    const job = await jobs.push({
      fn: RUN_DEADLINE_JOB,
      time: Date.now() + 120_000,
      payload: { session: ROOT_SESSION, operationId: "op-1" },
    });
    const checking = tracker.checkRun(job);
    await settleWhenRegistered(session, {
      operationId: "op-1",
      session: ROOT_SESSION,
      status: "done",
      text: "你的直覺是什麼？",
    });
    await checking;
    expect(settled).toEqual([
      { session: ROOT_SESSION, operationId: "op-1", outcome: { status: "done", text: "你的直覺是什麼？" } },
    ]);
    expect(jobs.canceled).toEqual([job.id]);
  });

  it("an aborted run emits settled aborted without a failure record", async () => {
    const jobs = new FakeJobs();
    const kv = new FakeKv();
    const settled: WsSettledOutcome[] = [];
    const notified: string[] = [];
    const session = new FakeSession();
    const tracker = trackerOf(
      jobs,
      kv,
      () => session,
      (s, id) => notified.push(`${s}:${id}`),
      (_session, _operationId, outcome) => settled.push(outcome),
    );
    const job = await jobs.push({
      fn: RUN_DEADLINE_JOB,
      time: Date.now() + 120_000,
      payload: { session: ROOT_SESSION, operationId: "op-1" },
    });
    const checking = tracker.checkRun(job);
    await settleWhenRegistered(session, {
      operationId: "op-1",
      session: ROOT_SESSION,
      status: "unanswered",
      reason: "aborted",
    });
    await checking;
    expect(settled).toEqual([{ status: "aborted" }]);
    expect(notified).toEqual([]);
    expect(kv.map.size).toBe(0);
  });

  it("a deadline hit emits settled unanswered with reason deadline plus the failure broadcast", async () => {
    const jobs = new FakeJobs();
    const kv = new FakeKv();
    const settled: WsSettledOutcome[] = [];
    const session = new FakeSession();
    const tracker = trackerOf(
      jobs,
      kv,
      () => session,
      () => {},
      (_session, _operationId, outcome) => settled.push(outcome),
    );
    const job = await jobs.push({
      fn: RUN_DEADLINE_JOB,
      time: Date.now() + 1_000,
      payload: { session: ROOT_SESSION, operationId: "op-1" },
    });
    const checking = tracker.checkRun(job);
    await checking;
    expect(settled).toEqual([{ status: "unanswered", reason: "deadline" }]);
    expect(kv.map.has(failureKey(ROOT_SESSION))).toBe(true);
  });

  it("an idempotent re-ack (accepted false) still gets a deadline job and a settled replay", async () => {
    const jobs = new FakeJobs();
    const kv = new FakeKv();
    const settled: WsSettledOutcome[] = [];
    const session = new FakeSession();
    session.submit = async () => ({ operationId: "op-1", session: ROOT_SESSION, accepted: false });
    const tracker = trackerOf(
      jobs,
      kv,
      () => session,
      () => {},
      (_session, _operationId, outcome) => settled.push(outcome),
    );
    const { collected, waitUntil } = waitUntilCollector();
    const receipt = await tracker.submitWithDeadline(
      session as unknown as PiSession,
      "重送",
      { whenBusy: "reject", operationId: "op-1" },
      waitUntil,
    );
    expect(receipt.accepted).toBe(false);
    expect(jobs.pushed).toHaveLength(1);
    expect(collected).toHaveLength(1);
    await settleWhenRegistered(session, {
      operationId: "op-1",
      session: ROOT_SESSION,
      status: "done",
      text: "已完成的回答",
    });
    await Promise.all(collected);
    expect(settled).toEqual([{ status: "done", text: "已完成的回答" }]);
  });

  it("a never-submitted operation emits no settled event (#597)", async () => {
    const jobs = new FakeJobs();
    const kv = new FakeKv();
    const settled: WsSettledOutcome[] = [];
    const session = new FakeSession();
    const tracker = trackerOf(
      jobs,
      kv,
      () => session,
      () => {},
      (_session, _operationId, outcome) => settled.push(outcome),
    );
    const job = await jobs.push({
      fn: RUN_DEADLINE_JOB,
      time: Date.now() + 120_000,
      payload: { session: ROOT_SESSION, operationId: "never-submitted" },
    });
    const checking = tracker.checkRun(job);
    await settleWhenRegistered(session, {
      operationId: "never-submitted",
      session: ROOT_SESSION,
      status: "unanswered",
      reason: "not_found",
    });
    await checking;
    expect(settled).toEqual([]);
  });

  it("destroy aborts pending waits and suppresses later settlement writes and notifications", async () => {
    const jobs = new FakeJobs();
    const kv = new FakeKv();
    const notified: string[] = [];
    const settled: WsSettledOutcome[] = [];
    const session = new FakeSession();
    const tracker = trackerOf(
      jobs,
      kv,
      () => session,
      (s, id) => notified.push(`${s}:${id}`),
      (_session, _operationId, outcome) => settled.push(outcome),
    );
    const job = await jobs.push({
      fn: RUN_DEADLINE_JOB,
      time: Date.now() + 120_000,
      payload: { session: ROOT_SESSION, operationId: "op-1" },
    });
    const checking = tracker.checkRun(job);
    while (!session.waitRegistered("op-1")) await tick();
    await tracker.destroy();
    await checking;
    expect(tracker.destroyed).toBe(true);
    expect(kv.map.size).toBe(0);
    expect(notified).toEqual([]);
    expect(settled).toEqual([]);
    expect(jobs.canceled).toEqual([]);
    await expect(tracker.checkRun(job)).resolves.toBeUndefined();
  });

  it("rejects submissions after destroy without touching jobs or storage", async () => {
    const jobs = new FakeJobs();
    const kv = new FakeKv();
    const session = new FakeSession();
    const tracker = trackerOf(jobs, kv, () => session);
    const { collected, waitUntil } = waitUntilCollector();
    await tracker.destroy();
    await expect(
      tracker.submitWithDeadline(
        session as unknown as PiSession,
        "x",
        { whenBusy: "reject", operationId: "op-late" },
        waitUntil,
      ),
    ).rejects.toBeInstanceOf(DialogueDestroyedError);
    expect(session.submitCount).toBe(0);
    expect(jobs.pushed).toHaveLength(0);
    expect(jobs.canceled).toHaveLength(0);
    expect(collected).toHaveLength(0);
    expect(kv.map.size).toBe(0);
  });
});
