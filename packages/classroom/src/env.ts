import type { Lang } from "@socrates/contract";
import type { ReportAxesPlan } from "./report-submit";
import type { LlmEnv } from "@socrates/gateway/env";
import type { SessionEnv } from "@socrates/lib";

export interface ChatStub {
  projectAll(): Promise<void>;
  disconnectMember(userId: string): Promise<void>;
}

export interface ChatNamespace {
  get(id: DurableObjectId): ChatStub;
  idFromName(name: string): DurableObjectId;
  getByName(name: string): ChatStub;
}

export interface ReportWorkflowParams {
  activityId: string;
  episode: number;
  deadlineAt?: number;
  axes?: ReportAxesPlan;
}

export interface ReportWorkflowInstance {
  terminate(): Promise<unknown>;
}

export interface ReportWorkflowStarter {
  create(options: { id: string; params: ReportWorkflowParams }): Promise<unknown>;
  get?(id: string): Promise<ReportWorkflowInstance>;
}

export interface SoloReportWorkflowParams {
  threadId: string;
  userId: string;
  episode: number;
  lang: Lang;
  deadlineAt: number;
}

export interface SoloReportWorkflowStarter {
  create(options: { id: string; params: SoloReportWorkflowParams }): Promise<unknown>;
}

export interface SoloReviewSource {
  concluded: boolean;
  messages: Array<{ role: "user" | "assistant"; turn: number; text: string }>;
}

export interface SoloChatSourceNamespace {
  getByName(name: string): { reviewSource(): Promise<SoloReviewSource> };
}

export interface ClassroomEventsStub {
  publish(resource: string, removedUserId?: string): Promise<void>;
  disconnectUser(userId: string): Promise<void>;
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
  REPORT_WORKFLOW: ReportWorkflowStarter;
  SOLO_REPORT_WORKFLOW: SoloReportWorkflowStarter;
  SoloChat: SoloChatSourceNamespace;
  ClassroomEvents: ClassroomEventsNamespace;
  PUBLIC_BASE_URL?: string;
}
