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

/** @typedef {{}} Api_Err_Common_PasswordInputs */

/**
* | output |
* | --- |
* | "This password has appeared in breach lists. Choose another one." |
**/
const api_err_common_password = /** @type {__ParaglideOptionalMessage<Api_Err_Common_PasswordInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_common_password", () => /** @type {LocalizedString} */ (`這個密碼曾出現在外洩名單中，請換一組新的。`), () => /** @type {LocalizedString} */ (`This password has appeared in breach lists. Choose another one.`), () => /** @type {LocalizedString} */ (`Esta contraseña ha aparecido en filtraciones. Elige otra.`), () => /** @type {LocalizedString} */ (`このパスワードは漏洩リストに含まれています。別のパスワードを設定してください。`)));
export { api_err_common_password as "api_err_common_password" };

/** @typedef {{}} Api_Err_ConflictInputs */

/**
* | output |
* | --- |
* | "That conflicts with the current state." |
**/
const api_err_conflict = /** @type {__ParaglideOptionalMessage<Api_Err_ConflictInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_conflict", () => /** @type {LocalizedString} */ (`這個動作和目前的狀態衝突。`), () => /** @type {LocalizedString} */ (`That conflicts with the current state.`), () => /** @type {LocalizedString} */ (`Eso entra en conflicto con el estado actual.`), () => /** @type {LocalizedString} */ (`この操作は現在の状態と競合します。`)));
export { api_err_conflict as "api_err_conflict" };

/** @typedef {{}} Api_Err_Email_Already_LinkedInputs */

/**
* | output |
* | --- |
* | "This account already has an email sign-in method. Change the email or password instead." |
**/
const api_err_email_already_linked = /** @type {__ParaglideOptionalMessage<Api_Err_Email_Already_LinkedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_email_already_linked", () => /** @type {LocalizedString} */ (`這個帳號已經有 Email 登入方式，請改用變更信箱或密碼。`), () => /** @type {LocalizedString} */ (`This account already has an email sign-in method. Change the email or password instead.`), () => /** @type {LocalizedString} */ (`Esta cuenta ya tiene acceso con email. Cambia el correo o la contraseña.`), () => /** @type {LocalizedString} */ (`このアカウントには既にメールのサインイン方法があります。メールまたはパスワードの変更をご利用ください。`)));
export { api_err_email_already_linked as "api_err_email_already_linked" };

/** @typedef {{}} Api_Err_Email_Not_SetInputs */

/**
* | output |
* | --- |
* | "This account has no email to verify." |
**/
const api_err_email_not_set = /** @type {__ParaglideOptionalMessage<Api_Err_Email_Not_SetInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_email_not_set", () => /** @type {LocalizedString} */ (`這個帳號沒有 email，不需要驗證。`), () => /** @type {LocalizedString} */ (`This account has no email to verify.`), () => /** @type {LocalizedString} */ (`Esta cuenta no tiene un correo que verificar.`), () => /** @type {LocalizedString} */ (`このアカウントには検証すべきメールアドレスがありません。`)));
export { api_err_email_not_set as "api_err_email_not_set" };

/** @typedef {{}} Api_Err_Email_TakenInputs */

/**
* | output |
* | --- |
* | "This email is already registered. Please sign in instead." |
**/
const api_err_email_taken = /** @type {__ParaglideOptionalMessage<Api_Err_Email_TakenInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_email_taken", () => /** @type {LocalizedString} */ (`這個信箱已經註冊過了，請直接登入。`), () => /** @type {LocalizedString} */ (`This email is already registered. Please sign in instead.`), () => /** @type {LocalizedString} */ (`Este correo ya está registrado. Inicia sesión.`), () => /** @type {LocalizedString} */ (`このメールアドレスは既に登録済みです。サインインしてください。`)));
export { api_err_email_taken as "api_err_email_taken" };

/** @typedef {{}} Api_Err_Email_UnverifiedInputs */

/**
* | output |
* | --- |
* | "Verify your email first: we sent you a verification link; click it to continue." |
**/
const api_err_email_unverified = /** @type {__ParaglideOptionalMessage<Api_Err_Email_UnverifiedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_email_unverified", () => /** @type {LocalizedString} */ (`請先驗證信箱：我們已寄出驗證信，點擊信中的連結後即可繼續使用。`), () => /** @type {LocalizedString} */ (`Verify your email first: we sent you a verification link; click it to continue.`), () => /** @type {LocalizedString} */ (`Verifica tu correo primero: te enviamos un enlace de verificación; ábrelo para continuar.`), () => /** @type {LocalizedString} */ (`まずメールアドレスを検証してください：検証リンクを送信済みです。リンクを開くと続行できます。`)));
export { api_err_email_unverified as "api_err_email_unverified" };

/** @typedef {{}} Api_Err_ForbiddenInputs */

