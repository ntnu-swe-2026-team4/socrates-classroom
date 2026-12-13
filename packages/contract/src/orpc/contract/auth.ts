import { z } from "zod";
import {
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
  OAuthStartInputSchema,
  OAuthStartResultSchema,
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
  UserSchema,
} from "../../index";
import {
  AdminActionPageSchema,
  AdminKeyOrderEchoSchema,
  AdminTeacherKeyToggleSchema,
  KeyOrderEchoSchema,
  ModelOrderEchoSchema,
  ModelRefSchema,
  ProviderRefSchema,
} from "../../http-schemas";
import { adminOc, devOc, exemptSessionOc, publicOc, userOc } from "../base";

const providerParam = z.object({ provider: z.string().min(1).max(32) });

export const authContract = {
  dev: {
    accounts: devOc.route({ method: "GET", path: "/dev/accounts" }).output(DevAccountsSchema),
    login: devOc.route({ method: "POST", path: "/dev/login" }).input(DevLoginInputSchema).output(UserSchema),
  },
  auth: {
    login: publicOc.route({ method: "POST", path: "/auth/login" }).input(LoginInputSchema).output(UserSchema),
    register: publicOc.route({ method: "POST", path: "/auth/register" }).input(RegisterInputSchema).output(UserSchema),
    signup: publicOc.route({ method: "POST", path: "/auth/signup" }).input(SignupInputSchema).output(UserSchema),
    logout: exemptSessionOc.route({ method: "POST", path: "/auth/logout", successStatus: 204 }).output(z.void()),
    providers: publicOc.route({ method: "GET", path: "/auth/providers" }).output(OAuthProvidersSchema),
    emailVerify: publicOc
      .route({ method: "POST", path: "/auth/email/verify", successStatus: 204 })
      .input(EmailVerifyInputSchema)
      .output(z.void()),
    emailVerifyResend: exemptSessionOc.route({ method: "POST", path: "/auth/email/verify/resend", successStatus: 204 }).output(z.void()),
    passwordForgot: publicOc
      .route({ method: "POST", path: "/auth/password/forgot", successStatus: 204 })
      .input(PasswordForgotInputSchema)
      .output(z.void()),
    passwordReset: publicOc
      .route({ method: "POST", path: "/auth/password/reset", successStatus: 204 })
      .input(PasswordResetInputSchema)
      .output(z.void()),
    emailChangeVerify: publicOc
      .route({ method: "POST", path: "/auth/email/change/verify", successStatus: 204 })
      .input(EmailVerifyInputSchema)
      .output(z.void()),
    reauthPassword: userOc
      .route({ method: "POST", path: "/auth/reauth/password" })
      .input(ReauthPasswordInputSchema)
      .output(ReauthResultSchema),
    reauthOauthStart: userOc
      .route({ method: "POST", path: "/auth/reauth/oauth/{provider}/start" })
      .input(providerParam.extend(OAuthStartInputSchema.shape))
      .output(OAuthStartResultSchema),
  },
  me: {
    get: exemptSessionOc.route({ method: "GET", path: "/me" }).output(UserSchema.nullable()),
    update: userOc.route({ method: "PATCH", path: "/me" }).input(ProfileUpdateInputSchema).output(ProfileSchema),
    profile: userOc.route({ method: "GET", path: "/me/profile" }).output(ProfileSchema),
    preferences: {
      get: userOc.route({ method: "GET", path: "/me/preferences" }).output(PreferencesSchema),
      update: userOc
        .route({ method: "PATCH", path: "/me/preferences" })
        .input(PreferencesPatchSchema)
        .output(PreferencesSchema),
    },
    avatar: {
      upload: userOc.route({ method: "POST", path: "/me/avatar" }).input(z.instanceof(File)).output(ProfileSchema),
      remove: userOc.route({ method: "DELETE", path: "/me/avatar", successStatus: 204 }).output(z.void()),
    },
    password: userOc.route({ method: "POST", path: "/me/password", successStatus: 204 }).input(PasswordChangeInputSchema).output(z.void()),
    emailChange: userOc
      .route({ method: "POST", path: "/me/email/change", successStatus: 204 })
      .input(EmailChangeInputSchema)
      .output(z.void()),
    emailChangeCancel: exemptSessionOc
      .route({ method: "POST", path: "/me/email/change/cancel", successStatus: 204 })
      .input(EmailChangeCancelInputSchema)
      .output(z.void()),
    identities: {
      get: userOc.route({ method: "GET", path: "/me/identities" }).output(IdentitySummarySchema),
      oauthStart: userOc
        .route({ method: "POST", path: "/me/identities/oauth/{provider}/start" })
        .input(providerParam.extend(OAuthStartInputSchema.shape))
        .output(OAuthStartResultSchema),
      bindEmail: userOc
        .route({ method: "POST", path: "/me/identities/email" })
        .input(BindEmailInputSchema)
        .output(BindEmailResultSchema),
      unbind: userOc
        .route({ method: "DELETE", path: "/me/identities/{method}", successStatus: 204 })
        .input(z.object({ method: z.string().min(1).max(32) }))
        .output(z.void()),
    },
  },
  avatars: {
    get: userOc
      .route({ method: "GET", path: "/avatars/{userId}/{version}" })
      .input(z.object({ userId: z.string().min(1).max(64), version: z.string().min(1).max(32) }))
      .output(z.instanceof(ReadableStream<Uint8Array>)),
  },
  notifications: {
    list: exemptSessionOc.route({ method: "GET", path: "/notifications" }).output(NotificationFeedSchema),
    seen: userOc.route({ method: "POST", path: "/notifications/seen", successStatus: 204 }).output(z.void()),
    adminCreate: adminOc
      .route({ method: "POST", path: "/admin/notifications", successStatus: 201 })
      .input(NotificationInputSchema)
      .output(NotificationSchema),
  },
  teacherKeys: {
    list: userOc.route({ method: "GET", path: "/settings/keys" }).output(z.array(TeacherKeyStatusSchema)),
    providers: userOc.route({ method: "GET", path: "/settings/keys/providers" }).output(z.array(ProviderRefSchema)),
    providerModels: userOc
      .route({ method: "GET", path: "/settings/keys/providers/{provider}/models" })
      .input(providerParam)
      .output(z.array(ModelRefSchema)),
    order: userOc
      .route({ method: "PUT", path: "/settings/keys/order" })
      .input(z.object({ providers: z.array(z.string()).max(50) }))
      .output(KeyOrderEchoSchema),
    providerModelsOrder: userOc
      .route({ method: "PUT", path: "/settings/keys/{provider}/models/order" })
      .input(AdminKeyModelOrderInputSchema.extend({ provider: z.string() }))
      .output(ModelOrderEchoSchema),
    modelUpsert: userOc
      .route({ method: "PUT", path: "/settings/keys/{provider}/models" })
      .input(AdminKeyModelInputSchema.extend({ provider: z.string() }))
      .output(TeacherKeyModelEchoSchema),
    modelRemove: userOc
      .route({ method: "DELETE", path: "/settings/keys/{provider}/models/{model}", successStatus: 204 })
      .input(providerParam.extend({ model: z.string() }))
      .output(z.void()),
    upsert: userOc
      .route({ method: "PUT", path: "/settings/keys/{provider}" })
      .input(AdminKeyUpdateInputSchema.and(z.object({ provider: z.string() })))
      .output(TeacherKeyEchoSchema),
    remove: userOc.route({ method: "DELETE", path: "/settings/keys/{provider}", successStatus: 204 }).input(providerParam).output(z.void()),
  },
  platform: {
    overview: adminOc.route({ method: "GET", path: "/admin/overview" }).output(AdminOverviewSchema),
    actions: adminOc
      .route({ method: "GET", path: "/admin/actions" })
      .input(
        z.object({
          limit: z.coerce.number().int().min(1).max(100).default(30),
          cursor: z.coerce.number().int().min(0).optional(),
          since: z.iso.datetime({ precision: 3 }).optional(),
          until: z.iso.datetime({ precision: 3 }).optional(),
          target: z.string().trim().min(1).max(200).optional(),
        }),
      )
      .output(AdminActionPageSchema),
    users: {
      list: adminOc.route({ method: "GET", path: "/admin/users" }).output(z.array(AdminUserSchema)),
      create: adminOc
        .route({ method: "POST", path: "/admin/users", successStatus: 201 })
        .input(AdminUserCreateInputSchema)
        .output(AdminUserSchema),
      update: adminOc
        .route({ method: "PATCH", path: "/admin/users/{id}" })
        .input(AdminUserUpdateInputSchema.extend({ id: z.string() }))
        .output(AdminUserSchema),
    },
    settings: {
      get: adminOc.route({ method: "GET", path: "/admin/settings" }).output(AdminSettingsSchema),
      update: adminOc
        .route({ method: "PUT", path: "/admin/settings" })
        .input(AdminSettingsSchema)
        .output(AdminSettingsSchema),
    },
    teacherKeys: {
      list: adminOc.route({ method: "GET", path: "/admin/teacher-keys" }).output(z.array(AdminTeacherKeyStatusSchema)),
      setDisabled: adminOc
        .route({ method: "PATCH", path: "/admin/teacher-keys/{userId}/{provider}" })
        .input(AdminTeacherKeyDisableInputSchema.extend({ userId: z.string(), provider: z.string() }))
        .output(AdminTeacherKeyToggleSchema),
      platformChain: adminOc.route({ method: "GET", path: "/admin/platform-chain" }).output(AdminProviderChainSchema),
    },
    keys: {
      list: adminOc.route({ method: "GET", path: "/admin/keys" }).output(z.array(AdminKeyStatusSchema)),
      providers: adminOc.route({ method: "GET", path: "/admin/keys/providers" }).output(z.array(ProviderRefSchema)),
      providerModels: adminOc
        .route({ method: "GET", path: "/admin/keys/providers/{provider}/models" })
        .input(providerParam)
        .output(z.array(ModelRefSchema)),
      create: adminOc
        .route({ method: "POST", path: "/admin/keys", successStatus: 201 })
        .input(AdminKeyCreateInputSchema)
        .output(AdminKeyStatusSchema),
      order: adminOc
        .route({ method: "PUT", path: "/admin/keys/order" })
        .input(AdminKeyOrderInputSchema)
        .output(AdminKeyOrderEchoSchema),
      update: adminOc
        .route({ method: "PUT", path: "/admin/keys/{id}" })
        .input(AdminKeyUpdateInputSchema.and(z.object({ id: z.string() })))
        .output(AdminKeyStatusSchema),
      remove: adminOc
        .route({ method: "DELETE", path: "/admin/keys/{id}", successStatus: 204 })
        .input(z.object({ id: z.string() }))
        .output(z.void()),
      modelsOrder: adminOc
        .route({ method: "PUT", path: "/admin/keys/{id}/models/order" })
        .input(AdminKeyModelOrderInputSchema.extend({ id: z.string() }))
        .output(ModelOrderEchoSchema),
      modelUpsert: adminOc
        .route({ method: "PUT", path: "/admin/keys/{id}/models" })
        .input(AdminKeyModelInputSchema.extend({ id: z.string() }))
        .output(AdminKeyModelEchoSchema),
      zdr: adminOc
        .route({ method: "POST", path: "/admin/keys/{id}/zdr" })
        .input(AdminKeyZdrInputSchema.extend({ id: z.string() }))
        .output(AdminKeyStatusSchema),
      modelRemove: adminOc
        .route({ method: "DELETE", path: "/admin/keys/{id}/models/{model}", successStatus: 204 })
        .input(z.object({ id: z.string(), model: z.string() }))
        .output(z.void()),
    },
    usage: {
      series: adminOc
        .route({ method: "GET", path: "/admin/usage/series" })
        .input(AdminUsageSeriesQuerySchema)
        .output(UsageSeriesSchema),
      breakdown: adminOc
        .route({ method: "GET", path: "/admin/usage/breakdown" })
        .input(AdminUsageBreakdownQuerySchema)
        .output(UsageBreakdownSchema),
      totals: adminOc
        .route({ method: "GET", path: "/admin/usage/totals" })
        .input(AdminUsageTotalsQuerySchema)
        .output(UsageTotalsSchema),
      detail: adminOc
        .route({ method: "GET", path: "/admin/usage/detail" })
        .input(AdminUsageDetailQuerySchema)
        .output(UsageDetailPageSchema),
    },
  },
  settings: {
    usage: {
      series: userOc
        .route({ method: "GET", path: "/settings/usage/series" })
        .input(UsageSeriesQuerySchema)
        .output(UsageSeriesSchema),
      breakdown: userOc
        .route({ method: "GET", path: "/settings/usage/breakdown" })
        .input(UsageBreakdownQuerySchema)
        .output(UsageBreakdownSchema),
      totals: userOc
        .route({ method: "GET", path: "/settings/usage/totals" })
        .input(UsageTotalsQuerySchema)
        .output(UsageTotalsSchema),
      detail: userOc
        .route({ method: "GET", path: "/settings/usage/detail" })
        .input(UsageDetailQuerySchema)
        .output(UsageDetailPageSchema),
    },
  },
} as const;

export type AuthContract = typeof authContract;
