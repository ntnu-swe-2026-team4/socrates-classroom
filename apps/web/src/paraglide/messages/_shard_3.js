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

/** @typedef {{}} Api_Err_Invite_InvalidInputs */

/**
* | output |
* | --- |
* | "This activity invite link is not valid." |
**/
const api_err_invite_invalid = /** @type {__ParaglideOptionalMessage<Api_Err_Invite_InvalidInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_invite_invalid", () => /** @type {LocalizedString} */ (`活動邀請連結無效。`), () => /** @type {LocalizedString} */ (`This activity invite link is not valid.`), () => /** @type {LocalizedString} */ (`Este enlace de invitación a la actividad no es válido.`), () => /** @type {LocalizedString} */ (`このアクティビティの招待リンクは無効です。`)));
export { api_err_invite_invalid as "api_err_invite_invalid" };

/** @typedef {{}} Api_Err_Invite_RevokedInputs */

/**
* | output |
* | --- |
* | "This activity invite link has been revoked." |
**/
const api_err_invite_revoked = /** @type {__ParaglideOptionalMessage<Api_Err_Invite_RevokedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_invite_revoked", () => /** @type {LocalizedString} */ (`這個活動邀請連結已被撤回。`), () => /** @type {LocalizedString} */ (`This activity invite link has been revoked.`), () => /** @type {LocalizedString} */ (`Este enlace de invitación a la actividad fue revocado.`), () => /** @type {LocalizedString} */ (`このアクティビティの招待リンクは取り消されました。`)));
export { api_err_invite_revoked as "api_err_invite_revoked" };

/** @typedef {{}} Api_Err_Join_Code_InvalidInputs */

/**
* | output |
* | --- |
* | "This invite link is not valid." |
**/
const api_err_join_code_invalid = /** @type {__ParaglideOptionalMessage<Api_Err_Join_Code_InvalidInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_join_code_invalid", () => /** @type {LocalizedString} */ (`邀請連結無效。`), () => /** @type {LocalizedString} */ (`This invite link is not valid.`), () => /** @type {LocalizedString} */ (`Este enlace de invitación no es válido.`), () => /** @type {LocalizedString} */ (`この招待リンクは無効です。`)));
export { api_err_join_code_invalid as "api_err_join_code_invalid" };

/** @typedef {{}} Api_Err_Last_Login_MethodInputs */

/**
* | output |
* | --- |
* | "This is your last sign-in method, so it cannot be removed." |
**/
const api_err_last_login_method = /** @type {__ParaglideOptionalMessage<Api_Err_Last_Login_MethodInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_last_login_method", () => /** @type {LocalizedString} */ (`這是最後一種登入方式，不能解除綁定。`), () => /** @type {LocalizedString} */ (`This is your last sign-in method, so it cannot be removed.`), () => /** @type {LocalizedString} */ (`Este es tu último método de acceso, así que no se puede quitar.`), () => /** @type {LocalizedString} */ (`最後のサインイン方法のため、削除できません。`)));
export { api_err_last_login_method as "api_err_last_login_method" };

/** @typedef {{}} Api_Err_Last_Verified_MethodInputs */

/**
* | output |
* | --- |
* | "This is the account's last verified sign-in method. Verify your email before removing it." |
**/
const api_err_last_verified_method = /** @type {__ParaglideOptionalMessage<Api_Err_Last_Verified_MethodInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_last_verified_method", () => /** @type {LocalizedString} */ (`這是帳號最後一種已驗證的登入方式，請先完成信箱驗證再解除綁定。`), () => /** @type {LocalizedString} */ (`This is the account's last verified sign-in method. Verify your email before removing it.`), () => /** @type {LocalizedString} */ (`Es el último método de acceso verificado de la cuenta. Verifica tu correo antes de quitarlo.`), () => /** @type {LocalizedString} */ (`アカウントで最後に検証済みのサインイン方法です。削除する前にメールアドレスを検証してください。`)));
export { api_err_last_verified_method as "api_err_last_verified_method" };

/** @typedef {{}} Api_Err_Llm_UnavailableInputs */

