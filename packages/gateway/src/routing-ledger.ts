import { DurableObject } from "cloudflare:workers";
import type { LlmEnv } from "./env";
import {
  GatewayLedger,
  LEDGER_LEASE_TTL_MS,
  ledgerKeyOf,
  type LedgerCandidate,
  type LedgerReservation,
  type SettleKind,
  isCooldownState,
} from "./gateway/ledger";
import type { FailureClass } from "./gateway/failure-class";
import type { LedgerKey } from "./gateway/gateway-schema";

/**
 * Lease lifecycle: `active` holds an in-flight slot until its holder discharges it — release
 * (no verdict; the run never reached the provider) or settle (frees the slot and records the
 * verdict) — or the TTL alarm sweeps it. A discharge deletes the entry at once: DO calls are
 * serialized, so a second settle finding nothing is exactly the first-verdict-wins guarantee,
 * and normally-completed leases never linger in the map. Only a sweep leaves a tombstone, the
 * sole terminal state that survives: a late `settle` after the sweep still attributes its
 * verdict to cooldown (#590). Tombstones are consumed by the first late verdict, purged by
 * age, and hard-capped so sustained sweep traffic cannot bloat DO state.
 */
type ActiveLease = { kind: "active"; key: LedgerKey; expiresAt: number };
type SweptTombstone = { kind: "swept"; key: LedgerKey; endedAt: number };
type LeaseState = ActiveLease | SweptTombstone;

/** How long a swept lease stays attributable, and how many tombstones may exist at once. */
export const LEDGER_TOMBSTONE_TTL_MS = LEDGER_LEASE_TTL_MS;
export const LEDGER_TOMBSTONE_CAP = 64;

/** Storage prefix for the persisted cooldown snapshots (#473). */
const COOLDOWN_STORAGE_PREFIX = "cooldown:";
/** Persisted rests older than this are pruned at hydrate; the longest rest is 30 min. */
const COOLDOWN_PERSIST_TTL_MS = 24 * 60 * 60 * 1000;

/** Boundary guard for hydrated storage: only well-formed keys are restored. */
function isLedgerKey(value: unknown): value is LedgerKey {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof Reflect.get(value, "provider") === "string" &&
    typeof Reflect.get(value, "model") === "string" &&
    typeof Reflect.get(value, "credential") === "string"
  );
}

/**
 * Alarm lifecycle: `armed` while a storage alarm is scheduled (at the earliest active expiry),
 * `disarmed` otherwise — the tagged union keeps the armed ⇔ setAlarm invariant explicit instead
 * of inferring it from `#alarmAt === null`.
 */
type AlarmState = { kind: "disarmed" } | { kind: "armed"; at: number };

/**
 * One instance per credential (`teacher:<id>`, `platform`): in-flight counters and cooldowns are
 * only meaningful inside a single shard, and the shard key is what makes them globally exact.
 * Accounting lives in memory; persistence is a write-through cooldown snapshot per settle
 * (#473) so a restarted instance hydrates its rests instead of losing them. A lost snapshot is
 * a looser limit, never a stuck one.
 */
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
    this.#ledger.record(candidate.key);
    this.#ledger.begin(candidate.key);
    this.#leases.set(lease, { kind: "active", key: candidate.key, expiresAt: Date.now() + ttlMs });
    await this.#schedule();
    return { index, lease };
  }

  async admit(candidates: LedgerCandidate[]): Promise<boolean[]> {
    await this.#hydrate();
    this.#sweep(Date.now());
    return candidates.map((candidate) => this.#ledger.hasRoom(candidate, candidate.key));
  }

  /** Read-only: unlike reserve/admit it never sweeps, so an expired slot is visible until the alarm. */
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

  async release(lease: string): Promise<void> {
    await this.#hydrate();
    const entry = this.#leases.get(lease);
    if (entry === undefined || entry.kind !== "active") return;
    this.#leases.delete(lease);
    this.#ledger.end(entry.key);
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
    await this.#persistCooldown(entry.key);
    await this.#schedule();
  }

  async alarm(): Promise<void> {
    await this.#hydrate();
    this.#sweep(Date.now());
    // The fired alarm consumed itself: re-arm from the surviving active leases.
    this.#alarm = { kind: "disarmed" };
    await this.#schedule();
  }

  #sweep(now: number): void {
    for (const [lease, entry] of this.#leases) {
      if (entry.kind === "active") {
        if (entry.expiresAt <= now) {
          this.#tombstone(lease, entry.key, now);
          this.#ledger.end(entry.key);
        }
        continue;
      }
      if (now - entry.endedAt > LEDGER_TOMBSTONE_TTL_MS) this.#leases.delete(lease);
    }
  }

  /** Sweep a dead lease into a bounded tombstone: the late-verdict attribution window (#590). */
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

  /** Rest expiry is read-time (inCooldownState): a cooled member re-enters without any alarm. */
  async #hydrate(): Promise<void> {
    if (this.#hydration === null) {
      this.#hydration = this.#restore().catch((error: unknown) => {
        this.#hydration = null;
        throw error;
      });
    }
    await this.#hydration;
  }

  /** Restored entries only fill keys this instance has not touched; pruned by rest age. */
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

  /** Healthy entries persist as absence: an ok settle deletes the snapshot instead of growing it. */
  async #persistCooldown(key: LedgerKey): Promise<void> {
    const storageKey = COOLDOWN_STORAGE_PREFIX + ledgerKeyOf(key);
    const state = this.#ledger.cooldownState(key);
    if (state.kind === "healthy" && state.failures === 0) {
      await this.ctx.storage.delete(storageKey);
      return;
    }
    await this.ctx.storage.put(storageKey, { key, cooldown: state });
  }

  /**
   * Sole home of the armed ⇔ setAlarm invariant: schedule at the earliest active expiry, keep the
   * current alarm while it is not later than that, and delete it once no active lease survives.
   * A discharge can only ever find `armed.at <= earliest` (the armed time was a minimum that
   * included the discharged lease), so it here reduces to a pure disarm-on-idle. The fired alarm
   * marks itself disarmed before scheduling — a consumed alarm must re-arm even when the
   * surviving earliest expiry equals the fired time.
   */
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
