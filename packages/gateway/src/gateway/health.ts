import { SystemHealthSchema, type LiveHealthScope, type SystemHealth } from "@socrates/contract";
import type { LlmLedgerCooldown, LlmLedgerNamespace } from "../endpoint/contract";
import { readShardHealth, type ShardHealthSource } from "./deadline";
import { inCooldownState, type CooldownState } from "./ledger";
import { ADMIN_CREDENTIAL_PREFIX, TEACHER_CREDENTIAL_PREFIX } from "./router";

export type { SystemHealth };
export type CooldownSnapshot = LlmLedgerCooldown;

export const LEDGER_HEALTH_DEADLINE_MS = 2_000;

export interface HealthShard {
  readonly scope: LiveHealthScope;
  readonly stub: ShardHealthSource;
}

export function scopeOfCredential(credential: string, teacherId: string | null): LiveHealthScope | null {
  if (credential === "platform" || credential.startsWith(ADMIN_CREDENTIAL_PREFIX)) return "platform";
  if (teacherId !== null && credential === `${TEACHER_CREDENTIAL_PREFIX}${teacherId}`) return "teacher";
  return null;
}

export function coolingSnapshotsOf(
  entries: readonly { provider: string; credential: string; cooldown: CooldownState }[],
  teacherId: string | null,
  now: number,
): CooldownSnapshot[] {
  const snapshots: CooldownSnapshot[] = [];
  for (const entry of entries) {
    if (scopeOfCredential(entry.credential, teacherId) === null) continue;
    if (entry.cooldown.kind !== "cooling" || !inCooldownState(entry.cooldown, now)) continue;
    snapshots.push({
      provider: entry.provider,
      failureClass: entry.cooldown.failureClass,
      until: entry.cooldown.until,
    });
  }
  return snapshots;
}

export function degradedHealthOf(
  scope: LiveHealthScope,
  cooldowns: readonly CooldownSnapshot[],
  now: number,
): SystemHealth {
  const active = cooldowns.filter((cooldown) => cooldown.until > now);
  if (active.length === 0) return { kind: "healthy" };
  const providers = [...new Set(active.map((cooldown) => cooldown.provider))].sort((a, b) => a.localeCompare(b));
  const retryableAt = Math.min(...active.map((cooldown) => cooldown.until));
  return SystemHealthSchema.parse({
    kind: "degraded",
    scope,
    providers,
    retryableAt: new Date(retryableAt).toISOString(),
  });
}

export function systemHealthOfShards(
  shards: readonly { scope: LiveHealthScope; cooldowns: readonly CooldownSnapshot[] }[],
  now: number,
): SystemHealth {
  for (const scope of ["platform", "teacher"] as const) {
    const shard = shards.find((candidate) => candidate.scope === scope);
    if (!shard) continue;
    const degraded = degradedHealthOf(scope, shard.cooldowns, now);
    if (degraded.kind === "degraded") return degraded;
  }
  return { kind: "healthy" };
}

export async function systemHealthOf(
  namespace: LlmLedgerNamespace | null,
  teacherId: string | null,
  now = Date.now(),
  deadlineMs = LEDGER_HEALTH_DEADLINE_MS,
): Promise<SystemHealth> {
  if (!namespace) return { kind: "healthy" };
  const shards: HealthShard[] = [];
  const collect = (scope: LiveHealthScope, name: string): void => {
    try {
      shards.push({ scope, stub: namespace.getByName(name) });
    } catch {
      return;
    }
  };
  collect("platform", "platform");
  if (teacherId !== null) collect("teacher", `${TEACHER_CREDENTIAL_PREFIX}${teacherId}`);
  const settled = await Promise.all(
    shards.map(async (shard) => ({
      scope: shard.scope,
      cooldowns: await readShardHealth(shard.stub, teacherId, deadlineMs),
    })),
  );
  return systemHealthOfShards(settled, now);
}
