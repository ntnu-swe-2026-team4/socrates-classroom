import type { Ai } from "@cloudflare/workers-types";
import type { LedgerHealth, LedgerHealthEntry } from "@socrates/contract";
import type { LlmEnv } from "../env";
import type { LlmLedgerCandidate, LlmLedgerNamespace, LlmLedgerShard } from "../endpoint/contract";
import { providerModelOf, type ProviderSchema, type AvailabilityEntry, type LedgerKey } from "./gateway-schema";
import { gatewayConfig } from "./config.gen";
import type { z } from "zod";
import { LEDGER_LEASE_TTL_MS, type SettleKind } from "./ledger";

export type TrafficClass = "interactive" | "judgment" | "batch";

export interface ResolvedMember {
  provider: string;
  model: string;
}

interface RoutedMember {
  entry: AvailabilityEntry;
  model: string;
  key: LedgerKey;
}

export type RouteDecision = RoutedMember & ({ kind: "leased"; lease: string } | { kind: "routed-untracked" });

export const LEDGER_SETTLE_DEADLINE_MS = 5_000;

export const TEACHER_CREDENTIAL_PREFIX = "teacher:";
export const ADMIN_CREDENTIAL_PREFIX = "admin:";

export function isTeacherCredential(credential: string): boolean {
  return credential.startsWith(TEACHER_CREDENTIAL_PREFIX);
}

interface Candidate {
  entry: AvailabilityEntry;
  model: string;
  key: LedgerKey;
}

export function isAdminCredential(credential: string): boolean {
  return credential.startsWith(ADMIN_CREDENTIAL_PREFIX);
}

export function isKeyedCredential(credential: string): boolean {
  return isTeacherCredential(credential) || isAdminCredential(credential);
}

export interface RouterDeps {
  ai: Ai | null;
  ledger: LlmLedgerNamespace | null;
  secretOf: (name: string) => string | undefined;
  settleDeadlineMs?: number;
}

function classifierAvailability(): AvailabilityEntry[] {
  const route = gatewayConfig.judgment;
  if (!route) return [];
  return [...new Set(Object.values(gatewayConfig.classifiers))].map((model, index) => ({
    provider: route.provider,
    model,
    credential: "platform",
    maxConcurrency: route.maxConcurrency,
    priority: index,
  }));
}

const sharedByLlmEnv = new WeakMap<LlmEnv, Router>();

export function getRouter(env: LlmEnv): Router {
  let router = sharedByLlmEnv.get(env);
  if (!router) {
    router = new Router({
      ai: env.AI ?? null,
      ledger: env.RoutingLedger ?? null,
      secretOf: (name) => {
        const value = Reflect.get(env, name);
        return typeof value === "string" ? value : undefined;
      },
    });
    sharedByLlmEnv.set(env, router);
  }
  return router;
}

type CallOutcome<T> = { kind: "ok"; value: T } | { kind: "failed" };

type LedgerOp = "reserve" | "admit" | "release" | "settle" | "status";

type CallFlavor = "deadline" | "rpc";

function consequenceOf(what: LedgerOp, flavor: CallFlavor): string {
  if (what === "status") return "health read marked degraded";
  return flavor === "deadline" ? "outcome unknown" : "routing without accounting";
}

const deadlineError = (what: string): Error => {
  const error = new Error(`${what} deadline exceeded`);
  error.name = "LedgerDeadlineError";
  return error;
};

export class Router {
  readonly #deps: RouterDeps;
  readonly #deadlineMs: number;
  readonly #warned = new Set<string>();

  constructor(deps: RouterDeps) {
    this.#deps = deps;
    this.#deadlineMs = deps.settleDeadlineMs ?? LEDGER_SETTLE_DEADLINE_MS;
  }

  async chain(
    trafficClass: TrafficClass,
    canServe?: (entry: ResolvedMember) => boolean,
    keyedMembers?: readonly AvailabilityEntry[],
  ): Promise<AvailabilityEntry[]> {
    const candidates = this.#candidates(trafficClass, canServe, keyedMembers);
    const { admitted } = await this.#admit(candidates);
    return candidates.filter((_, index) => admitted[index]).map((candidate) => candidate.entry);
  }

