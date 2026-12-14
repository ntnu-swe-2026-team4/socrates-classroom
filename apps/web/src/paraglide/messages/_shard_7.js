import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @import { __ParaglideOptions, __ParaglideMessage, __ParaglideOptionalMessage } from './_shard_types.js' */

/**
 * @template I
 * @param {string} name
 * @param {(i: I) => LocalizedString} locale0
 * @param {(i: I) => LocalizedString} locale1
 * @param {(i: I) => LocalizedString} locale2
 * @param {(i: I) => LocalizedString} locale3
 * @returns {__ParaglideMessage<I>}
 */
function __paraglideMessage(name, locale0, locale1, locale2, locale3) {
  /** @type {(inputs: I, options?: __ParaglideOptions) => LocalizedString} */
  const message = (i, options = {}) => {
    const locale = experimentalStaticLocale ?? options.locale ?? getLocale();
    if (locale === "en") return locale1(i);
    if (locale === "es") return locale2(i);
    if (locale === "ja") return locale3(i);
    return locale0(i);
  };
  Object.defineProperty(message, "name", { value: name });
  return message;
}

/**
 * @template I
 * @param {string} name
 * @param {(i: I) => LocalizedString} locale0
 * @param {(i: I) => LocalizedString} locale1
 * @param {(i: I) => LocalizedString} locale2
 * @param {(i: I) => LocalizedString} locale3
 * @returns {__ParaglideOptionalMessage<I>}
 */
function __paraglideOptionalMessage(name, locale0, locale1, locale2, locale3) {
  /** @type {(inputs?: I, options?: __ParaglideOptions) => LocalizedString} */
  const message = (i = /** @type {I} */ ({}), options = {}) => {
    const locale = experimentalStaticLocale ?? options.locale ?? getLocale();
    if (locale === "en") return locale1(i);
    if (locale === "es") return locale2(i);
    if (locale === "ja") return locale3(i);
    return locale0(i);
  };
  Object.defineProperty(message, "name", { value: name });
  return message;
}

/** @typedef {{}} Error_ConflictInputs */

/**
* | output |
* | --- |
* | "That conflicts with the current state." |
**/
const error_conflict = /** @type {__ParaglideOptionalMessage<Error_ConflictInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_conflict", () => /** @type {LocalizedString} */ (`這個動作和目前的狀態衝突。`), () => /** @type {LocalizedString} */ (`That conflicts with the current state.`), () => /** @type {LocalizedString} */ (`Eso entra en conflicto con el estado actual.`), () => /** @type {LocalizedString} */ (`この操作は現在の状態と競合します。`)));
export { error_conflict as "error_conflict" };

/** @typedef {{}} Error_Email_Already_LinkedInputs */

/**
* | output |
* | --- |
* | "This account already has an email sign-in method. Change the email or password instead." |
**/
const error_email_already_linked = /** @type {__ParaglideOptionalMessage<Error_Email_Already_LinkedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_email_already_linked", () => /** @type {LocalizedString} */ (`這個帳號已經有 Email 登入方式，請改用變更信箱或密碼。`), () => /** @type {LocalizedString} */ (`This account already has an email sign-in method. Change the email or password instead.`), () => /** @type {LocalizedString} */ (`Esta cuenta ya tiene acceso con email. Cambia el correo o la contraseña.`), () => /** @type {LocalizedString} */ (`このアカウントには既にメールのサインイン方法があります。メールまたはパスワードの変更をご利用ください。`)));
export { error_email_already_linked as "error_email_already_linked" };

/** @typedef {{}} Error_Email_Not_SetInputs */

/**
* | output |
* | --- |
* | "This account has no email to verify." |
**/
const error_email_not_set = /** @type {__ParaglideOptionalMessage<Error_Email_Not_SetInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_email_not_set", () => /** @type {LocalizedString} */ (`這個帳號沒有 email，不需要驗證。`), () => /** @type {LocalizedString} */ (`This account has no email to verify.`), () => /** @type {LocalizedString} */ (`Esta cuenta no tiene un correo que verificar.`), () => /** @type {LocalizedString} */ (`このアカウントには検証すべきメールアドレスがありません。`)));
export { error_email_not_set as "error_email_not_set" };

/** @typedef {{}} Error_Email_TakenInputs */

