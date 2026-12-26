import type { LedgerHealthEntry } from "@socrates/contract";
import { DurableObject } from "cloudflare:workers";
import type { LlmEnv } from "./env";
import {
  GatewayLedger,
  LEDGER_LEASE_TTL_MS,
  ledgerKeyOf,
  type CooldownState,
  type LedgerCandidate,
  type LedgerReservation,
  type SettleKind,
  isCooldownState,
} from "./gateway/ledger";
import type { FailureClass } from "./gateway/failure-class";
import type { LlmLedgerCooldown } from "./endpoint/contract";
import { coolingSnapshotsOf } from "./gateway/health";
import type { LedgerKey } from "./gateway/gateway-schema";

type ActiveLease = { kind: "active"; key: LedgerKey; expiresAt: number; reserved: number };
type SweptTombstone = { kind: "swept"; key: LedgerKey; endedAt: number };
type LeaseState = ActiveLease | SweptTombstone;

export const LEDGER_TOMBSTONE_TTL_MS = LEDGER_LEASE_TTL_MS;
export const LEDGER_TOMBSTONE_CAP = 64;

const COOLDOWN_STORAGE_PREFIX = "cooldown:";
const COOLDOWN_PERSIST_TTL_MS = 24 * 60 * 60 * 1000;

function isLedgerKey(value: unknown): value is LedgerKey {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof Reflect.get(value, "provider") === "string" &&
    typeof Reflect.get(value, "model") === "string" &&
    typeof Reflect.get(value, "credential") === "string"
  );
}

type AlarmState = { kind: "disarmed" } | { kind: "armed"; at: number };

export class RoutingLedger extends DurableObject<LlmEnv> {
  readonly #ledger = new GatewayLedger();
  readonly #leases = new Map<string, LeaseState>();
  #alarm: AlarmState = { kind: "disarmed" };
  #hydration: Promise<void> | null = null;

  async reserve(candidates: LedgerCandidate[], ttlMs = LEDGER_LEASE_TTL_MS): Promise<LedgerReservation | null> {
    await this.#hydrate();
    this.#sweep(Date.now());
    const index = candidates.findIndex((candidate) => this.#ledger.hasRoom(candidate, candidate.key));
    const candidate = index < 0 ? undefined : candidates[index];
    if (!candidate) return null;
    const lease = crypto.randomUUID();
    const reserved = candidate.estimatedCostUsd ?? 0;
    this.#ledger.record(candidate.key);
    this.#ledger.begin(candidate.key);
    this.#ledger.reserveCost(candidate.key, reserved);
    this.#leases.set(lease, { kind: "active", key: candidate.key, expiresAt: Date.now() + ttlMs, reserved });
    await this.#schedule();
    return { index, lease };
  }

  async reservesOf(credential: string): Promise<Record<string, number>> {
    await this.#hydrate();
    this.#sweep(Date.now());
    return this.#ledger.reserveReport(credential);
  }

  async admit(candidates: LedgerCandidate[]): Promise<boolean[]> {
    await this.#hydrate();
    this.#sweep(Date.now());
    return candidates.map((candidate) => this.#ledger.hasRoom(candidate, candidate.key));
  }

  async status(key: LedgerKey): Promise<{
    inFlight: number;
    inFlightProvider: number;
    cooldown: boolean;
    failureClass: FailureClass | null;
    leases: number;
    tombstones: number;
  }> {
    await this.#hydrate();
    let leases = 0;
    let tombstones = 0;
    for (const entry of this.#leases.values()) {
      if (entry.kind === "active") leases += 1;
      else tombstones += 1;
    }
    return {
      inFlight: this.#ledger.inFlight(key),
      inFlightProvider: this.#ledger.inFlightProvider(key),
      cooldown: this.#ledger.inCooldown(key),
      failureClass: this.#ledger.status(key).failureClass,
      leases,
      tombstones,
    };
  }

  async snapshot(): Promise<LedgerHealthEntry[]> {
    await this.#hydrate();
    this.#sweep(Date.now());
    const leaseCounts = new Map<string, { leases: number; tombstones: number }>();
    for (const entry of this.#leases.values()) {
      const counts = leaseCounts.get(ledgerKeyOf(entry.key)) ?? { leases: 0, tombstones: 0 };
      if (entry.kind === "active") counts.leases += 1;
      else counts.tombstones += 1;
      leaseCounts.set(ledgerKeyOf(entry.key), counts);
    }
    const entries: LedgerHealthEntry[] = [];
    for (const key of this.#ledger.knownKeys()) {
      const counts = leaseCounts.get(ledgerKeyOf(key)) ?? { leases: 0, tombstones: 0 };
      const state = this.#ledger.status(key);
      entries.push({
        provider: key.provider,
        model: key.model,
        credential: key.credential,
        inFlight: this.#ledger.inFlight(key),
        inFlightProvider: this.#ledger.inFlightProvider(key),
        cooldown: state.cooldown,
        failureClass: state.failureClass,
        failures: state.failures,
        leases: counts.leases,
        tombstones: counts.tombstones,
      });
    }
    return entries;
  }

  async release(lease: string): Promise<void> {
    await this.#hydrate();
    const entry = this.#leases.get(lease);
    if (entry === undefined || entry.kind !== "active") return;
    this.#leases.delete(lease);
    this.#ledger.end(entry.key);
    this.#ledger.releaseCost(entry.key, entry.reserved);
    await this.#schedule();
  }

  async settle(lease: string, kind: SettleKind, retryAfterMs: number | null = null): Promise<void> {
    await this.#hydrate();
    const entry = this.#leases.get(lease);
    if (entry === undefined) return;
    if (entry.kind === "swept") {
      this.#leases.delete(lease);
      this.#ledger.recordVerdict(entry.key, kind, retryAfterMs);
      await this.#persistCooldown(entry.key);
      return;
    }
    this.#leases.delete(lease);
    this.#ledger.settle(entry.key, kind, retryAfterMs);
    this.#ledger.releaseCost(entry.key, entry.reserved);
    await this.#persistCooldown(entry.key);
    await this.#schedule();
  }

  async health(teacherId: string | null): Promise<LlmLedgerCooldown[]> {
    await this.#hydrate();
    const now = Date.now();
    const entries: Array<{ provider: string; credential: string; cooldown: CooldownState }> = [];
    for (const value of (await this.ctx.storage.list({ prefix: COOLDOWN_STORAGE_PREFIX })).values()) {
      if (typeof value !== "object" || value === null) continue;
      const key: unknown = Reflect.get(value, "key");
      const cooldown: unknown = Reflect.get(value, "cooldown");
      if (!isLedgerKey(key) || !isCooldownState(cooldown)) continue;
      entries.push({ provider: key.provider, credential: key.credential, cooldown });
    }
    return coolingSnapshotsOf(entries, teacherId, now);
  }

  async alarm(): Promise<void> {
    await this.#hydrate();
    this.#sweep(Date.now());
    this.#alarm = { kind: "disarmed" };
    await this.#schedule();
  }

  #sweep(now: number): void {
    for (const [lease, entry] of this.#leases) {
      if (entry.kind === "active") {
        if (entry.expiresAt <= now) {
          this.#tombstone(lease, entry.key, now);
          this.#ledger.end(entry.key);
          this.#ledger.releaseCost(entry.key, entry.reserved);
        }
        continue;
      }
      if (now - entry.endedAt > LEDGER_TOMBSTONE_TTL_MS) this.#leases.delete(lease);
    }
  }

  #tombstone(lease: string, key: LedgerKey, now: number): void {
    this.#leases.set(lease, { kind: "swept", key, endedAt: now });
    let count = 0;
    for (const [id, entry] of this.#leases) {
      if (entry.kind !== "swept") continue;
      count += 1;
      if (count > LEDGER_TOMBSTONE_CAP) this.#leases.delete(id);
    }
  }

