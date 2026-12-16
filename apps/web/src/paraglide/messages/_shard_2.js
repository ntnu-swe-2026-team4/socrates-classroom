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

/** @typedef {{}} Admin_Topic_RemovedInputs */

/**
* | output |
* | --- |
* | "System topic deleted." |
**/
const admin_topic_removed = /** @type {__ParaglideOptionalMessage<Admin_Topic_RemovedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_removed", () => /** @type {LocalizedString} */ (`已刪除系統題。`), () => /** @type {LocalizedString} */ (`System topic deleted.`), () => /** @type {LocalizedString} */ (`Se eliminó el tema del sistema.`), () => /** @type {LocalizedString} */ (`システム題材を削除しました。`)));
export { admin_topic_removed as "admin_topic_removed" };

/** @typedef {{}} Admin_Topic_RetriedInputs */

/**
* | output |
* | --- |
* | "Translation queued." |
**/
const admin_topic_retried = /** @type {__ParaglideOptionalMessage<Admin_Topic_RetriedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_retried", () => /** @type {LocalizedString} */ (`已將翻譯加入排程。`), () => /** @type {LocalizedString} */ (`Translation queued.`), () => /** @type {LocalizedString} */ (`La traducción está en cola.`), () => /** @type {LocalizedString} */ (`翻訳をキューに入れました。`)));
export { admin_topic_retried as "admin_topic_retried" };

/** @typedef {{}} Admin_Topic_RetryInputs */

/**
* | output |
* | --- |
* | "Retry translation" |
**/
const admin_topic_retry = /** @type {__ParaglideOptionalMessage<Admin_Topic_RetryInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_retry", () => /** @type {LocalizedString} */ (`重試翻譯`), () => /** @type {LocalizedString} */ (`Retry translation`), () => /** @type {LocalizedString} */ (`Reintentar traducción`), () => /** @type {LocalizedString} */ (`翻訳を再試行`)));
export { admin_topic_retry as "admin_topic_retry" };

/** @typedef {{ title: NonNullable<unknown> }} Admin_Topic_Retry_LabelInputs */

/**
* | output |
* | --- |
* | "Retry translation for {title}" |
**/
const admin_topic_retry_label = /** @type {__ParaglideMessage<Admin_Topic_Retry_LabelInputs>} */ (/* @__PURE__ */ __paraglideMessage("admin_topic_retry_label", i => /** @type {LocalizedString} */ (`重試翻譯「${i?.title}」`), i => /** @type {LocalizedString} */ (`Retry translation for ${i?.title}`), i => /** @type {LocalizedString} */ (`Reintentar traducción de ${i?.title}`), i => /** @type {LocalizedString} */ (`${i?.title} の翻訳を再試行`)));
export { admin_topic_retry_label as "admin_topic_retry_label" };

/** @typedef {{}} Admin_Topic_Retry_Not_NeededInputs */

/**
* | output |
* | --- |
* | "There are no translations to retry." |
**/
const admin_topic_retry_not_needed = /** @type {__ParaglideOptionalMessage<Admin_Topic_Retry_Not_NeededInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_retry_not_needed", () => /** @type {LocalizedString} */ (`目前沒有需要重試的翻譯。`), () => /** @type {LocalizedString} */ (`There are no translations to retry.`), () => /** @type {LocalizedString} */ (`No hay traducciones que reintentar.`), () => /** @type {LocalizedString} */ (`再試行が必要な翻訳はありません。`)));
export { admin_topic_retry_not_needed as "admin_topic_retry_not_needed" };

/** @typedef {{}} Admin_Topic_Same_LanguageInputs */

/**
* | output |
* | --- |
* | "Same as topic" |
**/
const admin_topic_same_language = /** @type {__ParaglideOptionalMessage<Admin_Topic_Same_LanguageInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_same_language", () => /** @type {LocalizedString} */ (`與題目語言相同`), () => /** @type {LocalizedString} */ (`Same as topic`), () => /** @type {LocalizedString} */ (`Igual que el tema`), () => /** @type {LocalizedString} */ (`題材と同じ言語`)));
export { admin_topic_same_language as "admin_topic_same_language" };

