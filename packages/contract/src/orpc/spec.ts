import { z } from "zod";
import { isContractProcedure } from "@orpc/contract";
import { OpenAPIGenerator } from "@orpc/openapi";
import type { ConditionalSchemaConverter, SchemaConvertOptions } from "@orpc/openapi";
import {
  AdminTeacherKeyToggleSchema,
  ApiErrorEnvelopeSchema,
  ClassroomInviteCreatedSchema,
  ClassroomInviteMetadataSchema,
  ClassroomInvitePreviewSchema,
  ClassroomInviteRedeemedSchema,
  ContentItemSchema,
  ContentPageSchema,
  DevSeedResultSchema,
  HealthSchema,
  ListedActivityPageSchema,
  ListedActivitySchema,
  MembersPageSchema,
  ModelRefSchema,
  ProviderRefSchema,
  RosterMemberSchema,
  StudentReportListPageSchema,
  StudentReportSummarySchema,
  TopicTranslationBackfillResultSchema,
  TopicTranslationQueuedSchema,
} from "../http-schemas";
import { CalendarEventSchema } from "../community";
import {
  ActivityInfoSchema,
  ActivityInviteSchema,
  ActivityLiveSchema,
  ActivitySelfStatusSchema,
  ActivitySlotsSchema,
  ActivityStartedSchema,
  AdminActionSchema,
  AdminKeyModelEchoSchema,
  AdminKeyStatusSchema,
  AdminOverviewSchema,
  AdminProviderChainSchema,
  AdminSettingsSchema,
  AdminTeacherKeyStatusSchema,
  AdminUserSchema,
  AvatarChoiceSchema,
  BackgroundTaskSchema,
  ClassroomActivitySchema,
  BindEmailResultSchema,
  ClassroomCreatedSchema,
  ClassroomJoinCodeSchema,
  ClassroomSummarySchema,
  ClientConfigSchema,
  DevAccountsSchema,
  EngagementVisibilitySchema,
  FinishActivityResultSchema,
  GuestSoloSessionSchema,
  IdentitySummarySchema,
  InviteInfoSchema,
  InviteJoinedSchema,
  JoinActivitySchema,
  JoinInfoSchema,
  JoinResultSchema,
  NotificationFeedSchema,
  NotificationSchema,
  OAuthProvidersSchema,
  NewPasswordFieldSchema,
  OAuthStartResultSchema,
  PASSWORD_MAX,
  PASSWORD_MIN,
  PreferencesPatchSchema,
  PreferencesSchema,
  ProfileSchema,
  ReauthResultSchema,
  ReportRetryResultSchema,
  ReportStatusResponseSchema,
  ReportBackgroundTaskSchema,
  RoutingBindingsInputSchema,
  RoutingBindingsSchema,
  RoutingGroupInputSchema,
  RoutingGroupSchema,
  RoutingGroupUpdateInputSchema,
  RoutingMembersInputSchema,
  RoutingSettingsSchema,
  SoloThreadSchema,
  SttResultSchema,
  TeacherKeyEchoSchema,
  TeacherKeyModelEchoSchema,
  TeacherKeyStatusSchema,
  TermExplanationSchema,
  TopicDraftSchema,
  TopicGenerationBackgroundTaskSchema,
  TopicSchema,
  UserSchema,
  ZdrVerificationSchema,
} from "../index";
import type { HttpAuth } from "./contract-base";
import { appContract, isRestMeta } from "./index";