/**
* | output |
* | --- |
* | "This email is already registered. Please sign in instead." |
**/
const error_email_taken = /** @type {__ParaglideOptionalMessage<Error_Email_TakenInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_email_taken", () => /** @type {LocalizedString} */ (`這個信箱已經註冊過了，請直接登入。`), () => /** @type {LocalizedString} */ (`This email is already registered. Please sign in instead.`), () => /** @type {LocalizedString} */ (`Este correo ya está registrado. Inicia sesión.`), () => /** @type {LocalizedString} */ (`このメールアドレスは既に登録済みです。サインインしてください。`)));
export { error_email_taken as "error_email_taken" };

/** @typedef {{}} Error_Email_UnverifiedInputs */

/**
* | output |
* | --- |
* | "Verify your email first: we sent you a verification link; click it to continue." |
**/
const error_email_unverified = /** @type {__ParaglideOptionalMessage<Error_Email_UnverifiedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_email_unverified", () => /** @type {LocalizedString} */ (`請先驗證信箱：我們已寄出驗證信，點擊信中的連結後即可繼續使用。`), () => /** @type {LocalizedString} */ (`Verify your email first: we sent you a verification link; click it to continue.`), () => /** @type {LocalizedString} */ (`Verifica tu correo primero: te enviamos un enlace de verificación; ábrelo para continuar.`), () => /** @type {LocalizedString} */ (`まずメールアドレスを検証してください：検証リンクを送信済みです。リンクを開くと続行できます。`)));
export { error_email_unverified as "error_email_unverified" };

/** @typedef {{}} Error_ForbiddenInputs */

/**
* | output |
* | --- |
* | "You are not allowed to do that." |
**/
const error_forbidden = /** @type {__ParaglideOptionalMessage<Error_ForbiddenInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_forbidden", () => /** @type {LocalizedString} */ (`你沒有權限執行這個動作。`), () => /** @type {LocalizedString} */ (`You are not allowed to do that.`), () => /** @type {LocalizedString} */ (`No tienes permiso para hacer eso.`), () => /** @type {LocalizedString} */ (`その操作を行う権限がありません。`)));
export { error_forbidden as "error_forbidden" };

/** @typedef {{}} Error_Identity_Not_FoundInputs */

/**
* | output |
* | --- |
* | "This sign-in method is not on your account." |
**/
const error_identity_not_found = /** @type {__ParaglideOptionalMessage<Error_Identity_Not_FoundInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_identity_not_found", () => /** @type {LocalizedString} */ (`這個登入方式不在你的帳號上。`), () => /** @type {LocalizedString} */ (`This sign-in method is not on your account.`), () => /** @type {LocalizedString} */ (`Este método de acceso no está en tu cuenta.`), () => /** @type {LocalizedString} */ (`そのサインイン方法はあなたのアカウントに登録されていません。`)));
export { error_identity_not_found as "error_identity_not_found" };

/** @typedef {{}} Error_Identity_TakenInputs */

/**
* | output |
* | --- |
* | "That account is already linked to another user." |
**/
const error_identity_taken = /** @type {__ParaglideOptionalMessage<Error_Identity_TakenInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_identity_taken", () => /** @type {LocalizedString} */ (`這個帳號已經綁在另一個使用者身上了。`), () => /** @type {LocalizedString} */ (`That account is already linked to another user.`), () => /** @type {LocalizedString} */ (`Esa cuenta ya está vinculada a otro usuario.`), () => /** @type {LocalizedString} */ (`そのアカウントは既に別のユーザーに紐付いています。`)));
export { error_identity_taken as "error_identity_taken" };

/** @typedef {{}} Error_Internal_ErrorInputs */

/**
* | output |
* | --- |
* | "Something went wrong on the server." |
**/
const error_internal_error = /** @type {__ParaglideOptionalMessage<Error_Internal_ErrorInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_internal_error", () => /** @type {LocalizedString} */ (`伺服器發生錯誤，請稍後再試。`), () => /** @type {LocalizedString} */ (`Something went wrong on the server.`), () => /** @type {LocalizedString} */ (`Algo falló en el servidor.`), () => /** @type {LocalizedString} */ (`サーバーで問題が発生しました。後ほどお試しください。`)));
export { error_internal_error as "error_internal_error" };

/** @typedef {{}} Error_Invalid_CredentialsInputs */

/**
* | output |
* | --- |
* | "That password is not correct." |
**/
const error_invalid_credentials = /** @type {__ParaglideOptionalMessage<Error_Invalid_CredentialsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_invalid_credentials", () => /** @type {LocalizedString} */ (`密碼不正確。`), () => /** @type {LocalizedString} */ (`That password is not correct.`), () => /** @type {LocalizedString} */ (`Esa contraseña no es correcta.`), () => /** @type {LocalizedString} */ (`パスワードが正しくありません。`)));
export { error_invalid_credentials as "error_invalid_credentials" };

