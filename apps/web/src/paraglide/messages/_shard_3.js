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

/** @typedef {{}} Calendar_Schedule_DiscussionInputs */

/**
* | output |
* | --- |
* | "Schedule discussion" |
**/
const calendar_schedule_discussion = /** @type {__ParaglideOptionalMessage<Calendar_Schedule_DiscussionInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("calendar_schedule_discussion", () => /** @type {LocalizedString} */ (`排定討論`), () => /** @type {LocalizedString} */ (`Schedule discussion`), () => /** @type {LocalizedString} */ (`Programar discusión`), () => /** @type {LocalizedString} */ (`議論を予約`)));
export { calendar_schedule_discussion as "calendar_schedule_discussion" };

/** @typedef {{}} Calendar_Start_DiscussionInputs */

/**
* | output |
* | --- |
* | "Start discussion" |
**/
const calendar_start_discussion = /** @type {__ParaglideOptionalMessage<Calendar_Start_DiscussionInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("calendar_start_discussion", () => /** @type {LocalizedString} */ (`開始討論`), () => /** @type {LocalizedString} */ (`Start discussion`), () => /** @type {LocalizedString} */ (`Iniciar discusión`), () => /** @type {LocalizedString} */ (`議論を開始`)));
export { calendar_start_discussion as "calendar_start_discussion" };

/** @typedef {{}} Calendar_TodayInputs */

/**
* | output |
* | --- |
* | "Today" |
**/
const calendar_today = /** @type {__ParaglideOptionalMessage<Calendar_TodayInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("calendar_today", () => /** @type {LocalizedString} */ (`今天`), () => /** @type {LocalizedString} */ (`Today`), () => /** @type {LocalizedString} */ (`Hoy`), () => /** @type {LocalizedString} */ (`今日`)));
export { calendar_today as "calendar_today" };

/** @typedef {{}} Calendar_WeekInputs */

/**
* | output |
* | --- |
* | "Week" |
**/
const calendar_week = /** @type {__ParaglideOptionalMessage<Calendar_WeekInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("calendar_week", () => /** @type {LocalizedString} */ (`週視圖`), () => /** @type {LocalizedString} */ (`Week`), () => /** @type {LocalizedString} */ (`Semana`), () => /** @type {LocalizedString} */ (`週`)));
export { calendar_week as "calendar_week" };

/** @typedef {{}} Changelog_All_ReleasesInputs */

/**
* | output |
* | --- |
* | "All GitHub Releases" |
**/
const changelog_all_releases = /** @type {__ParaglideOptionalMessage<Changelog_All_ReleasesInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("changelog_all_releases", () => /** @type {LocalizedString} */ (`所有 GitHub Releases`), () => /** @type {LocalizedString} */ (`All GitHub Releases`), () => /** @type {LocalizedString} */ (`Todos los GitHub Releases`), () => /** @type {LocalizedString} */ (`GitHub Releases をすべて見る`)));
export { changelog_all_releases as "changelog_all_releases" };

/** @typedef {{}} Changelog_CloseInputs */

/**
* | output |
* | --- |
* | "Close release notes" |
**/
const changelog_close = /** @type {__ParaglideOptionalMessage<Changelog_CloseInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("changelog_close", () => /** @type {LocalizedString} */ (`關閉更新紀錄`), () => /** @type {LocalizedString} */ (`Close release notes`), () => /** @type {LocalizedString} */ (`Cerrar notas de la versión`), () => /** @type {LocalizedString} */ (`リリースノートを閉じる`)));
export { changelog_close as "changelog_close" };

/** @typedef {{}} Changelog_DismissInputs */

/**
* | output |
* | --- |
* | "Got it" |
**/
const changelog_dismiss = /** @type {__ParaglideOptionalMessage<Changelog_DismissInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("changelog_dismiss", () => /** @type {LocalizedString} */ (`知道了`), () => /** @type {LocalizedString} */ (`Got it`), () => /** @type {LocalizedString} */ (`Entendido`), () => /** @type {LocalizedString} */ (`了解`)));
export { changelog_dismiss as "changelog_dismiss" };

/** @typedef {{}} Changelog_EmptyInputs */

/**
* | output |
* | --- |
* | "No release notes available yet." |
**/
const changelog_empty = /** @type {__ParaglideOptionalMessage<Changelog_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("changelog_empty", () => /** @type {LocalizedString} */ (`尚無可顯示的更新紀錄。`), () => /** @type {LocalizedString} */ (`No release notes available yet.`), () => /** @type {LocalizedString} */ (`Aún no hay notas de versión disponibles.`), () => /** @type {LocalizedString} */ (`表示できるリリースノートはまだありません。`)));
export { changelog_empty as "changelog_empty" };