  async pick(
    trafficClass: TrafficClass,
    canServe?: (entry: ResolvedMember) => boolean,
    keyedMembers?: readonly AvailabilityEntry[],
  ): Promise<RouteDecision | null> {
    for (const group of shardGroups(this.#candidates(trafficClass, canServe, keyedMembers))) {
      const head = group[0];
      if (!head) continue;
      const outcome = await this.#call(head.key.credential, "reserve", (stub) =>
        stub.reserve(group.map(ledgerCandidate), LEDGER_LEASE_TTL_MS),
      );
      if (outcome.kind === "failed") return { ...head, kind: "routed-untracked" };
      if (outcome.value === null) continue;
      const candidate = group[outcome.value.index];
      if (!candidate) {
        await this.release({ ...head, kind: "leased", lease: outcome.value.lease });
        return null;
      }
      return { ...candidate, kind: "leased", lease: outcome.value.lease };
    }
    return null;
  }

  async budget(
    trafficClass: TrafficClass,
    keyedMembers?: readonly AvailabilityEntry[],
    canServe?: (entry: ResolvedMember) => boolean,
  ): Promise<number> {
    const candidates = this.#candidates(trafficClass, canServe, keyedMembers);
    const { admitted, degraded } = await this.#admit(candidates);
    if (degraded) return 0;
    const sums = new Map<string, number>();
    const caps = new Map<string, number>();
    for (const [index, candidate] of candidates.entries()) {
      if (!admitted[index]) continue;
      const entry = candidate.entry;
      const id = `${entry.provider}|${entry.credential}`;
      sums.set(id, (sums.get(id) ?? 0) + entry.maxConcurrency);
      caps.set(id, entry.providerMaxConcurrency ?? caps.get(id) ?? Number.POSITIVE_INFINITY);
    }
    let total = 0;
    for (const [id, sum] of sums) total += Math.min(sum, caps.get(id) ?? Number.POSITIVE_INFINITY);
    return total;
  }

  async release(decision: RouteDecision): Promise<void> {
    if (decision.kind !== "leased") return;
    await this.#call(decision.key.credential, "release", (stub) => stub.release(decision.lease));
  }

