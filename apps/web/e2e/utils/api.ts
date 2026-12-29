import {
  ActivityInfoSchema,
  ActivityInviteSchema,
  ActivityLiveSchema,
  ActivitySlotsSchema,
  ActivityStartedSchema,
  type ActivityStarted,
  AdminActionPageSchema,
  AdminKeyStatusSchema,
  AdminOverviewSchema,
  type AdminUser,
  AdminUserSchema,
  type ClassroomCreated,
  ClassroomCreatedSchema,
  ClassroomInviteCreatedSchema,
  ClassroomSummarySchema,
  type InviteInfo,
  InviteInfoSchema,
  InviteJoinedSchema,
  JoinResultSchema,
  MembersPageSchema,
  ModelRefSchema,
  type ReportStatusResponse,
  ReportStatusResponseSchema,
  SoloThreadSchema,
  type Topic,
  TopicSchema,
  UsageTotalsSchema,
} from "@socrates/contract";
import { expect, type APIRequestContext, type APIResponse } from "@playwright/test";
import { z } from "zod";
import { sleep } from "./navigate";

export const STRONG_E2E_PASSWORD = "Pw7qx9Kz2Vt!mQe";

type JsonResponse = Pick<APIResponse, "status" | "json">;

const pageOf = (response: JsonResponse, statuses: readonly number[], what: string) => {
  expect(
    statuses.includes(response.status()),
    `${what}: expected ${statuses.join(" or ")}, got ${response.status()}`,
  ).toBe(true);
  return response.json();
};

function parseArray<S extends z.ZodType>(schema: S, value: unknown): z.output<S>[] {
  return z.array(schema).parse(value);
}

export async function createClassroom(request: APIRequestContext, name: string): Promise<ClassroomCreated> {
  const body = await pageOf(await request.post("/api/classrooms", { data: { name } }), [201], "create classroom");
  return ClassroomCreatedSchema.parse(body);
}

export async function listClassrooms(request: APIRequestContext) {
  const body = await pageOf(
    await request.get("/api/classrooms", { headers: { "Accept-Language": "zh" } }),
    [200],
    "list classrooms",
  );
  return parseArray(ClassroomSummarySchema, body);
}

export const DEFAULT_AXES = [
  { name: "自由 ↔ 安全", left: "自由", right: "安全" },
  { name: "守規 ↔ 應變", left: "守規", right: "應變" },
];

export async function createTopic(
  request: APIRequestContext,
  classroomId: string,
  input: {
    title: string;
    statement: string;
    summary?: string;
    prompts?: string[];
    sourceLang?: string;
    axes?: typeof DEFAULT_AXES;
  },
): Promise<Topic> {
  const body = await pageOf(
    await request.post(`/api/classrooms/${classroomId}/topics`, {
      data: { axes: DEFAULT_AXES, prompts: [], ...input },
    }),
    [200, 201],
    "create topic",
  );
  return TopicSchema.parse(body);
}

export async function createPersonalTopic(
  request: APIRequestContext,
  input: {
    title: string;
    statement: string;
    summary?: string;
    prompts?: string[];
    axes?: typeof DEFAULT_AXES;
  },
): Promise<Topic> {
  const body = await pageOf(
    await request.post("/api/topics", {
      data: { axes: [], prompts: [], ...input },
    }),
    [200, 201],
    "create personal topic",
  );
  return TopicSchema.parse(body);
}

export async function deletePersonalTopic(request: APIRequestContext, topicId: string): Promise<void> {
  const response = await request.delete(`/api/topics/${topicId}`);
  expect(response.status(), "delete personal topic").toBe(204);
}

export async function deleteTopic(request: APIRequestContext, classroomId: string, topicId: string): Promise<void> {
  const response = await request.delete(`/api/classrooms/${classroomId}/topics/${topicId}`);
  expect(response.status(), "delete topic").toBe(204);
}

export async function generateTopics(request: APIRequestContext, direction: string): Promise<Topic[]> {
  const body = await pageOf(
    await request.post("/api/topics/generate", { data: { direction } }),
    [200],
    "generate topics",
  );
  return parseArray(TopicSchema, body);
}

