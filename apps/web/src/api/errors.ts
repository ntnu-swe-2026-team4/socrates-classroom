import { type ErrorCode, PASSWORD_MAX, PASSWORD_MIN } from "@socrates/contract";
import type { MessageKey, Translate } from "@/i18n";
import { ApiError } from "./client";

export const API_ERROR_KEYS = {
  unauthorized: "api_err_unauthorized",
  forbidden: "api_err_forbidden",
  not_found: "api_err_not_found",
  conflict: "api_err_conflict",
  validation: "api_err_validation",
  rate_limited: "api_err_rate_limited",
  internal_error: "api_err_internal_error",
  join_code_invalid: "api_err_join_code_invalid",
  invite_invalid: "api_err_invite_invalid",
  invite_revoked: "api_err_invite_revoked",
  invite_expired: "api_err_invite_expired",
  tos_required: "api_err_tos_required",
  name_taken: "api_err_name_taken",
  account_disabled: "api_err_account_disabled",
  classroom_banned: "api_err_classroom_banned",
  activity_finished: "api_err_activity_finished",
  activity_running: "api_err_activity_running",
  llm_unavailable: "api_err_llm_unavailable",
  byok_provider_invalid: "api_err_byok_provider_invalid",
  byok_model_no_tools: "api_err_byok_model_no_tools",
  oauth_unavailable: "api_err_oauth_unavailable",
  oauth_state_invalid: "api_err_oauth_state_invalid",
  oauth_email_unverified: "api_err_oauth_email_unverified",
  oauth_failed: "api_err_oauth_failed",
  email_taken: "api_err_email_taken",
  email_unverified: "api_err_email_unverified",
  reset_token_invalid: "api_err_reset_token_invalid",
  verify_token_invalid: "api_err_verify_token_invalid",
  email_not_set: "api_err_email_not_set",
  topic_axes_required: "api_err_topic_axes_required",
  report_axes_not_allowed: "api_err_report_axes_not_allowed",
  reauth_required: "api_err_reauth_required",
  invalid_credentials: "api_err_invalid_credentials",
  password_not_set: "api_err_password_not_set",
  weak_password: "api_err_weak_password",
  common_password: "api_err_common_password",
  password_too_short: "api_err_password_too_short",
  password_too_long: "api_err_password_too_long",
  identity_taken: "api_err_identity_taken",
  provider_already_linked: "api_err_provider_already_linked",
  email_already_linked: "api_err_email_already_linked",
  identity_not_found: "api_err_identity_not_found",
  last_login_method: "api_err_last_login_method",
  last_verified_method: "api_err_last_verified_method",
  reauth_identity_mismatch: "api_err_reauth_identity_mismatch",
  cancel_token_invalid: "api_err_cancel_token_invalid",
} as const satisfies Record<ErrorCode, MessageKey>;

export function apiErrorMessage(t: Translate, error: unknown, fallback: MessageKey = "common_error"): string {
  if (error instanceof ApiError) {
    if (error.code === "password_too_short") {
      return t("api_err_password_too_short", { min: PASSWORD_MIN });
    }
    if (error.code === "password_too_long") {
      return t("api_err_password_too_long", { max: PASSWORD_MAX });
    }
    const key = API_ERROR_KEYS[error.code];
    if (key) return t(key);
  }
  return t(fallback);
}