/**
* | output |
* | --- |
* | "You are not allowed to do that." |
**/
const api_err_forbidden = /** @type {__ParaglideOptionalMessage<Api_Err_ForbiddenInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_forbidden", () => /** @type {LocalizedString} */ (`你沒有權限執行這個動作。`), () => /** @type {LocalizedString} */ (`You are not allowed to do that.`), () => /** @type {LocalizedString} */ (`No tienes permiso para hacer eso.`), () => /** @type {LocalizedString} */ (`その操作を行う権限がありません。`)));
export { api_err_forbidden as "api_err_forbidden" };

/** @typedef {{}} Api_Err_Identity_Not_FoundInputs */

/**
* | output |
* | --- |
* | "This sign-in method is not on your account." |
**/
const api_err_identity_not_found = /** @type {__ParaglideOptionalMessage<Api_Err_Identity_Not_FoundInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_identity_not_found", () => /** @type {LocalizedString} */ (`這個登入方式不在你的帳號上。`), () => /** @type {LocalizedString} */ (`This sign-in method is not on your account.`), () => /** @type {LocalizedString} */ (`Este método de acceso no está en tu cuenta.`), () => /** @type {LocalizedString} */ (`そのサインイン方法はあなたのアカウントに登録されていません。`)));
export { api_err_identity_not_found as "api_err_identity_not_found" };

/** @typedef {{}} Api_Err_Identity_TakenInputs */

/**
* | output |
* | --- |
* | "That account is already linked to another user." |
**/
const api_err_identity_taken = /** @type {__ParaglideOptionalMessage<Api_Err_Identity_TakenInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_identity_taken", () => /** @type {LocalizedString} */ (`這個帳號已經綁在另一個使用者身上了。`), () => /** @type {LocalizedString} */ (`That account is already linked to another user.`), () => /** @type {LocalizedString} */ (`Esa cuenta ya está vinculada a otro usuario.`), () => /** @type {LocalizedString} */ (`そのアカウントは既に別のユーザーに紐付いています。`)));
export { api_err_identity_taken as "api_err_identity_taken" };

/** @typedef {{}} Api_Err_Internal_ErrorInputs */

/**
* | output |
* | --- |
* | "Something went wrong on the server." |
**/
const api_err_internal_error = /** @type {__ParaglideOptionalMessage<Api_Err_Internal_ErrorInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_internal_error", () => /** @type {LocalizedString} */ (`伺服器發生錯誤，請稍後再試。`), () => /** @type {LocalizedString} */ (`Something went wrong on the server.`), () => /** @type {LocalizedString} */ (`Algo falló en el servidor.`), () => /** @type {LocalizedString} */ (`サーバーで問題が発生しました。後ほどお試しください。`)));
export { api_err_internal_error as "api_err_internal_error" };

/** @typedef {{}} Api_Err_Invalid_CredentialsInputs */

/**
* | output |
* | --- |
* | "That password is not correct." |
**/
const api_err_invalid_credentials = /** @type {__ParaglideOptionalMessage<Api_Err_Invalid_CredentialsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_invalid_credentials", () => /** @type {LocalizedString} */ (`密碼不正確。`), () => /** @type {LocalizedString} */ (`That password is not correct.`), () => /** @type {LocalizedString} */ (`Esa contraseña no es correcta.`), () => /** @type {LocalizedString} */ (`パスワードが正しくありません。`)));
export { api_err_invalid_credentials as "api_err_invalid_credentials" };

/** @typedef {{}} Api_Err_Invite_ExpiredInputs */

/**
* | output |
* | --- |
* | "This activity invite link has expired." |
**/
const api_err_invite_expired = /** @type {__ParaglideOptionalMessage<Api_Err_Invite_ExpiredInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_invite_expired", () => /** @type {LocalizedString} */ (`這個活動邀請連結已過期。`), () => /** @type {LocalizedString} */ (`This activity invite link has expired.`), () => /** @type {LocalizedString} */ (`Este enlace de invitación a la actividad ha caducado.`), () => /** @type {LocalizedString} */ (`このアクティビティの招待リンクは有効期限が切れています。`)));
export { api_err_invite_expired as "api_err_invite_expired" };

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

/** @typedef {{}} Api_Err_Last_AdminInputs */

/**
* | output |
* | --- |
* | "At least one active admin is required, so this change was not applied." |
**/
const api_err_last_admin = /** @type {__ParaglideOptionalMessage<Api_Err_Last_AdminInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_last_admin", () => /** @type {LocalizedString} */ (`至少要保留一位啟用中的管理員，因此這次變更沒有生效。`), () => /** @type {LocalizedString} */ (`At least one active admin is required, so this change was not applied.`), () => /** @type {LocalizedString} */ (`Se necesita al menos una administración activa, así que el cambio no se aplicó.`), () => /** @type {LocalizedString} */ (`有効な管理者が少なくとも 1 人必要なため、変更は適用されませんでした。`)));
export { api_err_last_admin as "api_err_last_admin" };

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