  async settle(decision: RouteDecision, kind: SettleKind, retryAfterMs: number | null = null): Promise<boolean> {
    if (decision.kind === "routed-untracked") return true;
    const outcome = await this.#call(decision.key.credential, "settle", (stub) =>
      stub.settle(decision.lease, kind, retryAfterMs),
    );
    return outcome.kind === "ok";
  }

  async withRoute<T>(decision: RouteDecision, operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (error instanceof Error && error.name === "ConversationBusy") await this.release(decision);
      else await this.settle(decision, "general");
      throw error;
    }
  }

  async ledgerHealth(credentials: readonly string[]): Promise<LedgerHealth> {
    const namespace = this.#deps.ledger;
    if (!namespace) return { degraded: true, credentials: [] };
    const outcomes = await Promise.all(
      credentials.map((credential) => this.#call(credential, "status", (stub) => stub.snapshot())),
    );
    const entries: LedgerHealthEntry[] = [];
    let degraded = false;
    for (const outcome of outcomes) {
      if (outcome.kind === "failed") {
        degraded = true;
        continue;
      }
      entries.push(...outcome.value);
    }
    return { degraded, credentials: entries };
  }

  async #call<T>(
    shard: string,
    what: LedgerOp,
    operation: (stub: LlmLedgerShard) => Promise<T>,
  ): Promise<CallOutcome<T>> {
    const namespace = this.#deps.ledger;
    if (!namespace) return { kind: "failed" };
    let cancelDeadline = (): void => {};
    try {
      const value = await Promise.race([
        operation(namespace.getByName(shard)),
        new Promise<never>((_, reject) => {
          const timer = setTimeout(() => reject(deadlineError(what)), this.#deadlineMs);
          cancelDeadline = () => clearTimeout(timer);
        }),
      ]);
      return { kind: "ok", value };
    } catch (error) {
      this.#warnOnce(shard, what, error);
      return { kind: "failed" };
    } finally {
      cancelDeadline();
    }
  }

  async #admit(candidates: Candidate[]): Promise<{ admitted: boolean[]; degraded: boolean }> {
    const admitted = candidates.map(() => true);
    let degraded = false;
    let offset = 0;
    for (const group of shardGroups(candidates)) {
      const head = group[0];
      if (!head) continue;
      const outcome = await this.#call(head.key.credential, "admit", (stub) => stub.admit(group.map(ledgerCandidate)));
      if (outcome.kind === "failed") {
        degraded = true;
      } else {
        outcome.value.forEach((value, index) => {
          admitted[offset + index] = value;
        });
      }
      offset += group.length;
    }
    return { admitted, degraded };
  }

  #candidates(
    trafficClass: TrafficClass,
    canServe?: (entry: ResolvedMember) => boolean,
    keyedMembers?: readonly AvailabilityEntry[],
  ): Candidate[] {
    return [...(keyedMembers ?? []), ...platformChainOf(trafficClass)]
      .map((entry) => {
        const def = gatewayConfig.providers[entry.provider];
        const model = def === undefined ? (entry.model ?? "") : (entry.model ?? providerModelOf(def));
        return { entry, def, model };
      })
      .filter((candidate) => {
        if (canServe && !canServe({ provider: candidate.entry.provider, model: candidate.model })) return false;
        if (isKeyedCredential(candidate.entry.credential)) return true;
        if (candidate.def === undefined) return false;
        if (candidate.def.kind === "binding" && !this.#deps.ai) return false;
        if (candidate.def.kind === "openai-completions") {
          if (!candidate.model) return false;
          if (candidate.def.baseUrlEnv && !this.#deps.secretOf(candidate.def.baseUrlEnv)) return false;
        }
        return true;
      })
      .map((candidate) => ({
        entry: candidate.entry,
        model: candidate.model,
        key: this.#keyOf(candidate.entry, candidate.def),
      }));
  }

  #keyOf(entry: AvailabilityEntry, def: z.infer<typeof ProviderSchema> | undefined): LedgerKey {
    return {
      provider: entry.provider,
      model: entry.model ?? (def === undefined ? "" : providerModelOf(def)),
      credential: entry.credential,
    };
  }

  #warnOnce(shard: string, what: LedgerOp, error: unknown): void {
    const flavor: CallFlavor = error instanceof Error && error.name === "LedgerDeadlineError" ? "deadline" : "rpc";
    const warned = `${shard}:${what}:${flavor}`;
    if (this.#warned.has(warned)) return;
    this.#warned.add(warned);
    const consequence = consequenceOf(what, flavor);
    if (flavor === "deadline") {
      console.warn(`[gateway] ledger ${shard} ${what} blew its ${this.#deadlineMs}ms deadline — ${consequence}`);
      return;
    }
    console.warn(
      `[gateway] ledger ${shard} unavailable — ${consequence}`,
      error instanceof Error ? error.message : typeof error,
    );
  }
}

const ledgerCandidate = (candidate: Candidate): LlmLedgerCandidate => ({
  key: candidate.key,
  maxConcurrency: candidate.entry.maxConcurrency,
  providerMaxConcurrency: candidate.entry.providerMaxConcurrency ?? null,
  rpmLimit: candidate.entry.rpmLimit ?? null,
  estimatedCostUsd: candidate.entry.estimatedCostUsd ?? 0,
  ...(candidate.entry.keyHeadroomUsd === undefined ? {} : { keyHeadroomUsd: candidate.entry.keyHeadroomUsd }),
  ...(candidate.entry.legHeadroomUsd === undefined ? {} : { legHeadroomUsd: candidate.entry.legHeadroomUsd }),
});

function platformChainOf(trafficClass: TrafficClass): AvailabilityEntry[] {
  const target = gatewayConfig.trafficClasses[trafficClass]?.availability ?? "defaults";
  const availability =
    target === "defaults"
      ? gatewayConfig.defaults.availability
      : target === "classifiers"
        ? classifierAvailability()
        : Array.isArray(target)
          ? target
          : gatewayConfig.chains[target]?.availability;
  if (!availability) return [];
  return [...availability].sort((a, b) => a.priority - b.priority);
}

function shardGroups(candidates: Candidate[]): Candidate[][] {
  const groups: Candidate[][] = [];
  for (const candidate of candidates) {
    const last = groups.at(-1);
    if (last?.[0]?.key.credential === candidate.key.credential) last.push(candidate);
    else groups.push([candidate]);
  }
  return groups;
}
