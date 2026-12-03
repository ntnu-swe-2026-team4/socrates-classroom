import type { LlmEnv } from "@socrates/gateway/env";
import type { RateLimitEnv, RequestVars, SessionEnv } from "@socrates/lib";
import type { Context } from "hono";

export interface ChatStub {
  projectAll(): Promise<void>;
  disconnectMember(userId: string): Promise<void>;
}

export interface ChatNamespace {
  get(id: DurableObjectId): ChatStub;
  idFromName(name: string): DurableObjectId;
  getByName(name: string): ChatStub;
}

export interface ReportRunnerStub {
  startReport(input: { activityId: string; axes?: unknown }): Promise<"started" | "ready">;
}

export interface ReportRunnerNamespace {
  getByName(name: string): ReportRunnerStub;
}

export interface ClassroomEventsStub {
  publish(resource: string, removedUserId?: string): Promise<void>;
  fetch(request: Request): Promise<Response>;
}

export interface ClassroomEventsPublisher {
  getByName(name: string): { publish(resource: string, removedUserId?: string): Promise<void> };
}

export interface ClassroomEventsNamespace {
  getByName(name: string): ClassroomEventsStub;
}

export interface ClassroomEnv extends SessionEnv, LlmEnv {
  Chat: ChatNamespace;
  ReportRunner: ReportRunnerNamespace;
  ClassroomEvents: ClassroomEventsNamespace;
  PUBLIC_BASE_URL?: string;
  REPORT_ALARM_BACKOFF_MS?: string;
}

export interface AppEnv extends RequestVars {
  Bindings: ClassroomEnv & RateLimitEnv["Bindings"];
}

export type Ctx = Context<AppEnv>;
