import { ApiError, client } from "./client";
import type { AdminUserBulkCreateInput, AdminUserBulkCreateResult } from "@socrates/contract";

export async function bulkCreateAdminUsers(input: AdminUserBulkCreateInput): Promise<AdminUserBulkCreateResult> {
  return client.platform.users.bulk({ rows: input.rows });
}

export { ApiError, client };
export { devLogin, login, logout, signup } from "./session";
export { stt, tts } from "./voice";
export { readTermHistory, recordTerm, readActivityId, persistActivityId } from "./local";
export type { TermQuery } from "./local";
export type { AdminActionFilters } from "./queries";
export type {
  ActivityInfo,
  ActivityInvite,
  ActivitySelfStatus,
  ActivityMode,
  ActivitySlot,
  ActivitySlots,
  ActivityStarted,
  AdminUser,
  ClassReportAxis,
  ClassroomCreated,
  ClassroomSummary,
  DevAccount,
  DevAccountClassroom,
  DevAccounts,
  Engagement,
  EngagementVisibility,
  GuestSoloSession,
  InviteInfo,
  InviteJoined,
  JoinInfo,
  JoinResult,
  Report,
  ReportPosition,
  ReportStatusResponse,
  ReportRetryResult,
  SignupResult,
  StudentAnalysis,
  StudentLive,
  TeacherReport,
  TermExplanation,
  Topic,
  TopicDraft,
  User,
  ViolationSlice,
} from "@socrates/contract";
