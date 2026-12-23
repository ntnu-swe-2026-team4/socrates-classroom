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

/** @typedef {{}} Admin_Topic_DeleteInputs */

/**
* | output |
* | --- |
* | "Delete" |
**/
const admin_topic_delete = /** @type {__ParaglideOptionalMessage<Admin_Topic_DeleteInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_delete", () => /** @type {LocalizedString} */ (`刪除`), () => /** @type {LocalizedString} */ (`Delete`), () => /** @type {LocalizedString} */ (`Eliminar`), () => /** @type {LocalizedString} */ (`削除`)));
export { admin_topic_delete as "admin_topic_delete" };

/** @typedef {{}} Admin_Topic_Delete_ConfirmInputs */

/**
* | output |
* | --- |
* | "Delete topic" |
**/
const admin_topic_delete_confirm = /** @type {__ParaglideOptionalMessage<Admin_Topic_Delete_ConfirmInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_delete_confirm", () => /** @type {LocalizedString} */ (`刪除題目`), () => /** @type {LocalizedString} */ (`Delete topic`), () => /** @type {LocalizedString} */ (`Eliminar tema`), () => /** @type {LocalizedString} */ (`題材を削除`)));
export { admin_topic_delete_confirm as "admin_topic_delete_confirm" };

/** @typedef {{}} Admin_Topic_Delete_DetailInputs */

/**
* | output |
* | --- |
* | "This removes the topic from the topic pool. Existing activities and reports remain available." |
**/
const admin_topic_delete_detail = /** @type {__ParaglideOptionalMessage<Admin_Topic_Delete_DetailInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_delete_detail", () => /** @type {LocalizedString} */ (`刪除後，這題會從題庫移除。既有活動和報告仍可查看。`), () => /** @type {LocalizedString} */ (`This removes the topic from the topic pool. Existing activities and reports remain available.`), () => /** @type {LocalizedString} */ (`El tema se retirará del catálogo. Las actividades y los informes existentes seguirán disponibles.`), () => /** @type {LocalizedString} */ (`題材プールから削除されます。既存のアクティビティとレポートは引き続き閲覧できます。`)));
export { admin_topic_delete_detail as "admin_topic_delete_detail" };

/** @typedef {{ title: NonNullable<unknown> }} Admin_Topic_Delete_LabelInputs */

/**
* | output |
* | --- |
* | "Delete {title}" |
**/
const admin_topic_delete_label = /** @type {__ParaglideMessage<Admin_Topic_Delete_LabelInputs>} */ (/* @__PURE__ */ __paraglideMessage("admin_topic_delete_label", i => /** @type {LocalizedString} */ (`刪除「${i?.title}」`), i => /** @type {LocalizedString} */ (`Delete ${i?.title}`), i => /** @type {LocalizedString} */ (`Eliminar ${i?.title}`), i => /** @type {LocalizedString} */ (`${i?.title} を削除`)));
export { admin_topic_delete_label as "admin_topic_delete_label" };

/** @typedef {{ title: NonNullable<unknown> }} Admin_Topic_Delete_TitleInputs */

/**
* | output |
* | --- |
* | "Delete {title}?" |
**/
const admin_topic_delete_title = /** @type {__ParaglideMessage<Admin_Topic_Delete_TitleInputs>} */ (/* @__PURE__ */ __paraglideMessage("admin_topic_delete_title", i => /** @type {LocalizedString} */ (`要刪除「${i?.title}」嗎？`), i => /** @type {LocalizedString} */ (`Delete ${i?.title}?`), i => /** @type {LocalizedString} */ (`¿Eliminar ${i?.title}?`), i => /** @type {LocalizedString} */ (`${i?.title} を削除しますか？`)));
export { admin_topic_delete_title as "admin_topic_delete_title" };

/** @typedef {{}} Admin_Topic_DeletingInputs */

/**
* | output |
* | --- |
* | "Deleting topic" |
**/
const admin_topic_deleting = /** @type {__ParaglideOptionalMessage<Admin_Topic_DeletingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_deleting", () => /** @type {LocalizedString} */ (`正在刪除題目`), () => /** @type {LocalizedString} */ (`Deleting topic`), () => /** @type {LocalizedString} */ (`Eliminando tema`), () => /** @type {LocalizedString} */ (`題材を削除中`)));
export { admin_topic_deleting as "admin_topic_deleting" };

/** @typedef {{}} Admin_Topic_EditInputs */

/**
* | output |
* | --- |
* | "Edit system topic" |
**/
const admin_topic_edit = /** @type {__ParaglideOptionalMessage<Admin_Topic_EditInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_edit", () => /** @type {LocalizedString} */ (`編輯系統題`), () => /** @type {LocalizedString} */ (`Edit system topic`), () => /** @type {LocalizedString} */ (`Editar tema del sistema`), () => /** @type {LocalizedString} */ (`システム題材を編集`)));
export { admin_topic_edit as "admin_topic_edit" };

/** @typedef {{}} Admin_Topic_Edit_ActionInputs */