/** @typedef {{}} Error_Invite_ExpiredInputs */

/**
* | output |
* | --- |
* | "This activity invite link has expired." |
**/
const error_invite_expired = /** @type {__ParaglideOptionalMessage<Error_Invite_ExpiredInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_invite_expired", () => /** @type {LocalizedString} */ (`這個活動邀請連結已過期。`), () => /** @type {LocalizedString} */ (`This activity invite link has expired.`), () => /** @type {LocalizedString} */ (`Este enlace de invitación a la actividad ha caducado.`), () => /** @type {LocalizedString} */ (`このアクティビティの招待リンクは有効期限が切れています。`)));
export { error_invite_expired as "error_invite_expired" };

/** @typedef {{}} Error_Invite_InvalidInputs */

/**
* | output |
* | --- |
* | "This activity invite link is not valid." |
**/
const error_invite_invalid = /** @type {__ParaglideOptionalMessage<Error_Invite_InvalidInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_invite_invalid", () => /** @type {LocalizedString} */ (`活動邀請連結無效。`), () => /** @type {LocalizedString} */ (`This activity invite link is not valid.`), () => /** @type {LocalizedString} */ (`Este enlace de invitación a la actividad no es válido.`), () => /** @type {LocalizedString} */ (`このアクティビティの招待リンクは無効です。`)));
export { error_invite_invalid as "error_invite_invalid" };

/** @typedef {{}} Error_Invite_RevokedInputs */

/**
* | output |
* | --- |
* | "This activity invite link has been revoked." |
**/
const error_invite_revoked = /** @type {__ParaglideOptionalMessage<Error_Invite_RevokedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_invite_revoked", () => /** @type {LocalizedString} */ (`這個活動邀請連結已被撤回。`), () => /** @type {LocalizedString} */ (`This activity invite link has been revoked.`), () => /** @type {LocalizedString} */ (`Este enlace de invitación a la actividad fue revocado.`), () => /** @type {LocalizedString} */ (`このアクティビティの招待リンクは取り消されました。`)));
export { error_invite_revoked as "error_invite_revoked" };

/** @typedef {{}} Error_Join_Code_InvalidInputs */

/**
* | output |
* | --- |
* | "This invite link is not valid." |
**/
const error_join_code_invalid = /** @type {__ParaglideOptionalMessage<Error_Join_Code_InvalidInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_join_code_invalid", () => /** @type {LocalizedString} */ (`邀請連結無效。`), () => /** @type {LocalizedString} */ (`This invite link is not valid.`), () => /** @type {LocalizedString} */ (`Este enlace de invitación no es válido.`), () => /** @type {LocalizedString} */ (`この招待リンクは無効です。`)));
export { error_join_code_invalid as "error_join_code_invalid" };

/** @typedef {{}} Error_Last_Login_MethodInputs */

/**
* | output |
* | --- |
* | "This is your last sign-in method, so it cannot be removed." |
**/
const error_last_login_method = /** @type {__ParaglideOptionalMessage<Error_Last_Login_MethodInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_last_login_method", () => /** @type {LocalizedString} */ (`這是最後一種登入方式，不能解除綁定。`), () => /** @type {LocalizedString} */ (`This is your last sign-in method, so it cannot be removed.`), () => /** @type {LocalizedString} */ (`Este es tu último método de acceso, así que no se puede quitar.`), () => /** @type {LocalizedString} */ (`最後のサインイン方法のため、削除できません。`)));
export { error_last_login_method as "error_last_login_method" };

/** @typedef {{}} Error_Last_Verified_MethodInputs */

/**
* | output |
* | --- |
* | "This is the account's last verified sign-in method. Verify your email before removing it." |
**/
const error_last_verified_method = /** @type {__ParaglideOptionalMessage<Error_Last_Verified_MethodInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_last_verified_method", () => /** @type {LocalizedString} */ (`這是帳號最後一種已驗證的登入方式，請先完成信箱驗證再解除綁定。`), () => /** @type {LocalizedString} */ (`This is the account's last verified sign-in method. Verify your email before removing it.`), () => /** @type {LocalizedString} */ (`Es el último método de acceso verificado de la cuenta. Verifica tu correo antes de quitarlo.`), () => /** @type {LocalizedString} */ (`アカウントで最後に検証済みのサインイン方法です。削除する前にメールアドレスを検証してください。`)));
export { error_last_verified_method as "error_last_verified_method" };

/** @typedef {{}} Error_Llm_UnavailableInputs */

