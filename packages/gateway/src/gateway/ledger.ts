import type { LedgerKey } from "./gateway-schema";
import type { FailureClass } from "./failure-class";

export type SettleKind = "ok" | FailureClass;

export interface LedgerCandidate {
  key: LedgerKey;
  maxConcurrency: number;
  providerMaxConcurrency?: number | null;
}

export interface LedgerReservation {
  index: number;
  lease: string;
}

/**
 * Twice the report alarm timeout (providers.config.yaml `report.alarmTimeoutMs` = 5 min), the
 * longest single LLM call the gateway admits: the sweeper must never reclaim a live slot.
 */
export const LEDGER_LEASE_TTL_MS = 600_000;

/**
 * Failure-class rests (#473): flat rests copied from magpie's rest-after-marked waterfall
 * (verified 2026-11-26) for the quota-like classes, and the exponential ladder for the rest.
 * The 60s base matches #99's platform cooldown map (429/timeout TTL 60s).
 */
export const FAILURE_BASE_MS = 60_000;
export const RATE_LIMIT_COOLDOWN_CAP_MS = 1_800_000;
export const GENERAL_COOLDOWN_CAP_MS = 600_000;
export const CREDIT_REST_MS = 1_800_000;
export const QUOTA_REST_MS = 900_000;

/**
 * pi settles every upstream failure as a bare verdict plus free-text detail (#221), so the
 * cooldown state carries the adapter-classified class instead of an HTTP status: classes the
 * classifier cannot distinguish honestly are `"general"` by construction, never guessed.
 */
export type CooldownState =
  | { kind: "healthy"; failures: number }
  | { kind: "cooling"; failures: number; failureClass: FailureClass; until: number };

export type CooldownEvent = {
  verdict: SettleKind;
  at: number;
  /** Retry-After the adapter parsed from the upstream body; absent unless the body said so. */
  retryAfterMs: number | null;
};

export const initialCooldownState = (): CooldownState => ({ kind: "healthy", failures: 0 });

/**
 * Rest duration for one failure: the flat rests for quota-like classes, and within the
 * doubling classes' caps either the adapter-parsed Retry-After or the exponential ladder over
 * consecutive failures (the threshold failure rests the base, each further failure doubles).
 */
export function cooldownDurationMs(failures: number, failureClass: FailureClass, retryAfterMs: number | null): number {
  switch (failureClass) {
    case "credit":
      return CREDIT_REST_MS;
    case "quota":
      return QUOTA_REST_MS;
    case "rate_limit":
    case "general": {
      const cap = failureClass === "rate_limit" ? RATE_LIMIT_COOLDOWN_CAP_MS : GENERAL_COOLDOWN_CAP_MS;
      if (retryAfterMs !== null) return Math.min(retryAfterMs, cap);
      const doubled = FAILURE_BASE_MS * 2 ** Math.max(0, failures - MAX_FAILURES_FOR_COOLDOWN);
      return Math.min(doubled, cap);
    }
  }
}

/** Sole home of the cooldown entry/exit rules: ok resets the consecutive-failure count, the
 * threshold error opens a window, and errors inside an open window re-arm it (the leg stays
 * down under sustained failure instead of probing on every expiry). */
export function transitionCooldown(state: CooldownState, event: CooldownEvent): CooldownState {
  if (event.verdict === "ok") return { kind: "healthy", failures: 0 };
  const failures = state.failures + 1;
  if (state.kind === "cooling" || failures >= MAX_FAILURES_FOR_COOLDOWN) {
    return {
      kind: "cooling",
      failures,
      failureClass: event.verdict,
      until: event.at + cooldownDurationMs(failures, event.verdict, event.retryAfterMs),
    };
  }
  return { kind: "healthy", failures };
}

export function inCooldownState(state: CooldownState, now: number): boolean {
  return state.kind === "cooling" && now < state.until;
}

/** Boundary guard for hydrated storage: persisted shapes are validated, never trusted. */
export function isCooldownState(value: unknown): value is CooldownState {
  if (typeof value !== "object" || value === null) return false;
  if (typeof Reflect.get(value, "failures") !== "number") return false;
  const kind = Reflect.get(value, "kind");
  if (kind === "healthy") return true;
  if (kind !== "cooling") return false;
  const failureClass = Reflect.get(value, "failureClass");
  return (
    typeof Reflect.get(value, "until") === "number" &&
    (failureClass === "rate_limit" ||
      failureClass === "quota" ||
      failureClass === "credit" ||
      failureClass === "general")
  );
}

export const MAX_FAILURES_FOR_COOLDOWN = 5;

/** Ledger key format: shared by every consumer of the ledger (persistence keys included). */
export const ledgerKeyOf = (key: LedgerKey): string => `${key.provider}|${key.model}|${key.credential}`;