export async function startActivity(
  request: APIRequestContext,
  classroomId: string,
  topicId: string,
  mode: "live" | "test",
  idleTimeoutMinutes = 5,
): Promise<ActivityStarted> {
  const body = await pageOf(
    await request.post(`/api/classrooms/${classroomId}/activities`, {
      data: { topicId, mode, reportAxes: "teacher", idleTimeoutMinutes },
    }),
    [200, 201],
    `start ${mode} activity`,
  );
  return ActivityStartedSchema.parse(body);
}

export async function createSlots(request: APIRequestContext, activityId: string, count: number) {
  const body = await pageOf(
    await request.post(`/api/activities/${activityId}/slots`, { data: { count } }),
    [200, 201],
    "create slots",
  );
  return ActivitySlotsSchema.parse(body);
}

export async function activityInfo(request: APIRequestContext, activityId: string) {
  const body = await pageOf(await request.get(`/api/activities/${activityId}`), [200], "activity info");
  return ActivityInfoSchema.parse(body);
}

export async function activityLive(request: APIRequestContext, activityId: string) {
  const body = await pageOf(await request.get(`/api/activities/${activityId}/live`), [200], "live board");
  return ActivityLiveSchema.parse(body);
}

const FINISH_RETRY_DELAYS_MS = [1_000, 2_000, 4_000, 8_000, 15_000, 15_000, 15_000];
const RateLimited = z.object({ code: z.literal("rate_limited") });

export async function finishActivity(
  request: { post(path: string): Promise<JsonResponse> },
  activityId: string,
): Promise<void> {
  const path = `/api/activities/${activityId}/finish`;
  let response = await request.post(path);
  for (const delay of FINISH_RETRY_DELAYS_MS) {
    if (response.status() !== 429) break;
    RateLimited.parse(await response.json());
    await sleep(delay);
    response = await request.post(path);
  }
  const body = await pageOf(response, [202], "finish activity");
  z.object({ status: z.string() }).parse(body);
}

export async function reportStatus(request: APIRequestContext, activityId: string): Promise<ReportStatusResponse> {
  const body = await pageOf(
    await request.get(`/api/activities/${activityId}/report`, { headers: { "Accept-Language": "zh-TW" } }),
    [200],
    "report status",
  );
  return ReportStatusResponseSchema.parse(body);
}

export async function waitForReportReady(
  request: APIRequestContext,
  activityId: string,
  timeoutMs = 60_000,
): Promise<Extract<ReportStatusResponse, { status: "ready" | "partial" }>> {
  let latest: ReportStatusResponse | undefined;
  await expect
    .poll(
      () =>
        reportStatus(request, activityId).then((status) => {
          latest = status;
          return status.status;
        }),
      { timeout: timeoutMs, intervals: [1_000, 2_000, 5_000] },
    )
    .toMatch(/ready|partial/);
  const ready = latest;
  if (!ready || (ready.status !== "ready" && ready.status !== "partial")) {
    throw new Error("report never became ready");
  }
  return ready;
}

export async function mintActivityInvite(request: APIRequestContext, activityId: string) {
  const body = await pageOf(
    await request.post(`/api/activities/${activityId}/invites`, { data: {} }),
    [200, 201],
    "mint activity invite",
  );
  return ActivityInviteSchema.parse(body);
}

export async function mintClassroomInvite(
  request: APIRequestContext,
  classroomId: string,
  scope: "classroom" | "classroom_activity" | "activity_guest",
  activityId?: string,
) {
  const body = await pageOf(
    await request.post(`/api/classrooms/${classroomId}/invites`, {
      data: activityId ? { scope, activityId } : { scope },
    }),
    [201],
    `mint ${scope} invite`,
  );
  return ClassroomInviteCreatedSchema.parse(body);
}

export async function revokeClassroomInvite(
  request: APIRequestContext,
  classroomId: string,
  inviteId: string,
): Promise<void> {
  const response = await request.delete(`/api/classrooms/${classroomId}/invites/${inviteId}`);
  expect(response.status(), "revoke invite").toBe(204);
}