/**
* | output |
* | --- |
* | "Socrates cannot respond right now. Try again." |
**/
const error_llm_unavailable = /** @type {__ParaglideOptionalMessage<Error_Llm_UnavailableInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_llm_unavailable", () => /** @type {LocalizedString} */ (`蘇格拉底暫時無法回應，請再試一次。`), () => /** @type {LocalizedString} */ (`Socrates cannot respond right now. Try again.`), () => /** @type {LocalizedString} */ (`Sócrates no puede responder ahora. Inténtalo de nuevo.`), () => /** @type {LocalizedString} */ (`ソクラテスは現在応答できません。もう一度お試しください。`)));
export { error_llm_unavailable as "error_llm_unavailable" };

/** @typedef {{}} Error_Name_TakenInputs */

/**
* | output |
* | --- |
* | "That name is already taken in this classroom." |
**/
const error_name_taken = /** @type {__ParaglideOptionalMessage<Error_Name_TakenInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_name_taken", () => /** @type {LocalizedString} */ (`這個名字已經有人使用了。`), () => /** @type {LocalizedString} */ (`That name is already taken in this classroom.`), () => /** @type {LocalizedString} */ (`Ese nombre ya está en uso en esta clase.`), () => /** @type {LocalizedString} */ (`その名前はこの教室で既に使われています。`)));
export { error_name_taken as "error_name_taken" };

/** @typedef {{}} Error_Not_FoundInputs */

/**
* | output |
* | --- |
* | "Not found." |
**/
const error_not_found = /** @type {__ParaglideOptionalMessage<Error_Not_FoundInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_not_found", () => /** @type {LocalizedString} */ (`找不到資料。`), () => /** @type {LocalizedString} */ (`Not found.`), () => /** @type {LocalizedString} */ (`No encontrado.`), () => /** @type {LocalizedString} */ (`見つかりません。`)));
export { error_not_found as "error_not_found" };

/** @typedef {{}} Error_Oauth_Email_UnverifiedInputs */

/**
* | output |
* | --- |
* | "This account's email is not verified." |
**/
const error_oauth_email_unverified = /** @type {__ParaglideOptionalMessage<Error_Oauth_Email_UnverifiedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_oauth_email_unverified", () => /** @type {LocalizedString} */ (`這個帳號的信箱尚未驗證，無法登入。`), () => /** @type {LocalizedString} */ (`This account's email is not verified.`), () => /** @type {LocalizedString} */ (`El correo de esta cuenta no está verificado.`), () => /** @type {LocalizedString} */ (`このアカウントのメールアドレスは検証されていません。`)));
export { error_oauth_email_unverified as "error_oauth_email_unverified" };

/** @typedef {{}} Error_Oauth_FailedInputs */

/**
* | output |
* | --- |
* | "Third-party sign-in failed. Please try again." |
**/
const error_oauth_failed = /** @type {__ParaglideOptionalMessage<Error_Oauth_FailedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_oauth_failed", () => /** @type {LocalizedString} */ (`第三方登入失敗，請再試一次。`), () => /** @type {LocalizedString} */ (`Third-party sign-in failed. Please try again.`), () => /** @type {LocalizedString} */ (`El inicio de sesión externo falló. Inténtalo de nuevo.`), () => /** @type {LocalizedString} */ (`外部サービスでのサインインに失敗しました。もう一度お試しください。`)));
export { error_oauth_failed as "error_oauth_failed" };

/** @typedef {{}} Error_Oauth_State_InvalidInputs */

/**
* | output |
* | --- |
* | "The sign-in request expired. Please try again." |
**/
const error_oauth_state_invalid = /** @type {__ParaglideOptionalMessage<Error_Oauth_State_InvalidInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_oauth_state_invalid", () => /** @type {LocalizedString} */ (`登入請求已失效，請重新登入。`), () => /** @type {LocalizedString} */ (`The sign-in request expired. Please try again.`), () => /** @type {LocalizedString} */ (`La solicitud de inicio de sesión caducó. Inténtalo de nuevo.`), () => /** @type {LocalizedString} */ (`サインイン要求の有効期限が切れました。もう一度お試しください。`)));
export { error_oauth_state_invalid as "error_oauth_state_invalid" };

/** @typedef {{}} Error_Oauth_UnavailableInputs */

