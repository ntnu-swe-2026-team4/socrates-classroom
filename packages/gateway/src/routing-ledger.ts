import { DurableObject } from "cloudflare:workers";
import type { LlmEnv } from "./env";
import {
  GatewayLedger,
  LEDGER_LEASE_TTL_MS,
  type LedgerCandidate,
  type LedgerReservation,
  type SettleKind,
} from "./gateway/ledger";
import type { LedgerKey } from "./gateway/gateway-schema";

/**
 * Lease lifecycle, one tagged state per outcome: only `active` holds a slot; `released` and
 * `settled` ended by their holder; `swept` was reclaimed by the TTL alarm. Terminal entries keep
 * their key (so a late verdict stays attributable) and an `endedAt` horizon (so the map purges
 * itself one TTL later) — a run failing after a 600s sweep still feeds the cooldown counter (#590).
 */
type ActiveLease = { kind: "active"; key: LedgerKey; expiresAt: number };
type TerminalLease = { kind: "released" | "settled" | "swept"; key: LedgerKey; endedAt: number };
type LeaseState = ActiveLease | TerminalLease;

/**
 * Alarm lifecycle: `armed` while a storage alarm is scheduled (at the earliest active expiry),
 * `disarmed` otherwise — the tagged union keeps the armed ⇔ setAlarm invariant explicit instead
 * of inferring it from `#alarmAt === null`.
 */
type AlarmState = { kind: "disarmed" } | { kind: "armed"; at: number };

/**
 * One instance per credential (`teacher:<id>`, `platform`): in-flight counters and cooldowns are
 * only meaningful inside a single shard, and the shard key is what makes them globally exact.
 * Accounting lives in memory; a lost instance is a looser limit, never a stuck one.
 */
export class RoutingLedger extends DurableObject<LlmEnv> {
  readonly #ledger = new GatewayLedger();
  readonly #leases = new Map<string, LeaseState>();
  #alarm: AlarmState = { kind: "disarmed" };

  async reserve(candidates: LedgerCandidate[], ttlMs = LEDGER_LEASE_TTL_MS): Promise<LedgerReservation | null> {
    this.#sweep(Date.now());
    const index = candidates.findIndex((candidate) => this.#ledger.hasRoom(candidate, candidate.key));
    const candidate = index < 0 ? undefined : candidates[index];
    if (!candidate) return null;
    const lease = crypto.randomUUID();
    this.#ledger.record(candidate.key);
    this.#ledger.begin(candidate.key);
    this.#leases.set(lease, { kind: "active", key: candidate.key, expiresAt: Date.now() + ttlMs });
    await this.#arm();
    return { index, lease };
  }

  async admit(candidates: LedgerCandidate[]): Promise<boolean[]> {
    this.#sweep(Date.now());
    return candidates.map((candidate) => this.#ledger.hasRoom(candidate, candidate.key));
  }

  /** Read-only: unlike reserve/admit it never sweeps, so an expired slot is visible until the alarm. */
  async status(
    key: LedgerKey,
  ): Promise<{ inFlight: number; inFlightProvider: number; cooldown: boolean; leases: number }> {
    return {
      inFlight: this.#ledger.inFlight(key),
      inFlightProvider: this.#ledger.inFlightProvider(key),
      cooldown: this.#ledger.inCooldown(key),
      leases: [...this.#leases.values()].filter((lease) => lease.kind === "active").length,
    };
  }

  async release(lease: string): Promise<void> {
    const entry = this.#leases.get(lease);
    if (entry === undefined || entry.kind !== "active") return;
    this.#leases.set(lease, { kind: "released", key: entry.key, endedAt: Date.now() });
    this.#ledger.end(entry.key);
    await this.#disarmWhenIdle();
  }

  async settle(lease: string, kind: SettleKind): Promise<void> {
    const entry = this.#leases.get(lease);
    if (entry === undefined || entry.kind === "settled") return;
    if (entry.kind === "active") {
      this.#leases.set(lease, { kind: "settled", key: entry.key, endedAt: Date.now() });
      this.#ledger.settle(entry.key, kind);
      await this.#disarmWhenIdle();
      return;
    }
    this.#ledger.recordVerdict(entry.key, kind);
  }

  async alarm(): Promise<void> {
    this.#sweep(Date.now());
    await this.#rearm();
  }

  #sweep(now: number): void {
    for (const [lease, entry] of [...this.#leases]) {
      if (entry.kind === "active") {
        if (entry.expiresAt <= now) {
          this.#leases.set(lease, { kind: "swept", key: entry.key, endedAt: now });
          this.#ledger.end(entry.key);
        }
        continue;
      }
      if (now - entry.endedAt > LEDGER_LEASE_TTL_MS) this.#leases.delete(lease);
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

  async #arm(): Promise<void> {
    const earliest = this.#earliestExpiry();
    if (earliest === null) {
      await this.#disarmWhenIdle();
      return;
    }
    if (this.#alarm.kind === "armed" && this.#alarm.at <= earliest) return;
    this.#alarm = { kind: "armed", at: earliest };
    await this.ctx.storage.setAlarm(earliest);
  }

  /** The alarm fired and consumed itself: sweep, then re-arm on the surviving active leases. */
  async #rearm(): Promise<void> {
    const earliest = this.#earliestExpiry();
    if (earliest === null) {
      this.#alarm = { kind: "disarmed" };
      await this.ctx.storage.deleteAlarm();
      return;
    }
    this.#alarm = { kind: "armed", at: earliest };
    await this.ctx.storage.setAlarm(earliest);
  }

  async #disarmWhenIdle(): Promise<void> {
    if (this.#earliestExpiry() !== null || this.#alarm.kind !== "armed") return;
    this.#alarm = { kind: "disarmed" };
    await this.ctx.storage.deleteAlarm();
  }
}