export async function joinByCode(request: APIRequestContext, code: string, input?: { name?: string }) {
  const body = await pageOf(
    await request.post("/api/join", { data: { code, tosAccepted: true, ...input } }),
    [200],
    `join by code ${code}`,
  );
  return JoinResultSchema.parse(body);
}

export async function joinByInviteToken(request: APIRequestContext, token: string, input?: { name?: string }) {
  const body = await pageOf(
    await request.post(`/api/invites/${token}/join`, { data: { tosAccepted: true, ...input } }),
    [200],
    "join by invite token",
  );
  return InviteJoinedSchema.parse(body);
}

export async function inviteInfo(request: APIRequestContext, token: string): Promise<InviteInfo> {
  const body = await pageOf(await request.get(`/api/invites/${token}`), [200], "invite info");
  return InviteInfoSchema.parse(body);
}

export async function listMembers(request: APIRequestContext, classroomId: string) {
  const body = await pageOf(await request.get(`/api/classrooms/${classroomId}/members`), [200], "list members");
  return MembersPageSchema.parse(body);
}

export async function removeMember(request: APIRequestContext, classroomId: string, userId: string): Promise<void> {
  const response = await request.delete(`/api/classrooms/${classroomId}/members/${userId}`);
  expect(response.status(), "remove member").toBe(204);
}

export async function listSoloThreads(request: APIRequestContext) {
  const body = await pageOf(await request.get("/api/solo/threads"), [200], "list solo threads");
  return parseArray(SoloThreadSchema, body);
}

export async function adminOverview(request: APIRequestContext) {
  const body = await pageOf(await request.get("/api/admin/overview"), [200], "admin overview");
  return AdminOverviewSchema.parse(body);
}

export async function adminActions(request: APIRequestContext) {
  const body = await pageOf(await request.get("/api/admin/actions"), [200], "admin actions");
  return AdminActionPageSchema.parse(body);
}

export async function adminUsers(request: APIRequestContext, search?: string): Promise<AdminUser[]> {
  const path = search === undefined ? "/api/admin/users" : `/api/admin/users?search=${encodeURIComponent(search)}`;
  const body = await pageOf(await request.get(path), [200], "admin users");
  return parseArray(AdminUserSchema, body);
}

export async function setAdminUser(request: APIRequestContext, id: string, isAdmin: boolean): Promise<AdminUser> {
  const body = await pageOf(
    await request.patch(`/api/admin/users/${id}/admin`, { data: { isAdmin } }),
    [200],
    "set admin role",
  );
  return AdminUserSchema.parse(body);
}

export async function usageTotals(request: APIRequestContext, scope: "teacher" | "admin") {
  const path = scope === "admin" ? "/api/admin/usage/totals" : "/api/settings/usage/totals";
  const body = await pageOf(await request.get(path), [200], `usage totals (${scope})`);
  return UsageTotalsSchema.parse(body);
}

export async function keyProviderModels(request: APIRequestContext, provider: string) {
  const body = await pageOf(
    await request.get(`/api/settings/keys/providers/${encodeURIComponent(provider)}/models`),
    [200],
    "key provider models",
  );
  return parseArray(ModelRefSchema, body);
}

export async function createAdminKey(
  request: APIRequestContext,
  input: { provider: string; key: string; quotaWindow?: string },
) {
  const body = await pageOf(await request.post("/api/admin/keys", { data: input }), [201], "create admin key");
  return AdminKeyStatusSchema.parse(body);
}

export async function adminKeyProviderModels(request: APIRequestContext, provider: string) {
  const body = await pageOf(
    await request.get(`/api/admin/keys/providers/${provider}/models`),
    [200],
    `admin key provider models (${provider})`,
  );
  return parseArray(ModelRefSchema, body);
}

export async function upsertAdminKeyModel(
  request: APIRequestContext,
  id: string,
  input: { model: string },
): Promise<void> {
  await pageOf(await request.put(`/api/admin/keys/${id}/models`, { data: input }), [200], "upsert admin key model");
}

export async function deleteAdminKey(request: APIRequestContext, id: string): Promise<void> {
  const response = await request.delete(`/api/admin/keys/${id}`);
  expect(response.status(), `delete admin key: expected 204, got ${response.status()}`).toBe(204);
}
