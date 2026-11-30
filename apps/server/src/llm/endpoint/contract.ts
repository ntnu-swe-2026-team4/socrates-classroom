import type { Ai } from "@cloudflare/workers-types";
import type { AnyModel, FauxProviderHandle, Provider } from "@earendil-works/pi-ai";

export type LlmTrafficClass = "interactive" | "judgment" | "batch";
export type LlmRouteStrategy = "order" | "cheap" | "fast";
export type LlmVerdict = "ok" | "error";

export interface LlmLeg {
  provider: string;
  model: string;
  credential: string;
}

export interface LlmKeyedLeg extends LlmLeg {
  maxConcurrency: number;
  providerMaxConcurrency: number | null;
}

export interface LlmGroupMember extends LlmLeg {
  admitted: boolean;
}

export interface LlmGroup {
  id: string;
  strategy: LlmRouteStrategy;
  members: readonly LlmGroupMember[];
  model: AnyModel;
}

export interface LlmClassroomProvider {
  classroomId: string;
  provider: Provider;
  modelOf(trafficClass: LlmTrafficClass): AnyModel | undefined;
  membersOf(trafficClass: LlmTrafficClass): readonly LlmGroupMember[];
}

export interface LlmOneShotModels {
  voice: { stt: string; tts: string };
  classifiers: { emotion: string; violation: string };
}

export interface LlmOneShot {
  run(model: string, inputs: Record<string, unknown>): Promise<unknown>;
  readonly models: LlmOneShotModels;
}

export interface LlmEndpoint {
  readonly faux: FauxProviderHandle | null;
  readonly oneShot: LlmOneShot;
  classroomProvider(classroomId: string): LlmClassroomProvider;
  groupOf(teacherId: string | null, trafficClass: LlmTrafficClass): LlmGroup | undefined;
  budgetOf(teacherId: string | null, trafficClass: LlmTrafficClass): Promise<number>;
}

export type LlmEndpointFactory = (ports: LlmEndpointPorts) => LlmEndpoint;

export interface LlmLedgerCandidate {
  key: LlmLeg;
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
  classroomTeacherOf: (classroomId: string) => Promise<string | null>;
  keyedLegsOf: (teacherId: string | null) => Promise<LlmKeyedLeg[]>;
  keyOf: (leg: LlmLeg) => Promise<string | null>;
  envSecretOf: (name: string) => string | undefined;
}