/**
* | output |
* | --- |
* | "Socrates cannot respond right now. Try again." |
**/
const api_err_llm_unavailable = /** @type {__ParaglideOptionalMessage<Api_Err_Llm_UnavailableInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_llm_unavailable", () => /** @type {LocalizedString} */ (`蘇格拉底暫時無法回應，請再試一次。`), () => /** @type {LocalizedString} */ (`Socrates cannot respond right now. Try again.`), () => /** @type {LocalizedString} */ (`Sócrates no puede responder ahora. Inténtalo de nuevo.`), () => /** @type {LocalizedString} */ (`ソクラテスは現在応答できません。もう一度お試しください。`)));
export { api_err_llm_unavailable as "api_err_llm_unavailable" };

/** @typedef {{}} Api_Err_Name_TakenInputs */

/**
* | output |
* | --- |
* | "That name is already taken in this classroom." |
**/
const api_err_name_taken = /** @type {__ParaglideOptionalMessage<Api_Err_Name_TakenInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_name_taken", () => /** @type {LocalizedString} */ (`這個名字已經有人使用了。`), () => /** @type {LocalizedString} */ (`That name is already taken in this classroom.`), () => /** @type {LocalizedString} */ (`Ese nombre ya está en uso en esta clase.`), () => /** @type {LocalizedString} */ (`その名前はこの教室で既に使われています。`)));
export { api_err_name_taken as "api_err_name_taken" };

/** @typedef {{}} Api_Err_Not_FoundInputs */

/**
* | output |
* | --- |
* | "Not found." |
**/
const api_err_not_found = /** @type {__ParaglideOptionalMessage<Api_Err_Not_FoundInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_not_found", () => /** @type {LocalizedString} */ (`找不到資料。`), () => /** @type {LocalizedString} */ (`Not found.`), () => /** @type {LocalizedString} */ (`No encontrado.`), () => /** @type {LocalizedString} */ (`見つかりません。`)));
export { api_err_not_found as "api_err_not_found" };

/** @typedef {{}} Api_Err_Oauth_Email_UnverifiedInputs */

/**
* | output |
* | --- |
* | "This account's email is not verified." |
**/
const api_err_oauth_email_unverified = /** @type {__ParaglideOptionalMessage<Api_Err_Oauth_Email_UnverifiedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_oauth_email_unverified", () => /** @type {LocalizedString} */ (`這個帳號的信箱尚未驗證，無法登入。`), () => /** @type {LocalizedString} */ (`This account's email is not verified.`), () => /** @type {LocalizedString} */ (`El correo de esta cuenta no está verificado.`), () => /** @type {LocalizedString} */ (`このアカウントのメールアドレスは検証されていません。`)));
export { api_err_oauth_email_unverified as "api_err_oauth_email_unverified" };

/** @typedef {{}} Api_Err_Oauth_FailedInputs */

/**
* | output |
* | --- |
* | "Third-party sign-in failed. Please try again." |
**/
const api_err_oauth_failed = /** @type {__ParaglideOptionalMessage<Api_Err_Oauth_FailedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_oauth_failed", () => /** @type {LocalizedString} */ (`第三方登入失敗，請再試一次。`), () => /** @type {LocalizedString} */ (`Third-party sign-in failed. Please try again.`), () => /** @type {LocalizedString} */ (`El inicio de sesión externo falló. Inténtalo de nuevo.`), () => /** @type {LocalizedString} */ (`外部サービスでのサインインに失敗しました。もう一度お試しください。`)));
export { api_err_oauth_failed as "api_err_oauth_failed" };

/** @typedef {{}} Api_Err_Oauth_State_InvalidInputs */

/**
* | output |
* | --- |
* | "The sign-in request expired. Please try again." |
**/
const api_err_oauth_state_invalid = /** @type {__ParaglideOptionalMessage<Api_Err_Oauth_State_InvalidInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_oauth_state_invalid", () => /** @type {LocalizedString} */ (`登入請求已失效，請重新登入。`), () => /** @type {LocalizedString} */ (`The sign-in request expired. Please try again.`), () => /** @type {LocalizedString} */ (`La solicitud de inicio de sesión caducó. Inténtalo de nuevo.`), () => /** @type {LocalizedString} */ (`サインイン要求の有効期限が切れました。もう一度お試しください。`)));
export { api_err_oauth_state_invalid as "api_err_oauth_state_invalid" };

/** @typedef {{}} Api_Err_Oauth_UnavailableInputs */