export const SPEC_COMPONENT_SCHEMAS: Readonly<Record<string, z.ZodType>> = {
  ApiErrorEnvelope: ApiErrorEnvelopeSchema,
  ActivityInfo: ActivityInfoSchema,
  ActivityInvite: ActivityInviteSchema,
  ActivityLive: ActivityLiveSchema,
  ActivitySelfStatus: ActivitySelfStatusSchema,
  ActivitySlots: ActivitySlotsSchema,
  ActivityStarted: ActivityStartedSchema,
  AdminAction: AdminActionSchema,
  AdminKeyModelEcho: AdminKeyModelEchoSchema,
  AdminKeyStatus: AdminKeyStatusSchema,
  AdminOverview: AdminOverviewSchema,
  AdminProviderChain: AdminProviderChainSchema,
  AdminSettings: AdminSettingsSchema,
  AdminTeacherKeyStatus: AdminTeacherKeyStatusSchema,
  AdminTeacherKeyToggle: AdminTeacherKeyToggleSchema,
  AdminUser: AdminUserSchema,
  AvatarChoice: AvatarChoiceSchema,
  BackgroundTask: BackgroundTaskSchema,
  BindEmailResult: BindEmailResultSchema,
  CalendarEvent: CalendarEventSchema,
  ClassroomActivity: ClassroomActivitySchema,
  ClassroomCreated: ClassroomCreatedSchema,
  ClassroomJoinCode: ClassroomJoinCodeSchema,
  ClassroomInviteCreated: ClassroomInviteCreatedSchema,
  ClassroomInviteMetadata: ClassroomInviteMetadataSchema,
  ClassroomInvitePreview: ClassroomInvitePreviewSchema,
  ClassroomInviteRedeemed: ClassroomInviteRedeemedSchema,
  ClassroomSummary: ClassroomSummarySchema,
  ClientConfig: ClientConfigSchema,
  ContentItem: ContentItemSchema,
  ContentPage: ContentPageSchema,
  DevAccounts: DevAccountsSchema,
  DevSeedResult: DevSeedResultSchema,
  EngagementVisibility: EngagementVisibilitySchema,
  FinishActivityResult: FinishActivityResultSchema,
  GuestSoloSession: GuestSoloSessionSchema,
  Health: HealthSchema,
  IdentitySummary: IdentitySummarySchema,
  InviteInfo: InviteInfoSchema,
  InviteJoined: InviteJoinedSchema,
  JoinActivity: JoinActivitySchema,
  JoinInfo: JoinInfoSchema,
  JoinResult: JoinResultSchema,
  ListedActivity: ListedActivitySchema,
  ListedActivityPage: ListedActivityPageSchema,
  MembersPage: MembersPageSchema,
  ModelRef: ModelRefSchema,
  Notification: NotificationSchema,
  NotificationFeed: NotificationFeedSchema,
  OAuthProviders: OAuthProvidersSchema,
  OAuthStartResult: OAuthStartResultSchema,
  Preferences: PreferencesSchema,
  PreferencesPatch: PreferencesPatchSchema,
  Profile: ProfileSchema,
  ProviderRef: ProviderRefSchema,
  ReauthResult: ReauthResultSchema,
  ReportRetryResult: ReportRetryResultSchema,
  ReportBackgroundTask: ReportBackgroundTaskSchema,
  ReportStatusResponse: ReportStatusResponseSchema,
  RosterMember: RosterMemberSchema,
  RoutingBindings: RoutingBindingsSchema,
  RoutingBindingsInput: RoutingBindingsInputSchema,
  RoutingGroup: RoutingGroupSchema,
  RoutingGroupInput: RoutingGroupInputSchema,
  RoutingGroupUpdateInput: RoutingGroupUpdateInputSchema,
  RoutingMembersInput: RoutingMembersInputSchema,
  RoutingSettings: RoutingSettingsSchema,
  SoloThread: SoloThreadSchema,
  SttResult: SttResultSchema,
  StudentReportListPage: StudentReportListPageSchema,
  StudentReportSummary: StudentReportSummarySchema,
  TeacherKeyEcho: TeacherKeyEchoSchema,
  TeacherKeyModelEcho: TeacherKeyModelEchoSchema,
  TeacherKeyStatus: TeacherKeyStatusSchema,
  TermExplanation: TermExplanationSchema,
  Topic: TopicSchema,
  TopicDraft: TopicDraftSchema,
  TopicGenerationBackgroundTask: TopicGenerationBackgroundTaskSchema,
  TopicTranslationBackfillResult: TopicTranslationBackfillResultSchema,
  TopicTranslationQueued: TopicTranslationQueuedSchema,
  User: UserSchema,
  ZdrVerification: ZdrVerificationSchema,
};

