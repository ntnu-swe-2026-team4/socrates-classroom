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

/** @typedef {{}} Calendar_Event_DateInputs */

/**
* | output |
* | --- |
* | "Date" |
**/
const calendar_event_date = /** @type {__ParaglideOptionalMessage<Calendar_Event_DateInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("calendar_event_date", () => /** @type {LocalizedString} */ (`日期`), () => /** @type {LocalizedString} */ (`Date`), () => /** @type {LocalizedString} */ (`Fecha`), () => /** @type {LocalizedString} */ (`日付`)));
export { calendar_event_date as "calendar_event_date" };

/** @typedef {{}} Calendar_Event_EndInputs */

/**
* | output |
* | --- |
* | "End date and time (optional)" |
**/
const calendar_event_end = /** @type {__ParaglideOptionalMessage<Calendar_Event_EndInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("calendar_event_end", () => /** @type {LocalizedString} */ (`結束時間（選填）`), () => /** @type {LocalizedString} */ (`End date and time (optional)`), () => /** @type {LocalizedString} */ (`Fecha y hora de fin (opcional)`), () => /** @type {LocalizedString} */ (`終了日時（任意）`)));
export { calendar_event_end as "calendar_event_end" };

/** @typedef {{}} Calendar_Event_NoteInputs */

/**
* | output |
* | --- |
* | "Notes (optional)" |
**/
const calendar_event_note = /** @type {__ParaglideOptionalMessage<Calendar_Event_NoteInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("calendar_event_note", () => /** @type {LocalizedString} */ (`說明（選填）`), () => /** @type {LocalizedString} */ (`Notes (optional)`), () => /** @type {LocalizedString} */ (`Notas (opcional)`), () => /** @type {LocalizedString} */ (`メモ（任意）`)));
export { calendar_event_note as "calendar_event_note" };

/** @typedef {{}} Calendar_Event_TimeInputs */

/**
* | output |
* | --- |
* | "Time" |
**/
const calendar_event_time = /** @type {__ParaglideOptionalMessage<Calendar_Event_TimeInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("calendar_event_time", () => /** @type {LocalizedString} */ (`時間`), () => /** @type {LocalizedString} */ (`Time`), () => /** @type {LocalizedString} */ (`Hora`), () => /** @type {LocalizedString} */ (`時刻`)));
export { calendar_event_time as "calendar_event_time" };

/** @typedef {{}} Calendar_Event_TitleInputs */

/**
* | output |
* | --- |
* | "Event title" |
**/
const calendar_event_title = /** @type {__ParaglideOptionalMessage<Calendar_Event_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("calendar_event_title", () => /** @type {LocalizedString} */ (`事件標題`), () => /** @type {LocalizedString} */ (`Event title`), () => /** @type {LocalizedString} */ (`Título del evento`), () => /** @type {LocalizedString} */ (`予定タイトル`)));
export { calendar_event_title as "calendar_event_title" };

/** @typedef {{}} Calendar_Invalid_EndInputs */

/**
* | output |
* | --- |
* | "The event must end after it starts." |
**/
const calendar_invalid_end = /** @type {__ParaglideOptionalMessage<Calendar_Invalid_EndInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("calendar_invalid_end", () => /** @type {LocalizedString} */ (`結束時間須晚於開始時間。`), () => /** @type {LocalizedString} */ (`The event must end after it starts.`), () => /** @type {LocalizedString} */ (`El evento debe terminar después de empezar.`), () => /** @type {LocalizedString} */ (`終了日時は開始より後である必要があります。`)));
export { calendar_invalid_end as "calendar_invalid_end" };

/** @typedef {{}} Calendar_MonthInputs */

/**
* | output |
* | --- |
* | "Month" |
**/
const calendar_month = /** @type {__ParaglideOptionalMessage<Calendar_MonthInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("calendar_month", () => /** @type {LocalizedString} */ (`月視圖`), () => /** @type {LocalizedString} */ (`Month`), () => /** @type {LocalizedString} */ (`Mes`), () => /** @type {LocalizedString} */ (`月`)));
export { calendar_month as "calendar_month" };

/** @typedef {{}} Calendar_NextInputs */

/**
* | output |
* | --- |
* | "Next month" |
**/
const calendar_next = /** @type {__ParaglideOptionalMessage<Calendar_NextInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("calendar_next", () => /** @type {LocalizedString} */ (`下個月`), () => /** @type {LocalizedString} */ (`Next month`), () => /** @type {LocalizedString} */ (`Mes siguiente`), () => /** @type {LocalizedString} */ (`次の月`)));
export { calendar_next as "calendar_next" };

/** @typedef {{}} Calendar_Next_WeekInputs */

/**
* | output |
* | --- |
* | "Next week" |
**/
const calendar_next_week = /** @type {__ParaglideOptionalMessage<Calendar_Next_WeekInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("calendar_next_week", () => /** @type {LocalizedString} */ (`下一週`), () => /** @type {LocalizedString} */ (`Next week`), () => /** @type {LocalizedString} */ (`Semana siguiente`), () => /** @type {LocalizedString} */ (`次の週`)));
export { calendar_next_week as "calendar_next_week" };

/** @typedef {{}} Calendar_PrevInputs */

/**
* | output |
* | --- |
* | "Previous month" |
**/
const calendar_prev = /** @type {__ParaglideOptionalMessage<Calendar_PrevInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("calendar_prev", () => /** @type {LocalizedString} */ (`上個月`), () => /** @type {LocalizedString} */ (`Previous month`), () => /** @type {LocalizedString} */ (`Mes anterior`), () => /** @type {LocalizedString} */ (`前の月`)));
export { calendar_prev as "calendar_prev" };

/** @typedef {{}} Calendar_Prev_WeekInputs */

/**
* | output |
* | --- |
* | "Previous week" |
**/
const calendar_prev_week = /** @type {__ParaglideOptionalMessage<Calendar_Prev_WeekInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("calendar_prev_week", () => /** @type {LocalizedString} */ (`上一週`), () => /** @type {LocalizedString} */ (`Previous week`), () => /** @type {LocalizedString} */ (`Semana anterior`), () => /** @type {LocalizedString} */ (`前の週`)));
export { calendar_prev_week as "calendar_prev_week" };