/**
* | output |
* | --- |
* | "This sign-in method is not available right now." |
**/
const api_err_oauth_unavailable = /** @type {__ParaglideOptionalMessage<Api_Err_Oauth_UnavailableInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_oauth_unavailable", () => /** @type {LocalizedString} */ (`這個登入方式目前無法使用。`), () => /** @type {LocalizedString} */ (`This sign-in method is not available right now.`), () => /** @type {LocalizedString} */ (`Este método de inicio de sesión no está disponible ahora.`), () => /** @type {LocalizedString} */ (`このサインイン方法は現在使用できません。`)));
export { api_err_oauth_unavailable as "api_err_oauth_unavailable" };

/** @typedef {{}} Api_Err_Password_Not_SetInputs */

/**
* | output |
* | --- |
* | "This account has no password. Verify with a linked sign-in method instead." |
**/
const api_err_password_not_set = /** @type {__ParaglideOptionalMessage<Api_Err_Password_Not_SetInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_password_not_set", () => /** @type {LocalizedString} */ (`這個帳號沒有密碼，請改用已綁定的登入方式驗證。`), () => /** @type {LocalizedString} */ (`This account has no password. Verify with a linked sign-in method instead.`), () => /** @type {LocalizedString} */ (`Esta cuenta no tiene contraseña. Verifícate con un método de acceso vinculado.`), () => /** @type {LocalizedString} */ (`このアカウントにはパスワードが設定されていません。紐付けたサインイン方法で本人確認してください。`)));
export { api_err_password_not_set as "api_err_password_not_set" };

/** @typedef {{ max: NonNullable<unknown> }} Api_Err_Password_Too_LongInputs */

/**
* | output |
* | --- |
* | "The password must be at most {max} characters." |
**/
const api_err_password_too_long = /** @type {__ParaglideMessage<Api_Err_Password_Too_LongInputs>} */ (/* @__PURE__ */ __paraglideMessage("api_err_password_too_long", i => /** @type {LocalizedString} */ (`密碼長度最多 ${i?.max} 個字元。`), i => /** @type {LocalizedString} */ (`The password must be at most ${i?.max} characters.`), i => /** @type {LocalizedString} */ (`La contraseña debe tener como máximo ${i?.max} caracteres.`), i => /** @type {LocalizedString} */ (`パスワードは ${i?.max} 文字以内にしてください。`)));
export { api_err_password_too_long as "api_err_password_too_long" };

/** @typedef {{ min: NonNullable<unknown> }} Api_Err_Password_Too_ShortInputs */

/**
* | output |
* | --- |
* | "The password must be at least {min} characters." |
**/
const api_err_password_too_short = /** @type {__ParaglideMessage<Api_Err_Password_Too_ShortInputs>} */ (/* @__PURE__ */ __paraglideMessage("api_err_password_too_short", i => /** @type {LocalizedString} */ (`密碼長度至少需要 ${i?.min} 個字元。`), i => /** @type {LocalizedString} */ (`The password must be at least ${i?.min} characters.`), i => /** @type {LocalizedString} */ (`La contraseña debe tener al menos ${i?.min} caracteres.`), i => /** @type {LocalizedString} */ (`パスワードは ${i?.min} 文字以上にしてください。`)));
export { api_err_password_too_short as "api_err_password_too_short" };

/** @typedef {{}} Api_Err_Provider_Already_LinkedInputs */

/**
* | output |
* | --- |
* | "You have already linked this sign-in method." |
**/
const api_err_provider_already_linked = /** @type {__ParaglideOptionalMessage<Api_Err_Provider_Already_LinkedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_provider_already_linked", () => /** @type {LocalizedString} */ (`你已經綁定這個登入方式了。`), () => /** @type {LocalizedString} */ (`You have already linked this sign-in method.`), () => /** @type {LocalizedString} */ (`Ya has vinculado este método de acceso.`), () => /** @type {LocalizedString} */ (`このサインイン方法は既に紐付けています。`)));
export { api_err_provider_already_linked as "api_err_provider_already_linked" };

/** @typedef {{}} Api_Err_Rate_LimitedInputs */

