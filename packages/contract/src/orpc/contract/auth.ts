import { oc } from "@orpc/contract";
import { z } from "zod";
import {
  AdminActionSchema,
  AdminKeyCreateInputSchema,
  AdminKeyModelEchoSchema,
  AdminKeyModelInputSchema,
  AdminKeyModelOrderInputSchema,
  AdminKeyOrderInputSchema,
  AdminKeyStatusSchema,
  AdminKeyUpdateInputSchema,
  AdminKeyZdrInputSchema,
  AdminOverviewSchema,
  AdminProviderChainSchema,
  AdminSettingsSchema,
  AdminTeacherKeyDisableInputSchema,
  AdminTeacherKeyStatusSchema,
  AdminUsageBreakdownQuerySchema,
  AdminUsageDetailQuerySchema,
  AdminUsageSeriesQuerySchema,
  AdminUsageTotalsQuerySchema,
  AdminUserCreateInputSchema,
  AdminUserSchema,
  AdminUserUpdateInputSchema,
  BindEmailInputSchema,
  BindEmailResultSchema,
  DevAccountsSchema,
  DevLoginInputSchema,
  EmailChangeCancelInputSchema,
  EmailChangeInputSchema,
  EmailVerifyInputSchema,
  IdentitySummarySchema,
  LoginInputSchema,
  NotificationFeedSchema,
  NotificationInputSchema,
  NotificationSchema,
  OAuthProvidersSchema,
  PasswordChangeInputSchema,
  PasswordForgotInputSchema,
  PasswordResetInputSchema,
  PreferencesPatchSchema,
  PreferencesSchema,
  ProfileSchema,
  ProfileUpdateInputSchema,
  ReauthPasswordInputSchema,
  ReauthResultSchema,
  RegisterInputSchema,
  SignupInputSchema,
  TeacherKeyEchoSchema,
  TeacherKeyModelEchoSchema,
  TeacherKeyStatusSchema,
  UsageBreakdownQuerySchema,
  UsageBreakdownSchema,
  UsageDetailPageSchema,
  UsageDetailQuerySchema,
  UsageSeriesQuerySchema,
  UsageSeriesSchema,
  UsageTotalsQuerySchema,
  UsageTotalsSchema,
} from "../../index";
import type { RestMeta } from "../base";
import { KeyModelInfoSchema, KeyOrderEchoSchema, ModelOrderEchoSchema } from "./page-schemas";
const exemptPublic: RestMeta = { gate: "exempt", auth: "public" };
const exemptSession: RestMeta = { gate: "exempt", auth: "session" };
const userAuth: RestMeta = { gate: "verified", auth: "user" };
const adminAuth: RestMeta = { gate: "verified", auth: "admin" };
const devAuth: RestMeta = { gate: "exempt", auth: "dev" };

const providerParam = z.object({ provider: z.string().min(1).max(32) });
const userPage = z.object({
  items: z.array(AdminUserSchema),
  nextCursor: z.string().nullable(),
});