/**
* | output |
* | --- |
* | "This sign-in method is not available right now." |
**/
const error_oauth_unavailable = /** @type {__ParaglideOptionalMessage<Error_Oauth_UnavailableInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_oauth_unavailable", () => /** @type {LocalizedString} */ (`這個登入方式目前無法使用。`), () => /** @type {LocalizedString} */ (`This sign-in method is not available right now.`), () => /** @type {LocalizedString} */ (`Este método de inicio de sesión no está disponible ahora.`), () => /** @type {LocalizedString} */ (`このサインイン方法は現在使用できません。`)));
export { error_oauth_unavailable as "error_oauth_unavailable" };

/** @typedef {{}} Error_Password_Not_SetInputs */

/**
* | output |
* | --- |
* | "This account has no password. Verify with a linked sign-in method instead." |
**/
const error_password_not_set = /** @type {__ParaglideOptionalMessage<Error_Password_Not_SetInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_password_not_set", () => /** @type {LocalizedString} */ (`這個帳號沒有密碼，請改用已綁定的登入方式驗證。`), () => /** @type {LocalizedString} */ (`This account has no password. Verify with a linked sign-in method instead.`), () => /** @type {LocalizedString} */ (`Esta cuenta no tiene contraseña. Verifícate con un método de acceso vinculado.`), () => /** @type {LocalizedString} */ (`このアカウントにはパスワードが設定されていません。紐付けたサインイン方法で本人確認してください。`)));
export { error_password_not_set as "error_password_not_set" };

/** @typedef {{}} Error_Provider_Already_LinkedInputs */

/**
* | output |
* | --- |
* | "You have already linked this sign-in method." |
**/
const error_provider_already_linked = /** @type {__ParaglideOptionalMessage<Error_Provider_Already_LinkedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_provider_already_linked", () => /** @type {LocalizedString} */ (`你已經綁定這個登入方式了。`), () => /** @type {LocalizedString} */ (`You have already linked this sign-in method.`), () => /** @type {LocalizedString} */ (`Ya has vinculado este método de acceso.`), () => /** @type {LocalizedString} */ (`このサインイン方法は既に紐付けています。`)));
export { error_provider_already_linked as "error_provider_already_linked" };

/** @typedef {{}} Error_Rate_LimitedInputs */

/**
* | output |
* | --- |
* | "Too many requests. Please slow down." |
**/
const error_rate_limited = /** @type {__ParaglideOptionalMessage<Error_Rate_LimitedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_rate_limited", () => /** @type {LocalizedString} */ (`送得太頻繁了，請稍後再試。`), () => /** @type {LocalizedString} */ (`Too many requests. Please slow down.`), () => /** @type {LocalizedString} */ (`Demasiadas solicitudes. inténtalo más tarde.`), () => /** @type {LocalizedString} */ (`リクエストが多すぎます。少し間を置いてください。`)));
export { error_rate_limited as "error_rate_limited" };

/** @typedef {{}} Error_Reauth_Identity_MismatchInputs */

/**
* | output |
* | --- |
* | "The account you verified with is not the account that is signed in. Try again." |
**/
const error_reauth_identity_mismatch = /** @type {__ParaglideOptionalMessage<Error_Reauth_Identity_MismatchInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_reauth_identity_mismatch", () => /** @type {LocalizedString} */ (`驗證回來的帳號和目前登入的帳號不同，請再試一次。`), () => /** @type {LocalizedString} */ (`The account you verified with is not the account that is signed in. Try again.`), () => /** @type {LocalizedString} */ (`La cuenta con la que te verificaste no es la cuenta actual. Inténtalo de nuevo.`), () => /** @type {LocalizedString} */ (`本人確認で確認されたアカウントが、サインイン中のアカウントと異なります。もう一度お試しください。`)));
export { error_reauth_identity_mismatch as "error_reauth_identity_mismatch" };

/** @typedef {{}} Error_Reauth_RequiredInputs */

/**
* | output |
* | --- |
* | "Confirm your identity again before changing sign-in methods." |
**/
const error_reauth_required = /** @type {__ParaglideOptionalMessage<Error_Reauth_RequiredInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_reauth_required", () => /** @type {LocalizedString} */ (`請先再次驗證身分，才能變更登入方式。`), () => /** @type {LocalizedString} */ (`Confirm your identity again before changing sign-in methods.`), () => /** @type {LocalizedString} */ (`Confirma tu identidad de nuevo antes de cambiar los métodos de acceso.`), () => /** @type {LocalizedString} */ (`サインイン方法を変更する前に、もう一度本人確認してください。`)));
export { error_reauth_required as "error_reauth_required" };

/** @typedef {{}} Error_Report_Axes_Not_AllowedInputs */