  #earliestExpiry(): number | null {
    let earliest: number | null = null;
    for (const entry of this.#leases.values()) {
      if (entry.kind !== "active") continue;
      if (earliest === null || entry.expiresAt < earliest) earliest = entry.expiresAt;
    }
    return earliest;
  }

  async #hydrate(): Promise<void> {
    if (this.#hydration === null) {
      this.#hydration = this.#restore().catch((error: unknown) => {
        this.#hydration = null;
        throw error;
      });
    }
    await this.#hydration;
  }

  async #restore(): Promise<void> {
    const now = Date.now();
    for (const value of (await this.ctx.storage.list({ prefix: COOLDOWN_STORAGE_PREFIX })).values()) {
      if (typeof value !== "object" || value === null) continue;
      const key: unknown = Reflect.get(value, "key");
      const cooldown: unknown = Reflect.get(value, "cooldown");
      if (!isLedgerKey(key) || !isCooldownState(cooldown)) continue;
      if (cooldown.kind === "cooling" && cooldown.until <= now - COOLDOWN_PERSIST_TTL_MS) continue;
      this.#ledger.restoreCooldown(key, cooldown);
    }
  }

  async #persistCooldown(key: LedgerKey): Promise<void> {
    const storageKey = COOLDOWN_STORAGE_PREFIX + ledgerKeyOf(key);
    const state = this.#ledger.cooldownState(key);
    if (state.kind === "healthy" && state.failures === 0) {
      await this.ctx.storage.delete(storageKey);
      return;
    }
    await this.ctx.storage.put(storageKey, { key, cooldown: state });
  }

  async #schedule(): Promise<void> {
    const earliest = this.#earliestExpiry();
    if (earliest === null) {
      if (this.#alarm.kind !== "armed") return;
      this.#alarm = { kind: "disarmed" };
      await this.ctx.storage.deleteAlarm();
      return;
    }
    if (this.#alarm.kind === "armed" && this.#alarm.at <= earliest) return;
    this.#alarm = { kind: "armed", at: earliest };
    await this.ctx.storage.setAlarm(earliest);
  }
}
