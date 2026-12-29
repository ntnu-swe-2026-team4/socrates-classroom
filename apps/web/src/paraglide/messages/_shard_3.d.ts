import type { __ParaglideMessage, __ParaglideOptionalMessage } from "./_shard_types.js";
/**
* | output |
* | --- |
* | "This password has appeared in breach lists. Choose another one." |
*
*/
export const api_err_common_password: __ParaglideOptionalMessage<Api_Err_Common_PasswordInputs>;
/**
* | output |
* | --- |
* | "That conflicts with the current state." |
*
*/
export const api_err_conflict: __ParaglideOptionalMessage<Api_Err_ConflictInputs>;
/**
* | output |
* | --- |
* | "This account already has an email sign-in method. Change the email or password instead." |
*
*/
export const api_err_email_already_linked: __ParaglideOptionalMessage<Api_Err_Email_Already_LinkedInputs>;
/**
* | output |
* | --- |
* | "This account has no email to verify." |
*
*/
export const api_err_email_not_set: __ParaglideOptionalMessage<Api_Err_Email_Not_SetInputs>;
/**
* | output |
* | --- |
* | "This email is already registered. Please sign in instead." |
*
*/
export const api_err_email_taken: __ParaglideOptionalMessage<Api_Err_Email_TakenInputs>;
/**
* | output |
* | --- |
* | "Verify your email first: we sent you a verification link; click it to continue." |
*
*/
export const api_err_email_unverified: __ParaglideOptionalMessage<Api_Err_Email_UnverifiedInputs>;
/**
* | output |
* | --- |
* | "You are not allowed to do that." |
*
*/
export const api_err_forbidden: __ParaglideOptionalMessage<Api_Err_ForbiddenInputs>;
/**
* | output |
* | --- |
* | "This sign-in method is not on your account." |
*
*/
export const api_err_identity_not_found: __ParaglideOptionalMessage<Api_Err_Identity_Not_FoundInputs>;
/**
* | output |
* | --- |
* | "That account is already linked to another user." |
*
*/
export const api_err_identity_taken: __ParaglideOptionalMessage<Api_Err_Identity_TakenInputs>;
/**
* | output |
* | --- |
* | "Something went wrong on the server." |
*
*/
export const api_err_internal_error: __ParaglideOptionalMessage<Api_Err_Internal_ErrorInputs>;
/**
* | output |
* | --- |
* | "That password is not correct." |
*
*/
export const api_err_invalid_credentials: __ParaglideOptionalMessage<Api_Err_Invalid_CredentialsInputs>;
/**
* | output |
* | --- |
* | "This activity invite link has expired." |
*
*/
export const api_err_invite_expired: __ParaglideOptionalMessage<Api_Err_Invite_ExpiredInputs>;
/**
* | output |
* | --- |
* | "This activity invite link is not valid." |
*
*/
export const api_err_invite_invalid: __ParaglideOptionalMessage<Api_Err_Invite_InvalidInputs>;
/**
* | output |
* | --- |
* | "This activity invite link has been revoked." |
*
*/
export const api_err_invite_revoked: __ParaglideOptionalMessage<Api_Err_Invite_RevokedInputs>;
/**
* | output |
* | --- |
* | "This invite link is not valid." |
*
*/
export const api_err_join_code_invalid: __ParaglideOptionalMessage<Api_Err_Join_Code_InvalidInputs>;
/**
* | output |
* | --- |
* | "At least one active admin is required, so this change was not applied." |
*
*/
export const api_err_last_admin: __ParaglideOptionalMessage<Api_Err_Last_AdminInputs>;
/**
* | output |
* | --- |
* | "This is your last sign-in method, so it cannot be removed." |
*
*/
export const api_err_last_login_method: __ParaglideOptionalMessage<Api_Err_Last_Login_MethodInputs>;
/**
* | output |
* | --- |
* | "This is the account's last verified sign-in method. Verify your email before removing it." |
*
*/
export const api_err_last_verified_method: __ParaglideOptionalMessage<Api_Err_Last_Verified_MethodInputs>;
/**
* | output |
* | --- |
* | "Socrates cannot respond right now. Try again." |
*
*/
export const api_err_llm_unavailable: __ParaglideOptionalMessage<Api_Err_Llm_UnavailableInputs>;
/**
* | output |
* | --- |
* | "That name is already taken in this classroom." |
*
*/
export const api_err_name_taken: __ParaglideOptionalMessage<Api_Err_Name_TakenInputs>;
/**
* | output |
* | --- |
* | "Not found." |
*
*/
export const api_err_not_found: __ParaglideOptionalMessage<Api_Err_Not_FoundInputs>;
/**
* | output |
* | --- |
* | "This account's email is not verified." |
*
*/
export const api_err_oauth_email_unverified: __ParaglideOptionalMessage<Api_Err_Oauth_Email_UnverifiedInputs>;
/**
* | output |
* | --- |
* | "Third-party sign-in failed. Please try again." |
*
*/
export const api_err_oauth_failed: __ParaglideOptionalMessage<Api_Err_Oauth_FailedInputs>;
/**
* | output |
* | --- |
* | "The sign-in request expired. Please try again." |
*
*/
export const api_err_oauth_state_invalid: __ParaglideOptionalMessage<Api_Err_Oauth_State_InvalidInputs>;
/**
* | output |
* | --- |
* | "This sign-in method is not available right now." |
*
*/
export const api_err_oauth_unavailable: __ParaglideOptionalMessage<Api_Err_Oauth_UnavailableInputs>;
/**
* | output |
* | --- |
* | "This account has no password. Verify with a linked sign-in method instead." |
*
*/
export const api_err_password_not_set: __ParaglideOptionalMessage<Api_Err_Password_Not_SetInputs>;
/**
* | output |
* | --- |
* | "The password must be at most {max} characters." |
*
*/
export const api_err_password_too_long: __ParaglideMessage<Api_Err_Password_Too_LongInputs>;
/**
* | output |
* | --- |
* | "The password must be at least {min} characters." |
*
*/
export const api_err_password_too_short: __ParaglideMessage<Api_Err_Password_Too_ShortInputs>;
/**
* | output |
* | --- |
* | "You have already linked this sign-in method." |
*
*/
export const api_err_provider_already_linked: __ParaglideOptionalMessage<Api_Err_Provider_Already_LinkedInputs>;
/**
* | output |
* | --- |
* | "Too many requests. Please slow down." |
*
*/
export const api_err_rate_limited: __ParaglideOptionalMessage<Api_Err_Rate_LimitedInputs>;
/**
* | output |
* | --- |
* | "The account you verified with is not the account that is signed in. Try again." |
*
*/
export const api_err_reauth_identity_mismatch: __ParaglideOptionalMessage<Api_Err_Reauth_Identity_MismatchInputs>;
/**
* | output |
* | --- |
* | "Confirm your identity again before changing sign-in methods." |
*
*/
export const api_err_reauth_required: __ParaglideOptionalMessage<Api_Err_Reauth_RequiredInputs>;
/**
* | output |
* | --- |
* | "Only the other way of setting the value axes is allowed right now." |
*
*/
export const api_err_report_axes_not_allowed: __ParaglideOptionalMessage<Api_Err_Report_Axes_Not_AllowedInputs>;
/**
* | output |
* | --- |
* | "This password reset link is invalid or has expired. Please request a new one." |
*
*/
export const api_err_reset_token_invalid: __ParaglideOptionalMessage<Api_Err_Reset_Token_InvalidInputs>;
/**
* | output |
* | --- |
* | "This topic has no value axes yet. Set 1 to 3 first." |
*
*/
export const api_err_topic_axes_required: __ParaglideOptionalMessage<Api_Err_Topic_Axes_RequiredInputs>;
/**
* | output |
* | --- |
* | "You must accept the Terms of Service to continue." |
*
*/
export const api_err_tos_required: __ParaglideOptionalMessage<Api_Err_Tos_RequiredInputs>;
/**
* | output |
* | --- |
* | "Please sign in first." |
*
*/
export const api_err_unauthorized: __ParaglideOptionalMessage<Api_Err_UnauthorizedInputs>;
/**
* | output |
* | --- |
* | "The submitted data is invalid." |
*
*/
export const api_err_validation: __ParaglideOptionalMessage<Api_Err_ValidationInputs>;
/**
* | output |
* | --- |
* | "This email verification link is invalid or has expired." |
*
*/
export const api_err_verify_token_invalid: __ParaglideOptionalMessage<Api_Err_Verify_Token_InvalidInputs>;
/**
* | output |
* | --- |
* | "This password is too easy to guess. Choose another one." |
*
*/
export const api_err_weak_password: __ParaglideOptionalMessage<Api_Err_Weak_PasswordInputs>;
/**
* | output |
* | --- |
* | "詰" |
*
*/
export const app_mark: __ParaglideOptionalMessage<App_MarkInputs>;
/**
* | output |
* | --- |
* | "Socratic Dialogue Classroom" |
*
*/
export const app_sub: __ParaglideOptionalMessage<App_SubInputs>;
/**
* | output |
* | --- |
* | "The report data is corrupted — please retry." |
*
*/
export const bg_task_error_corrupted_report: __ParaglideOptionalMessage<Bg_Task_Error_Corrupted_ReportInputs>;
/**
* | output |
* | --- |
* | "Generation failed — please retry." |
*
*/
export const bg_task_error_generation_failed: __ParaglideOptionalMessage<Bg_Task_Error_Generation_FailedInputs>;
/**
* | output |
* | --- |
* | "Generation timed out — please retry." |
*
*/
export const bg_task_error_generation_timeout: __ParaglideOptionalMessage<Bg_Task_Error_Generation_TimeoutInputs>;
/**
* | output |
* | --- |
* | "The AI service is temporarily unavailable — please retry." |
*
*/
export const bg_task_error_llm_unavailable: __ParaglideOptionalMessage<Bg_Task_Error_Llm_UnavailableInputs>;
/**
* | output |
* | --- |
* | "Open topics" |
*
*/
export const bg_task_open_topics: __ParaglideOptionalMessage<Bg_Task_Open_TopicsInputs>;
/**
* | output |
* | --- |
* | "{n}% complete" |
*
*/
export const bg_task_progress: __ParaglideMessage<Bg_Task_ProgressInputs>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Api_Err_Common_PasswordInputs = {};
export type Api_Err_ConflictInputs = {};
export type Api_Err_Email_Already_LinkedInputs = {};
export type Api_Err_Email_Not_SetInputs = {};
export type Api_Err_Email_TakenInputs = {};
export type Api_Err_Email_UnverifiedInputs = {};
export type Api_Err_ForbiddenInputs = {};
export type Api_Err_Identity_Not_FoundInputs = {};
export type Api_Err_Identity_TakenInputs = {};
export type Api_Err_Internal_ErrorInputs = {};
export type Api_Err_Invalid_CredentialsInputs = {};
export type Api_Err_Invite_ExpiredInputs = {};
export type Api_Err_Invite_InvalidInputs = {};
export type Api_Err_Invite_RevokedInputs = {};
export type Api_Err_Join_Code_InvalidInputs = {};
export type Api_Err_Last_AdminInputs = {};
export type Api_Err_Last_Login_MethodInputs = {};
export type Api_Err_Last_Verified_MethodInputs = {};
export type Api_Err_Llm_UnavailableInputs = {};
export type Api_Err_Name_TakenInputs = {};
export type Api_Err_Not_FoundInputs = {};
export type Api_Err_Oauth_Email_UnverifiedInputs = {};
export type Api_Err_Oauth_FailedInputs = {};
export type Api_Err_Oauth_State_InvalidInputs = {};
export type Api_Err_Oauth_UnavailableInputs = {};
export type Api_Err_Password_Not_SetInputs = {};
export type Api_Err_Password_Too_LongInputs = { max: NonNullable<unknown> };
export type Api_Err_Password_Too_ShortInputs = { min: NonNullable<unknown> };
export type Api_Err_Provider_Already_LinkedInputs = {};
export type Api_Err_Rate_LimitedInputs = {};
export type Api_Err_Reauth_Identity_MismatchInputs = {};
export type Api_Err_Reauth_RequiredInputs = {};
export type Api_Err_Report_Axes_Not_AllowedInputs = {};
export type Api_Err_Reset_Token_InvalidInputs = {};
export type Api_Err_Topic_Axes_RequiredInputs = {};
export type Api_Err_Tos_RequiredInputs = {};
export type Api_Err_UnauthorizedInputs = {};
export type Api_Err_ValidationInputs = {};
export type Api_Err_Verify_Token_InvalidInputs = {};
export type Api_Err_Weak_PasswordInputs = {};
export type App_MarkInputs = {};
export type App_SubInputs = {};
export type Bg_Task_Error_Corrupted_ReportInputs = {};
export type Bg_Task_Error_Generation_FailedInputs = {};
export type Bg_Task_Error_Generation_TimeoutInputs = {};
export type Bg_Task_Error_Llm_UnavailableInputs = {};
export type Bg_Task_Open_TopicsInputs = {};
export type Bg_Task_ProgressInputs = { n: NonNullable<unknown> };