/** @typedef {{}} Admin_Topic_SaveInputs */

/**
* | output |
* | --- |
* | "Save topic" |
**/
const admin_topic_save = /** @type {__ParaglideOptionalMessage<Admin_Topic_SaveInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_save", () => /** @type {LocalizedString} */ (`儲存題目`), () => /** @type {LocalizedString} */ (`Save topic`), () => /** @type {LocalizedString} */ (`Guardar tema`), () => /** @type {LocalizedString} */ (`題材を保存`)));
export { admin_topic_save as "admin_topic_save" };

/** @typedef {{}} Admin_Topic_SavedInputs */

/**
* | output |
* | --- |
* | "System topic saved." |
**/
const admin_topic_saved = /** @type {__ParaglideOptionalMessage<Admin_Topic_SavedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_saved", () => /** @type {LocalizedString} */ (`已儲存系統題。`), () => /** @type {LocalizedString} */ (`System topic saved.`), () => /** @type {LocalizedString} */ (`Se guardó el tema del sistema.`), () => /** @type {LocalizedString} */ (`システム題材を保存しました。`)));
export { admin_topic_saved as "admin_topic_saved" };

/** @typedef {{}} Admin_Topic_StatementInputs */

/**
* | output |
* | --- |
* | "Statement" |
**/
const admin_topic_statement = /** @type {__ParaglideOptionalMessage<Admin_Topic_StatementInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_statement", () => /** @type {LocalizedString} */ (`討論命題`), () => /** @type {LocalizedString} */ (`Statement`), () => /** @type {LocalizedString} */ (`Propuesta en debate`), () => /** @type {LocalizedString} */ (`議題の命題`)));
export { admin_topic_statement as "admin_topic_statement" };

/** @typedef {{}} Admin_Topic_Status_FailedInputs */

/**
* | output |
* | --- |
* | "Failed" |
**/
const admin_topic_status_failed = /** @type {__ParaglideOptionalMessage<Admin_Topic_Status_FailedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_status_failed", () => /** @type {LocalizedString} */ (`失敗`), () => /** @type {LocalizedString} */ (`Failed`), () => /** @type {LocalizedString} */ (`Fallida`), () => /** @type {LocalizedString} */ (`失敗`)));
export { admin_topic_status_failed as "admin_topic_status_failed" };

/** @typedef {{}} Admin_Topic_Status_PendingInputs */

/**
* | output |
* | --- |
* | "Pending" |
**/
const admin_topic_status_pending = /** @type {__ParaglideOptionalMessage<Admin_Topic_Status_PendingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_status_pending", () => /** @type {LocalizedString} */ (`處理中`), () => /** @type {LocalizedString} */ (`Pending`), () => /** @type {LocalizedString} */ (`Pendiente`), () => /** @type {LocalizedString} */ (`処理中`)));
export { admin_topic_status_pending as "admin_topic_status_pending" };

/** @typedef {{}} Admin_Topic_Status_ReadyInputs */

/**
* | output |
* | --- |
* | "Ready" |
**/
const admin_topic_status_ready = /** @type {__ParaglideOptionalMessage<Admin_Topic_Status_ReadyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_status_ready", () => /** @type {LocalizedString} */ (`已就緒`), () => /** @type {LocalizedString} */ (`Ready`), () => /** @type {LocalizedString} */ (`Lista`), () => /** @type {LocalizedString} */ (`準備完了`)));
export { admin_topic_status_ready as "admin_topic_status_ready" };

/** @typedef {{}} Admin_Topic_Status_UnqueuedInputs */

