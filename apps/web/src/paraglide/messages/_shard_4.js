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

/** @typedef {{}} Chat_Group_OlderInputs */

/**
* | output |
* | --- |
* | "Older" |
**/
const chat_group_older = /** @type {__ParaglideOptionalMessage<Chat_Group_OlderInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_group_older", () => /** @type {LocalizedString} */ (`更早`), () => /** @type {LocalizedString} */ (`Older`), () => /** @type {LocalizedString} */ (`Anteriores`), () => /** @type {LocalizedString} */ (`それより前`)));
export { chat_group_older as "chat_group_older" };

/** @typedef {{}} Chat_Group_TodayInputs */

/**
* | output |
* | --- |
* | "Today" |
**/
const chat_group_today = /** @type {__ParaglideOptionalMessage<Chat_Group_TodayInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_group_today", () => /** @type {LocalizedString} */ (`今天`), () => /** @type {LocalizedString} */ (`Today`), () => /** @type {LocalizedString} */ (`Hoy`), () => /** @type {LocalizedString} */ (`今日`)));
export { chat_group_today as "chat_group_today" };

/** @typedef {{}} Chat_Group_WeekInputs */

/**
* | output |
* | --- |
* | "Previous 7 days" |
**/
const chat_group_week = /** @type {__ParaglideOptionalMessage<Chat_Group_WeekInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_group_week", () => /** @type {LocalizedString} */ (`過去 7 天`), () => /** @type {LocalizedString} */ (`Previous 7 days`), () => /** @type {LocalizedString} */ (`Últimos 7 días`), () => /** @type {LocalizedString} */ (`過去7日間`)));
export { chat_group_week as "chat_group_week" };

/** @typedef {{}} Chat_Group_YesterdayInputs */

/**
* | output |
* | --- |
* | "Yesterday" |
**/
const chat_group_yesterday = /** @type {__ParaglideOptionalMessage<Chat_Group_YesterdayInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_group_yesterday", () => /** @type {LocalizedString} */ (`昨天`), () => /** @type {LocalizedString} */ (`Yesterday`), () => /** @type {LocalizedString} */ (`Ayer`), () => /** @type {LocalizedString} */ (`昨日`)));
export { chat_group_yesterday as "chat_group_yesterday" };

/** @typedef {{}} Chat_MissingInputs */

/**
* | output |
* | --- |
* | "This chat could not be found." |
**/
const chat_missing = /** @type {__ParaglideOptionalMessage<Chat_MissingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_missing", () => /** @type {LocalizedString} */ (`找不到這段對話。`), () => /** @type {LocalizedString} */ (`This chat could not be found.`), () => /** @type {LocalizedString} */ (`No se encontró este chat.`), () => /** @type {LocalizedString} */ (`このチャットは見つかりません。`)));
export { chat_missing as "chat_missing" };

/** @typedef {{}} Chat_NewInputs */

/**
* | output |
* | --- |
* | "New chat" |
**/
const chat_new = /** @type {__ParaglideOptionalMessage<Chat_NewInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_new", () => /** @type {LocalizedString} */ (`新對話`), () => /** @type {LocalizedString} */ (`New chat`), () => /** @type {LocalizedString} */ (`Nuevo chat`), () => /** @type {LocalizedString} */ (`新しいチャット`)));
export { chat_new as "chat_new" };

/** @typedef {{}} Chat_No_MatchInputs */

/**
* | output |
* | --- |
* | "No matching chats." |
**/
const chat_no_match = /** @type {__ParaglideOptionalMessage<Chat_No_MatchInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_no_match", () => /** @type {LocalizedString} */ (`沒有符合的對話。`), () => /** @type {LocalizedString} */ (`No matching chats.`), () => /** @type {LocalizedString} */ (`No hay chats coincidentes.`), () => /** @type {LocalizedString} */ (`一致するチャットはありません。`)));
export { chat_no_match as "chat_no_match" };

/** @typedef {{}} Chat_RenameInputs */