/**
* | output |
* | --- |
* | "Too many requests. Please slow down." |
**/
const api_err_rate_limited = /** @type {__ParaglideOptionalMessage<Api_Err_Rate_LimitedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_rate_limited", () => /** @type {LocalizedString} */ (`送得太頻繁了，請稍後再試。`), () => /** @type {LocalizedString} */ (`Too many requests. Please slow down.`), () => /** @type {LocalizedString} */ (`Demasiadas solicitudes. Inténtalo más tarde.`), () => /** @type {LocalizedString} */ (`リクエストが多すぎます。少し間を置いてください。`)));
export { api_err_rate_limited as "api_err_rate_limited" };

/** @typedef {{}} Api_Err_Reauth_Identity_MismatchInputs */

/**
* | output |
* | --- |
* | "The account you verified with is not the account that is signed in. Try again." |
**/
const api_err_reauth_identity_mismatch = /** @type {__ParaglideOptionalMessage<Api_Err_Reauth_Identity_MismatchInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_reauth_identity_mismatch", () => /** @type {LocalizedString} */ (`驗證回來的帳號和目前登入的帳號不同，請再試一次。`), () => /** @type {LocalizedString} */ (`The account you verified with is not the account that is signed in. Try again.`), () => /** @type {LocalizedString} */ (`La cuenta con la que te verificaste no es la cuenta actual. Inténtalo de nuevo.`), () => /** @type {LocalizedString} */ (`本人確認で確認されたアカウントが、サインイン中のアカウントと異なります。もう一度お試しください。`)));
export { api_err_reauth_identity_mismatch as "api_err_reauth_identity_mismatch" };

/** @typedef {{}} Api_Err_Reauth_RequiredInputs */

/**
* | output |
* | --- |
* | "Confirm your identity again before changing sign-in methods." |
**/
const api_err_reauth_required = /** @type {__ParaglideOptionalMessage<Api_Err_Reauth_RequiredInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_reauth_required", () => /** @type {LocalizedString} */ (`請先再次驗證身分，才能變更登入方式。`), () => /** @type {LocalizedString} */ (`Confirm your identity again before changing sign-in methods.`), () => /** @type {LocalizedString} */ (`Confirma tu identidad de nuevo antes de cambiar los métodos de acceso.`), () => /** @type {LocalizedString} */ (`サインイン方法を変更する前に、もう一度本人確認してください。`)));
export { api_err_reauth_required as "api_err_reauth_required" };

/** @typedef {{}} Api_Err_Report_Axes_Not_AllowedInputs */

/**
* | output |
* | --- |
* | "Only the other way of setting the value axes is allowed right now." |
**/
const api_err_report_axes_not_allowed = /** @type {__ParaglideOptionalMessage<Api_Err_Report_Axes_Not_AllowedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_report_axes_not_allowed", () => /** @type {LocalizedString} */ (`目前只允許另一種價值軸設定方式。`), () => /** @type {LocalizedString} */ (`Only the other way of setting the value axes is allowed right now.`), () => /** @type {LocalizedString} */ (`Ahora solo se permite la otra forma de definir los ejes de valor.`), () => /** @type {LocalizedString} */ (`現在は別の価値軸の設定方法のみが許可されています。`)));
export { api_err_report_axes_not_allowed as "api_err_report_axes_not_allowed" };

/** @typedef {{}} Api_Err_Reset_Token_InvalidInputs */

/**
* | output |
* | --- |
* | "This password reset link is invalid or has expired. Please request a new one." |
**/
const api_err_reset_token_invalid = /** @type {__ParaglideOptionalMessage<Api_Err_Reset_Token_InvalidInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_reset_token_invalid", () => /** @type {LocalizedString} */ (`重設密碼的連結無效或已過期，請重新申請。`), () => /** @type {LocalizedString} */ (`This password reset link is invalid or has expired. Please request a new one.`), () => /** @type {LocalizedString} */ (`Este enlace para restablecer la contraseña no es válido o ha caducado. Solicita uno nuevo.`), () => /** @type {LocalizedString} */ (`パスワード再設定のリンクは無効か、有効期限が切れています。もう一度申請してください。`)));
export { api_err_reset_token_invalid as "api_err_reset_token_invalid" };

/** @typedef {{}} Api_Err_Topic_Axes_RequiredInputs */