/**
* | output |
* | --- |
* | "Only the other way of setting the value axes is allowed right now." |
**/
const error_report_axes_not_allowed = /** @type {__ParaglideOptionalMessage<Error_Report_Axes_Not_AllowedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_report_axes_not_allowed", () => /** @type {LocalizedString} */ (`目前只允許另一種價值軸設定方式。`), () => /** @type {LocalizedString} */ (`Only the other way of setting the value axes is allowed right now.`), () => /** @type {LocalizedString} */ (`Ahora solo se permite la otra forma de definir los ejes de valor.`), () => /** @type {LocalizedString} */ (`現在は別の価値軸の設定方法のみが許可されています。`)));
export { error_report_axes_not_allowed as "error_report_axes_not_allowed" };

/** @typedef {{}} Error_Reset_Token_InvalidInputs */

/**
* | output |
* | --- |
* | "This password reset link is invalid or has expired. Please request a new one." |
**/
const error_reset_token_invalid = /** @type {__ParaglideOptionalMessage<Error_Reset_Token_InvalidInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_reset_token_invalid", () => /** @type {LocalizedString} */ (`重設密碼的連結無效或已過期，請重新申請。`), () => /** @type {LocalizedString} */ (`This password reset link is invalid or has expired. Please request a new one.`), () => /** @type {LocalizedString} */ (`Este enlace para restablecer la contraseña no es válido o ha caducado. Solicita uno nuevo.`), () => /** @type {LocalizedString} */ (`パスワード再設定のリンクは無効か、有効期限が切れています。もう一度申請してください。`)));
export { error_reset_token_invalid as "error_reset_token_invalid" };

/** @typedef {{}} Error_Topic_Axes_RequiredInputs */

/**
* | output |
* | --- |
* | "This topic has no value axes yet. Set 1 to 3 first." |
**/
const error_topic_axes_required = /** @type {__ParaglideOptionalMessage<Error_Topic_Axes_RequiredInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_topic_axes_required", () => /** @type {LocalizedString} */ (`這個題目還沒有價值軸，請先設定 1 到 3 條。`), () => /** @type {LocalizedString} */ (`This topic has no value axes yet. Set 1 to 3 first.`), () => /** @type {LocalizedString} */ (`Este tema aún no tiene ejes de valor. Define de 1 a 3 primero.`), () => /** @type {LocalizedString} */ (`この題材にはまだ価値軸がありません。先に1〜3本設定してください。`)));
export { error_topic_axes_required as "error_topic_axes_required" };

/** @typedef {{}} Error_Tos_RequiredInputs */

/**
* | output |
* | --- |
* | "You must accept the Terms of Service to continue." |
**/
const error_tos_required = /** @type {__ParaglideOptionalMessage<Error_Tos_RequiredInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_tos_required", () => /** @type {LocalizedString} */ (`需要同意使用條款才能進入。`), () => /** @type {LocalizedString} */ (`You must accept the Terms of Service to continue.`), () => /** @type {LocalizedString} */ (`Debes aceptar los Términos de Servicio para continuar.`), () => /** @type {LocalizedString} */ (`続行するには利用規約に同意する必要があります。`)));
export { error_tos_required as "error_tos_required" };

/** @typedef {{}} Error_UnauthorizedInputs */

/**
* | output |
* | --- |
* | "Please sign in first." |
**/
const error_unauthorized = /** @type {__ParaglideOptionalMessage<Error_UnauthorizedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_unauthorized", () => /** @type {LocalizedString} */ (`請先登入。`), () => /** @type {LocalizedString} */ (`Please sign in first.`), () => /** @type {LocalizedString} */ (`Inicia sesión primero.`), () => /** @type {LocalizedString} */ (`先にサインインしてください。`)));
export { error_unauthorized as "error_unauthorized" };

/** @typedef {{}} Error_ValidationInputs */

/**
* | output |
* | --- |
* | "The submitted data is invalid." |
**/
const error_validation = /** @type {__ParaglideOptionalMessage<Error_ValidationInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_validation", () => /** @type {LocalizedString} */ (`送出的資料不正確。`), () => /** @type {LocalizedString} */ (`The submitted data is invalid.`), () => /** @type {LocalizedString} */ (`Los datos enviados no son válidos.`), () => /** @type {LocalizedString} */ (`送信されたデータが不正です。`)));
export { error_validation as "error_validation" };

/** @typedef {{}} Error_Verify_Token_InvalidInputs */

