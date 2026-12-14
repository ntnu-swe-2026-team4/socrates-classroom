import type { LedgerKey } from "./gateway-schema";
import { FAILURE_CLASSES, type FailureClass } from "./failure-class";

export type SettleKind = "ok" | FailureClass;

export interface LedgerCandidate {
  key: LedgerKey;
  maxConcurrency: number;
  providerMaxConcurrency?: number | null;
  rpmLimit?: number | null;
  estimatedCostUsd?: number;
  keyHeadroomUsd?: number | null;
  legHeadroomUsd?: number | null;
}

export const RPM_WINDOW_MS = 60_000;
const RESERVE_EPSILON_USD = 1e-12;

export interface LedgerReservation {
  index: number;
  lease: string;
}

export const LEDGER_LEASE_TTL_MS = 600_000;

export const FAILURE_BASE_MS = 60_000;
export const RATE_LIMIT_COOLDOWN_CAP_MS = 1_800_000;
export const GENERAL_COOLDOWN_CAP_MS = 600_000;
export const CREDIT_REST_MS = 1_800_000;
export const QUOTA_REST_MS = 900_000;

export type CooldownState =
  | { kind: "healthy"; failures: number }
  | { kind: "cooling"; failures: number; failureClass: FailureClass; until: number };

export type CooldownEvent = {
  verdict: SettleKind;
  at: number;
  retryAfterMs: number | null;
};

export const initialCooldownState = (): CooldownState => ({ kind: "healthy", failures: 0 });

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

export function isCooldownState(value: unknown): value is CooldownState {
  if (typeof value !== "object" || value === null) return false;
  if (!Number.isFinite(Reflect.get(value, "failures"))) return false;
  const kind = Reflect.get(value, "kind");
  if (kind === "healthy") return true;
  if (kind !== "cooling") return false;
  const failureClass = Reflect.get(value, "failureClass");
  return Number.isFinite(Reflect.get(value, "until")) && FAILURE_CLASSES.some((cls) => cls === failureClass);
}

export const MAX_FAILURES_FOR_COOLDOWN = 5;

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
  readonly #keys = new Map<string, LedgerKey>();
  readonly #inFlight = new Map<string, number>();
  readonly #providerInFlight = new Map<string, number>();
  readonly #minuteStarts = new Map<string, number[]>();
  readonly #reserves = new Map<string, Map<string, number>>();

  #key(key: LedgerKey): string {
    const id = ledgerKeyOf(key);
    this.#keys.set(id, key);
    return id;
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

  begin(key: LedgerKey, now = Date.now()): void {
    const id = this.#key(key);
    this.#inFlight.set(id, (this.#inFlight.get(id) ?? 0) + 1);
    const pid = this.#providerKey(key);
    this.#providerInFlight.set(pid, (this.#providerInFlight.get(pid) ?? 0) + 1);
    const starts = (this.#minuteStarts.get(id) ?? []).filter((at) => now - at < RPM_WINDOW_MS);
    starts.push(now);
    this.#minuteStarts.set(id, starts);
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

  settle(key: LedgerKey, kind: SettleKind, retryAfterMs: number | null = null): void {
    this.end(key);
    this.recordVerdict(key, kind, retryAfterMs);
  }

  recordVerdict(key: LedgerKey, kind: SettleKind, retryAfterMs: number | null = null): void {
    const entry = this.#peek(key);
    entry.lastKind = kind;
    entry.lastAt = Date.now();
    entry.cooldown = transitionCooldown(entry.cooldown, { verdict: kind, at: Date.now(), retryAfterMs });
    this.#ledger.set(this.#key(key), entry);
  }

  cooldownState(key: LedgerKey): CooldownState {
    return this.#peek(key).cooldown;
  }

  knownKeys(): LedgerKey[] {
    return [...this.#keys.values()];
  }

  restoreCooldown(key: LedgerKey, cooldown: CooldownState): void {
    const id = this.#key(key);
    if (this.#ledger.has(id)) return;
    this.#ledger.set(id, { ...emptyEntry(), cooldown });
  }

  reserveCost(key: LedgerKey, estimatedCostUsd: number): void {
    if (!(estimatedCostUsd > 0)) return;
    const inner = this.#reserves.get(key.credential) ?? new Map<string, number>();
    const leg = `${key.provider}|${key.model}`;
    inner.set(leg, (inner.get(leg) ?? 0) + estimatedCostUsd);
    this.#reserves.set(key.credential, inner);
  }

  releaseCost(key: LedgerKey, estimatedCostUsd: number): void {
    if (!(estimatedCostUsd > 0)) return;
    const inner = this.#reserves.get(key.credential);
    if (!inner) return;
    const leg = `${key.provider}|${key.model}`;
    const next = Math.max(0, (inner.get(leg) ?? 0) - estimatedCostUsd);
    if (next < RESERVE_EPSILON_USD) inner.delete(leg);
    else inner.set(leg, next);
    if (inner.size === 0) this.#reserves.delete(key.credential);
  }

  reserveOf(key: LedgerKey): number {
    return this.#reserves.get(key.credential)?.get(`${key.provider}|${key.model}`) ?? 0;
  }

  reserveReport(credential: string): Record<string, number> {
    const inner = this.#reserves.get(credential);
    return inner ? Object.fromEntries(inner) : {};
  }

  hasRoom(candidate: LedgerCandidate, key: LedgerKey, now = Date.now()): boolean {
    if (this.inCooldown(key, now)) return false;
    if (this.inFlight(key) >= candidate.maxConcurrency) return false;
    if (candidate.providerMaxConcurrency != null && this.inFlightProvider(key) >= candidate.providerMaxConcurrency) {
      return false;
    }
    const rpmLimit = candidate.rpmLimit ?? null;
    if (rpmLimit !== null) {
      const starts = (this.#minuteStarts.get(this.#key(key)) ?? []).filter((at) => now - at < RPM_WINDOW_MS);
      if (starts.length >= rpmLimit) return false;
    }
    const inner = this.#reserves.get(key.credential);
    if (candidate.keyHeadroomUsd != null) {
      const keyReserve = inner ? [...inner.values()].reduce((sum, value) => sum + value, 0) : 0;
      if (keyReserve >= candidate.keyHeadroomUsd) return false;
    }
    if (candidate.legHeadroomUsd != null) {
      const legReserve = inner?.get(`${key.provider}|${key.model}`) ?? 0;
      if (legReserve >= candidate.legHeadroomUsd) return false;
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