/**
* | output |
* | --- |
* | "Rename" |
**/
const chat_rename = /** @type {__ParaglideOptionalMessage<Chat_RenameInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_rename", () => /** @type {LocalizedString} */ (`重新命名`), () => /** @type {LocalizedString} */ (`Rename`), () => /** @type {LocalizedString} */ (`Renombrar`), () => /** @type {LocalizedString} */ (`名前を変更`)));
export { chat_rename as "chat_rename" };

/** @typedef {{}} Chat_SearchInputs */

/**
* | output |
* | --- |
* | "Search chats…" |
**/
const chat_search = /** @type {__ParaglideOptionalMessage<Chat_SearchInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_search", () => /** @type {LocalizedString} */ (`搜尋對話…`), () => /** @type {LocalizedString} */ (`Search chats…`), () => /** @type {LocalizedString} */ (`Buscar chats…`), () => /** @type {LocalizedString} */ (`チャットを検索…`)));
export { chat_search as "chat_search" };

/** @typedef {{}} Chat_SidebarInputs */

/**
* | output |
* | --- |
* | "Topics" |
**/
const chat_sidebar = /** @type {__ParaglideOptionalMessage<Chat_SidebarInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_sidebar", () => /** @type {LocalizedString} */ (`主題列表`), () => /** @type {LocalizedString} */ (`Topics`), () => /** @type {LocalizedString} */ (`Temas`), () => /** @type {LocalizedString} */ (`トピック一覧`)));
export { chat_sidebar as "chat_sidebar" };

/** @typedef {{}} Chat_Solo_SubtitleInputs */

/**
* | output |
* | --- |
* | "Solo dialogue" |
**/
const chat_solo_subtitle = /** @type {__ParaglideOptionalMessage<Chat_Solo_SubtitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_solo_subtitle", () => /** @type {LocalizedString} */ (`單人對話`), () => /** @type {LocalizedString} */ (`Solo dialogue`), () => /** @type {LocalizedString} */ (`Diálogo individual`), () => /** @type {LocalizedString} */ (`個人対話`)));
export { chat_solo_subtitle as "chat_solo_subtitle" };

/** @typedef {{}} Chat_Start_HintInputs */

/**
* | output |
* | --- |
* | "Enter to send, Shift + Enter for a new line" |
**/
const chat_start_hint = /** @type {__ParaglideOptionalMessage<Chat_Start_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_start_hint", () => /** @type {LocalizedString} */ (`Enter 送出，Shift + Enter 換行`), () => /** @type {LocalizedString} */ (`Enter to send, Shift + Enter for a new line`), () => /** @type {LocalizedString} */ (`Enter para enviar, Shift + Enter para nueva línea`), () => /** @type {LocalizedString} */ (`Enter で送信、Shift + Enter で改行`)));
export { chat_start_hint as "chat_start_hint" };

/** @typedef {{}} Chat_Start_PlaceholderInputs */

/**
* | output |
* | --- |
* | "Type a question you want to think through…" |
**/
const chat_start_placeholder = /** @type {__ParaglideOptionalMessage<Chat_Start_PlaceholderInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_start_placeholder", () => /** @type {LocalizedString} */ (`輸入一個你想想清楚的問題…`), () => /** @type {LocalizedString} */ (`Type a question you want to think through…`), () => /** @type {LocalizedString} */ (`Escribe una pregunta que quieras pensar a fondo…`), () => /** @type {LocalizedString} */ (`整理したい質問を入力…`)));
export { chat_start_placeholder as "chat_start_placeholder" };

/** @typedef {{}} Chat_Suggest_1Inputs */

/**
* | output |
* | --- |
* | "Does effort always pay off?" |
**/
const chat_suggest_1 = /** @type {__ParaglideOptionalMessage<Chat_Suggest_1Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_suggest_1", () => /** @type {LocalizedString} */ (`努力就一定會有回報嗎？`), () => /** @type {LocalizedString} */ (`Does effort always pay off?`), () => /** @type {LocalizedString} */ (`¿El esfuerzo siempre se recompensa?`), () => /** @type {LocalizedString} */ (`努力は必ず報われるのか？`)));
export { chat_suggest_1 as "chat_suggest_1" };

/** @typedef {{}} Chat_Suggest_2Inputs */