/**
* | output |
* | --- |
* | "This email verification link is invalid or has expired." |
**/
const error_verify_token_invalid = /** @type {__ParaglideOptionalMessage<Error_Verify_Token_InvalidInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("error_verify_token_invalid", () => /** @type {LocalizedString} */ (`驗證信箱的連結無效或已過期。`), () => /** @type {LocalizedString} */ (`This email verification link is invalid or has expired.`), () => /** @type {LocalizedString} */ (`Este enlace de verificación no es válido o ha caducado.`), () => /** @type {LocalizedString} */ (`メール検証のリンクは無効か、有効期限が切れています。`)));
export { error_verify_token_invalid as "error_verify_token_invalid" };

/** @typedef {{}} Eyebrow_TeacherInputs */

/**
* | output |
* | --- |
* | "Teacher tools" |
**/
const eyebrow_teacher = /** @type {__ParaglideOptionalMessage<Eyebrow_TeacherInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("eyebrow_teacher", () => /** @type {LocalizedString} */ (`教師工具`), () => /** @type {LocalizedString} */ (`Teacher tools`), () => /** @type {LocalizedString} */ (`Herramientas docentes`), () => /** @type {LocalizedString} */ (`教師用ツール`)));
export { eyebrow_teacher as "eyebrow_teacher" };

/** @typedef {{}} Forgot_HintInputs */

/**
* | output |
* | --- |
* | "Enter the email you signed up with and we will send you a link to reset your password." |
**/
const forgot_hint = /** @type {__ParaglideOptionalMessage<Forgot_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("forgot_hint", () => /** @type {LocalizedString} */ (`輸入註冊時使用的 Email，我們會寄出重設密碼的連結。`), () => /** @type {LocalizedString} */ (`Enter the email you signed up with and we will send you a link to reset your password.`), () => /** @type {LocalizedString} */ (`Escribe el correo con el que te registraste y te enviaremos un enlace para restablecer tu contraseña.`), () => /** @type {LocalizedString} */ (`登録済みのメールアドレスを入力すると、パスワード再設定用のリンクをお送りします。`)));
export { forgot_hint as "forgot_hint" };

/** @typedef {{ minutes: NonNullable<unknown> }} Forgot_SentInputs */

/**
* | output |
* | --- |
* | "If an account uses this email, we have sent a reset link. It expires in {minutes} minutes." |
**/
const forgot_sent = /** @type {__ParaglideMessage<Forgot_SentInputs>} */ (/* @__PURE__ */ __paraglideMessage("forgot_sent", i => /** @type {LocalizedString} */ (`如果這個 Email 有帳號，我們已經寄出重設密碼的連結，請在 ${i?.minutes} 分鐘內開啟。`), i => /** @type {LocalizedString} */ (`If an account uses this email, we have sent a reset link. It expires in ${i?.minutes} minutes.`), i => /** @type {LocalizedString} */ (`Si hay una cuenta con este correo, te enviamos un enlace para restablecer la contraseña. Caduca en ${i?.minutes} minutos.`), i => /** @type {LocalizedString} */ (`このメールアドレスでアカウントが見つかった場合、再設定リンクを送信しました。${i?.minutes} 分以内に開いてください。`)));
export { forgot_sent as "forgot_sent" };

/** @typedef {{}} Forgot_SubmitInputs */

/**
* | output |
* | --- |
* | "Send reset link" |
**/
const forgot_submit = /** @type {__ParaglideOptionalMessage<Forgot_SubmitInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("forgot_submit", () => /** @type {LocalizedString} */ (`寄送重設連結`), () => /** @type {LocalizedString} */ (`Send reset link`), () => /** @type {LocalizedString} */ (`Enviar enlace`), () => /** @type {LocalizedString} */ (`再設定リンクを送信`)));
export { forgot_submit as "forgot_submit" };

/** @typedef {{}} Forgot_TitleInputs */

/**
* | output |
* | --- |
* | "Forgot your password?" |
**/
const forgot_title = /** @type {__ParaglideOptionalMessage<Forgot_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("forgot_title", () => /** @type {LocalizedString} */ (`忘記密碼`), () => /** @type {LocalizedString} */ (`Forgot your password?`), () => /** @type {LocalizedString} */ (`¿Olvidaste tu contraseña?`), () => /** @type {LocalizedString} */ (`パスワードをお忘れですか？`)));
export { forgot_title as "forgot_title" };

/** @typedef {{}} Greet_AfternoonInputs */