/**
* | output |
* | --- |
* | "Not queued" |
**/
const admin_topic_status_unqueued = /** @type {__ParaglideOptionalMessage<Admin_Topic_Status_UnqueuedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_status_unqueued", () => /** @type {LocalizedString} */ (`尚未排程`), () => /** @type {LocalizedString} */ (`Not queued`), () => /** @type {LocalizedString} */ (`Sin programar`), () => /** @type {LocalizedString} */ (`未キュー`)));
export { admin_topic_status_unqueued as "admin_topic_status_unqueued" };

/** @typedef {{}} Admin_Topic_SummaryInputs */

/**
* | output |
* | --- |
* | "Summary" |
**/
const admin_topic_summary = /** @type {__ParaglideOptionalMessage<Admin_Topic_SummaryInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_summary", () => /** @type {LocalizedString} */ (`摘要`), () => /** @type {LocalizedString} */ (`Summary`), () => /** @type {LocalizedString} */ (`Resumen`), () => /** @type {LocalizedString} */ (`概要`)));
export { admin_topic_summary as "admin_topic_summary" };

/** @typedef {{}} Admin_Topic_TitleInputs */

/**
* | output |
* | --- |
* | "Topic title" |
**/
const admin_topic_title = /** @type {__ParaglideOptionalMessage<Admin_Topic_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_title", () => /** @type {LocalizedString} */ (`題目標題`), () => /** @type {LocalizedString} */ (`Topic title`), () => /** @type {LocalizedString} */ (`Título del tema`), () => /** @type {LocalizedString} */ (`題材タイトル`)));
export { admin_topic_title as "admin_topic_title" };

/** @typedef {{}} Admin_Topic_TranslationsInputs */

/**
* | output |
* | --- |
* | "Translation status" |
**/
const admin_topic_translations = /** @type {__ParaglideOptionalMessage<Admin_Topic_TranslationsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_translations", () => /** @type {LocalizedString} */ (`翻譯狀態`), () => /** @type {LocalizedString} */ (`Translation status`), () => /** @type {LocalizedString} */ (`Estado de traducción`), () => /** @type {LocalizedString} */ (`翻訳ステータス`)));
export { admin_topic_translations as "admin_topic_translations" };

/** @typedef {{}} Api_Err_Account_DisabledInputs */

/**
* | output |
* | --- |
* | "This account is disabled. Contact an administrator." |
**/
const api_err_account_disabled = /** @type {__ParaglideOptionalMessage<Api_Err_Account_DisabledInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_account_disabled", () => /** @type {LocalizedString} */ (`這個帳號已停用，請聯絡管理員。`), () => /** @type {LocalizedString} */ (`This account is disabled. Contact an administrator.`), () => /** @type {LocalizedString} */ (`Esta cuenta está deshabilitada. Contacta a un administrador.`), () => /** @type {LocalizedString} */ (`このアカウントは停止されています。管理者に連絡してください。`)));
export { api_err_account_disabled as "api_err_account_disabled" };

/** @typedef {{}} Api_Err_Activity_FinishedInputs */

/**
* | output |
* | --- |
* | "This activity has finished." |
**/
const api_err_activity_finished = /** @type {__ParaglideOptionalMessage<Api_Err_Activity_FinishedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_activity_finished", () => /** @type {LocalizedString} */ (`活動已結束，無法繼續對話。`), () => /** @type {LocalizedString} */ (`This activity has finished.`), () => /** @type {LocalizedString} */ (`Esta actividad ha terminado.`), () => /** @type {LocalizedString} */ (`このアクティビティは終了しました。`)));
export { api_err_activity_finished as "api_err_activity_finished" };

/** @typedef {{}} Api_Err_Byok_Model_No_ToolsInputs */