/**
* | output |
* | --- |
* | "Where are the limits of freedom?" |
**/
const chat_suggest_2 = /** @type {__ParaglideOptionalMessage<Chat_Suggest_2Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_suggest_2", () => /** @type {LocalizedString} */ (`自由的界線在哪裡？`), () => /** @type {LocalizedString} */ (`Where are the limits of freedom?`), () => /** @type {LocalizedString} */ (`¿Dónde están los límites de la libertad?`), () => /** @type {LocalizedString} */ (`自由の限界はどこにあるのか？`)));
export { chat_suggest_2 as "chat_suggest_2" };

/** @typedef {{}} Chat_Suggest_3Inputs */

/**
* | output |
* | --- |
* | "Should I report a friend who did wrong?" |
**/
const chat_suggest_3 = /** @type {__ParaglideOptionalMessage<Chat_Suggest_3Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_suggest_3", () => /** @type {LocalizedString} */ (`朋友犯錯，我該不該檢舉？`), () => /** @type {LocalizedString} */ (`Should I report a friend who did wrong?`), () => /** @type {LocalizedString} */ (`¿Debo denunciar a un amigo que hizo algo mal?`), () => /** @type {LocalizedString} */ (`過ちを犯した友人を告発すべきか？`)));
export { chat_suggest_3 as "chat_suggest_3" };

/** @typedef {{}} Chat_UntitledInputs */

/**
* | output |
* | --- |
* | "Untitled chat" |
**/
const chat_untitled = /** @type {__ParaglideOptionalMessage<Chat_UntitledInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_untitled", () => /** @type {LocalizedString} */ (`未命名對話`), () => /** @type {LocalizedString} */ (`Untitled chat`), () => /** @type {LocalizedString} */ (`Chat sin título`), () => /** @type {LocalizedString} */ (`無題のチャット`)));
export { chat_untitled as "chat_untitled" };

/** @typedef {{}} Classroom_AboutInputs */

/**
* | output |
* | --- |
* | "About this classroom" |
**/
const classroom_about = /** @type {__ParaglideOptionalMessage<Classroom_AboutInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_about", () => /** @type {LocalizedString} */ (`關於這間教室`), () => /** @type {LocalizedString} */ (`About this classroom`), () => /** @type {LocalizedString} */ (`Sobre esta clase`), () => /** @type {LocalizedString} */ (`この教室について`)));
export { classroom_about as "classroom_about" };

/** @typedef {{}} Classroom_Activity_InviteInputs */

/**
* | output |
* | --- |
* | "Create an invite link" |
**/
const classroom_activity_invite = /** @type {__ParaglideOptionalMessage<Classroom_Activity_InviteInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_activity_invite", () => /** @type {LocalizedString} */ (`產生邀請連結`), () => /** @type {LocalizedString} */ (`Create an invite link`), () => /** @type {LocalizedString} */ (`Crear enlace de invitación`), () => /** @type {LocalizedString} */ (`招待リンクを作成`)));
export { classroom_activity_invite as "classroom_activity_invite" };

/** @typedef {{}} Classroom_Activity_Invite_HintInputs */

/**
* | output |
* | --- |
* | "For people without an account: scanning or opening the link joins the current activity only and does not add them to the roster." |
**/
const classroom_activity_invite_hint = /** @type {__ParaglideOptionalMessage<Classroom_Activity_Invite_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_activity_invite_hint", () => /** @type {LocalizedString} */ (`給沒有帳號的參與者：掃碼或點連結就能加入目前這個活動，不會進入班級名冊。`), () => /** @type {LocalizedString} */ (`For people without an account: scanning or opening the link joins the current activity only and does not add them to the roster.`), () => /** @type {LocalizedString} */ (`Para quien no tiene cuenta: al escanear o abrir el enlace se une solo a la actividad actual y no entra en la lista de la clase.`), () => /** @type {LocalizedString} */ (`アカウントのない方向け：リンクを開くかスキャンすると、現在のアクティビティにのみ参加でき、名簿には追加されません。`)));
export { classroom_activity_invite_hint as "classroom_activity_invite_hint" };