const NAME_BY_SCHEMA = new Map<z.ZodType, string>(
  Object.entries(SPEC_COMPONENT_SCHEMAS).map(([name, schema]) => [schema, name]),
);

const PINNED_JSON_SCHEMAS: ReadonlyMap<z.ZodType, Record<string, unknown>> = new Map([
  [NewPasswordFieldSchema, { type: "string", minLength: PASSWORD_MIN, maxLength: PASSWORD_MAX }],
]);

const FILE_JSON: Record<string, unknown> = {
  type: "string",
  format: "binary",
  contentEncoding: "binary",
  contentMediaType: "multipart/form-data",
};

const STREAM_JSON: Record<string, unknown> = {
  type: "string",
  format: "binary",
  contentMediaType: "application/octet-stream",
};

const FILE_PROBE = new File([""], "probe");
const STREAM_PROBE = new ReadableStream();

function replaceJsonSchema(target: Record<string, unknown>, replacement: Record<string, unknown>): void {
  for (const key of Object.keys(target)) delete target[key];
  Object.assign(target, replacement);
}

function zodDefType(schema: unknown): string | undefined {
  if (typeof schema !== "object" || schema === null) return undefined;
  const internals = Reflect.get(schema, "_zod");
  if (typeof internals !== "object" || internals === null) return undefined;
  const def = Reflect.get(internals, "def");
  if (typeof def !== "object" || def === null) return undefined;
  const type = Reflect.get(def, "type");
  return typeof type === "string" ? type : undefined;
}

type AnySchemaLike = Parameters<ConditionalSchemaConverter["convert"]>[0];
type ConvertResult = Awaited<ReturnType<ConditionalSchemaConverter["convert"]>>;

class ZodV4JsonSchemaConverter implements ConditionalSchemaConverter {
  async condition(schema: AnySchemaLike): Promise<boolean> {
    return schema instanceof z.ZodType;
  }

  async convert(schema: AnySchemaLike, options: SchemaConvertOptions): Promise<ConvertResult> {
    if (!(schema instanceof z.ZodType)) return [false, {}];
    const asZod = schema;
    if ((options.minStructureDepthForRef ?? 0) === 0) {
      const component = options.components?.find(
        (candidate) => candidate.schema === schema && candidate.allowedStrategies.includes(options.strategy),
      );
      if (component) {
        return [component.required, { $ref: component.ref }];
      }
    }
    if (zodDefType(asZod) === "void") {
      return [true, true];
    }
    const json = z.toJSONSchema(asZod, {
      target: "draft-2020-12",
      io: options.strategy,
      unrepresentable: "any",
      override: (ctx) => {
        const node: unknown = ctx.zodSchema;
        if (node instanceof z.ZodType) {
          const pinned = PINNED_JSON_SCHEMAS.get(node);
          if (pinned) {
            replaceJsonSchema(ctx.jsonSchema, pinned);
            return;
          }
        }
        if (node instanceof z.ZodType && zodDefType(node) === "custom") {
          if (node.safeParse(FILE_PROBE).success) replaceJsonSchema(ctx.jsonSchema, FILE_JSON);
          else if (node.safeParse(STREAM_PROBE).success) replaceJsonSchema(ctx.jsonSchema, STREAM_JSON);
          return;
        }
        if (node === asZod) return;
        if (options.strategy !== "output") return;
        const name = node instanceof z.ZodType ? NAME_BY_SCHEMA.get(node) : undefined;
        if (name) replaceJsonSchema(ctx.jsonSchema, { $ref: `#/components/schemas/${name}` });
      },
    });
    return [!asZod.isOptional(), JSON.parse(JSON.stringify(json))];
  }
}

interface ServedRoute {
  method: string;
  path: string;
  auth: HttpAuth;
}

