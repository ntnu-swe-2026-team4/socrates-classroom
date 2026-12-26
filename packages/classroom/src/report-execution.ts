export type ReportTimeoutCode =
  | "report_call_timeout"
  | "report_deadline_exceeded"
  | "report_step_timeout"
  | "report_provider_stall"
  | "report_cleanup_timeout";

export class ReportTimeoutError extends Error {
  constructor(readonly code: ReportTimeoutCode) {
    super(code);
    this.name = "ReportTimeoutError";
  }
}

export function reportTimeoutCode(error: unknown): ReportTimeoutCode | null {
  if (!(error instanceof Error)) return null;
  if (error instanceof ReportTimeoutError) return error.code;
  if (
    error.name === "WorkflowTimeoutError" ||
    /^(?:WorkflowTimeoutError:\s*)?Execution timed out after \d+ms$/.test(error.message)
  )
    return "report_step_timeout";
  const codes: ReportTimeoutCode[] = [
    "report_call_timeout",
    "report_deadline_exceeded",
    "report_step_timeout",
    "report_provider_stall",
    "report_cleanup_timeout",
  ];
  const message = error.message.replace(/^(?:Error:\s*)?(?:NonRetryableError:\s*)?/, "");
  return codes.find((code) => message === code) ?? null;
}

export function reportFailureCode(error: unknown): "generation_failed" | "generation_timeout" {
  return reportTimeoutCode(error) === null ? "generation_failed" : "generation_timeout";
}

export type ReportStopOutcome = { readonly kind: "drained" } | { readonly kind: "cleanup_timeout" };

type ExecutionState =
  | { readonly kind: "active" }
  | { readonly kind: "cancelling"; readonly reason: Error }
  | { readonly kind: "settled"; readonly reason: Error; readonly outcome: ReportStopOutcome };

type ExecutionEvent = { kind: "cancel"; reason: Error } | { kind: "settle"; outcome: ReportStopOutcome };

function transition(state: ExecutionState, event: ExecutionEvent): ExecutionState {
  if (state.kind === "active" && event.kind === "cancel") return { kind: "cancelling", reason: event.reason };
  if (state.kind === "cancelling" && event.kind === "settle")
    return { kind: "settled", reason: state.reason, outcome: event.outcome };
  return state;
}

export class ReportExecution {
  readonly #controller = new AbortController();
  readonly #pending = new Set<Promise<unknown>>();
  readonly #completion: Promise<ReportStopOutcome>;
  #complete: (outcome: ReportStopOutcome) => void = () => {};
  #cleanupTimer: ReturnType<typeof setTimeout> | undefined;
  #state: ExecutionState = { kind: "active" };

  constructor(
    readonly deadlineAt: number,
    readonly callTimeoutMs: number,
    readonly cleanupGraceMs = 30_000,
  ) {
    this.#completion = new Promise((resolve) => {
      this.#complete = resolve;
    });
  }

  get signal(): AbortSignal {
    return this.#controller.signal;
  }

  assertActive(): number {
    if (this.#state.kind !== "active") throw this.#reason();
    const remaining = this.deadlineAt - Date.now();
    if (remaining <= 0) {
      const reason = new ReportTimeoutError("report_deadline_exceeded");
      this.cancel(reason);
      throw reason;
    }
    return remaining;
  }

  async call<T>(operation: (signal: AbortSignal) => Promise<T>, callerSignal?: AbortSignal): Promise<T> {
    const remaining = this.assertActive();
    callerSignal?.throwIfAborted();
    const onAbort = () =>
      this.cancel(callerSignal?.reason instanceof Error ? callerSignal.reason : new Error("report_call_cancelled"));
    callerSignal?.addEventListener("abort", onAbort, { once: true });
    const code = remaining <= this.callTimeoutMs ? "report_deadline_exceeded" : "report_call_timeout";
    const timer = setTimeout(() => this.cancel(new ReportTimeoutError(code)), Math.min(this.callTimeoutMs, remaining));
    const signal = this.#controller.signal;
    const result = Promise.resolve().then(() => {
      signal.throwIfAborted();
      return operation(signal);
    });
    this.#pending.add(result);
    const release = () => {
      this.#pending.delete(result);
      if (this.#pending.size === 0) this.#settle({ kind: "drained" });
    };
    void result.then(release, release);
    try {
      const value = await Promise.race([
        result,
        this.#completion.then(() => {
          throw this.#reason();
        }),
      ]);
      signal.throwIfAborted();
      return value;
    } catch (error) {
      if (signal.aborted) throw this.#reason();
      throw error;
    } finally {
      clearTimeout(timer);
      callerSignal?.removeEventListener("abort", onAbort);
    }
  }

  cancel(reason: Error): void {
    if (this.#state.kind !== "active") return;
    this.#state = transition(this.#state, { kind: "cancel", reason });
    if (this.#pending.size > 0)
      this.#cleanupTimer = setTimeout(() => this.#settle({ kind: "cleanup_timeout" }), this.cleanupGraceMs);
    this.#controller.abort(reason);
    if (this.#pending.size === 0) this.#settle({ kind: "drained" });
  }

  async stop(reason: Error): Promise<ReportStopOutcome> {
    this.cancel(reason);
    return this.#completion;
  }

  #settle(outcome: ReportStopOutcome): void {
    if (this.#state.kind !== "cancelling") return;
    clearTimeout(this.#cleanupTimer);
    this.#state = transition(this.#state, { kind: "settle", outcome });
    this.#complete(outcome);
  }

  #reason(): Error {
    if (this.#state.kind === "active") return new Error("report_execution_active");
    if (this.#state.kind === "settled" && this.#state.outcome.kind === "cleanup_timeout")
      return new ReportTimeoutError("report_cleanup_timeout");
    return this.#state.reason;
  }
}