/**
* | output |
* | --- |
* | "Good afternoon" |
**/
const greet_afternoon = /** @type {__ParaglideOptionalMessage<Greet_AfternoonInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("greet_afternoon", () => /** @type {LocalizedString} */ (`午後好`), () => /** @type {LocalizedString} */ (`Good afternoon`), () => /** @type {LocalizedString} */ (`Buenas tardes`), () => /** @type {LocalizedString} */ (`こんにちは`)));
export { greet_afternoon as "greet_afternoon" };

/** @typedef {{}} Greet_EveningInputs */

/**
* | output |
* | --- |
* | "Good evening" |
**/
const greet_evening = /** @type {__ParaglideOptionalMessage<Greet_EveningInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("greet_evening", () => /** @type {LocalizedString} */ (`晚安`), () => /** @type {LocalizedString} */ (`Good evening`), () => /** @type {LocalizedString} */ (`Buenas noches`), () => /** @type {LocalizedString} */ (`こんばんは`)));
export { greet_evening as "greet_evening" };

/** @typedef {{}} Greet_MorningInputs */

/**
* | output |
* | --- |
* | "Good morning" |
**/
const greet_morning = /** @type {__ParaglideOptionalMessage<Greet_MorningInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("greet_morning", () => /** @type {LocalizedString} */ (`早安`), () => /** @type {LocalizedString} */ (`Good morning`), () => /** @type {LocalizedString} */ (`Buenos días`), () => /** @type {LocalizedString} */ (`おはようございます`)));
export { greet_morning as "greet_morning" };

/** @typedef {{}} Greet_NightInputs */

/**
* | output |
* | --- |
* | "It's late" |
**/
const greet_night = /** @type {__ParaglideOptionalMessage<Greet_NightInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("greet_night", () => /** @type {LocalizedString} */ (`夜深了`), () => /** @type {LocalizedString} */ (`It's late`), () => /** @type {LocalizedString} */ (`Es tarde`), () => /** @type {LocalizedString} */ (`夜更かしですね`)));
export { greet_night as "greet_night" };

/** @typedef {{}} Greet_NoonInputs */

/**
* | output |
* | --- |
* | "Good afternoon" |
**/
const greet_noon = /** @type {__ParaglideOptionalMessage<Greet_NoonInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("greet_noon", () => /** @type {LocalizedString} */ (`午安`), () => /** @type {LocalizedString} */ (`Good afternoon`), () => /** @type {LocalizedString} */ (`Buenas tardes`), () => /** @type {LocalizedString} */ (`こんにちは`)));
export { greet_noon as "greet_noon" };

/** @typedef {{}} Guest_BadgeInputs */

/**
* | output |
* | --- |
* | "Guest" |
**/
const guest_badge = /** @type {__ParaglideOptionalMessage<Guest_BadgeInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("guest_badge", () => /** @type {LocalizedString} */ (`訪客`), () => /** @type {LocalizedString} */ (`Guest`), () => /** @type {LocalizedString} */ (`Invitado`), () => /** @type {LocalizedString} */ (`ゲスト`)));
export { guest_badge as "guest_badge" };

/** @typedef {{}} Guest_Expired_NoticeInputs */

/**
* | output |
* | --- |
* | "That activity has ended, so your guest pass has expired. Enter a new invite code to join again, or create an account." |
**/
const guest_expired_notice = /** @type {__ParaglideOptionalMessage<Guest_Expired_NoticeInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("guest_expired_notice", () => /** @type {LocalizedString} */ (`這場活動已結束，訪客身分已失效。輸入新的邀請碼即可再加入，或註冊帳號長期使用。`), () => /** @type {LocalizedString} */ (`That activity has ended, so your guest pass has expired. Enter a new invite code to join again, or create an account.`), () => /** @type {LocalizedString} */ (`La actividad terminó y tu acceso de invitado caducó. Introduce un nuevo código o crea una cuenta.`), () => /** @type {LocalizedString} */ (`このアクティビティは終了したため、ゲスト権限の有効期限が切れています。新しい招待コードを入力して再参加するか、アカウントを作成してください。`)));
export { guest_expired_notice as "guest_expired_notice" };

/** @typedef {{}} Guest_Leave_ActivityInputs */

/**
* | output |
* | --- |
* | "Leave activity" |
**/
const guest_leave_activity = /** @type {__ParaglideOptionalMessage<Guest_Leave_ActivityInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("guest_leave_activity", () => /** @type {LocalizedString} */ (`退出活動`), () => /** @type {LocalizedString} */ (`Leave activity`), () => /** @type {LocalizedString} */ (`Salir de la actividad`), () => /** @type {LocalizedString} */ (`アクティビティから退出`)));
export { guest_leave_activity as "guest_leave_activity" };