function collectServedRoutes(node: unknown, visit: (route: ServedRoute) => void): void {
  if (isContractProcedure(node)) {
    const def = node["~orpc"];
    const method = def.route.method;
    const path = def.route.path;
    const meta = def.meta;
    if (typeof method === "string" && typeof path === "string") {
      const auth = isRestMeta(meta) ? meta.auth : "public";
      visit({ method: method.toLowerCase(), path, auth });
    }
    return;
  }
  if (typeof node !== "object" || node === null) return;
  for (const child of Object.values(node)) collectServedRoutes(child, visit);
}

const ERROR_ENVELOPE_REF = { $ref: "#/components/schemas/ApiErrorEnvelope" };
const ERROR_ENVELOPE_DESCRIPTION = "Error envelope — `message` is localized, `code` is a shared ErrorCode literal";

function pathParameter(name: string): Record<string, unknown> {
  return { name, in: "path", required: true, schema: { type: "string", minLength: 1 } };
}

function errorResponse(): Record<string, unknown> {
  return {
    description: ERROR_ENVELOPE_DESCRIPTION,
    content: { "application/json": { schema: ERROR_ENVELOPE_REF } },
  };
}

function recordOf(value: unknown): Record<string, unknown> {
  return JSON.parse(JSON.stringify(value ?? {}));
}

function collectTags(value: unknown, into: Set<string>): void {
  if (!Array.isArray(value)) return;
  for (const tag of value) {
    if (typeof tag === "string") into.add(tag);
  }
}

function stripDollarSchemaKeys(node: unknown): void {
  if (typeof node !== "object" || node === null) return;
  Reflect.deleteProperty(node, "$schema");
  for (const value of Object.values(node)) stripDollarSchemaKeys(value);
}

function stripEmptyResponseContent(operation: Record<string, unknown>): void {
  const responses = operation.responses;
  if (typeof responses !== "object" || responses === null) return;
  for (const response of Object.values(responses)) {
    if (typeof response !== "object" || response === null) continue;
    const content = Reflect.get(response, "content");
    if (typeof content === "object" && content !== null && Object.keys(content).length === 0) {
      Reflect.deleteProperty(response, "content");
    }
  }
}

export interface ShellRouteSpec {
  readonly method: string;
  readonly path: string;
  readonly auth: HttpAuth;
  readonly operation: Record<string, unknown>;
}

export const SHELL_ROUTES: readonly ShellRouteSpec[] = [
  {
    method: "get",
    path: "/health",
    auth: "public",
    operation: {
      operationId: "get__health",
      summary: "Liveness probe",
      tags: ["meta"],
      responses: {
        200: {
          description: "Server is healthy",
          content: { "application/json": { schema: { $ref: "#/components/schemas/Health" } } },
        },
      },
    },
  },
  {
    method: "post",
    path: "/api/dev/seed",
    auth: "dev",
    operation: {
      operationId: "post__api_dev_seed",
      summary: "Reset the fixture database to the demo seed (any environment, SEED_TOKEN-gated)",
      tags: ["dev"],
      responses: {
        200: {
          description: "Fixture seeded",
          content: { "application/json": { schema: { $ref: "#/components/schemas/DevSeedResult" } } },
        },
      },
    },
  },
  {
    method: "get",
    path: "/api/auth/oauth/{provider}/start",
    auth: "public",
    operation: {
      operationId: "get__api_auth_oauth_provider_start",
      summary: "Begin the OAuth authorization-code flow",
      tags: ["auth"],
      parameters: [pathParameter("provider")],
      responses: { 302: { description: "Redirect to the provider authorization page" } },
    },
  },
  {
    method: "get",
    path: "/api/auth/oauth/{provider}/callback",
    auth: "public",
    operation: {
      operationId: "get__api_auth_oauth_provider_callback",
      summary: "OAuth callback: exchange the code, create or resume a session",
      tags: ["auth"],
      parameters: [pathParameter("provider")],
      responses: { 302: { description: "Redirect to the app (success or /login?error=…)" } },
    },
  },
  {
    method: "get",
    path: "/api/classrooms/{id}/events",
    auth: "user",
    operation: {
      operationId: "get__api_classrooms_id_events",
      summary: "Classroom event stream (WebSocket upgrade)",
      tags: ["community"],
      parameters: [pathParameter("id")],
      responses: {
        101: { description: "WebSocket 101 upgrade carries the event stream" },
      },
    },
  },
];