/**
* | output |
* | --- |
* | "This topic has no value axes yet. Set 1 to 3 first." |
**/
const api_err_topic_axes_required = /** @type {__ParaglideOptionalMessage<Api_Err_Topic_Axes_RequiredInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_topic_axes_required", () => /** @type {LocalizedString} */ (`這個題目還沒有價值軸，請先設定 1 到 3 條。`), () => /** @type {LocalizedString} */ (`This topic has no value axes yet. Set 1 to 3 first.`), () => /** @type {LocalizedString} */ (`Este tema aún no tiene ejes de valor. Define de 1 a 3 primero.`), () => /** @type {LocalizedString} */ (`この題材にはまだ価値軸がありません。先に1〜3本設定してください。`)));
export { api_err_topic_axes_required as "api_err_topic_axes_required" };

/** @typedef {{}} Api_Err_Tos_RequiredInputs */

/**
* | output |
* | --- |
* | "You must accept the Terms of Service to continue." |
**/
const api_err_tos_required = /** @type {__ParaglideOptionalMessage<Api_Err_Tos_RequiredInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_tos_required", () => /** @type {LocalizedString} */ (`需要同意使用條款才能進入。`), () => /** @type {LocalizedString} */ (`You must accept the Terms of Service to continue.`), () => /** @type {LocalizedString} */ (`Debes aceptar los Términos de Servicio para continuar.`), () => /** @type {LocalizedString} */ (`続行するには利用規約に同意する必要があります。`)));
export { api_err_tos_required as "api_err_tos_required" };

/** @typedef {{}} Api_Err_UnauthorizedInputs */

/**
* | output |
* | --- |
* | "Please sign in first." |
**/
const api_err_unauthorized = /** @type {__ParaglideOptionalMessage<Api_Err_UnauthorizedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_unauthorized", () => /** @type {LocalizedString} */ (`請先登入。`), () => /** @type {LocalizedString} */ (`Please sign in first.`), () => /** @type {LocalizedString} */ (`Inicia sesión primero.`), () => /** @type {LocalizedString} */ (`先にサインインしてください。`)));
export { api_err_unauthorized as "api_err_unauthorized" };

/** @typedef {{}} Api_Err_ValidationInputs */

/**
* | output |
* | --- |
* | "The submitted data is invalid." |
**/
const api_err_validation = /** @type {__ParaglideOptionalMessage<Api_Err_ValidationInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_validation", () => /** @type {LocalizedString} */ (`送出的資料不正確。`), () => /** @type {LocalizedString} */ (`The submitted data is invalid.`), () => /** @type {LocalizedString} */ (`Los datos enviados no son válidos.`), () => /** @type {LocalizedString} */ (`送信されたデータが不正です。`)));
export { api_err_validation as "api_err_validation" };

/** @typedef {{}} Api_Err_Verify_Token_InvalidInputs */

/**
* | output |
* | --- |
* | "This email verification link is invalid or has expired." |
**/
const api_err_verify_token_invalid = /** @type {__ParaglideOptionalMessage<Api_Err_Verify_Token_InvalidInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_verify_token_invalid", () => /** @type {LocalizedString} */ (`驗證信箱的連結無效或已過期。`), () => /** @type {LocalizedString} */ (`This email verification link is invalid or has expired.`), () => /** @type {LocalizedString} */ (`Este enlace de verificación no es válido o ha caducado.`), () => /** @type {LocalizedString} */ (`メール検証のリンクは無効か、有効期限が切れています。`)));
export { api_err_verify_token_invalid as "api_err_verify_token_invalid" };

/** @typedef {{}} Api_Err_Weak_PasswordInputs */

/**
* | output |
* | --- |
* | "This password is too easy to guess. Choose another one." |
**/
const api_err_weak_password = /** @type {__ParaglideOptionalMessage<Api_Err_Weak_PasswordInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_weak_password", () => /** @type {LocalizedString} */ (`這個密碼太容易猜測，請換一組新的。`), () => /** @type {LocalizedString} */ (`This password is too easy to guess. Choose another one.`), () => /** @type {LocalizedString} */ (`Esta contraseña es demasiado fácil de adivinar. Elige otra.`), () => /** @type {LocalizedString} */ (`このパスワードは推測されやすいものです。別のパスワードを設定してください。`)));
export { api_err_weak_password as "api_err_weak_password" };

/** @typedef {{}} App_MarkInputs */

