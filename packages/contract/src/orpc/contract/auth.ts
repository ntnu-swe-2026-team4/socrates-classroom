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
    accounts: devOc.route({ method: "GET", path: "/dev/accounts", summary: "Fixture accounts with their classrooms (dev only)", tags: ["dev"] }).output(DevAccountsSchema),
    login: devOc.route({ method: "POST", path: "/dev/login", summary: "Login as a fixture account (dev only)", tags: ["dev"] }).input(DevLoginInputSchema).output(UserSchema),
  },
  auth: {
    login: publicOc.route({ method: "POST", path: "/auth/login", summary: "Login with email and password", tags: ["auth"] }).input(LoginInputSchema).output(UserSchema),
    register: publicOc.route({ method: "POST", path: "/auth/register", summary: "Register into a classroom via invite code", tags: ["auth"] }).input(RegisterInputSchema).output(UserSchema),
    signup: publicOc.route({ method: "POST", path: "/auth/signup", summary: "Self-registration without a classroom", tags: ["auth"] }).input(SignupInputSchema).output(UserSchema),
    logout: exemptSessionOc.route({ method: "POST", path: "/auth/logout", successStatus: 204, summary: "Clear the session cookie", tags: ["auth"] }).output(z.void()),
    providers: publicOc.route({ method: "GET", path: "/auth/providers", summary: "Enabled OAuth providers (capability probe)", tags: ["auth"] }).output(OAuthProvidersSchema),
    emailVerify: publicOc
      .route({ method: "POST", path: "/auth/email/verify", successStatus: 204, summary: "Verify the email address with the token from the verification mail", tags: ["auth"] })
      .input(EmailVerifyInputSchema)
      .output(z.void()),
    emailVerifyResend: exemptSessionOc.route({ method: "POST", path: "/auth/email/verify/resend", successStatus: 204, summary: "Resend the verification mail", tags: ["auth"] }).output(z.void()),
    passwordForgot: publicOc
      .route({ method: "POST", path: "/auth/password/forgot", successStatus: 204, summary: "Request a password reset mail (always 204)", tags: ["auth"] })
      .input(PasswordForgotInputSchema)
      .output(z.void()),
    passwordReset: publicOc
      .route({ method: "POST", path: "/auth/password/reset", successStatus: 204, summary: "Set a new password with a reset token", tags: ["auth"] })
      .input(PasswordResetInputSchema)
      .output(z.void()),
    emailChangeVerify: publicOc
      .route({ method: "POST", path: "/auth/email/change/verify", successStatus: 204, summary: "Confirm an email change with the token from the change mail", tags: ["auth"] })
      .input(EmailVerifyInputSchema)
      .output(z.void()),
    reauthPassword: userOc
      .route({ method: "POST", path: "/auth/reauth/password", summary: "Refresh the sudo window with the password", tags: ["identity"] })
      .input(ReauthPasswordInputSchema)
      .output(ReauthResultSchema),
    reauthOauthStart: userOc
      .route({ method: "POST", path: "/auth/reauth/oauth/{provider}/start", summary: "Refresh the sudo window via an already-linked OAuth identity", tags: ["identity"] })
      .input(providerParam.extend(OAuthStartInputSchema.shape))
      .output(OAuthStartResultSchema),
  },
  me: {
    get: exemptSessionOc.route({ method: "GET", path: "/me", summary: "Current session user", tags: ["profile"] }).output(UserSchema.nullable()),
    update: userOc.route({ method: "PATCH", path: "/me", summary: "Update display name, language, or avatar", tags: ["profile"] }).input(ProfileUpdateInputSchema).output(ProfileSchema),
    profile: userOc.route({ method: "GET", path: "/me/profile", summary: "Display profile", tags: ["profile"] }).output(ProfileSchema),
    preferences: {
      get: userOc.route({ method: "GET", path: "/me/preferences", summary: "Interface preferences stored on the account (only keys ever written)", tags: ["profile"] }).output(PreferencesSchema),
      update: userOc
        .route({ method: "PATCH", path: "/me/preferences", summary: "Merge changed interface preferences into the account (at least one key)", tags: ["profile"] })
        .input(PreferencesPatchSchema)
        .output(PreferencesSchema),
    },
    avatar: {
      upload: userOc.route({ method: "POST", path: "/me/avatar", summary: "Upload an avatar image (binary body)", tags: ["profile"] }).input(z.instanceof(File)).output(ProfileSchema),
      remove: userOc.route({ method: "DELETE", path: "/me/avatar", successStatus: 204, summary: "Remove the avatar image", tags: ["profile"] }).output(z.void()),
    },
    password: userOc.route({ method: "POST", path: "/me/password", successStatus: 204, summary: "Change the password (reauth protected)", tags: ["profile"] }).input(PasswordChangeInputSchema).output(z.void()),
    emailChange: userOc
      .route({ method: "POST", path: "/me/email/change", successStatus: 204, summary: "Start an email change (reauth protected)", tags: ["auth"] })
      .input(EmailChangeInputSchema)
      .output(z.void()),
    emailChangeCancel: exemptSessionOc
      .route({ method: "POST", path: "/me/email/change/cancel", successStatus: 204, summary: "Cancel a pending email change (by session or cancel token)", tags: ["auth"] })
      .input(EmailChangeCancelInputSchema)
      .output(z.void()),
    identities: {
      get: userOc.route({ method: "GET", path: "/me/identities", summary: "Login methods, linked OAuth identities, and reauth state", tags: ["identity"] }).output(IdentitySummarySchema),
      oauthStart: userOc
        .route({ method: "POST", path: "/me/identities/oauth/{provider}/start", summary: "Begin linking an OAuth identity (reauth protected)", tags: ["identity"] })
        .input(providerParam.extend(OAuthStartInputSchema.shape))
        .output(OAuthStartResultSchema),
      bindEmail: userOc
        .route({ method: "POST", path: "/me/identities/email", summary: "Bind an email+password method (reauth protected)", tags: ["identity"] })
        .input(BindEmailInputSchema)
        .output(BindEmailResultSchema),
      unbind: userOc
        .route({ method: "DELETE", path: "/me/identities/{method}", successStatus: 204, summary: "Unbind a login method (never the last one)", tags: ["identity"] })
        .input(z.object({ method: z.string().min(1).max(32) }))
        .output(z.void()),
    },
  },
  avatars: {
    get: userOc
      .route({ method: "GET", path: "/avatars/{userId}/{version}", summary: "Serve an avatar image version", tags: ["profile"] })
      .input(z.object({ userId: z.string().min(1).max(64), version: z.string().min(1).max(32) }))
      .output(z.instanceof(ReadableStream<Uint8Array>)),
  },
  notifications: {
    list: exemptSessionOc.route({ method: "GET", path: "/notifications", summary: "Notification feed (unread null when logged out)", tags: ["notification"] }).output(NotificationFeedSchema),
    seen: userOc.route({ method: "POST", path: "/notifications/seen", successStatus: 204, summary: "Mark the feed as seen", tags: ["notification"] }).output(z.void()),
    adminCreate: adminOc
      .route({ method: "POST", path: "/admin/notifications", successStatus: 201, summary: "Broadcast a notification to all users", tags: ["admin"] })
      .input(NotificationInputSchema)
      .output(NotificationSchema),
  },
  teacherKeys: {
    list: userOc.route({ method: "GET", path: "/settings/keys", summary: "Own BYOK provider keys with usage", tags: ["teacher-keys"] }).output(z.array(TeacherKeyStatusSchema)),
    providers: userOc.route({ method: "GET", path: "/settings/keys/providers", summary: "Keyable providers", tags: ["teacher-keys"] }).output(z.array(ProviderRefSchema)),
    providerModels: userOc
      .route({ method: "GET", path: "/settings/keys/providers/{provider}/models", summary: "Models of a keyable provider", tags: ["teacher-keys"] })
      .input(providerParam)
      .output(z.array(ModelRefSchema)),
    order: userOc
      .route({ method: "PUT", path: "/settings/keys/order", summary: "Order own provider keys", tags: ["teacher-keys"] })
      .input(z.object({ providers: z.array(z.string()).max(50) }))
      .output(KeyOrderEchoSchema),
    providerModelsOrder: userOc
      .route({ method: "PUT", path: "/settings/keys/{provider}/models/order", summary: "Order own models of one provider", tags: ["teacher-keys"] })
      .input(AdminKeyModelOrderInputSchema.extend({ provider: z.string() }))
      .output(ModelOrderEchoSchema),
    modelUpsert: userOc
      .route({ method: "PUT", path: "/settings/keys/{provider}/models", summary: "Add or update a model concurrency cap", tags: ["teacher-keys"] })
      .input(AdminKeyModelInputSchema.extend({ provider: z.string() }))
      .output(TeacherKeyModelEchoSchema),
    modelRemove: userOc
      .route({ method: "DELETE", path: "/settings/keys/{provider}/models/{model}", successStatus: 204, summary: "Remove a model entry", tags: ["teacher-keys"] })
      .input(providerParam.extend({ model: z.string() }))
      .output(z.void()),
    upsert: userOc
      .route({ method: "PUT", path: "/settings/keys/{provider}", summary: "Add or update a provider key / quota", tags: ["teacher-keys"] })
      .input(AdminKeyUpdateInputSchema.and(z.object({ provider: z.string() })))
      .output(TeacherKeyEchoSchema),
    remove: userOc.route({ method: "DELETE", path: "/settings/keys/{provider}", successStatus: 204, summary: "Remove a provider key", tags: ["teacher-keys"] }).input(providerParam).output(z.void()),
  },
  platform: {
    overview: adminOc.route({ method: "GET", path: "/admin/overview", summary: "Platform counters", tags: ["admin"] }).output(AdminOverviewSchema),
    actions: adminOc
      .route({ method: "GET", path: "/admin/actions", summary: "Admin action audit log (paginated)", tags: ["admin"] })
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
      list: adminOc.route({ method: "GET", path: "/admin/users", summary: "All users", tags: ["admin"] }).output(z.array(AdminUserSchema)),
      create: adminOc
        .route({ method: "POST", path: "/admin/users", successStatus: 201, summary: "Create a user", tags: ["admin"] })
        .input(AdminUserCreateInputSchema)
        .output(AdminUserSchema),
      update: adminOc
        .route({ method: "PATCH", path: "/admin/users/{id}", summary: "Enable/disable a user", tags: ["admin"] })
        .input(AdminUserUpdateInputSchema.extend({ id: z.string() }))
        .output(AdminUserSchema),
    },
    settings: {
      get: adminOc.route({ method: "GET", path: "/admin/settings", summary: "Platform report-axes policy", tags: ["admin"] }).output(AdminSettingsSchema),
      update: adminOc
        .route({ method: "PUT", path: "/admin/settings", summary: "Set the platform report-axes policy", tags: ["admin"] })
        .input(AdminSettingsSchema)
        .output(AdminSettingsSchema),
    },
    teacherKeys: {
      list: adminOc.route({ method: "GET", path: "/admin/teacher-keys", summary: "All teacher BYOK keys with usage", tags: ["admin-keys"] }).output(z.array(AdminTeacherKeyStatusSchema)),
      setDisabled: adminOc
        .route({ method: "PATCH", path: "/admin/teacher-keys/{userId}/{provider}", summary: "Enable/disable a teacher key", tags: ["admin-keys"] })
        .input(AdminTeacherKeyDisableInputSchema.extend({ userId: z.string(), provider: z.string() }))
        .output(AdminTeacherKeyToggleSchema),
      platformChain: adminOc.route({ method: "GET", path: "/admin/platform-chain", summary: "Static platform provider chain", tags: ["admin-keys"] }).output(AdminProviderChainSchema),
    },
    keys: {
      list: adminOc.route({ method: "GET", path: "/admin/keys", summary: "All platform keys with usage and ZDR state", tags: ["admin-keys"] }).output(z.array(AdminKeyStatusSchema)),
      providers: adminOc.route({ method: "GET", path: "/admin/keys/providers", summary: "Keyable providers", tags: ["admin-keys"] }).output(z.array(ProviderRefSchema)),
      providerModels: adminOc
        .route({ method: "GET", path: "/admin/keys/providers/{provider}/models", summary: "Models of a keyable provider", tags: ["admin-keys"] })
        .input(providerParam)
        .output(z.array(ModelRefSchema)),
      create: adminOc
        .route({ method: "POST", path: "/admin/keys", successStatus: 201, summary: "Add a platform key", tags: ["admin-keys"] })
        .input(AdminKeyCreateInputSchema)
        .output(AdminKeyStatusSchema),
      order: adminOc
        .route({ method: "PUT", path: "/admin/keys/order", summary: "Order platform keys", tags: ["admin-keys"] })
        .input(AdminKeyOrderInputSchema)
        .output(AdminKeyOrderEchoSchema),
      update: adminOc
        .route({ method: "PUT", path: "/admin/keys/{id}", summary: "Update a platform key / quota", tags: ["admin-keys"] })
        .input(AdminKeyUpdateInputSchema.and(z.object({ id: z.string() })))
        .output(AdminKeyStatusSchema),
      remove: adminOc
        .route({ method: "DELETE", path: "/admin/keys/{id}", successStatus: 204, summary: "Delete a platform key", tags: ["admin-keys"] })
        .input(z.object({ id: z.string() }))
        .output(z.void()),
      modelsOrder: adminOc
        .route({ method: "PUT", path: "/admin/keys/{id}/models/order", summary: "Order models of a platform key", tags: ["admin-keys"] })
        .input(AdminKeyModelOrderInputSchema.extend({ id: z.string() }))
        .output(ModelOrderEchoSchema),
      modelUpsert: adminOc
        .route({ method: "PUT", path: "/admin/keys/{id}/models", summary: "Add or update a model entry of a platform key", tags: ["admin-keys"] })
        .input(AdminKeyModelInputSchema.extend({ id: z.string() }))
        .output(AdminKeyModelEchoSchema),
      zdr: adminOc
        .route({ method: "POST", path: "/admin/keys/{id}/zdr", summary: "Approve ZDR (zero data retention) verification", tags: ["admin-keys"] })
        .input(AdminKeyZdrInputSchema.extend({ id: z.string() }))
        .output(AdminKeyStatusSchema),
      modelRemove: adminOc
        .route({ method: "DELETE", path: "/admin/keys/{id}/models/{model}", successStatus: 204, summary: "Remove a model entry of a platform key", tags: ["admin-keys"] })
        .input(z.object({ id: z.string(), model: z.string() }))
        .output(z.void()),
    },
    usage: {
      series: adminOc
        .route({ method: "GET", path: "/admin/usage/series", summary: "Platform LLM usage time series (bucketed)", tags: ["admin-usage"] })
        .input(AdminUsageSeriesQuerySchema)
        .output(UsageSeriesSchema),
      breakdown: adminOc
        .route({ method: "GET", path: "/admin/usage/breakdown", summary: "Platform LLM usage breakdown by dimension", tags: ["admin-usage"] })
        .input(AdminUsageBreakdownQuerySchema)
        .output(UsageBreakdownSchema),
      totals: adminOc
        .route({ method: "GET", path: "/admin/usage/totals", summary: "Platform LLM usage totals", tags: ["admin-usage"] })
        .input(AdminUsageTotalsQuerySchema)
        .output(UsageTotalsSchema),
      detail: adminOc
        .route({ method: "GET", path: "/admin/usage/detail", summary: "Platform LLM usage detail entries (paginated)", tags: ["admin-usage"] })
        .input(AdminUsageDetailQuerySchema)
        .output(UsageDetailPageSchema),
    },
  },
  settings: {
    usage: {
      series: userOc
        .route({ method: "GET", path: "/settings/usage/series", summary: "Own LLM usage time series (bucketed)", tags: ["usage"] })
        .input(UsageSeriesQuerySchema)
        .output(UsageSeriesSchema),
      breakdown: userOc
        .route({ method: "GET", path: "/settings/usage/breakdown", summary: "Own LLM usage breakdown by dimension", tags: ["usage"] })
        .input(UsageBreakdownQuerySchema)
        .output(UsageBreakdownSchema),
      totals: userOc
        .route({ method: "GET", path: "/settings/usage/totals", summary: "Own LLM usage totals", tags: ["usage"] })
        .input(UsageTotalsQuerySchema)
        .output(UsageTotalsSchema),
      detail: userOc
        .route({ method: "GET", path: "/settings/usage/detail", summary: "Own LLM usage detail entries (paginated)", tags: ["usage"] })
        .input(UsageDetailQuerySchema)
        .output(UsageDetailPageSchema),
    },
  },
} as const;

export type AuthContract = typeof authContract;
