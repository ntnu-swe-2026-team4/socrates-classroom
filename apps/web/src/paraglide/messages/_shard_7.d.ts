import type { __ParaglideMessage, __ParaglideOptionalMessage } from "./_shard_types.js";
/**
* | output |
* | --- |
* | "That conflicts with the current state." |
*
*/
export const error_conflict: __ParaglideOptionalMessage<Error_ConflictInputs>;
/**
* | output |
* | --- |
* | "This account already has an email sign-in method. Change the email or password instead." |
*
*/
export const error_email_already_linked: __ParaglideOptionalMessage<Error_Email_Already_LinkedInputs>;
/**
* | output |
* | --- |
* | "This account has no email to verify." |
*
*/
export const error_email_not_set: __ParaglideOptionalMessage<Error_Email_Not_SetInputs>;
/**
* | output |
* | --- |
* | "This email is already registered. Please sign in instead." |
*
*/
export const error_email_taken: __ParaglideOptionalMessage<Error_Email_TakenInputs>;
/**
* | output |
* | --- |
* | "Verify your email first: we sent you a verification link; click it to continue." |
*
*/
export const error_email_unverified: __ParaglideOptionalMessage<Error_Email_UnverifiedInputs>;
/**
* | output |
* | --- |
* | "You are not allowed to do that." |
*
*/
export const error_forbidden: __ParaglideOptionalMessage<Error_ForbiddenInputs>;
/**
* | output |
* | --- |
* | "This sign-in method is not on your account." |
*
*/
export const error_identity_not_found: __ParaglideOptionalMessage<Error_Identity_Not_FoundInputs>;
/**
* | output |
* | --- |
* | "That account is already linked to another user." |
*
*/
export const error_identity_taken: __ParaglideOptionalMessage<Error_Identity_TakenInputs>;
/**
* | output |
* | --- |
* | "Something went wrong on the server." |
*
*/
export const error_internal_error: __ParaglideOptionalMessage<Error_Internal_ErrorInputs>;
/**
* | output |
* | --- |
* | "That password is not correct." |
*
*/
export const error_invalid_credentials: __ParaglideOptionalMessage<Error_Invalid_CredentialsInputs>;
/**
* | output |
* | --- |
* | "This activity invite link has expired." |
*
*/
export const error_invite_expired: __ParaglideOptionalMessage<Error_Invite_ExpiredInputs>;
/**
* | output |
* | --- |
* | "This activity invite link is not valid." |
*
*/
export const error_invite_invalid: __ParaglideOptionalMessage<Error_Invite_InvalidInputs>;
/**
* | output |
* | --- |
* | "This activity invite link has been revoked." |
*
*/
export const error_invite_revoked: __ParaglideOptionalMessage<Error_Invite_RevokedInputs>;
/**
* | output |
* | --- |
* | "This invite link is not valid." |
*
*/
export const error_join_code_invalid: __ParaglideOptionalMessage<Error_Join_Code_InvalidInputs>;
/**
* | output |
* | --- |
* | "This is your last sign-in method, so it cannot be removed." |
*
*/
export const error_last_login_method: __ParaglideOptionalMessage<Error_Last_Login_MethodInputs>;
/**
* | output |
* | --- |
* | "This is the account's last verified sign-in method. Verify your email before removing it." |
*
*/
export const error_last_verified_method: __ParaglideOptionalMessage<Error_Last_Verified_MethodInputs>;
/**
* | output |
* | --- |
* | "Socrates cannot respond right now. Try again." |
*
*/
export const error_llm_unavailable: __ParaglideOptionalMessage<Error_Llm_UnavailableInputs>;
/**
* | output |
* | --- |
* | "That name is already taken in this classroom." |
*
*/
export const error_name_taken: __ParaglideOptionalMessage<Error_Name_TakenInputs>;
/**
* | output |
* | --- |
* | "Not found." |
*
*/
export const error_not_found: __ParaglideOptionalMessage<Error_Not_FoundInputs>;
/**
* | output |
* | --- |
* | "This account's email is not verified." |
*
*/
export const error_oauth_email_unverified: __ParaglideOptionalMessage<Error_Oauth_Email_UnverifiedInputs>;
/**
* | output |
* | --- |
* | "Third-party sign-in failed. Please try again." |
*
*/
export const error_oauth_failed: __ParaglideOptionalMessage<Error_Oauth_FailedInputs>;
/**
* | output |
* | --- |
* | "The sign-in request expired. Please try again." |
*
*/
export const error_oauth_state_invalid: __ParaglideOptionalMessage<Error_Oauth_State_InvalidInputs>;
/**
* | output |
* | --- |
* | "This sign-in method is not available right now." |
*
*/
export const error_oauth_unavailable: __ParaglideOptionalMessage<Error_Oauth_UnavailableInputs>;
/**
* | output |
* | --- |
* | "This account has no password. Verify with a linked sign-in method instead." |
*
*/
export const error_password_not_set: __ParaglideOptionalMessage<Error_Password_Not_SetInputs>;
/**
* | output |
* | --- |
* | "You have already linked this sign-in method." |
*
*/
export const error_provider_already_linked: __ParaglideOptionalMessage<Error_Provider_Already_LinkedInputs>;
/**
* | output |
* | --- |
* | "Too many requests. Please slow down." |
*
*/
export const error_rate_limited: __ParaglideOptionalMessage<Error_Rate_LimitedInputs>;
/**
* | output |
* | --- |
* | "The account you verified with is not the account that is signed in. Try again." |
*
*/
export const error_reauth_identity_mismatch: __ParaglideOptionalMessage<Error_Reauth_Identity_MismatchInputs>;
/**
* | output |
* | --- |
* | "Confirm your identity again before changing sign-in methods." |
*
*/
export const error_reauth_required: __ParaglideOptionalMessage<Error_Reauth_RequiredInputs>;
/**
* | output |
* | --- |
* | "Only the other way of setting the value axes is allowed right now." |
*
*/
export const error_report_axes_not_allowed: __ParaglideOptionalMessage<Error_Report_Axes_Not_AllowedInputs>;
/**
* | output |
* | --- |
* | "This password reset link is invalid or has expired. Please request a new one." |
*
*/
export const error_reset_token_invalid: __ParaglideOptionalMessage<Error_Reset_Token_InvalidInputs>;
/**
* | output |
* | --- |
* | "This topic has no value axes yet. Set 1 to 3 first." |
*
*/
export const error_topic_axes_required: __ParaglideOptionalMessage<Error_Topic_Axes_RequiredInputs>;
/**
* | output |
* | --- |
* | "You must accept the Terms of Service to continue." |
*
*/
export const error_tos_required: __ParaglideOptionalMessage<Error_Tos_RequiredInputs>;
/**
* | output |
* | --- |
* | "Please sign in first." |
*
*/
export const error_unauthorized: __ParaglideOptionalMessage<Error_UnauthorizedInputs>;
/**
* | output |
* | --- |
* | "The submitted data is invalid." |
*
*/
export const error_validation: __ParaglideOptionalMessage<Error_ValidationInputs>;
/**
* | output |
* | --- |
* | "This email verification link is invalid or has expired." |
*
*/
export const error_verify_token_invalid: __ParaglideOptionalMessage<Error_Verify_Token_InvalidInputs>;
/**
* | output |
* | --- |
* | "Teacher tools" |
*
*/
export const eyebrow_teacher: __ParaglideOptionalMessage<Eyebrow_TeacherInputs>;
/**
* | output |
* | --- |
* | "Enter the email you signed up with and we will send you a link to reset your password." |
*
*/
export const forgot_hint: __ParaglideOptionalMessage<Forgot_HintInputs>;
/**
* | output |
* | --- |
* | "If an account uses this email, we have sent a reset link. It expires in {minutes} minutes." |
*
*/
export const forgot_sent: __ParaglideMessage<Forgot_SentInputs>;
/**
* | output |
* | --- |
* | "Send reset link" |
*
*/
export const forgot_submit: __ParaglideOptionalMessage<Forgot_SubmitInputs>;
/**
* | output |
* | --- |
* | "Forgot your password?" |
*
*/
export const forgot_title: __ParaglideOptionalMessage<Forgot_TitleInputs>;
/**
* | output |
* | --- |
* | "Good afternoon" |
*
*/
export const greet_afternoon: __ParaglideOptionalMessage<Greet_AfternoonInputs>;
/**
* | output |
* | --- |
* | "Good evening" |
*
*/
export const greet_evening: __ParaglideOptionalMessage<Greet_EveningInputs>;
/**
* | output |
* | --- |
* | "Good morning" |
*
*/
export const greet_morning: __ParaglideOptionalMessage<Greet_MorningInputs>;
/**
* | output |
* | --- |
* | "It's late" |
*
*/
export const greet_night: __ParaglideOptionalMessage<Greet_NightInputs>;
/**
* | output |
* | --- |
* | "Good afternoon" |
*
*/
export const greet_noon: __ParaglideOptionalMessage<Greet_NoonInputs>;
/**
* | output |
* | --- |
* | "Guest" |
*
*/
export const guest_badge: __ParaglideOptionalMessage<Guest_BadgeInputs>;
/**
* | output |
* | --- |
* | "That activity has ended, so your guest pass has expired. Enter a new invite code to join again, or create an account." |
*
*/
export const guest_expired_notice: __ParaglideOptionalMessage<Guest_Expired_NoticeInputs>;
/**
* | output |
* | --- |
* | "Leave activity" |
*
*/
export const guest_leave_activity: __ParaglideOptionalMessage<Guest_Leave_ActivityInputs>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Error_ConflictInputs = {};
export type Error_Email_Already_LinkedInputs = {};
export type Error_Email_Not_SetInputs = {};
export type Error_Email_TakenInputs = {};
export type Error_Email_UnverifiedInputs = {};
export type Error_ForbiddenInputs = {};
export type Error_Identity_Not_FoundInputs = {};
export type Error_Identity_TakenInputs = {};
export type Error_Internal_ErrorInputs = {};
export type Error_Invalid_CredentialsInputs = {};
export type Error_Invite_ExpiredInputs = {};
export type Error_Invite_InvalidInputs = {};
export type Error_Invite_RevokedInputs = {};
export type Error_Join_Code_InvalidInputs = {};
export type Error_Last_Login_MethodInputs = {};
export type Error_Last_Verified_MethodInputs = {};
export type Error_Llm_UnavailableInputs = {};
export type Error_Name_TakenInputs = {};
export type Error_Not_FoundInputs = {};
export type Error_Oauth_Email_UnverifiedInputs = {};
export type Error_Oauth_FailedInputs = {};
export type Error_Oauth_State_InvalidInputs = {};
export type Error_Oauth_UnavailableInputs = {};
export type Error_Password_Not_SetInputs = {};
export type Error_Provider_Already_LinkedInputs = {};
export type Error_Rate_LimitedInputs = {};
export type Error_Reauth_Identity_MismatchInputs = {};
export type Error_Reauth_RequiredInputs = {};
export type Error_Report_Axes_Not_AllowedInputs = {};
export type Error_Reset_Token_InvalidInputs = {};
export type Error_Topic_Axes_RequiredInputs = {};
export type Error_Tos_RequiredInputs = {};
export type Error_UnauthorizedInputs = {};
export type Error_ValidationInputs = {};
export type Error_Verify_Token_InvalidInputs = {};
export type Eyebrow_TeacherInputs = {};
export type Forgot_HintInputs = {};
export type Forgot_SentInputs = { minutes: NonNullable<unknown> };
export type Forgot_SubmitInputs = {};
export type Forgot_TitleInputs = {};
export type Greet_AfternoonInputs = {};
export type Greet_EveningInputs = {};
export type Greet_MorningInputs = {};
export type Greet_NightInputs = {};
export type Greet_NoonInputs = {};
export type Guest_BadgeInputs = {};
export type Guest_Expired_NoticeInputs = {};
export type Guest_Leave_ActivityInputs = {};
