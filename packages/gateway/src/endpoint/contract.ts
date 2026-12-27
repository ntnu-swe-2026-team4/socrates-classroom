import type { Ai } from "@cloudflare/workers-types";
import type {
  Api,
  AssistantMessageEvent,
  FauxProviderHandle,
  Model,
  SimpleStreamOptions,
  TranscriptContext,
  Usage,
} from "@earendil-works/pi-ai";
import type { LedgerHealthEntry } from "@socrates/contract";
import type { FailureClass } from "../gateway/failure-class";

export type { FailureClass };
import type { Models } from "@earendil-works/pi-ai/models";

export type LlmTrafficClass = "interactive" | "judgment" | "batch";
export type LlmVerdict = "ok" | FailureClass;

export interface LlmCredentialRef {
  readonly provider: string;
  readonly credential: string;
}

export interface LlmGroupMember extends LlmCredentialRef {
  readonly model: string;
}

export interface LlmKeyedMember extends LlmGroupMember {
  readonly maxConcurrency: number;
  readonly providerMaxConcurrency: number | null;
  readonly priority: number;
  readonly rpmLimit: number | null;
  readonly estimatedCostUsd: number;
  readonly keyHeadroomUsd?: number | null;
  readonly legHeadroomUsd?: number | null;
}

export interface LlmOneShotModels {
  readonly voice: { readonly stt: string; readonly tts: string };
  readonly classifiers: { readonly emotion: string; readonly violation: string };
}

export interface LlmUsageSample {
  readonly provider: string;
  readonly model: string;
  readonly usage: Omit<Usage, "cost"> & { cost?: Usage["cost"] };
}

export interface LlmOneShot {
  run(model: string, inputs: Record<string, unknown>): Promise<unknown>;
  readonly models: LlmOneShotModels;
}

export interface LlmGroupOptions {
  readonly platformOnly?: boolean;
}

export class ProviderStallError extends Error {
  constructor() {
    super("provider_stall");
    this.name = "ProviderStallError";
  }
}

export type LlmStreamSettlement = { readonly kind: "settled" } | { readonly kind: "provider_stall" };

export interface LlmStream {
  readonly events: AsyncIterable<AssistantMessageEvent>;
  readonly settled: Promise<LlmStreamSettlement>;
}

export interface LlmEndpoint {
  readonly models: Models;
  readonly default: Model<Api>;
  readonly faux: FauxProviderHandle | null;
  readonly oneShot: LlmOneShot | null;
  openStream(model: Model<Api>, context: TranscriptContext, options?: SimpleStreamOptions): LlmStream;
  groupOf(teacherId: string | null, trafficClass: LlmTrafficClass, options?: LlmGroupOptions): Model<Api>;
  capacityOf(teacherId: string | null, trafficClass: LlmTrafficClass): Promise<number>;
}

export interface LlmLedgerCandidate {
  readonly key: LlmGroupMember;
  readonly maxConcurrency: number;
  readonly providerMaxConcurrency: number | null;
  readonly rpmLimit: number | null;
  readonly estimatedCostUsd: number;
  readonly keyHeadroomUsd?: number | null;
  readonly legHeadroomUsd?: number | null;
}

export interface LlmLedgerCooldown {
  readonly provider: string;
  readonly failureClass: FailureClass;
  readonly until: number;
}

export interface LlmLedgerShard {
  reserve(candidates: LlmLedgerCandidate[], leaseTtlMs: number): Promise<{ index: number; lease: string } | null>;
  admit(candidates: LlmLedgerCandidate[]): Promise<boolean[]>;
  reservesOf(credential: string): Promise<Record<string, number>>;
  release(lease: string): Promise<void>;
  settle(lease: string, verdict: LlmVerdict, retryAfterMs?: number | null): Promise<void>;
  health(teacherId: string | null): Promise<LlmLedgerCooldown[]>;
  snapshot(): Promise<LedgerHealthEntry[]>;
}

export interface LlmLedgerNamespace {
  getByName(shard: string): LlmLedgerShard;
}

export type LlmEndpointMode =
  | {
      readonly mode: "live";
      readonly ai: Ai;
      readonly classifierOwner?: () => Promise<string | null>;
      readonly recordPlatformUsage: (
        teacherId: string | null,
        trafficClass: LlmTrafficClass,
        sample: LlmUsageSample,
      ) => Promise<void>;
    }
  | { readonly mode: "mock"; readonly ai?: Ai | null; readonly fauxTokensPerSecond?: number };

export type LlmEndpointPorts = LlmEndpointMode & {
  readonly ledger?: LlmLedgerNamespace | null;
  readonly keyedMembersOf: (
    teacherId: string | null,
    trafficClass: LlmTrafficClass,
  ) => Promise<readonly LlmKeyedMember[]>;
  readonly keyOf: (ref: LlmCredentialRef) => Promise<string | null>;
  readonly recordKeyedUsage: (ref: LlmCredentialRef, sample: LlmUsageSample) => Promise<void>;
  readonly envSecretOf: (name: string) => string | undefined;
  readonly settleDeadlineMs?: number;
  readonly usageDeadlineMs?: number;
  readonly streamProviderStallMs?: number;
};