/**
* | output |
* | --- |
* | "This model cannot call tools, so ending a discussion, violation reports and report generation would not work. Choose another model." |
**/
const api_err_byok_model_no_tools = /** @type {__ParaglideOptionalMessage<Api_Err_Byok_Model_No_ToolsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_byok_model_no_tools", () => /** @type {LocalizedString} */ (`這個模型不能呼叫工具，結束討論、違規回報和報告產生都會失效，請改選其他模型。`), () => /** @type {LocalizedString} */ (`This model cannot call tools, so ending a discussion, violation reports and report generation would not work. Choose another model.`), () => /** @type {LocalizedString} */ (`Este modelo no puede usar herramientas, así que finalizar la discusión, reportar infracciones y generar informes no funcionarían. Elige otro modelo.`), () => /** @type {LocalizedString} */ (`このモデルはツールを呼び出せないため、議論の終了・違反報告・レポート生成が機能しません。別のモデルを選んでください。`)));
export { api_err_byok_model_no_tools as "api_err_byok_model_no_tools" };

/** @typedef {{}} Api_Err_Byok_Provider_InvalidInputs */

/**
* | output |
* | --- |
* | "This provider is not supported." |
**/
const api_err_byok_provider_invalid = /** @type {__ParaglideOptionalMessage<Api_Err_Byok_Provider_InvalidInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_byok_provider_invalid", () => /** @type {LocalizedString} */ (`不支援這個 provider。`), () => /** @type {LocalizedString} */ (`This provider is not supported.`), () => /** @type {LocalizedString} */ (`Este proveedor no es compatible.`), () => /** @type {LocalizedString} */ (`このプロバイダーはサポートされていません。`)));
export { api_err_byok_provider_invalid as "api_err_byok_provider_invalid" };

/** @typedef {{}} Api_Err_Cancel_Token_InvalidInputs */

/**
* | output |
* | --- |
* | "This email-change cancellation link is invalid or has expired." |
**/
const api_err_cancel_token_invalid = /** @type {__ParaglideOptionalMessage<Api_Err_Cancel_Token_InvalidInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_cancel_token_invalid", () => /** @type {LocalizedString} */ (`取消信箱變更的連結無效或已過期。`), () => /** @type {LocalizedString} */ (`This email-change cancellation link is invalid or has expired.`), () => /** @type {LocalizedString} */ (`Este enlace para cancelar el cambio de correo no es válido o ha caducado.`), () => /** @type {LocalizedString} */ (`メール変更キャンセルのリンクは無効か、有効期限が切れています。`)));
export { api_err_cancel_token_invalid as "api_err_cancel_token_invalid" };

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
const api_err_rate_limited = /** @type {__ParaglideOptionalMessage<Api_Err_Rate_LimitedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_rate_limited", () => /** @type {LocalizedString} */ (`送得太頻繁了，請稍後再試。`), () => /** @type {LocalizedString} */ (`Too many requests. Please slow down.`), () => /** @type {LocalizedString} */ (`Demasiadas solicitudes. inténtalo más tarde.`), () => /** @type {LocalizedString} */ (`リクエストが多すぎます。少し間を置いてください。`)));
export { api_err_rate_limited as "api_err_rate_limited" };

/** @typedef {{}} Api_Err_Reauth_Identity_MismatchInputs */

/**
* | output |
* | --- |
* | "The account you verified with is not the account that is signed in. Try again." |
**/
const api_err_reauth_identity_mismatch = /** @type {__ParaglideOptionalMessage<Api_Err_Reauth_Identity_MismatchInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_reauth_identity_mismatch", () => /** @type {LocalizedString} */ (`驗證回來的帳號和目前登入的帳號不同，請再試一次。`), () => /** @type {LocalizedString} */ (`The account you verified with is not the account that is signed in. Try again.`), () => /** @type {LocalizedString} */ (`La cuenta con la que te verificaste no es la cuenta actual. Inténtalo de nuevo.`), () => /** @type {LocalizedString} */ (`本人確認で確認されたアカウントが、サインイン中のアカウントと異なります。もう一度お試しください。`)));
export { api_err_reauth_identity_mismatch as "api_err_reauth_identity_mismatch" };