/**
* | output |
* | --- |
* | "詰" |
**/
const app_mark = /** @type {__ParaglideOptionalMessage<App_MarkInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("app_mark", () => /** @type {LocalizedString} */ (`詰`), () => /** @type {LocalizedString} */ (`詰`), () => /** @type {LocalizedString} */ (`詰`), () => /** @type {LocalizedString} */ (`詰`)));
export { app_mark as "app_mark" };

/** @typedef {{}} App_SubInputs */

/**
* | output |
* | --- |
* | "Socratic Dialogue Classroom" |
**/
const app_sub = /** @type {__ParaglideOptionalMessage<App_SubInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("app_sub", () => /** @type {LocalizedString} */ (`蘇格拉底式對話教室`), () => /** @type {LocalizedString} */ (`Socratic Dialogue Classroom`), () => /** @type {LocalizedString} */ (`Aula de diálogo socrático`), () => /** @type {LocalizedString} */ (`ソクラテス式問答教室`)));
export { app_sub as "app_sub" };

/** @typedef {{}} Brand_NameInputs */

/**
* | output |
* | --- |
* | "Enji" |
**/
const brand_name = /** @type {__ParaglideOptionalMessage<Brand_NameInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("brand_name", () => /** @type {LocalizedString} */ (`Enji`), () => /** @type {LocalizedString} */ (`Enji`), () => /** @type {LocalizedString} */ (`Enji`), () => /** @type {LocalizedString} */ (`Enji`)));
export { brand_name as "brand_name" };

/** @typedef {{}} Btw_BubbleInputs */

/**
* | output |
* | --- |
* | "AI" |
**/
const btw_bubble = /** @type {__ParaglideOptionalMessage<Btw_BubbleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("btw_bubble", () => /** @type {LocalizedString} */ (`助`), () => /** @type {LocalizedString} */ (`AI`), () => /** @type {LocalizedString} */ (`IA`), () => /** @type {LocalizedString} */ (`AI`)));
export { btw_bubble as "btw_bubble" };

/** @typedef {{}} Btw_CloseInputs */

/**
* | output |
* | --- |
* | "Close side questions" |
**/
const btw_close = /** @type {__ParaglideOptionalMessage<Btw_CloseInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("btw_close", () => /** @type {LocalizedString} */ (`關閉順帶一問`), () => /** @type {LocalizedString} */ (`Close side questions`), () => /** @type {LocalizedString} */ (`Cerrar preguntas de paso`), () => /** @type {LocalizedString} */ (`脇質問を閉じる`)));
export { btw_close as "btw_close" };

/** @typedef {{}} Btw_ConnectingInputs */

/**
* | output |
* | --- |
* | "Connecting…" |
**/
const btw_connecting = /** @type {__ParaglideOptionalMessage<Btw_ConnectingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("btw_connecting", () => /** @type {LocalizedString} */ (`連線中…`), () => /** @type {LocalizedString} */ (`Connecting…`), () => /** @type {LocalizedString} */ (`Conectando…`), () => /** @type {LocalizedString} */ (`接続中…`)));
export { btw_connecting as "btw_connecting" };

/** @typedef {{}} Btw_Err_NothingInputs */

/**
* | output |
* | --- |
* | "Say something to Socrates first, then ask on the side." |
**/
const btw_err_nothing = /** @type {__ParaglideOptionalMessage<Btw_Err_NothingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("btw_err_nothing", () => /** @type {LocalizedString} */ (`先和蘇格拉底說一句話，才能順帶一問。`), () => /** @type {LocalizedString} */ (`Say something to Socrates first, then ask on the side.`), () => /** @type {LocalizedString} */ (`Primero dile algo a Sócrates y luego pregunta de paso.`), () => /** @type {LocalizedString} */ (`まずソクラテスに一言話してから、脇で質問してください。`)));
export { btw_err_nothing as "btw_err_nothing" };

/** @typedef {{}} Btw_HintInputs */