/**
* | output |
* | --- |
* | "Edit" |
**/
const admin_topic_edit_action = /** @type {__ParaglideOptionalMessage<Admin_Topic_Edit_ActionInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_edit_action", () => /** @type {LocalizedString} */ (`編輯`), () => /** @type {LocalizedString} */ (`Edit`), () => /** @type {LocalizedString} */ (`Editar`), () => /** @type {LocalizedString} */ (`編集`)));
export { admin_topic_edit_action as "admin_topic_edit_action" };

/** @typedef {{ title: NonNullable<unknown> }} Admin_Topic_Edit_LabelInputs */

/**
* | output |
* | --- |
* | "Edit {title}" |
**/
const admin_topic_edit_label = /** @type {__ParaglideMessage<Admin_Topic_Edit_LabelInputs>} */ (/* @__PURE__ */ __paraglideMessage("admin_topic_edit_label", i => /** @type {LocalizedString} */ (`編輯「${i?.title}」`), i => /** @type {LocalizedString} */ (`Edit ${i?.title}`), i => /** @type {LocalizedString} */ (`Editar ${i?.title}`), i => /** @type {LocalizedString} */ (`${i?.title} を編集`)));
export { admin_topic_edit_label as "admin_topic_edit_label" };

/** @typedef {{}} Admin_Topic_EmptyInputs */

/**
* | output |
* | --- |
* | "There are no system topics yet." |
**/
const admin_topic_empty = /** @type {__ParaglideOptionalMessage<Admin_Topic_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_empty", () => /** @type {LocalizedString} */ (`目前沒有系統題。`), () => /** @type {LocalizedString} */ (`There are no system topics yet.`), () => /** @type {LocalizedString} */ (`Todavía no hay temas del sistema.`), () => /** @type {LocalizedString} */ (`システム題材はまだありません。`)));
export { admin_topic_empty as "admin_topic_empty" };

/** @typedef {{ number: NonNullable<unknown> }} Admin_Topic_PromptInputs */

/**
* | output |
* | --- |
* | "Prompt {number}" |
**/
const admin_topic_prompt = /** @type {__ParaglideMessage<Admin_Topic_PromptInputs>} */ (/* @__PURE__ */ __paraglideMessage("admin_topic_prompt", i => /** @type {LocalizedString} */ (`引導問題 ${i?.number}`), i => /** @type {LocalizedString} */ (`Prompt ${i?.number}`), i => /** @type {LocalizedString} */ (`Pregunta ${i?.number}`), i => /** @type {LocalizedString} */ (`問いかけ ${i?.number}`)));
export { admin_topic_prompt as "admin_topic_prompt" };

/** @typedef {{}} Admin_Topic_PromptsInputs */

/**
* | output |
* | --- |
* | "Discussion prompts" |
**/
const admin_topic_prompts = /** @type {__ParaglideOptionalMessage<Admin_Topic_PromptsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_prompts", () => /** @type {LocalizedString} */ (`引導問題`), () => /** @type {LocalizedString} */ (`Discussion prompts`), () => /** @type {LocalizedString} */ (`Preguntas de debate`), () => /** @type {LocalizedString} */ (`議論の問いかけ`)));
export { admin_topic_prompts as "admin_topic_prompts" };

/** @typedef {{ number: NonNullable<unknown> }} Admin_Topic_Remove_PromptInputs */

/**
* | output |
* | --- |
* | "Remove prompt {number}" |
**/
const admin_topic_remove_prompt = /** @type {__ParaglideMessage<Admin_Topic_Remove_PromptInputs>} */ (/* @__PURE__ */ __paraglideMessage("admin_topic_remove_prompt", i => /** @type {LocalizedString} */ (`移除引導問題 ${i?.number}`), i => /** @type {LocalizedString} */ (`Remove prompt ${i?.number}`), i => /** @type {LocalizedString} */ (`Quitar pregunta ${i?.number}`), i => /** @type {LocalizedString} */ (`問いかけ ${i?.number} を削除`)));
export { admin_topic_remove_prompt as "admin_topic_remove_prompt" };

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

/** @typedef {{}} Api_Err_Activity_RunningInputs */

/**
* | output |
* | --- |
* | "A classroom you own still has a running activity. Finish it before deleting your account." |
**/
const api_err_activity_running = /** @type {__ParaglideOptionalMessage<Api_Err_Activity_RunningInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("api_err_activity_running", () => /** @type {LocalizedString} */ (`你開設的班級還有進行中的活動，請先結束活動再刪除帳號。`), () => /** @type {LocalizedString} */ (`A classroom you own still has a running activity. Finish it before deleting your account.`), () => /** @type {LocalizedString} */ (`Un aula que administras todavía tiene una actividad en curso. Finalízala antes de eliminar tu cuenta.`), () => /** @type {LocalizedString} */ (`所有しているクラスにまだ進行中のアクティビティがあります。アカウントを削除する前にアクティビティを終了してください。`)));
export { api_err_activity_running as "api_err_activity_running" };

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