export type ReportTimeoutCode = "report_call_timeout" | "report_deadline_exceeded" | "report_step_timeout";

export class ReportTimeoutError extends Error {
  constructor(readonly code: ReportTimeoutCode) {
    super(code);
    this.name = "ReportTimeoutError";
  }
}

export function reportTimeoutCode(error: unknown): ReportTimeoutCode | null {
  if (!(error instanceof Error)) return null;
  if (
    error.name === "WorkflowTimeoutError" ||
    /^(?:WorkflowTimeoutError:\s*)?Execution timed out after \d+ms$/.test(error.message)
  ) {
    return "report_step_timeout";
  }
  const codes: ReportTimeoutCode[] = ["report_call_timeout", "report_deadline_exceeded", "report_step_timeout"];
  return codes.find((code) => error.message.includes(code)) ?? null;
}

export class ReportExecution {
  readonly #controller = new AbortController();
  readonly #pending = new Set<Promise<unknown>>();
  #state: { kind: "active" } | { kind: "stopped"; reason: Error } = { kind: "active" };

  constructor(
    readonly deadlineAt: number,
    readonly callTimeoutMs: number,
  ) {}

  assertActive(): void {
    if (this.#state.kind === "stopped") throw this.#state.reason;
    if (Date.now() >= this.deadlineAt) {
      const reason = new ReportTimeoutError("report_deadline_exceeded");
      this.#halt(reason);
      throw reason;
    }
  }

  async call<T>(operation: (signal: AbortSignal) => Promise<T>, callerSignal?: AbortSignal): Promise<T> {
    this.assertActive();
    const signal = AbortSignal.any([this.#controller.signal, ...(callerSignal ? [callerSignal] : [])]);
    signal.throwIfAborted();
    const remaining = this.deadlineAt - Date.now();
    const timeoutMs = Math.min(this.callTimeoutMs, remaining);
    const code = remaining <= this.callTimeoutMs ? "report_deadline_exceeded" : "report_call_timeout";
    const timer = setTimeout(() => this.#halt(new ReportTimeoutError(code)), timeoutMs);
    const result = (async () => operation(signal))();
    this.#pending.add(result);
    try {
      const value = await result;
      signal.throwIfAborted();
      return value;
    } catch (error) {
      if (signal.aborted) throw signal.reason;
      throw error;
    } finally {
      clearTimeout(timer);
      this.#pending.delete(result);
    }
  }

  async stop(reason: Error): Promise<void> {
    this.#halt(reason);
    await Promise.allSettled([...this.#pending]);
  }

  #halt(reason: Error): void {
    if (this.#state.kind === "active") {
      this.#state = { kind: "stopped", reason };
      this.#controller.abort(reason);
    }
  }
}