/**
* | output |
* | --- |
* | "Step aside from Socrates to ask for a definition or background, e.g. “What is the trolley problem?”. Socrates can't see this conversation, and it is not part..." |
**/
const btw_hint = /** @type {__ParaglideOptionalMessage<Btw_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("btw_hint", () => /** @type {LocalizedString} */ (`暫時離開蘇格拉底，問個定義或背景，例如「電車難題是什麼？」。蘇格拉底看不到這裡的對話，也不會列入報告。`), () => /** @type {LocalizedString} */ (`Step aside from Socrates to ask for a definition or background, e.g. “What is the trolley problem?”. Socrates can't see this conversation, and it is not part of your report.`), () => /** @type {LocalizedString} */ (`Apártate un momento de Sócrates para preguntar una definición o un contexto, p. ej. «¿Qué es el dilema del tranvía?». Sócrates no ve esta conversación y no forma parte de tu informe.`), () => /** @type {LocalizedString} */ (`ソクラテスから離れて、定義や背景を質問できます（例：「トロッコ問題とは？」）。ここでのやり取りはソクラテスには見えず、レポートにも含まれません。`)));
export { btw_hint as "btw_hint" };

/** @typedef {{}} Btw_New_TopicInputs */

/**
* | output |
* | --- |
* | "New topic" |
**/
const btw_new_topic = /** @type {__ParaglideOptionalMessage<Btw_New_TopicInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("btw_new_topic", () => /** @type {LocalizedString} */ (`新話題`), () => /** @type {LocalizedString} */ (`New topic`), () => /** @type {LocalizedString} */ (`Nuevo tema`), () => /** @type {LocalizedString} */ (`新しい話題`)));
export { btw_new_topic as "btw_new_topic" };

/** @typedef {{}} Btw_PanelInputs */

/**
* | output |
* | --- |
* | "By the way" |
**/
const btw_panel = /** @type {__ParaglideOptionalMessage<Btw_PanelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("btw_panel", () => /** @type {LocalizedString} */ (`順帶一問`), () => /** @type {LocalizedString} */ (`By the way`), () => /** @type {LocalizedString} */ (`Por cierto`), () => /** @type {LocalizedString} */ (`脇質問`)));
export { btw_panel as "btw_panel" };

/** @typedef {{}} Btw_PlaceholderInputs */

/**
* | output |
* | --- |
* | "Ask a side question…" |
**/
const btw_placeholder = /** @type {__ParaglideOptionalMessage<Btw_PlaceholderInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("btw_placeholder", () => /** @type {LocalizedString} */ (`想順帶問什麼？`), () => /** @type {LocalizedString} */ (`Ask a side question…`), () => /** @type {LocalizedString} */ (`¿Qué quieres preguntar de paso?`), () => /** @type {LocalizedString} */ (`脇で何を質問しますか？`)));
export { btw_placeholder as "btw_placeholder" };

/** @typedef {{}} Btw_Slash_HintInputs */

/**
* | output |
* | --- |
* | "Type /btw and a question to ask on the side" |
**/
const btw_slash_hint = /** @type {__ParaglideOptionalMessage<Btw_Slash_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("btw_slash_hint", () => /** @type {LocalizedString} */ (`輸入 /btw 加問題，可直接順帶一問`), () => /** @type {LocalizedString} */ (`Type /btw and a question to ask on the side`), () => /** @type {LocalizedString} */ (`Escribe /btw y una pregunta para preguntar de paso`), () => /** @type {LocalizedString} */ (`/btw と質問を入力すると、そのまま脇質問できます`)));
export { btw_slash_hint as "btw_slash_hint" };

/** @typedef {{}} Bubble_MeInputs */

/**
* | output |
* | --- |
* | "Me" |
**/
const bubble_me = /** @type {__ParaglideOptionalMessage<Bubble_MeInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("bubble_me", () => /** @type {LocalizedString} */ (`我`), () => /** @type {LocalizedString} */ (`Me`), () => /** @type {LocalizedString} */ (`Yo`), () => /** @type {LocalizedString} */ (`自分`)));
export { bubble_me as "bubble_me" };

/** @typedef {{}} Bubble_SocratesInputs */

/**
* | output |
* | --- |
* | "S" |
**/
const bubble_socrates = /** @type {__ParaglideOptionalMessage<Bubble_SocratesInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("bubble_socrates", () => /** @type {LocalizedString} */ (`蘇`), () => /** @type {LocalizedString} */ (`S`), () => /** @type {LocalizedString} */ (`S`), () => /** @type {LocalizedString} */ (`ソ`)));
export { bubble_socrates as "bubble_socrates" };