export const authContract = {
  dev: {
    accounts: oc.route({ method: "GET", path: "/dev/accounts" }).meta(devAuth).output(DevAccountsSchema),
    login: oc
      .route({ method: "POST", path: "/dev/login" })
      .meta(devAuth)
      .input(DevLoginInputSchema)
      .output(z.unknown()),
  },
  auth: {
    login: oc
      .route({ method: "POST", path: "/auth/login" })
      .meta(exemptPublic)
      .input(LoginInputSchema)
      .output(z.unknown()),
    register: oc
      .route({ method: "POST", path: "/auth/register" })
      .meta(exemptPublic)
      .input(RegisterInputSchema)
      .output(z.unknown()),
    signup: oc
      .route({ method: "POST", path: "/auth/signup" })
      .meta(exemptPublic)
      .input(SignupInputSchema)
      .output(z.unknown()),
    logout: oc.route({ method: "POST", path: "/auth/logout" }).meta(exemptSession).output(z.void()),
    providers: oc.route({ method: "GET", path: "/auth/providers" }).meta(exemptPublic).output(OAuthProvidersSchema),
    emailVerify: oc
      .route({ method: "POST", path: "/auth/email/verify" })
      .meta(exemptPublic)
      .input(EmailVerifyInputSchema)
      .output(z.void()),
    emailVerifyResend: oc
      .route({ method: "POST", path: "/auth/email/verify/resend" })
      .meta(exemptSession)
      .output(z.void()),
    oauthStart: oc
      .route({ method: "GET", path: "/auth/oauth/{provider}/start" })
      .meta(exemptPublic)
      .input(providerParam)
      .output(z.unknown()),
    oauthCallback: oc
      .route({ method: "GET", path: "/auth/oauth/{provider}/callback" })
      .meta(exemptPublic)
      .input(providerParam)
      .output(z.unknown()),
    passwordForgot: oc
      .route({ method: "POST", path: "/auth/password/forgot" })
      .meta(exemptPublic)
      .input(PasswordForgotInputSchema)
      .output(z.void()),
    passwordReset: oc
      .route({ method: "POST", path: "/auth/password/reset" })
      .meta(exemptPublic)
      .input(PasswordResetInputSchema)
      .output(z.void()),
    emailChangeVerify: oc
      .route({ method: "POST", path: "/auth/email/change/verify" })
      .meta(exemptPublic)
      .input(EmailVerifyInputSchema)
      .output(z.void()),
    reauthPassword: oc
      .route({ method: "POST", path: "/auth/reauth/password" })
      .meta(userAuth)
      .input(ReauthPasswordInputSchema)
      .output(ReauthResultSchema),
    reauthOauthStart: oc
      .route({ method: "POST", path: "/auth/reauth/oauth/{provider}/start" })
      .meta(userAuth)
      .input(providerParam)
      .output(z.unknown()),
  },
  me: {
    get: oc.route({ method: "GET", path: "/me" }).meta(exemptSession).output(z.unknown()),
    update: oc
      .route({ method: "PATCH", path: "/me" })
      .meta(userAuth)
      .input(ProfileUpdateInputSchema)
      .output(ProfileSchema),
    profile: oc.route({ method: "GET", path: "/me/profile" }).meta(userAuth).output(ProfileSchema),
    preferences: {
      get: oc.route({ method: "GET", path: "/me/preferences" }).meta(userAuth).output(PreferencesSchema),
      update: oc
        .route({ method: "PATCH", path: "/me/preferences" })
        .meta(userAuth)
        .input(PreferencesPatchSchema)
        .output(PreferencesSchema),
    },
    avatar: {
      upload: oc
        .route({ method: "POST", path: "/me/avatar" })
        .meta(userAuth)
        .input(z.instanceof(Uint8Array))
        .output(ProfileSchema),
      remove: oc.route({ method: "DELETE", path: "/me/avatar" }).meta(userAuth).output(z.void()),
    },
    password: oc
      .route({ method: "POST", path: "/me/password" })
      .meta(userAuth)
      .input(PasswordChangeInputSchema)
      .output(z.void()),
    emailChange: oc
      .route({ method: "POST", path: "/me/email/change" })
      .meta(userAuth)
      .input(EmailChangeInputSchema)
      .output(z.void()),
    emailChangeCancel: oc
      .route({ method: "POST", path: "/me/email/change/cancel" })
      .meta(exemptSession)
      .input(EmailChangeCancelInputSchema)
      .output(z.void()),
    identities: {
      get: oc.route({ method: "GET", path: "/me/identities" }).meta(userAuth).output(IdentitySummarySchema),
      oauthStart: oc
        .route({ method: "POST", path: "/me/identities/oauth/{provider}/start" })
        .meta(userAuth)
        .input(providerParam)
        .output(z.unknown()),
      bindEmail: oc
        .route({ method: "POST", path: "/me/identities/email" })
        .meta(userAuth)
        .input(BindEmailInputSchema)
        .output(BindEmailResultSchema),
      unbind: oc
        .route({ method: "DELETE", path: "/me/identities/{method}" })
        .meta(userAuth)
        .input(z.object({ method: z.string().min(1).max(32) }))
        .output(z.void()),
    },
  },
  avatars: {
    get: oc
      .route({ method: "GET", path: "/avatars/{userId}/{version}" })
      .meta(userAuth)
      .input(z.object({ userId: z.string().min(1).max(64), version: z.string().min(1).max(32) }))
      .output(z.instanceof(ReadableStream<Uint8Array>)),
  },
  notifications: {
    list: oc.route({ method: "GET", path: "/notifications" }).meta(exemptSession).output(NotificationFeedSchema),
    seen: oc.route({ method: "POST", path: "/notifications/seen" }).meta(userAuth).output(z.void()),
    adminCreate: oc
      .route({ method: "POST", path: "/admin/notifications", successStatus: 201 })
      .meta(adminAuth)
      .input(NotificationInputSchema)
      .output(NotificationSchema),
  },
  teacherKeys: {
    list: oc.route({ method: "GET", path: "/settings/keys" }).meta(userAuth).output(z.array(TeacherKeyStatusSchema)),
    providers: oc
      .route({ method: "GET", path: "/settings/keys/providers" })
      .meta(userAuth)
      .output(z.array(KeyModelInfoSchema)),
    providerModels: oc
      .route({ method: "GET", path: "/settings/keys/providers/{provider}/models" })
      .meta(userAuth)
      .input(providerParam)
      .output(z.array(z.object({ id: z.string(), name: z.string() }))),
    order: oc
      .route({ method: "PUT", path: "/settings/keys/order" })
      .meta(userAuth)
      .input(z.object({ providers: z.array(z.string()) }))
      .output(KeyOrderEchoSchema),
    providerModelsOrder: oc
      .route({ method: "PUT", path: "/settings/keys/{provider}/models/order" })
      .meta(userAuth)
      .input(providerParam.extend({ models: z.array(z.string()) }))
      .output(ModelOrderEchoSchema),
    modelUpsert: oc
      .route({ method: "PUT", path: "/settings/keys/{provider}/models" })
      .meta(userAuth)
      .input(providerParam.extend({ model: z.string(), maxConcurrency: z.number().int().optional() }))
      .output(TeacherKeyModelEchoSchema),
    modelRemove: oc
      .route({ method: "DELETE", path: "/settings/keys/{provider}/models/{model}" })
      .meta(userAuth)
      .input(providerParam.extend({ model: z.string() }))
      .output(z.void()),
    upsert: oc
      .route({ method: "PUT", path: "/settings/keys/{provider}" })
      .meta(userAuth)
      .input(providerParam.extend({ key: z.string().optional(), maxConcurrency: z.number().int().optional() }))
      .output(TeacherKeyEchoSchema),
    remove: oc
      .route({ method: "DELETE", path: "/settings/keys/{provider}" })
      .meta(userAuth)
      .input(providerParam)
      .output(z.void()),
  },
  admin: {
    overview: oc.route({ method: "GET", path: "/admin/overview" }).meta(adminAuth).output(AdminOverviewSchema),
    actions: oc
      .route({ method: "GET", path: "/admin/actions" })
      .meta(adminAuth)
      .input(
        z.object({
          since: z.string().optional(),
          until: z.string().optional(),
          target: z.string().optional(),
          cursor: z.string().optional(),
        }),
      )
      .output(z.object({ items: z.array(AdminActionSchema), nextCursor: z.number().int().nullable() })),
    users: {
      list: oc.route({ method: "GET", path: "/admin/users" }).meta(adminAuth).output(userPage),
      create: oc
        .route({ method: "POST", path: "/admin/users", successStatus: 201 })
        .meta(adminAuth)
        .input(AdminUserCreateInputSchema)
        .output(AdminUserSchema),
      update: oc
        .route({ method: "PATCH", path: "/admin/users/{id}" })
        .meta(adminAuth)
        .input(AdminUserUpdateInputSchema.extend({ id: z.string() }))
        .output(AdminUserSchema),
    },
    settings: {
      get: oc.route({ method: "GET", path: "/admin/settings" }).meta(adminAuth).output(AdminSettingsSchema),
      update: oc
        .route({ method: "PUT", path: "/admin/settings" })
        .meta(adminAuth)
        .input(AdminSettingsSchema)
        .output(AdminSettingsSchema),
    },
    teacherKeys: {
      list: oc
        .route({ method: "GET", path: "/admin/teacher-keys" })
        .meta(adminAuth)
        .output(z.array(AdminTeacherKeyStatusSchema)),
      setDisabled: oc
        .route({ method: "PATCH", path: "/admin/teacher-keys/{userId}/{provider}" })
        .meta(adminAuth)
        .input(AdminTeacherKeyDisableInputSchema.extend({ userId: z.string(), provider: z.string() }))
        .output(z.unknown()),
      platformChain: oc
        .route({ method: "GET", path: "/admin/platform-chain" })
        .meta(adminAuth)
        .output(AdminProviderChainSchema),
    },
    keys: {
      list: oc.route({ method: "GET", path: "/admin/keys" }).meta(adminAuth).output(z.array(AdminKeyStatusSchema)),
      providers: oc
        .route({ method: "GET", path: "/admin/keys/providers" })
        .meta(adminAuth)
        .output(z.array(KeyModelInfoSchema)),
      providerModels: oc
        .route({ method: "GET", path: "/admin/keys/providers/{provider}/models" })
        .meta(adminAuth)
        .input(providerParam)
        .output(z.array(z.object({ id: z.string(), name: z.string() }))),
      create: oc
        .route({ method: "POST", path: "/admin/keys", successStatus: 201 })
        .meta(adminAuth)
        .input(AdminKeyCreateInputSchema)
        .output(AdminKeyStatusSchema),
      order: oc
        .route({ method: "PUT", path: "/admin/keys/order" })
        .meta(adminAuth)
        .input(AdminKeyOrderInputSchema)
        .output(z.object({ keys: z.array(z.string()) })),
      update: oc
        .route({ method: "PUT", path: "/admin/keys/{id}" })
        .meta(adminAuth)
        .input(AdminKeyUpdateInputSchema.extend({ id: z.string() }))
        .output(AdminKeyStatusSchema),
      remove: oc
        .route({ method: "DELETE", path: "/admin/keys/{id}" })
        .meta(adminAuth)
        .input(z.object({ id: z.string() }))
        .output(z.void()),
      modelsOrder: oc
        .route({ method: "PUT", path: "/admin/keys/{id}/models/order" })
        .meta(adminAuth)
        .input(AdminKeyModelOrderInputSchema.extend({ id: z.string() }))
        .output(z.object({ models: z.array(z.string()) })),
      modelUpsert: oc
        .route({ method: "PUT", path: "/admin/keys/{id}/models" })
        .meta(adminAuth)
        .input(AdminKeyModelInputSchema.extend({ id: z.string() }))
        .output(AdminKeyModelEchoSchema),
      zdr: oc
        .route({ method: "POST", path: "/admin/keys/{id}/zdr" })
        .meta(adminAuth)
        .input(AdminKeyZdrInputSchema.extend({ id: z.string() }))
        .output(AdminKeyStatusSchema),
      modelRemove: oc
        .route({ method: "DELETE", path: "/admin/keys/{id}/models/{model}" })
        .meta(adminAuth)
        .input(z.object({ id: z.string(), model: z.string() }))
        .output(z.void()),
    },
    usage: {
      series: oc
        .route({ method: "GET", path: "/admin/usage/series" })
        .meta(adminAuth)
        .input(AdminUsageSeriesQuerySchema)
        .output(UsageSeriesSchema),
      breakdown: oc
        .route({ method: "GET", path: "/admin/usage/breakdown" })
        .meta(adminAuth)
        .input(AdminUsageBreakdownQuerySchema)
        .output(UsageBreakdownSchema),
      totals: oc
        .route({ method: "GET", path: "/admin/usage/totals" })
        .meta(adminAuth)
        .input(AdminUsageTotalsQuerySchema)
        .output(UsageTotalsSchema),
      detail: oc
        .route({ method: "GET", path: "/admin/usage/detail" })
        .meta(adminAuth)
        .input(AdminUsageDetailQuerySchema)
        .output(UsageDetailPageSchema),
    },
  },
  settings: {
    usage: {
      series: oc
        .route({ method: "GET", path: "/settings/usage/series" })
        .meta(userAuth)
        .input(UsageSeriesQuerySchema)
        .output(UsageSeriesSchema),
      breakdown: oc
        .route({ method: "GET", path: "/settings/usage/breakdown" })
        .meta(userAuth)
        .input(UsageBreakdownQuerySchema)
        .output(UsageBreakdownSchema),
      totals: oc
        .route({ method: "GET", path: "/settings/usage/totals" })
        .meta(userAuth)
        .input(UsageTotalsQuerySchema)
        .output(UsageTotalsSchema),
      detail: oc
        .route({ method: "GET", path: "/settings/usage/detail" })
        .meta(userAuth)
        .input(UsageDetailQuerySchema)
        .output(UsageDetailPageSchema),
    },
  },
} as const;

export type AuthContract = typeof authContract;
