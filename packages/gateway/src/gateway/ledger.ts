import type { LedgerKey } from "./gateway-schema";

export type SettleKind = "ok" | "error";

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

export const COOLDOWN_MS = 60_000;
export const MAX_FAILURES_FOR_COOLDOWN = 5;

/**
 * pi surfaces no structured error status (only message strings), so the
 * ledger accounts ok/error only; cooldown comes from consecutive errors.
 */
export type CooldownState =
  | { kind: "healthy"; failures: number }
  | { kind: "cooling"; failures: number; until: number };

export type CooldownEvent = { verdict: SettleKind; at: number };

export const initialCooldownState = (): CooldownState => ({ kind: "healthy", failures: 0 });

/**
 * Sole home of the cooldown entry/exit rules: ok resets the consecutive-failure count, the
 * threshold error opens a window, and errors inside an open window re-arm it (the leg stays
 * down under sustained failure instead of probing on every expiry).
 */
export function transitionCooldown(state: CooldownState, event: CooldownEvent): CooldownState {
  if (event.verdict === "ok") return { kind: "healthy", failures: 0 };
  const failures = state.failures + 1;
  if (state.kind === "cooling" || failures >= MAX_FAILURES_FOR_COOLDOWN) {
    return { kind: "cooling", failures, until: event.at + COOLDOWN_MS };
  }
  return { kind: "healthy", failures };
}

export function inCooldownState(state: CooldownState, now: number): boolean {
  return state.kind === "cooling" && now < state.until;
}

interface LedgerEntry {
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
    return `${key.provider}|${key.model}|${key.credential}`;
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
  settle(key: LedgerKey, kind: SettleKind): void {
    this.end(key);
    this.recordVerdict(key, kind);
  }

  /**
   * Verdict without a slot: the lease was already swept (its in-flight count reclaimed), so only
   * the ok/error accounting applies — a late error still counts toward cooldown (#590).
   */
  recordVerdict(key: LedgerKey, kind: SettleKind): void {
    const entry = this.#peek(key);
    entry.lastKind = kind;
    entry.lastAt = Date.now();
    entry.cooldown = transitionCooldown(entry.cooldown, { verdict: kind, at: Date.now() });
    this.#ledger.set(this.#key(key), entry);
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
  } {
    const entry = this.#peek(key);
    return {
      requests: entry.requests,
      failures: entry.cooldown.failures,
      lastKind: entry.lastKind,
      cooldown: this.inCooldown(key),
    };
  }
}
