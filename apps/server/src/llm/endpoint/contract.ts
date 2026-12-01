import type { Ai, DurableObjectId } from "@cloudflare/workers-types";
import type { Api, FauxProviderHandle, Model, Usage } from "@earendil-works/pi-ai";
import type { Models } from "@earendil-works/pi-ai/models";

export type LlmTrafficClass = "interactive" | "judgment" | "batch";
export type LlmRouteStrategy = "order" | "cheap" | "fast";
export type LlmVerdict = "ok" | "error";

export interface LlmGroupMember {
  provider: string;
  model: string;
  credential: string;
}

export interface LlmKeyedMember extends LlmGroupMember {
  maxConcurrency: number;
  providerMaxConcurrency: number | null;
  priority: number;
}

export interface LlmGroup {
  id: string;
  strategy: LlmRouteStrategy;
  members: readonly LlmGroupMember[];
  model: Model<Api>;
}

export interface LlmOneShotModels {
  voice: { stt: string; tts: string };
  classifiers: { emotion: string; violation: string };
}

export interface LlmUsageSample {
  provider: string;
  model: string;
  usage: Usage;
}

export interface LlmOneShot {
  run(model: string, inputs: Record<string, unknown>): Promise<unknown>;
  readonly models: LlmOneShotModels;
}

export interface LlmEndpoint {
  readonly models: Models;
  readonly default: Model<Api>;
  readonly faux: FauxProviderHandle | null;
  readonly oneShot: LlmOneShot;
  groupOf(teacherId: string | null, trafficClass: LlmTrafficClass): Promise<LlmGroup | undefined>;
  capacityOf(teacherId: string | null, trafficClass: LlmTrafficClass): Promise<number>;
}

export type LlmEndpointFactory = (ports: LlmEndpointPorts) => LlmEndpoint;

export interface LlmLedgerCandidate {
  key: LlmGroupMember;
  maxConcurrency: number;
  providerMaxConcurrency: number | null;
}

export interface LlmLedgerShard {
  reserve(candidates: LlmLedgerCandidate[], leaseTtlMs: number): Promise<{ index: number; lease: string } | null>;
  admit(candidates: LlmLedgerCandidate[]): Promise<boolean[]>;
  release(lease: string): Promise<void>;
  settle(lease: string, verdict: LlmVerdict): Promise<void>;
}

export interface LlmLedgerNamespace {
  idFromName(shard: string): DurableObjectId;
  get(id: DurableObjectId): LlmLedgerShard;
}

export interface LlmEndpointPorts {
  mode: "mock" | "live";
  ai: Ai | null;
  dgxBaseUrl: string | undefined;
  fauxTokensPerSecond: number | undefined;
  ledger: LlmLedgerNamespace | null;
  keyedMembersOf: (teacherId: string | null) => Promise<LlmKeyedMember[]>;
  keyOf: (member: LlmGroupMember) => Promise<string | null>;
  recordKeyedUsage: (decided: { provider: string; credential: string } | null, sample: LlmUsageSample) => Promise<void>;
  envSecretOf: (name: string) => string | undefined;
}
