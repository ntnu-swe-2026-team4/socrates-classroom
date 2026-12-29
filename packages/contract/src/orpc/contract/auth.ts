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
  AdminHealthSchema,
  AdminOverviewSchema,
  AdminProviderChainSchema,
  AdminSettingsSchema,
  AdminTeacherKeyDisableInputSchema,
  AdminTeacherKeyStatusSchema,
  AdminUsageBreakdownQuerySchema,
  AdminUsageDetailQuerySchema,
  AdminUsageSeriesQuerySchema,
  AdminUsageTotalsQuerySchema,
  AdminUserBulkCreateInputSchema,
  AdminUserBulkCreateResultSchema,
  AdminUserCreateInputSchema,
  AdminUserListQuerySchema,
  AdminUserSchema,
  AdminUserSetAdminInputSchema,
  AdminUserUpdateInputSchema,
  BindEmailInputSchema,
  BindEmailResultSchema,
  DevAccountsSchema,
  DevLoginInputSchema,
  EmailChangeCancelInputSchema,
  EmailChangeInputSchema,
  EmailVerifyInfoSchema,
  EmailVerifyInputSchema,
  EmailVerifyTargetSchema,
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
  RoutingBindingsInputSchema,
  RoutingBindingsSchema,
  RoutingGroupInputSchema,
  RoutingGroupSchema,
  RoutingGroupUpdateInputSchema,
  RoutingMembersInputSchema,
  RoutingSettingsSchema,
  SignupInputSchema,
  SignupResultSchema,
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
import { adminOc, claimedOc, devOc, exemptSessionOc, noLimit, perIp, perUser, publicOc, userOc } from "../base";

const providerParam = z.object({ provider: z.string().min(1).max(32) });