/** @typedef {{}} Calendar_AddInputs */

/**
* | output |
* | --- |
* | "New event" |
**/
const calendar_add = /** @type {__ParaglideOptionalMessage<Calendar_AddInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("calendar_add", () => /** @type {LocalizedString} */ (`新增事件`), () => /** @type {LocalizedString} */ (`New event`), () => /** @type {LocalizedString} */ (`Nuevo evento`), () => /** @type {LocalizedString} */ (`予定を追加`)));
export { calendar_add as "calendar_add" };

/** @typedef {{}} Calendar_Classroom_BusyInputs */

/**
* | output |
* | --- |
* | "End the current classroom activity first." |
**/
const calendar_classroom_busy = /** @type {__ParaglideOptionalMessage<Calendar_Classroom_BusyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("calendar_classroom_busy", () => /** @type {LocalizedString} */ (`請先結束目前的教室活動。`), () => /** @type {LocalizedString} */ (`End the current classroom activity first.`), () => /** @type {LocalizedString} */ (`Finaliza primero la actividad actual del aula.`), () => /** @type {LocalizedString} */ (`先に現在のクラスルームのアクティビティを終了してください。`)));
export { calendar_classroom_busy as "calendar_classroom_busy" };

/** @typedef {{ n: NonNullable<unknown> }} Calendar_CountInputs */

/**
* | output |
* | --- |
* | "{n} events" |
**/
const calendar_count = /** @type {__ParaglideMessage<Calendar_CountInputs>} */ (/* @__PURE__ */ __paraglideMessage("calendar_count", i => /** @type {LocalizedString} */ (`${i?.n} 個事件`), i => /** @type {LocalizedString} */ (`${i?.n} events`), i => /** @type {LocalizedString} */ (`${i?.n} eventos`), i => /** @type {LocalizedString} */ (`${i?.n} 件の予定`)));
export { calendar_count as "calendar_count" };

/** @typedef {{}} Calendar_Day_EmptyInputs */

/**
* | output |
* | --- |
* | "No events on this day." |
**/
const calendar_day_empty = /** @type {__ParaglideOptionalMessage<Calendar_Day_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("calendar_day_empty", () => /** @type {LocalizedString} */ (`這一天沒有事件。`), () => /** @type {LocalizedString} */ (`No events on this day.`), () => /** @type {LocalizedString} */ (`No hay eventos este día.`), () => /** @type {LocalizedString} */ (`この日の予定はありません。`)));
export { calendar_day_empty as "calendar_day_empty" };

/** @typedef {{}} Calendar_Delete_ConfirmInputs */

/**
* | output |
* | --- |
* | "Delete this event?" |
**/
const calendar_delete_confirm = /** @type {__ParaglideOptionalMessage<Calendar_Delete_ConfirmInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("calendar_delete_confirm", () => /** @type {LocalizedString} */ (`確定要刪除這個事件嗎？`), () => /** @type {LocalizedString} */ (`Delete this event?`), () => /** @type {LocalizedString} */ (`¿Eliminar este evento?`), () => /** @type {LocalizedString} */ (`この予定を削除しますか？`)));
export { calendar_delete_confirm as "calendar_delete_confirm" };

/** @typedef {{}} Calendar_EditInputs */

/**
* | output |
* | --- |
* | "Edit" |
**/
const calendar_edit = /** @type {__ParaglideOptionalMessage<Calendar_EditInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("calendar_edit", () => /** @type {LocalizedString} */ (`編輯`), () => /** @type {LocalizedString} */ (`Edit`), () => /** @type {LocalizedString} */ (`Editar`), () => /** @type {LocalizedString} */ (`編集`)));
export { calendar_edit as "calendar_edit" };

/** @typedef {{}} Calendar_Edit_EventInputs */

/**
* | output |
* | --- |
* | "Edit event" |
**/
const calendar_edit_event = /** @type {__ParaglideOptionalMessage<Calendar_Edit_EventInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("calendar_edit_event", () => /** @type {LocalizedString} */ (`編輯事件`), () => /** @type {LocalizedString} */ (`Edit event`), () => /** @type {LocalizedString} */ (`Editar evento`), () => /** @type {LocalizedString} */ (`予定を編集`)));
export { calendar_edit_event as "calendar_edit_event" };