export interface LedgerEntry {
  requests: number;
  lastKind: SettleKind | null;
  lastAt: number;
  cooldown: CooldownState;
}

const emptyEntry = (): LedgerEntry => ({ requests: 0, lastKind: null, lastAt: 0, cooldown: initialCooldownState() });

export class GatewayLedger {
  readonly #ledger = new Map<string, LedgerEntry>();
  readonly #inFlight = new Map<string, number>();
  readonly #providerInFlight = new Map<string, number>();

  #key(key: LedgerKey): string {
    return ledgerKeyOf(key);
  }

  #providerKey(key: LedgerKey): string {
    return `${key.provider}|${key.credential}`;
  }

  #peek(key: LedgerKey): LedgerEntry {
    return this.#ledger.get(this.#key(key)) ?? emptyEntry();
  }

  cooldownUntil(key: LedgerKey): number {
    const { cooldown } = this.#peek(key);
    return cooldown.kind === "cooling" ? cooldown.until : 0;
  }

  inCooldown(key: LedgerKey, now = Date.now()): boolean {
    return inCooldownState(this.#peek(key).cooldown, now);
  }

  inFlight(key: LedgerKey): number {
    return this.#inFlight.get(this.#key(key)) ?? 0;
  }

  inFlightProvider(key: LedgerKey): number {
    return this.#providerInFlight.get(this.#providerKey(key)) ?? 0;
  }

  record(key: LedgerKey): void {
    const entry = this.#peek(key);
    entry.requests += 1;
    entry.lastAt = Date.now();
    this.#ledger.set(this.#key(key), entry);
  }

  begin(key: LedgerKey): void {
    const id = this.#key(key);
    this.#inFlight.set(id, (this.#inFlight.get(id) ?? 0) + 1);
    const pid = this.#providerKey(key);
    this.#providerInFlight.set(pid, (this.#providerInFlight.get(pid) ?? 0) + 1);
  }

  end(key: LedgerKey): void {
    const id = this.#key(key);
    const next = Math.max(0, (this.#inFlight.get(id) ?? 0) - 1);
    if (next === 0) this.#inFlight.delete(id);
    else this.#inFlight.set(id, next);
    const pid = this.#providerKey(key);
    const pNext = Math.max(0, (this.#providerInFlight.get(pid) ?? 0) - 1);
    if (pNext === 0) this.#providerInFlight.delete(pid);
    else this.#providerInFlight.set(pid, pNext);
  }

  /** Terminal settle by the lease holder: frees the slot and records the verdict. */
  settle(key: LedgerKey, kind: SettleKind, retryAfterMs: number | null = null): void {
    this.end(key);
    this.recordVerdict(key, kind, retryAfterMs);
  }

  /**
   * Verdict without a slot: the lease was already swept (its in-flight count reclaimed), so only
   * the ok/error accounting applies — a late error still counts toward cooldown (#590).
   */
  recordVerdict(key: LedgerKey, kind: SettleKind, retryAfterMs: number | null = null): void {
    const entry = this.#peek(key);
    entry.lastKind = kind;
    entry.lastAt = Date.now();
    entry.cooldown = transitionCooldown(entry.cooldown, { verdict: kind, at: Date.now(), retryAfterMs });
    this.#ledger.set(this.#key(key), entry);
  }

  /** Persisted-cooldown readback (#473): the storage layer snapshots this per settle. */
  cooldownState(key: LedgerKey): CooldownState {
    return this.#peek(key).cooldown;
  }

  /** Hydration fill: persisted state only fills keys this instance has not touched. */
  restoreCooldown(key: LedgerKey, cooldown: CooldownState): void {
    const id = this.#key(key);
    if (this.#ledger.has(id)) return;
    this.#ledger.set(id, { ...emptyEntry(), cooldown });
  }

  hasRoom(entry: { maxConcurrency: number; providerMaxConcurrency?: number | null }, key: LedgerKey): boolean {
    if (this.inCooldown(key)) return false;
    if (this.inFlight(key) >= entry.maxConcurrency) return false;
    if (entry.providerMaxConcurrency != null && this.inFlightProvider(key) >= entry.providerMaxConcurrency) {
      return false;
    }
    return true;
  }

  status(key: LedgerKey): {
    requests: number;
    failures: number;
    lastKind: SettleKind | null;
    cooldown: boolean;
    failureClass: FailureClass | null;
  } {
    const entry = this.#peek(key);
    return {
      requests: entry.requests,
      failures: entry.cooldown.failures,
      lastKind: entry.lastKind,
      cooldown: this.inCooldown(key),
      failureClass: entry.cooldown.kind === "cooling" ? entry.cooldown.failureClass : null,
    };
  }
}
