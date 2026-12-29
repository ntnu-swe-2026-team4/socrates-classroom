import { ERROR_CODES, type ErrorCode } from "./contract-base";

export const HTTP_ERROR_STATUSES = [400, 401, 403, 404, 409, 410, 422, 429, 500, 502] as const;
export type HttpErrorStatus = (typeof HTTP_ERROR_STATUSES)[number];

export const HTTP_ERROR_STATUS: Readonly<Record<ErrorCode, HttpErrorStatus>> = {
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  validation: 422,
  rate_limited: 429,
  internal_error: 500,
  join_code_invalid: 404,
  invite_invalid: 404,
  invite_revoked: 410,
  invite_expired: 410,
  tos_required: 422,
  name_taken: 409,
  account_disabled: 403,
  classroom_banned: 403,
  activity_finished: 409,
  activity_running: 409,
  llm_unavailable: 502,
  byok_provider_invalid: 422,
  byok_model_no_tools: 422,
  oauth_unavailable: 409,
  oauth_state_invalid: 400,
  oauth_email_unverified: 403,
  oauth_failed: 400,
  email_taken: 409,
  email_unverified: 403,
  reset_token_invalid: 400,
  verify_token_invalid: 400,
  email_not_set: 409,
  topic_axes_required: 422,
  report_axes_not_allowed: 422,
  reauth_required: 403,
  invalid_credentials: 401,
  password_not_set: 409,
  weak_password: 422,
  common_password: 422,
  password_too_short: 422,
  password_too_long: 422,
  identity_taken: 409,
  provider_already_linked: 409,
  email_already_linked: 409,
  identity_not_found: 404,
  last_login_method: 409,
  last_verified_method: 409,
  reauth_identity_mismatch: 403,
  cancel_token_invalid: 400,
};

export function isErrorCode(code: string): code is ErrorCode {
  return ERROR_CODES.some((candidate) => candidate === code);
}
