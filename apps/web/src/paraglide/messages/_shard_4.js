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

/** @typedef {{}} Changelog_History_SubtitleInputs */

/**
* | output |
* | --- |
* | "Version history and full release details." |
**/
const changelog_history_subtitle = /** @type {__ParaglideOptionalMessage<Changelog_History_SubtitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("changelog_history_subtitle", () => /** @type {LocalizedString} */ (`歷次發佈版本與完整變更明細。`), () => /** @type {LocalizedString} */ (`Version history and full release details.`), () => /** @type {LocalizedString} */ (`Historial de versiones y detalles completos.`), () => /** @type {LocalizedString} */ (`バージョン履歴と全変更内容。`)));
export { changelog_history_subtitle as "changelog_history_subtitle" };

/** @typedef {{}} Changelog_History_TitleInputs */

/**
* | output |
* | --- |
* | "Release notes" |
**/
const changelog_history_title = /** @type {__ParaglideOptionalMessage<Changelog_History_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("changelog_history_title", () => /** @type {LocalizedString} */ (`更新紀錄`), () => /** @type {LocalizedString} */ (`Release notes`), () => /** @type {LocalizedString} */ (`Notas de la versión`), () => /** @type {LocalizedString} */ (`リリースノート`)));
export { changelog_history_title as "changelog_history_title" };

/** @typedef {{}} Changelog_Show_AllInputs */

/**
* | output |
* | --- |
* | "View full history" |
**/
const changelog_show_all = /** @type {__ParaglideOptionalMessage<Changelog_Show_AllInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("changelog_show_all", () => /** @type {LocalizedString} */ (`檢視完整歷史`), () => /** @type {LocalizedString} */ (`View full history`), () => /** @type {LocalizedString} */ (`Ver historial completo`), () => /** @type {LocalizedString} */ (`全履歴を見る`)));
export { changelog_show_all as "changelog_show_all" };

/** @typedef {{}} Changelog_View_GithubInputs */

/**
* | output |
* | --- |
* | "View on GitHub" |
**/
const changelog_view_github = /** @type {__ParaglideOptionalMessage<Changelog_View_GithubInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("changelog_view_github", () => /** @type {LocalizedString} */ (`在 GitHub 檢視`), () => /** @type {LocalizedString} */ (`View on GitHub`), () => /** @type {LocalizedString} */ (`Ver en GitHub`), () => /** @type {LocalizedString} */ (`GitHub で見る`)));
export { changelog_view_github as "changelog_view_github" };

/** @typedef {{}} Changelog_Whats_New_SubtitleInputs */

/**
* | output |
* | --- |
* | "Highlights and changes since your last visit." |
**/
const changelog_whats_new_subtitle = /** @type {__ParaglideOptionalMessage<Changelog_Whats_New_SubtitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("changelog_whats_new_subtitle", () => /** @type {LocalizedString} */ (`自上次使用以來的新功能與修復。`), () => /** @type {LocalizedString} */ (`Highlights and changes since your last visit.`), () => /** @type {LocalizedString} */ (`Mejoras y correcciones desde tu última visita.`), () => /** @type {LocalizedString} */ (`前回利用以降の新機能と修正。`)));
export { changelog_whats_new_subtitle as "changelog_whats_new_subtitle" };

/** @typedef {{}} Changelog_Whats_New_TitleInputs */

/**
* | output |
* | --- |
* | "What's new" |
**/
const changelog_whats_new_title = /** @type {__ParaglideOptionalMessage<Changelog_Whats_New_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("changelog_whats_new_title", () => /** @type {LocalizedString} */ (`本次更新內容`), () => /** @type {LocalizedString} */ (`What's new`), () => /** @type {LocalizedString} */ (`Novedades`), () => /** @type {LocalizedString} */ (`最新の更新内容`)));
export { changelog_whats_new_title as "changelog_whats_new_title" };

/** @typedef {{}} Chat_DeleteInputs */

/**
* | output |
* | --- |
* | "Delete chat" |
**/
const chat_delete = /** @type {__ParaglideOptionalMessage<Chat_DeleteInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_delete", () => /** @type {LocalizedString} */ (`刪除對話`), () => /** @type {LocalizedString} */ (`Delete chat`), () => /** @type {LocalizedString} */ (`Eliminar chat`), () => /** @type {LocalizedString} */ (`チャットを削除`)));
export { chat_delete as "chat_delete" };

/** @typedef {{ title: NonNullable<unknown> }} Chat_Delete_BodyInputs */

/**
* | output |
* | --- |
* | "“{title}” will be removed from your chat list." |
**/
const chat_delete_body = /** @type {__ParaglideMessage<Chat_Delete_BodyInputs>} */ (/* @__PURE__ */ __paraglideMessage("chat_delete_body", i => /** @type {LocalizedString} */ (`「${i?.title}」會從對話列表移除。`), i => /** @type {LocalizedString} */ (`“${i?.title}” will be removed from your chat list.`), i => /** @type {LocalizedString} */ (`«${i?.title}» se quitará de tu lista de chats.`), i => /** @type {LocalizedString} */ (`「${i?.title}」がチャット一覧から削除されます。`)));
export { chat_delete_body as "chat_delete_body" };

/** @typedef {{}} Chat_Delete_ConfirmInputs */

/**
* | output |
* | --- |
* | "Delete this chat?" |
**/
const chat_delete_confirm = /** @type {__ParaglideOptionalMessage<Chat_Delete_ConfirmInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_delete_confirm", () => /** @type {LocalizedString} */ (`確定要刪除這段對話嗎？`), () => /** @type {LocalizedString} */ (`Delete this chat?`), () => /** @type {LocalizedString} */ (`¿Eliminar este chat?`), () => /** @type {LocalizedString} */ (`このチャットを削除しますか？`)));
export { chat_delete_confirm as "chat_delete_confirm" };

/** @typedef {{}} Chat_EmptyInputs */

/**
* | output |
* | --- |
* | "No chats yet — ask a question to begin." |
**/
const chat_empty = /** @type {__ParaglideOptionalMessage<Chat_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_empty", () => /** @type {LocalizedString} */ (`還沒有對話，問一個問題開始吧。`), () => /** @type {LocalizedString} */ (`No chats yet — ask a question to begin.`), () => /** @type {LocalizedString} */ (`Aún no hay chats: haz una pregunta para empezar.`), () => /** @type {LocalizedString} */ (`チャットはまだありません。質問して始めましょう。`)));
export { chat_empty as "chat_empty" };