/** @typedef {{}} Bg_Task_Error_Corrupted_ReportInputs */

/**
* | output |
* | --- |
* | "The report data is corrupted — please retry." |
**/
const bg_task_error_corrupted_report = /** @type {__ParaglideOptionalMessage<Bg_Task_Error_Corrupted_ReportInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("bg_task_error_corrupted_report", () => /** @type {LocalizedString} */ (`報告資料毀損，請重試。`), () => /** @type {LocalizedString} */ (`The report data is corrupted — please retry.`), () => /** @type {LocalizedString} */ (`Los datos del informe están dañados; inténtalo de nuevo.`), () => /** @type {LocalizedString} */ (`レポートデータが破損しています。もう一度お試しください。`)));
export { bg_task_error_corrupted_report as "bg_task_error_corrupted_report" };

/** @typedef {{}} Bg_Task_Error_Generation_FailedInputs */

/**
* | output |
* | --- |
* | "Generation failed — please retry." |
**/
const bg_task_error_generation_failed = /** @type {__ParaglideOptionalMessage<Bg_Task_Error_Generation_FailedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("bg_task_error_generation_failed", () => /** @type {LocalizedString} */ (`生成失敗，請重試。`), () => /** @type {LocalizedString} */ (`Generation failed — please retry.`), () => /** @type {LocalizedString} */ (`La generación falló; inténtalo de nuevo.`), () => /** @type {LocalizedString} */ (`生成に失敗しました。もう一度お試しください。`)));
export { bg_task_error_generation_failed as "bg_task_error_generation_failed" };

/** @typedef {{}} Bg_Task_Error_Generation_TimeoutInputs */

/**
* | output |
* | --- |
* | "Generation timed out — please retry." |
**/
const bg_task_error_generation_timeout = /** @type {__ParaglideOptionalMessage<Bg_Task_Error_Generation_TimeoutInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("bg_task_error_generation_timeout", () => /** @type {LocalizedString} */ (`生成逾時，請重試。`), () => /** @type {LocalizedString} */ (`Generation timed out — please retry.`), () => /** @type {LocalizedString} */ (`La generación agotó el tiempo de espera; inténtalo de nuevo.`), () => /** @type {LocalizedString} */ (`生成がタイムアウトしました。もう一度お試しください。`)));
export { bg_task_error_generation_timeout as "bg_task_error_generation_timeout" };

/** @typedef {{}} Bg_Task_Error_Llm_UnavailableInputs */

/**
* | output |
* | --- |
* | "The AI service is temporarily unavailable — please retry." |
**/
const bg_task_error_llm_unavailable = /** @type {__ParaglideOptionalMessage<Bg_Task_Error_Llm_UnavailableInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("bg_task_error_llm_unavailable", () => /** @type {LocalizedString} */ (`AI 服務暫時無法使用，請重試。`), () => /** @type {LocalizedString} */ (`The AI service is temporarily unavailable — please retry.`), () => /** @type {LocalizedString} */ (`El servicio de IA no está disponible; inténtalo de nuevo.`), () => /** @type {LocalizedString} */ (`AI サービスが一時的に利用できません。もう一度お試しください。`)));
export { bg_task_error_llm_unavailable as "bg_task_error_llm_unavailable" };

/** @typedef {{}} Bg_Task_Open_TopicsInputs */

/**
* | output |
* | --- |
* | "Open topics" |
**/
const bg_task_open_topics = /** @type {__ParaglideOptionalMessage<Bg_Task_Open_TopicsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("bg_task_open_topics", () => /** @type {LocalizedString} */ (`前往主題`), () => /** @type {LocalizedString} */ (`Open topics`), () => /** @type {LocalizedString} */ (`Abrir temas`), () => /** @type {LocalizedString} */ (`トピックを開く`)));
export { bg_task_open_topics as "bg_task_open_topics" };

/** @typedef {{ n: NonNullable<unknown> }} Bg_Task_ProgressInputs */

/**
* | output |
* | --- |
* | "{n}% complete" |
**/
const bg_task_progress = /** @type {__ParaglideMessage<Bg_Task_ProgressInputs>} */ (/* @__PURE__ */ __paraglideMessage("bg_task_progress", i => /** @type {LocalizedString} */ (`進度 ${i?.n}%`), i => /** @type {LocalizedString} */ (`${i?.n}% complete`), i => /** @type {LocalizedString} */ (`${i?.n}% completado`), i => /** @type {LocalizedString} */ (`進捗 ${i?.n}%`)));
export { bg_task_progress as "bg_task_progress" };