export async function buildOpenapi(): Promise<Record<string, unknown>> {
  const generator = new OpenAPIGenerator({ schemaConverters: [new ZodV4JsonSchemaConverter()] });
  const commonSchemas: Record<string, { schema: z.ZodType; strategy: "output" }> = {};
  for (const [name, schema] of Object.entries(SPEC_COMPONENT_SCHEMAS)) {
    commonSchemas[name] = { schema, strategy: "output" };
  }
  const generated = await generator.generate(appContract, {
    info: {
      title: "Socrates Classroom HTTP API",
      version: "1.0.0",
      summary: "Auto-generated structural SSOT for every `/api/*` REST endpoint",
      description:
        "Generated from the oRPC contract in `packages/contract/src/orpc/contract/*` via `@orpc/openapi`'s `OpenAPIGenerator` and Zod 4 `z.toJSONSchema()` (JSON Schema 2020-12). " +
        "Auth/cookie/CSRF semantics and rate limits live in the contract handlers (`packages/*/src/orpc/*`) and `packages/lib`; error codes in `packages/contract/src/orpc/errors.ts`. " +
        "Every route answers failures with the `ApiErrorEnvelope` (`{ message, code }`); per-route error codes are listed there.",
    },
    servers: [{ url: "/", description: "Same-origin (single Worker, no CORS)" }],
    components: {
      securitySchemes: {
        sessionCookie: {
          type: "apiKey",
          in: "cookie",
          name: "socrates_session",
          description:
            "httpOnly HMAC session cookie (`SameSite=Lax`, prod `Secure`); authorization is re-read from DB per request. " +
            "Temporary guest accounts use the same session cookie and are promoted in place when claimed.",
        },
      },
    },
    commonSchemas,
  });
  const doc: Record<string, unknown> = JSON.parse(JSON.stringify(generated));
  stripDollarSchemaKeys(doc);

  const generatedPaths = recordOf(doc.paths);
  const authByOperation = new Map<string, HttpAuth>();
  collectServedRoutes(appContract, (route) => {
    authByOperation.set(`${route.method} ${route.path}`, route.auth);
  });

  const taggedPaths: Record<string, Record<string, Record<string, unknown>>> = {};
  const tags = new Set<string>();
  for (const [path, item] of Object.entries(generatedPaths)) {
    const pathItem: Record<string, Record<string, unknown>> = {};
    for (const [method, rawOperation] of Object.entries(recordOf(item))) {
      const operation = recordOf(rawOperation);
      pathItem[method] = operation;
      const auth = authByOperation.get(`${method} ${path}`);
      if (auth) {
        operation["x-socrates-auth"] = auth;
        operation.security = auth === "public" ? [] : [{ sessionCookie: [] }];
      }
      stripEmptyResponseContent(operation);
      const responses = recordOf(operation.responses);
      responses.default = errorResponse();
      operation.responses = responses;
      collectTags(operation.tags, tags);
    }
    taggedPaths[`/api${path}`] = pathItem;
  }

  for (const route of SHELL_ROUTES) {
    const shellItem: Record<string, Record<string, unknown>> = taggedPaths[route.path] ?? {};
    if (shellItem[route.method] !== undefined) {
      throw new Error(`SHELL_ROUTES shadows an existing route: ${route.method.toUpperCase()} ${route.path}`);
    }
    const operation: Record<string, unknown> = { ...route.operation };
    operation["x-socrates-auth"] = route.auth;
    operation.security = route.auth === "public" ? [] : [{ sessionCookie: [] }];
    const responses = recordOf(operation.responses);
    responses.default = errorResponse();
    operation.responses = responses;
    collectTags(operation.tags, tags);
    shellItem[route.method] = operation;
    taggedPaths[route.path] = shellItem;
  }

  doc.paths = taggedPaths;
  doc.tags = [...tags].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)).map((name) => ({ name }));
  return doc;
}
