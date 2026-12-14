import type { __ParaglideMessage, __ParaglideOptionalMessage } from "./_shard_types.js";
/**
* | output |
* | --- |
* | "System topic deleted." |
*
*/
export const admin_topic_removed: __ParaglideOptionalMessage<Admin_Topic_RemovedInputs>;
/**
* | output |
* | --- |
* | "Translation queued." |
*
*/
export const admin_topic_retried: __ParaglideOptionalMessage<Admin_Topic_RetriedInputs>;
/**
* | output |
* | --- |
* | "Retry translation" |
*
*/
export const admin_topic_retry: __ParaglideOptionalMessage<Admin_Topic_RetryInputs>;
/**
* | output |
* | --- |
* | "Retry translation for {title}" |
*
*/
export const admin_topic_retry_label: __ParaglideMessage<Admin_Topic_Retry_LabelInputs>;
/**
* | output |
* | --- |
* | "There are no translations to retry." |
*
*/
export const admin_topic_retry_not_needed: __ParaglideOptionalMessage<Admin_Topic_Retry_Not_NeededInputs>;
/**
* | output |
* | --- |
* | "Same as topic" |
*
*/
export const admin_topic_same_language: __ParaglideOptionalMessage<Admin_Topic_Same_LanguageInputs>;
/**
* | output |
* | --- |
* | "Save topic" |
*
*/
export const admin_topic_save: __ParaglideOptionalMessage<Admin_Topic_SaveInputs>;
/**
* | output |
* | --- |
* | "System topic saved." |
*
*/
export const admin_topic_saved: __ParaglideOptionalMessage<Admin_Topic_SavedInputs>;
/**
* | output |
* | --- |
* | "Statement" |
*
*/
export const admin_topic_statement: __ParaglideOptionalMessage<Admin_Topic_StatementInputs>;
/**
* | output |
* | --- |
* | "Failed" |
*
*/
export const admin_topic_status_failed: __ParaglideOptionalMessage<Admin_Topic_Status_FailedInputs>;
/**
* | output |
* | --- |
* | "Pending" |
*
*/
export const admin_topic_status_pending: __ParaglideOptionalMessage<Admin_Topic_Status_PendingInputs>;
/**
* | output |
* | --- |
* | "Ready" |
*
*/
export const admin_topic_status_ready: __ParaglideOptionalMessage<Admin_Topic_Status_ReadyInputs>;
/**
* | output |
* | --- |
* | "Not queued" |
*
*/
export const admin_topic_status_unqueued: __ParaglideOptionalMessage<Admin_Topic_Status_UnqueuedInputs>;
/**
* | output |
* | --- |
* | "Summary" |
*
*/
export const admin_topic_summary: __ParaglideOptionalMessage<Admin_Topic_SummaryInputs>;
/**
* | output |
* | --- |
* | "Topic title" |
*
*/
export const admin_topic_title: __ParaglideOptionalMessage<Admin_Topic_TitleInputs>;
/**
* | output |
* | --- |
* | "Translation status" |
*
*/
export const admin_topic_translations: __ParaglideOptionalMessage<Admin_Topic_TranslationsInputs>;
/**
* | output |
* | --- |
* | "This account is disabled. Contact an administrator." |
*
*/
export const api_err_account_disabled: __ParaglideOptionalMessage<Api_Err_Account_DisabledInputs>;
/**
* | output |
* | --- |
* | "This activity has finished." |
*
*/
export const api_err_activity_finished: __ParaglideOptionalMessage<Api_Err_Activity_FinishedInputs>;
/**
* | output |
* | --- |
* | "This model cannot call tools, so ending a discussion, violation reports and report generation would not work. Choose another model." |
*
*/
export const api_err_byok_model_no_tools: __ParaglideOptionalMessage<Api_Err_Byok_Model_No_ToolsInputs>;
/**
* | output |
* | --- |
* | "This provider is not supported." |
*
*/
export const api_err_byok_provider_invalid: __ParaglideOptionalMessage<Api_Err_Byok_Provider_InvalidInputs>;
/**
* | output |
* | --- |
* | "This email-change cancellation link is invalid or has expired." |
*
*/
export const api_err_cancel_token_invalid: __ParaglideOptionalMessage<Api_Err_Cancel_Token_InvalidInputs>;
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
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Admin_Topic_RemovedInputs = {};
export type Admin_Topic_RetriedInputs = {};
export type Admin_Topic_RetryInputs = {};
export type Admin_Topic_Retry_LabelInputs = { title: NonNullable<unknown> };
export type Admin_Topic_Retry_Not_NeededInputs = {};
export type Admin_Topic_Same_LanguageInputs = {};
export type Admin_Topic_SaveInputs = {};
export type Admin_Topic_SavedInputs = {};
export type Admin_Topic_StatementInputs = {};
export type Admin_Topic_Status_FailedInputs = {};
export type Admin_Topic_Status_PendingInputs = {};
export type Admin_Topic_Status_ReadyInputs = {};
export type Admin_Topic_Status_UnqueuedInputs = {};
export type Admin_Topic_SummaryInputs = {};
export type Admin_Topic_TitleInputs = {};
export type Admin_Topic_TranslationsInputs = {};
export type Api_Err_Account_DisabledInputs = {};
export type Api_Err_Activity_FinishedInputs = {};
export type Api_Err_Byok_Model_No_ToolsInputs = {};
export type Api_Err_Byok_Provider_InvalidInputs = {};
export type Api_Err_Cancel_Token_InvalidInputs = {};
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
export type Api_Err_Provider_Already_LinkedInputs = {};
export type Api_Err_Rate_LimitedInputs = {};
export type Api_Err_Reauth_Identity_MismatchInputs = {};