export const authContract = {
  dev: {
    accounts: devOc(noLimit("dev-only"))
      .route({
        method: "GET",
        path: "/dev/accounts",
        summary: "Fixture accounts with their classrooms (dev only)",
        tags: ["dev"],
        successDescription: "Fixture accounts",
      })
      .output(DevAccountsSchema),
    login: devOc(noLimit("dev-only"))
      .route({
        method: "POST",
        path: "/dev/login",
        summary: "Login as a fixture account (dev only)",
        tags: ["dev"],
        successDescription: "Session started",
      })
      .input(DevLoginInputSchema)
      .output(UserSchema),
  },
  auth: {
    login: publicOc(perIp("login", 30))
      .route({
        method: "POST",
        path: "/auth/login",
        summary: "Login with email and password",
        tags: ["auth"],
        successDescription: "Session cookie issued",
      })
      .input(LoginInputSchema)
      .output(UserSchema),
    register: publicOc(perIp("register", 10))
      .route({
        method: "POST",
        path: "/auth/register",
        summary: "Register into a classroom via invite code",
        tags: ["auth"],
        successDescription: "Account created, session issued",
      })
      .input(RegisterInputSchema)
      .output(UserSchema),
    signup: publicOc(perIp("register", 10))
      .route({
        method: "POST",
        path: "/auth/signup",
        summary: "Self-registration, enrolling into the default classroom when one is live",
        tags: ["auth"],
        successDescription: "Account created, session issued",
      })
      .input(SignupInputSchema)
      .output(SignupResultSchema),
    logout: exemptSessionOc(noLimit("session-scoped idempotent sign-out"))
      .route({
        method: "POST",
        path: "/auth/logout",
        successStatus: 204,
        summary: "Clear the session cookie",
        tags: ["auth"],
      })
      .output(z.void()),
    providers: publicOc(noLimit("public config read"))
      .route({
        method: "GET",
        path: "/auth/providers",
        summary: "Enabled OAuth providers (capability probe)",
        tags: ["auth"],
        successDescription: "Configured providers",
      })
      .output(OAuthProvidersSchema),
    emailVerify: publicOc(perIp("email-verify", 30))
      .route({
        method: "POST",
        path: "/auth/email/verify",
        successStatus: 204,
        summary: "Verify the email address with the token from the verification mail",
        tags: ["auth"],
      })
      .input(EmailVerifyInputSchema)
      .output(z.void()),
    emailVerifyInfo: publicOc(perIp("email-verify", 30))
      .route({
        method: "POST",
        path: "/auth/email/verify/info",
        summary: "Account bound to a verification token, without consuming it",
        tags: ["auth"],
        successDescription: "Account name and email the token verifies",
      })
      .input(EmailVerifyInputSchema)
      .output(EmailVerifyInfoSchema),
    emailVerifyTarget: exemptSessionOc(perIp("email-verify-target", 30))
      .route({
        method: "GET",
        path: "/auth/email/verify/target",
        summary: "Address the current session's verification mail targets",
        tags: ["auth"],
        successDescription: "Sign-in email, null for accounts without one",
      })
      .output(EmailVerifyTargetSchema),
    emailVerifyResend: exemptSessionOc(perIp("email-verify-resend", 5))
      .route({
        method: "POST",
        path: "/auth/email/verify/resend",
        successStatus: 204,
        summary: "Resend the verification mail",
        tags: ["auth"],
      })
      .output(z.void()),
    passwordForgot: publicOc(perIp("password-forgot", 5))
      .route({
        method: "POST",
        path: "/auth/password/forgot",
        successStatus: 204,
        summary: "Request a password reset mail (always 204)",
        tags: ["auth"],
      })
      .input(PasswordForgotInputSchema)
      .output(z.void()),
    passwordReset: publicOc(perIp("password-reset", 10))
      .route({
        method: "POST",
        path: "/auth/password/reset",
        successStatus: 204,
        summary: "Set a new password with a reset token",
        tags: ["auth"],
      })
      .input(PasswordResetInputSchema)
      .output(z.void()),
    emailChangeVerify: publicOc(perIp("email-change-verify", 10))
      .route({
        method: "POST",
        path: "/auth/email/change/verify",
        successStatus: 204,
        summary: "Confirm a pending email change or email bind with the token from the verification mail",
        tags: ["auth"],
      })
      .input(EmailVerifyInputSchema)
      .output(z.void()),
    reauthPassword: userOc(perIp("reauth", 10))
      .route({
        method: "POST",
        path: "/auth/reauth/password",
        summary: "Refresh the sudo window with the password",
        tags: ["identity"],
        successDescription: "Reauth expiry",
      })
      .input(ReauthPasswordInputSchema)
      .output(ReauthResultSchema),
    reauthOauthStart: userOc(perIp("oauth", 30))
      .route({
        method: "POST",
        path: "/auth/reauth/oauth/{provider}/start",
        summary: "Refresh the sudo window via an already-linked OAuth identity",
        tags: ["identity"],
        successDescription: "Provider authorization URL",
      })
      .input(providerParam.extend(OAuthStartInputSchema.shape))
      .output(OAuthStartResultSchema),
  },
  me: {
    get: exemptSessionOc(noLimit("session identity read"))
      .route({ method: "GET", path: "/me", summary: "Current session user", tags: ["profile"] })
      .output(UserSchema.nullable()),
    update: userOc(perUser("profile-update", 30))
      .route({
        method: "PATCH",
        path: "/me",
        summary: "Update display name, language, or avatar",
        tags: ["profile"],
        successDescription: "Updated profile",
      })
      .input(ProfileUpdateInputSchema)
      .output(ProfileSchema),
    profile: userOc(noLimit("own profile read"))
      .route({
        method: "GET",
        path: "/me/profile",
        summary: "Display profile",
        tags: ["profile"],
        successDescription: "Profile",
      })
      .output(ProfileSchema),
    preferences: {
      get: userOc(noLimit("own preferences read"))
        .route({
          method: "GET",
          path: "/me/preferences",
          summary: "Interface preferences stored on the account (only keys ever written)",
          tags: ["profile"],
          successDescription: "Stored preferences, missing keys were never set",
        })
        .output(PreferencesSchema),
      update: userOc(perUser("preferences-update", 15))
        .route({
          method: "PATCH",
          path: "/me/preferences",
          summary: "Merge changed interface preferences into the account (at least one key)",
          tags: ["profile"],
          successDescription: "Full stored preferences after the merge",
        })
        .input(PreferencesPatchSchema)
        .output(PreferencesSchema),
    },
    avatar: {
      upload: userOc(perUser("avatar-upload", 20))
        .route({
          method: "POST",
          path: "/me/avatar",
          summary: "Upload an avatar image (binary body)",
          tags: ["profile"],
          successDescription: "Profile with new image avatar",
        })
        .input(z.instanceof(File))
        .output(ProfileSchema),
      remove: userOc(perUser("avatar-remove", 20))
        .route({
          method: "DELETE",
          path: "/me/avatar",
          successStatus: 204,
          summary: "Remove the avatar image",
          tags: ["profile"],
        })
        .output(z.void()),
    },
    delete: userOc(perUser("account-delete", 5))
      .route({
        method: "DELETE",
        path: "/me",
        successStatus: 204,
        summary: "Delete the account (reauth protected, irreversible)",
        tags: ["profile"],
        successDescription: "Account deleted and session cleared",
      })
      .output(z.void()),
    password: userOc(perUser("password-change", 5))
      .route({
        method: "POST",
        path: "/me/password",
        successStatus: 204,
        summary: "Change the password (reauth protected)",
        tags: ["profile"],
      })
      .input(PasswordChangeInputSchema)
      .output(z.void()),
    emailChange: userOc(perUser("email-change", 10))
      .route({
        method: "POST",
        path: "/me/email/change",
        successStatus: 204,
        summary: "Start an email change (reauth protected)",
        tags: ["auth"],
      })
      .input(EmailChangeInputSchema)
      .output(z.void()),
    emailChangeCancel: exemptSessionOc(perIp("email-change-cancel", 10))
      .route({
        method: "POST",
        path: "/me/email/change/cancel",
        successStatus: 204,
        summary: "Cancel a pending email change or email bind (by session or cancel token)",
        tags: ["auth"],
      })
      .input(EmailChangeCancelInputSchema)
      .output(z.void()),
    identities: {
      get: userOc(noLimit("own identities read"))
        .route({
          method: "GET",
          path: "/me/identities",
          summary: "Login methods, linked OAuth identities, and reauth state",
          tags: ["identity"],
          successDescription: "Identity summary",
        })
        .output(IdentitySummarySchema),
      oauthStart: userOc(perIp("oauth", 30))
        .route({
          method: "POST",
          path: "/me/identities/oauth/{provider}/start",
          summary: "Begin linking an OAuth identity (reauth protected)",
          tags: ["identity"],
          successDescription: "Provider authorization URL",
        })
        .input(providerParam.extend(OAuthStartInputSchema.shape))
        .output(OAuthStartResultSchema),
      bindEmail: userOc(perUser("identity-bind", 10))
        .route({
          method: "POST",
          path: "/me/identities/email",
          summary:
            "Stage an email+password method; it takes effect once the mailed link is confirmed (reauth protected)",
          tags: ["identity"],
          successDescription: "Staged email (pending verification)",
        })
        .input(BindEmailInputSchema)
        .output(BindEmailResultSchema),
      unbind: userOc(perUser("identity-unbind", 10))
        .route({
          method: "DELETE",
          path: "/me/identities/{method}",
          successStatus: 204,
          summary: "Unbind a login method (never the last one)",
          tags: ["identity"],
        })
        .input(z.object({ method: z.string().min(1).max(32) }))
        .output(z.void()),
    },
  },
  avatars: {
    get: userOc(noLimit("public avatar read"))
      .route({
        method: "GET",
        path: "/avatars/{userId}/{version}",
        summary: "Serve an avatar image version",
        tags: ["profile"],
        successDescription: "Avatar image (image/jpeg)",
      })
      .input(z.object({ userId: z.string().min(1).max(64), version: z.string().min(1).max(32) }))
      .output(z.instanceof(ReadableStream<Uint8Array>)),
  },
  notifications: {
    list: exemptSessionOc(noLimit("own feed read"))
      .route({
        method: "GET",
        path: "/notifications",
        summary: "Notification feed (unread null when logged out)",
        tags: ["notification"],
        successDescription: "Feed",
      })
      .output(NotificationFeedSchema),
    seen: userOc(noLimit("idempotent own-feed write"))
      .route({
        method: "POST",
        path: "/notifications/seen",
        successStatus: 204,
        summary: "Mark the feed as seen",
        tags: ["notification"],
      })
      .output(z.void()),
    adminCreate: adminOc(perIp("admin-create-notification", 30))
      .route({
        method: "POST",
        path: "/admin/notifications",
        successStatus: 201,
        summary: "Broadcast a notification to all users",
        tags: ["admin"],
        successDescription: "Notification created",
      })
      .input(NotificationInputSchema)
      .output(NotificationSchema),
  },
  teacherKeys: {
    list: claimedOc(noLimit("read-only"))
      .route({
        method: "GET",
        path: "/settings/keys",
        summary: "Own BYOK provider keys with usage",
        tags: ["teacher-keys"],
      })
      .output(z.array(TeacherKeyStatusSchema)),
    providers: claimedOc(noLimit("read-only"))
      .route({ method: "GET", path: "/settings/keys/providers", summary: "Keyable providers", tags: ["teacher-keys"] })
      .output(z.array(ProviderRefSchema)),
    providerModels: claimedOc(noLimit("read-only"))
      .route({
        method: "GET",
        path: "/settings/keys/providers/{provider}/models",
        summary: "Models of a keyable provider",
        tags: ["teacher-keys"],
      })
      .input(providerParam)
      .output(z.array(ModelRefSchema)),
    order: claimedOc(noLimit("own teacher-key write"))
      .route({
        method: "PUT",
        path: "/settings/keys/order",
        summary: "Order own provider keys",
        tags: ["teacher-keys"],
        successDescription: "Applied order",
      })
      .input(z.object({ providers: z.array(z.string()).max(50) }))
      .output(KeyOrderEchoSchema),
    providerModelsOrder: claimedOc(noLimit("own teacher-key write"))
      .route({
        method: "PUT",
        path: "/settings/keys/{provider}/models/order",
        summary: "Order own models of one provider",
        tags: ["teacher-keys"],
        successDescription: "Applied order",
      })
      .input(AdminKeyModelOrderInputSchema.extend({ provider: z.string() }))
      .output(ModelOrderEchoSchema),
    modelUpsert: claimedOc(noLimit("own teacher-key write"))
      .route({
        method: "PUT",
        path: "/settings/keys/{provider}/models",
        summary: "Add or update a model concurrency cap",
        tags: ["teacher-keys"],
        successDescription: "Model echo",
      })
      .input(AdminKeyModelInputSchema.extend({ provider: z.string() }))
      .output(TeacherKeyModelEchoSchema),
    modelRemove: claimedOc(noLimit("own teacher-key write"))
      .route({
        method: "DELETE",
        path: "/settings/keys/{provider}/models/{model}",
        successStatus: 204,
        summary: "Remove a model entry",
        tags: ["teacher-keys"],
      })
      .input(providerParam.extend({ model: z.string() }))
      .output(z.void()),
    upsert: claimedOc(noLimit("own teacher-key write"))
      .route({
        method: "PUT",
        path: "/settings/keys/{provider}",
        summary: "Add or update a provider key / quota",
        tags: ["teacher-keys"],
        successDescription: "Key echo",
      })
      .input(AdminKeyUpdateInputSchema.and(z.object({ provider: z.string() })))
      .output(TeacherKeyEchoSchema),
    remove: claimedOc(noLimit("own teacher-key write"))
      .route({
        method: "DELETE",
        path: "/settings/keys/{provider}",
        successStatus: 204,
        summary: "Remove a provider key",
        tags: ["teacher-keys"],
      })
      .input(providerParam)
      .output(z.void()),
  },
  routing: {
    settings: claimedOc(noLimit("read-only"))
      .route({
        method: "GET",
        path: "/settings/routing",
        summary: "Own routing groups and traffic class bindings",
        tags: ["routing"],
        successDescription: "Routing groups with members and bindings",
      })
      .output(RoutingSettingsSchema),
    groupCreate: claimedOc(noLimit("own routing write"))
      .route({
        method: "POST",
        path: "/settings/routing/groups",
        summary: "Create a routing group (order strategy)",
        tags: ["routing"],
        successDescription: "Created group",
      })
      .input(RoutingGroupInputSchema)
      .output(RoutingGroupSchema),
    groupRename: claimedOc(noLimit("own routing write"))
      .route({
        method: "PUT",
        path: "/settings/routing/groups/{id}",
        summary: "Rename a routing group",
        tags: ["routing"],
        successDescription: "Updated group",
      })
      .input(RoutingGroupUpdateInputSchema.extend({ id: z.string() }))
      .output(RoutingGroupSchema),
    groupDelete: claimedOc(noLimit("own routing write"))
      .route({
        method: "DELETE",
        path: "/settings/routing/groups/{id}",
        successStatus: 204,
        summary: "Delete a routing group (members and bindings cascade)",
        tags: ["routing"],
      })
      .input(z.object({ id: z.string() }))
      .output(z.void()),
    groupMembers: claimedOc(noLimit("own routing write"))
      .route({
        method: "PUT",
        path: "/settings/routing/groups/{id}/members",
        summary: "Replace a routing group's members in order",
        tags: ["routing"],
        successDescription: "Group with applied member order",
      })
      .input(RoutingMembersInputSchema.extend({ id: z.string() }))
      .output(RoutingGroupSchema),
    bindings: claimedOc(noLimit("own routing write"))
      .route({
        method: "PUT",
        path: "/settings/routing/bindings",
        summary: "Bind groups to traffic classes (null falls back to the key chain)",
        tags: ["routing"],
        successDescription: "Applied bindings",
      })
      .input(RoutingBindingsInputSchema)
      .output(RoutingBindingsSchema),
  },
  platform: {
    overview: adminOc(noLimit("admin read-only"))
      .route({
        method: "GET",
        path: "/admin/overview",
        summary: "Platform counters",
        tags: ["admin"],
        successDescription: "Overview",
      })
      .output(AdminOverviewSchema),
    systemHealth: adminOc(noLimit("admin read-only"))
      .route({
        method: "GET",
        path: "/admin/health",
        summary: "AI dependency health and D1 storage usage",
        tags: ["admin"],
        successDescription: "System health",
      })
      .output(AdminHealthSchema),
    actions: adminOc(noLimit("admin read-only"))
      .route({
        method: "GET",
        path: "/admin/actions",
        summary: "Admin action audit log (paginated)",
        tags: ["admin"],
        successDescription: "Action page",
      })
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
      list: adminOc(noLimit("admin read-only"))
        .route({ method: "GET", path: "/admin/users", summary: "Search or list users", tags: ["admin"] })
        .input(AdminUserListQuerySchema)
        .output(z.array(AdminUserSchema)),
      create: adminOc(perIp("admin-create-user", 30))
        .route({
          method: "POST",
          path: "/admin/users",
          successStatus: 201,
          summary: "Create a user",
          tags: ["admin"],
          successDescription: "User created",
        })
        .input(AdminUserCreateInputSchema)
        .output(AdminUserSchema),
      bulk: adminOc(perIp("admin-create-user-bulk", 10))
        .route({
          method: "POST",
          path: "/admin/users/bulk",
          summary: "Bulk-create users; rows without a password get a one-time temporary password",
          tags: ["admin"],
          successDescription: "Per-row create result",
        })
        .input(AdminUserBulkCreateInputSchema)
        .output(AdminUserBulkCreateResultSchema),
      update: adminOc(noLimit("admin-gated write"))
        .route({
          method: "PATCH",
          path: "/admin/users/{id}",
          summary: "Enable/disable a user",
          tags: ["admin"],
          successDescription: "User updated",
        })
        .input(AdminUserUpdateInputSchema.extend({ id: z.string() }))
        .output(AdminUserSchema),
      setAdmin: adminOc(perUser("admin-user-role", 30))
        .route({
          method: "PATCH",
          path: "/admin/users/{id}/admin",
          summary: "Promote or demote a user",
          tags: ["admin"],
          successDescription: "User updated",
        })
        .input(AdminUserSetAdminInputSchema.extend({ id: z.string() }))
        .output(AdminUserSchema),
    },
    settings: {
      get: adminOc(noLimit("admin read-only"))
        .route({
          method: "GET",
          path: "/admin/settings",
          summary: "Platform report-axes policy",
          tags: ["admin"],
          successDescription: "Settings",
        })
        .output(AdminSettingsSchema),
      update: adminOc(noLimit("admin-gated write"))
        .route({
          method: "PUT",
          path: "/admin/settings",
          summary: "Set the platform report-axes policy",
          tags: ["admin"],
          successDescription: "Settings updated",
        })
        .input(AdminSettingsSchema)
        .output(AdminSettingsSchema),
    },
    teacherKeys: {
      list: adminOc(noLimit("admin read-only"))
        .route({
          method: "GET",
          path: "/admin/teacher-keys",
          summary: "All teacher BYOK keys with usage",
          tags: ["admin-keys"],
        })
        .output(z.array(AdminTeacherKeyStatusSchema)),
      setDisabled: adminOc(perIp("admin-teacher-key-toggle", 30))
        .route({
          method: "PATCH",
          path: "/admin/teacher-keys/{userId}/{provider}",
          summary: "Enable/disable a teacher key",
          tags: ["admin-keys"],
          successDescription: "Disable state",
        })
        .input(AdminTeacherKeyDisableInputSchema.extend({ userId: z.string(), provider: z.string() }))
        .output(AdminTeacherKeyToggleSchema),
      platformChain: adminOc(noLimit("admin read-only"))
        .route({
          method: "GET",
          path: "/admin/platform-chain",
          summary: "Static platform provider chain",
          tags: ["admin-keys"],
          successDescription: "Provider chain",
        })
        .output(AdminProviderChainSchema),
    },
    keys: {
      list: adminOc(noLimit("admin read-only"))
        .route({
          method: "GET",
          path: "/admin/keys",
          summary: "All platform keys with usage and ZDR state",
          tags: ["admin-keys"],
        })
        .output(z.array(AdminKeyStatusSchema)),
      providers: adminOc(noLimit("admin read-only"))
        .route({ method: "GET", path: "/admin/keys/providers", summary: "Keyable providers", tags: ["admin-keys"] })
        .output(z.array(ProviderRefSchema)),
      providerModels: adminOc(noLimit("admin read-only"))
        .route({
          method: "GET",
          path: "/admin/keys/providers/{provider}/models",
          summary: "Models of a keyable provider",
          tags: ["admin-keys"],
        })
        .input(providerParam)
        .output(z.array(ModelRefSchema)),
      create: adminOc(perIp("admin-create-key", 30))
        .route({
          method: "POST",
          path: "/admin/keys",
          successStatus: 201,
          summary: "Add a platform key",
          tags: ["admin-keys"],
          successDescription: "Key created",
        })
        .input(AdminKeyCreateInputSchema)
        .output(AdminKeyStatusSchema),
      order: adminOc(noLimit("admin-gated write"))
        .route({
          method: "PUT",
          path: "/admin/keys/order",
          summary: "Order platform keys",
          tags: ["admin-keys"],
          successDescription: "Applied order",
        })
        .input(AdminKeyOrderInputSchema)
        .output(AdminKeyOrderEchoSchema),
      update: adminOc(perIp("admin-update-key", 30))
        .route({
          method: "PUT",
          path: "/admin/keys/{id}",
          summary: "Update a platform key / quota",
          tags: ["admin-keys"],
          successDescription: "Key updated",
        })
        .input(AdminKeyUpdateInputSchema.and(z.object({ id: z.string() })))
        .output(AdminKeyStatusSchema),
      remove: adminOc(noLimit("admin-gated write"))
        .route({
          method: "DELETE",
          path: "/admin/keys/{id}",
          successStatus: 204,
          summary: "Delete a platform key",
          tags: ["admin-keys"],
        })
        .input(z.object({ id: z.string() }))
        .output(z.void()),
      modelsOrder: adminOc(noLimit("admin-gated write"))
        .route({
          method: "PUT",
          path: "/admin/keys/{id}/models/order",
          summary: "Order models of a platform key",
          tags: ["admin-keys"],
          successDescription: "Applied order",
        })
        .input(AdminKeyModelOrderInputSchema.extend({ id: z.string() }))
        .output(ModelOrderEchoSchema),
      modelUpsert: adminOc(noLimit("admin-gated write"))
        .route({
          method: "PUT",
          path: "/admin/keys/{id}/models",
          summary: "Add or update a model entry of a platform key",
          tags: ["admin-keys"],
          successDescription: "Model echo",
        })
        .input(AdminKeyModelInputSchema.extend({ id: z.string() }))
        .output(AdminKeyModelEchoSchema),
      zdr: adminOc(perIp("admin-zdr-approve", 30))
        .route({
          method: "POST",
          path: "/admin/keys/{id}/zdr",
          summary: "Approve ZDR (zero data retention) verification",
          tags: ["admin-keys"],
          successDescription: "Key with approved ZDR",
        })
        .input(AdminKeyZdrInputSchema.extend({ id: z.string() }))
        .output(AdminKeyStatusSchema),
      modelRemove: adminOc(noLimit("admin-gated write"))
        .route({
          method: "DELETE",
          path: "/admin/keys/{id}/models/{model}",
          successStatus: 204,
          summary: "Remove a model entry of a platform key",
          tags: ["admin-keys"],
        })
        .input(z.object({ id: z.string(), model: z.string() }))
        .output(z.void()),
    },
    usage: {
      series: adminOc(noLimit("admin read-only"))
        .route({
          method: "GET",
          path: "/admin/usage/series",
          summary: "Platform LLM usage time series (bucketed)",
          tags: ["admin-usage"],
          successDescription: "Usage series points",
        })
        .input(AdminUsageSeriesQuerySchema)
        .output(UsageSeriesSchema),
      breakdown: adminOc(noLimit("admin read-only"))
        .route({
          method: "GET",
          path: "/admin/usage/breakdown",
          summary: "Platform LLM usage breakdown by dimension",
          tags: ["admin-usage"],
          successDescription: "Usage breakdown items",
        })
        .input(AdminUsageBreakdownQuerySchema)
        .output(UsageBreakdownSchema),
      totals: adminOc(noLimit("admin read-only"))
        .route({
          method: "GET",
          path: "/admin/usage/totals",
          summary: "Platform LLM usage totals",
          tags: ["admin-usage"],
          successDescription: "Usage totals",
        })
        .input(AdminUsageTotalsQuerySchema)
        .output(UsageTotalsSchema),
      detail: adminOc(noLimit("admin read-only"))
        .route({
          method: "GET",
          path: "/admin/usage/detail",
          summary: "Platform LLM usage detail entries (paginated)",
          tags: ["admin-usage"],
          successDescription: "Usage detail page",
        })
        .input(AdminUsageDetailQuerySchema)
        .output(UsageDetailPageSchema),
    },
  },
  settings: {
    usage: {
      series: userOc(noLimit("read-only"))
        .route({
          method: "GET",
          path: "/settings/usage/series",
          summary: "Own LLM usage time series (bucketed)",
          tags: ["usage"],
          successDescription: "Usage series points",
        })
        .input(UsageSeriesQuerySchema)
        .output(UsageSeriesSchema),
      breakdown: userOc(noLimit("read-only"))
        .route({
          method: "GET",
          path: "/settings/usage/breakdown",
          summary: "Own LLM usage breakdown by dimension",
          tags: ["usage"],
          successDescription: "Usage breakdown items",
        })
        .input(UsageBreakdownQuerySchema)
        .output(UsageBreakdownSchema),
      totals: userOc(noLimit("read-only"))
        .route({
          method: "GET",
          path: "/settings/usage/totals",
          summary: "Own LLM usage totals",
          tags: ["usage"],
          successDescription: "Usage totals",
        })
        .input(UsageTotalsQuerySchema)
        .output(UsageTotalsSchema),
      detail: userOc(noLimit("read-only"))
        .route({
          method: "GET",
          path: "/settings/usage/detail",
          summary: "Own LLM usage detail entries (paginated)",
          tags: ["usage"],
          successDescription: "Usage detail page",
        })
        .input(UsageDetailQuerySchema)
        .output(UsageDetailPageSchema),
    },
  },
} as const;

export type AuthContract = typeof authContract;
