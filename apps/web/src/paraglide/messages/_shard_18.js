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

/** @typedef {{ date: NonNullable<unknown> }} Room_Members_JoinedInputs */

/**
* | output |
* | --- |
* | "Joined {date}" |
**/
const room_members_joined = /** @type {__ParaglideMessage<Room_Members_JoinedInputs>} */ (/* @__PURE__ */ __paraglideMessage("room_members_joined", i => /** @type {LocalizedString} */ (`${i?.date} 加入`), i => /** @type {LocalizedString} */ (`Joined ${i?.date}`), i => /** @type {LocalizedString} */ (`Se unió el ${i?.date}`), i => /** @type {LocalizedString} */ (`${i?.date} に参加`)));
export { room_members_joined as "room_members_joined" };

/** @typedef {{}} Room_Members_RemoveInputs */

/**
* | output |
* | --- |
* | "Remove" |
**/
const room_members_remove = /** @type {__ParaglideOptionalMessage<Room_Members_RemoveInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_members_remove", () => /** @type {LocalizedString} */ (`移除`), () => /** @type {LocalizedString} */ (`Remove`), () => /** @type {LocalizedString} */ (`Quitar`), () => /** @type {LocalizedString} */ (`削除`)));
export { room_members_remove as "room_members_remove" };

/** @typedef {{}} Room_Members_Remove_BodyInputs */

/**
* | output |
* | --- |
* | "They will lose access to this classroom. Their posts stay." |
**/
const room_members_remove_body = /** @type {__ParaglideOptionalMessage<Room_Members_Remove_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_members_remove_body", () => /** @type {LocalizedString} */ (`對方將無法再看到這間教室，已發表的討論會保留。`), () => /** @type {LocalizedString} */ (`They will lose access to this classroom. Their posts stay.`), () => /** @type {LocalizedString} */ (`Perderá el acceso a esta aula. Sus publicaciones se conservan.`), () => /** @type {LocalizedString} */ (`この教室にアクセスできなくなります。投稿は残ります。`)));
export { room_members_remove_body as "room_members_remove_body" };

/** @typedef {{ name: NonNullable<unknown> }} Room_Members_Remove_TitleInputs */

/**
* | output |
* | --- |
* | "Remove {name} from this classroom?" |
**/
const room_members_remove_title = /** @type {__ParaglideMessage<Room_Members_Remove_TitleInputs>} */ (/* @__PURE__ */ __paraglideMessage("room_members_remove_title", i => /** @type {LocalizedString} */ (`要將「${i?.name}」移出教室嗎？`), i => /** @type {LocalizedString} */ (`Remove ${i?.name} from this classroom?`), i => /** @type {LocalizedString} */ (`¿Quitar a ${i?.name} del aula?`), i => /** @type {LocalizedString} */ (`${i?.name} をこの教室から削除しますか？`)));
export { room_members_remove_title as "room_members_remove_title" };

/** @typedef {{}} Room_Members_StudentsInputs */

/**
* | output |
* | --- |
* | "Students" |
**/
const room_members_students = /** @type {__ParaglideOptionalMessage<Room_Members_StudentsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_members_students", () => /** @type {LocalizedString} */ (`學生`), () => /** @type {LocalizedString} */ (`Students`), () => /** @type {LocalizedString} */ (`Estudiantes`), () => /** @type {LocalizedString} */ (`学生`)));
export { room_members_students as "room_members_students" };

/** @typedef {{}} Room_Members_TeacherInputs */

/**
* | output |
* | --- |
* | "Teacher" |
**/
const room_members_teacher = /** @type {__ParaglideOptionalMessage<Room_Members_TeacherInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_members_teacher", () => /** @type {LocalizedString} */ (`授課老師`), () => /** @type {LocalizedString} */ (`Teacher`), () => /** @type {LocalizedString} */ (`Docente`), () => /** @type {LocalizedString} */ (`教師`)));
export { room_members_teacher as "room_members_teacher" };

/** @typedef {{}} Room_Members_YouInputs */

/**
* | output |
* | --- |
* | "You" |
**/
const room_members_you = /** @type {__ParaglideOptionalMessage<Room_Members_YouInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_members_you", () => /** @type {LocalizedString} */ (`你`), () => /** @type {LocalizedString} */ (`You`), () => /** @type {LocalizedString} */ (`Tú`), () => /** @type {LocalizedString} */ (`あなた`)));
export { room_members_you as "room_members_you" };

/** @typedef {{}} Room_My_ReportsInputs */

/**
* | output |
* | --- |
* | "My reports" |
**/
const room_my_reports = /** @type {__ParaglideOptionalMessage<Room_My_ReportsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_my_reports", () => /** @type {LocalizedString} */ (`我的報告`), () => /** @type {LocalizedString} */ (`My reports`), () => /** @type {LocalizedString} */ (`Mis informes`), () => /** @type {LocalizedString} */ (`自分のレポート`)));
export { room_my_reports as "room_my_reports" };

/** @typedef {{}} Room_My_Reports_EmptyInputs */

/**
* | output |
* | --- |
* | "You don’t have any reports yet." |
**/
const room_my_reports_empty = /** @type {__ParaglideOptionalMessage<Room_My_Reports_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_my_reports_empty", () => /** @type {LocalizedString} */ (`目前沒有個人報告。`), () => /** @type {LocalizedString} */ (`You don’t have any reports yet.`), () => /** @type {LocalizedString} */ (`Aún no tienes informes personales.`), () => /** @type {LocalizedString} */ (`レポートはまだありません。`)));
export { room_my_reports_empty as "room_my_reports_empty" };

/** @typedef {{ name: NonNullable<unknown> }} Room_Remove_NamedInputs */

/**
* | output |
* | --- |
* | "Remove {name}" |
**/
const room_remove_named = /** @type {__ParaglideMessage<Room_Remove_NamedInputs>} */ (/* @__PURE__ */ __paraglideMessage("room_remove_named", i => /** @type {LocalizedString} */ (`移除${i?.name}`), i => /** @type {LocalizedString} */ (`Remove ${i?.name}`), i => /** @type {LocalizedString} */ (`Quitar a ${i?.name}`), i => /** @type {LocalizedString} */ (`${i?.name} を削除`)));
export { room_remove_named as "room_remove_named" };

/** @typedef {{}} Room_Removed_AuthorInputs */

/**
* | output |
* | --- |
* | "Deleted account" |
**/
const room_removed_author = /** @type {__ParaglideOptionalMessage<Room_Removed_AuthorInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_removed_author", () => /** @type {LocalizedString} */ (`已刪除的帳號`), () => /** @type {LocalizedString} */ (`Deleted account`), () => /** @type {LocalizedString} */ (`Cuenta eliminada`), () => /** @type {LocalizedString} */ (`削除されたアカウント`)));
export { room_removed_author as "room_removed_author" };

/** @typedef {{}} Room_RetryInputs */

/**
* | output |
* | --- |
* | "Try again" |
**/
const room_retry = /** @type {__ParaglideOptionalMessage<Room_RetryInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_retry", () => /** @type {LocalizedString} */ (`重試`), () => /** @type {LocalizedString} */ (`Try again`), () => /** @type {LocalizedString} */ (`Reintentar`), () => /** @type {LocalizedString} */ (`再試行`)));
export { room_retry as "room_retry" };

/** @typedef {{}} Room_SendInputs */

/**
* | output |
* | --- |
* | "Send" |
**/
const room_send = /** @type {__ParaglideOptionalMessage<Room_SendInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_send", () => /** @type {LocalizedString} */ (`送出`), () => /** @type {LocalizedString} */ (`Send`), () => /** @type {LocalizedString} */ (`Enviar`), () => /** @type {LocalizedString} */ (`送信`)));
export { room_send as "room_send" };

/** @typedef {{}} Room_Submit_HintInputs */

/**
* | output |
* | --- |
* | "Ctrl + Enter to send" |
**/
const room_submit_hint = /** @type {__ParaglideOptionalMessage<Room_Submit_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_submit_hint", () => /** @type {LocalizedString} */ (`Ctrl + Enter 送出`), () => /** @type {LocalizedString} */ (`Ctrl + Enter to send`), () => /** @type {LocalizedString} */ (`Ctrl + Enter para enviar`), () => /** @type {LocalizedString} */ (`Ctrl + Enter で送信`)));
export { room_submit_hint as "room_submit_hint" };

/** @typedef {{}} Room_Tab_AnnouncementsInputs */

/**
* | output |
* | --- |
* | "Announcements" |
**/
const room_tab_announcements = /** @type {__ParaglideOptionalMessage<Room_Tab_AnnouncementsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_tab_announcements", () => /** @type {LocalizedString} */ (`公告`), () => /** @type {LocalizedString} */ (`Announcements`), () => /** @type {LocalizedString} */ (`Anuncios`), () => /** @type {LocalizedString} */ (`お知らせ`)));
export { room_tab_announcements as "room_tab_announcements" };

/** @typedef {{}} Room_Tab_BoardInputs */

/**
* | output |
* | --- |
* | "Discussion" |
**/
const room_tab_board = /** @type {__ParaglideOptionalMessage<Room_Tab_BoardInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_tab_board", () => /** @type {LocalizedString} */ (`討論區`), () => /** @type {LocalizedString} */ (`Discussion`), () => /** @type {LocalizedString} */ (`Foro`), () => /** @type {LocalizedString} */ (`議論板`)));
export { room_tab_board as "room_tab_board" };

/** @typedef {{}} Room_Tab_CalendarInputs */

/**
* | output |
* | --- |
* | "Calendar" |
**/
const room_tab_calendar = /** @type {__ParaglideOptionalMessage<Room_Tab_CalendarInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_tab_calendar", () => /** @type {LocalizedString} */ (`行事曆`), () => /** @type {LocalizedString} */ (`Calendar`), () => /** @type {LocalizedString} */ (`Calendario`), () => /** @type {LocalizedString} */ (`カレンダー`)));
export { room_tab_calendar as "room_tab_calendar" };

/** @typedef {{}} Room_Tab_MembersInputs */

/**
* | output |
* | --- |
* | "Members" |
**/
const room_tab_members = /** @type {__ParaglideOptionalMessage<Room_Tab_MembersInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_tab_members", () => /** @type {LocalizedString} */ (`成員`), () => /** @type {LocalizedString} */ (`Members`), () => /** @type {LocalizedString} */ (`Miembros`), () => /** @type {LocalizedString} */ (`メンバー`)));
export { room_tab_members as "room_tab_members" };

/** @typedef {{}} Room_Tab_TopicsInputs */

/**
* | output |
* | --- |
* | "Topics" |
**/
const room_tab_topics = /** @type {__ParaglideOptionalMessage<Room_Tab_TopicsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_tab_topics", () => /** @type {LocalizedString} */ (`主題`), () => /** @type {LocalizedString} */ (`Topics`), () => /** @type {LocalizedString} */ (`Temas`), () => /** @type {LocalizedString} */ (`題材`)));
export { room_tab_topics as "room_tab_topics" };

/** @typedef {{}} Room_TabsInputs */

/**
* | output |
* | --- |
* | "Classroom sections" |
**/
const room_tabs = /** @type {__ParaglideOptionalMessage<Room_TabsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_tabs", () => /** @type {LocalizedString} */ (`教室分頁`), () => /** @type {LocalizedString} */ (`Classroom sections`), () => /** @type {LocalizedString} */ (`Secciones del aula`), () => /** @type {LocalizedString} */ (`教室のセクション`)));
export { room_tabs as "room_tabs" };

/** @typedef {{}} Room_Teacher_BadgeInputs */

/**
* | output |
* | --- |
* | "Teacher" |
**/
const room_teacher_badge = /** @type {__ParaglideOptionalMessage<Room_Teacher_BadgeInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_teacher_badge", () => /** @type {LocalizedString} */ (`老師`), () => /** @type {LocalizedString} */ (`Teacher`), () => /** @type {LocalizedString} */ (`Docente`), () => /** @type {LocalizedString} */ (`教師`)));
export { room_teacher_badge as "room_teacher_badge" };

/** @typedef {{}} Settings_Changelog_DescInputs */

/**
* | output |
* | --- |
* | "Review the current version and what changed across releases." |
**/
const settings_changelog_desc = /** @type {__ParaglideOptionalMessage<Settings_Changelog_DescInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_changelog_desc", () => /** @type {LocalizedString} */ (`檢視目前版本與歷次發佈的新功能、改進與修復。`), () => /** @type {LocalizedString} */ (`Review the current version and what changed across releases.`), () => /** @type {LocalizedString} */ (`Consulta la versión actual y los cambios de cada lanzamiento.`), () => /** @type {LocalizedString} */ (`現在のバージョンと各リリースの変更内容を確認できます。`)));
export { settings_changelog_desc as "settings_changelog_desc" };

/** @typedef {{}} Settings_Changelog_OpenInputs */

/**
* | output |
* | --- |
* | "View release notes" |
**/
const settings_changelog_open = /** @type {__ParaglideOptionalMessage<Settings_Changelog_OpenInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_changelog_open", () => /** @type {LocalizedString} */ (`檢視更新紀錄`), () => /** @type {LocalizedString} */ (`View release notes`), () => /** @type {LocalizedString} */ (`Ver notas de la versión`), () => /** @type {LocalizedString} */ (`リリースノートを見る`)));
export { settings_changelog_open as "settings_changelog_open" };

/** @typedef {{}} Settings_Changelog_TitleInputs */

/**
* | output |
* | --- |
* | "Release notes" |
**/
const settings_changelog_title = /** @type {__ParaglideOptionalMessage<Settings_Changelog_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_changelog_title", () => /** @type {LocalizedString} */ (`更新紀錄`), () => /** @type {LocalizedString} */ (`Release notes`), () => /** @type {LocalizedString} */ (`Notas de la versión`), () => /** @type {LocalizedString} */ (`リリースノート`)));
export { settings_changelog_title as "settings_changelog_title" };

/** @typedef {{}} Settings_Keys_AddInputs */

/**
* | output |
* | --- |
* | "Add a key or model" |
**/
const settings_keys_add = /** @type {__ParaglideOptionalMessage<Settings_Keys_AddInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_add", () => /** @type {LocalizedString} */ (`新增金鑰或模型`), () => /** @type {LocalizedString} */ (`Add a key or model`), () => /** @type {LocalizedString} */ (`Añadir clave o modelo`), () => /** @type {LocalizedString} */ (`キーまたはモデルを追加`)));
export { settings_keys_add as "settings_keys_add" };

/** @typedef {{}} Settings_Keys_Add_ModelInputs */

/**
* | output |
* | --- |
* | "Add model entry" |
**/
const settings_keys_add_model = /** @type {__ParaglideOptionalMessage<Settings_Keys_Add_ModelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_add_model", () => /** @type {LocalizedString} */ (`新增模型腳位`), () => /** @type {LocalizedString} */ (`Add model entry`), () => /** @type {LocalizedString} */ (`Añadir modelo`), () => /** @type {LocalizedString} */ (`モデルエントリーを追加`)));
export { settings_keys_add_model as "settings_keys_add_model" };

/** @typedef {{}} Settings_Keys_Add_ProviderInputs */

/**
* | output |
* | --- |
* | "+ Add a provider" |
**/
const settings_keys_add_provider = /** @type {__ParaglideOptionalMessage<Settings_Keys_Add_ProviderInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_add_provider", () => /** @type {LocalizedString} */ (`＋ 新增 provider`), () => /** @type {LocalizedString} */ (`+ Add a provider`), () => /** @type {LocalizedString} */ (`+ Añadir proveedor`), () => /** @type {LocalizedString} */ (`+ プロバイダーを追加`)));
export { settings_keys_add_provider as "settings_keys_add_provider" };

/** @typedef {{}} Settings_Keys_Add_TitleInputs */

/**
* | output |
* | --- |
* | "Add a provider" |
**/
const settings_keys_add_title = /** @type {__ParaglideOptionalMessage<Settings_Keys_Add_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_add_title", () => /** @type {LocalizedString} */ (`新增 provider`), () => /** @type {LocalizedString} */ (`Add a provider`), () => /** @type {LocalizedString} */ (`Añadir proveedor`), () => /** @type {LocalizedString} */ (`プロバイダーを追加`)));
export { settings_keys_add_title as "settings_keys_add_title" };

/** @typedef {{}} Settings_Keys_AddedInputs */

/**
* | output |
* | --- |
* | "key saved" |
**/
const settings_keys_added = /** @type {__ParaglideOptionalMessage<Settings_Keys_AddedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_added", () => /** @type {LocalizedString} */ (`已儲存金鑰`), () => /** @type {LocalizedString} */ (`key saved`), () => /** @type {LocalizedString} */ (`clave guardada`), () => /** @type {LocalizedString} */ (`キーを保存しました`)));
export { settings_keys_added as "settings_keys_added" };

/** @typedef {{ name: NonNullable<unknown> }} Settings_Keys_Added_OpenInputs */

/**
* | output |
* | --- |
* | "{name} is already added — open it" |
**/
const settings_keys_added_open = /** @type {__ParaglideMessage<Settings_Keys_Added_OpenInputs>} */ (/* @__PURE__ */ __paraglideMessage("settings_keys_added_open", i => /** @type {LocalizedString} */ (`${i?.name} 已加過——點一下開啟`), i => /** @type {LocalizedString} */ (`${i?.name} is already added — open it`), i => /** @type {LocalizedString} */ (`${i?.name} ya está añadido — ábrelo`), i => /** @type {LocalizedString} */ (`${i?.name} は追加済みです——開く`)));
export { settings_keys_added_open as "settings_keys_added_open" };

/** @typedef {{}} Settings_Keys_BackInputs */

/**
* | output |
* | --- |
* | "Back" |
**/
const settings_keys_back = /** @type {__ParaglideOptionalMessage<Settings_Keys_BackInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_back", () => /** @type {LocalizedString} */ (`返回`), () => /** @type {LocalizedString} */ (`Back`), () => /** @type {LocalizedString} */ (`Volver`), () => /** @type {LocalizedString} */ (`戻る`)));
export { settings_keys_back as "settings_keys_back" };

/** @typedef {{}} Settings_Keys_CancelInputs */

/**
* | output |
* | --- |
* | "Cancel" |
**/
const settings_keys_cancel = /** @type {__ParaglideOptionalMessage<Settings_Keys_CancelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_cancel", () => /** @type {LocalizedString} */ (`取消`), () => /** @type {LocalizedString} */ (`Cancel`), () => /** @type {LocalizedString} */ (`Cancelar`), () => /** @type {LocalizedString} */ (`キャンセル`)));
export { settings_keys_cancel as "settings_keys_cancel" };

/** @typedef {{}} Settings_Keys_CloseInputs */

/**
* | output |
* | --- |
* | "Close" |
**/
const settings_keys_close = /** @type {__ParaglideOptionalMessage<Settings_Keys_CloseInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_close", () => /** @type {LocalizedString} */ (`關閉`), () => /** @type {LocalizedString} */ (`Close`), () => /** @type {LocalizedString} */ (`Cerrar`), () => /** @type {LocalizedString} */ (`閉じる`)));
export { settings_keys_close as "settings_keys_close" };

/** @typedef {{ n: NonNullable<unknown> }} Settings_Keys_ConcurrencyInputs */

/**
* | output |
* | --- |
* | "{n} at once" |
**/
const settings_keys_concurrency = /** @type {__ParaglideMessage<Settings_Keys_ConcurrencyInputs>} */ (/* @__PURE__ */ __paraglideMessage("settings_keys_concurrency", i => /** @type {LocalizedString} */ (`同時 ${i?.n}`), i => /** @type {LocalizedString} */ (`${i?.n} at once`), i => /** @type {LocalizedString} */ (`${i?.n} a la vez`), i => /** @type {LocalizedString} */ (`同時 ${i?.n}`)));
export { settings_keys_concurrency as "settings_keys_concurrency" };

/** @typedef {{}} Settings_Keys_Concurrency_DefaultInputs */

/**
* | output |
* | --- |
* | "Follow default" |
**/
const settings_keys_concurrency_default = /** @type {__ParaglideOptionalMessage<Settings_Keys_Concurrency_DefaultInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_concurrency_default", () => /** @type {LocalizedString} */ (`跟隨預設`), () => /** @type {LocalizedString} */ (`Follow default`), () => /** @type {LocalizedString} */ (`Seguir el valor por defecto`), () => /** @type {LocalizedString} */ (`デフォルトに従う`)));
export { settings_keys_concurrency_default as "settings_keys_concurrency_default" };

/** @typedef {{}} Settings_Keys_Concurrency_SaveInputs */

/**
* | output |
* | --- |
* | "Save concurrency limit" |
**/
const settings_keys_concurrency_save = /** @type {__ParaglideOptionalMessage<Settings_Keys_Concurrency_SaveInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_concurrency_save", () => /** @type {LocalizedString} */ (`儲存併發上限`), () => /** @type {LocalizedString} */ (`Save concurrency limit`), () => /** @type {LocalizedString} */ (`Guardar límite de concurrencia`), () => /** @type {LocalizedString} */ (`同時実行上限を保存`)));
export { settings_keys_concurrency_save as "settings_keys_concurrency_save" };

/** @typedef {{}} Settings_Keys_Confirm_Delete_Provider_MessageInputs */

/**
* | output |
* | --- |
* | "This deletes the key and every model entry on it — their order and concurrency settings go with them, and the key must be pasted again." |
**/
const settings_keys_confirm_delete_provider_message = /** @type {__ParaglideOptionalMessage<Settings_Keys_Confirm_Delete_Provider_MessageInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_confirm_delete_provider_message", () => /** @type {LocalizedString} */ (`將刪除這把 key 與其全部模型腳位——排序與併發設定一併消失，key 需重貼。`), () => /** @type {LocalizedString} */ (`This deletes the key and every model entry on it — their order and concurrency settings go with them, and the key must be pasted again.`), () => /** @type {LocalizedString} */ (`Se eliminan la clave y todas sus patas de modelo — su orden y su simultaneidad desaparecen con ellas, y la clave hay que pegarla de nuevo.`), () => /** @type {LocalizedString} */ (`このキーと、その上のすべてのモデルエントリーを削除します——順序と同時実行の設定も失われ、キーは再入力が必要です。`)));
export { settings_keys_confirm_delete_provider_message as "settings_keys_confirm_delete_provider_message" };

/** @typedef {{ name: NonNullable<unknown> }} Settings_Keys_Confirm_Delete_Provider_TitleInputs */

/**
* | output |
* | --- |
* | "Remove {name}?" |
**/
const settings_keys_confirm_delete_provider_title = /** @type {__ParaglideMessage<Settings_Keys_Confirm_Delete_Provider_TitleInputs>} */ (/* @__PURE__ */ __paraglideMessage("settings_keys_confirm_delete_provider_title", i => /** @type {LocalizedString} */ (`移除 ${i?.name}？`), i => /** @type {LocalizedString} */ (`Remove ${i?.name}?`), i => /** @type {LocalizedString} */ (`¿Quitar ${i?.name}?`), i => /** @type {LocalizedString} */ (`${i?.name} を削除しますか？`)));
export { settings_keys_confirm_delete_provider_title as "settings_keys_confirm_delete_provider_title" };

/** @typedef {{}} Settings_Keys_Confirm_RemoveInputs */

/**
* | output |
* | --- |
* | "Remove" |
**/
const settings_keys_confirm_remove = /** @type {__ParaglideOptionalMessage<Settings_Keys_Confirm_RemoveInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_confirm_remove", () => /** @type {LocalizedString} */ (`移除`), () => /** @type {LocalizedString} */ (`Remove`), () => /** @type {LocalizedString} */ (`Quitar`), () => /** @type {LocalizedString} */ (`削除`)));
export { settings_keys_confirm_remove as "settings_keys_confirm_remove" };

/** @typedef {{}} Settings_Keys_Confirm_Remove_Model_MessageInputs */

/**
* | output |
* | --- |
* | "This model entry is removed from your chain; you can add it back later." |
**/
const settings_keys_confirm_remove_model_message = /** @type {__ParaglideOptionalMessage<Settings_Keys_Confirm_Remove_Model_MessageInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_confirm_remove_model_message", () => /** @type {LocalizedString} */ (`此模型腳位將從老師鏈中移除；之後可重新加入。`), () => /** @type {LocalizedString} */ (`This model entry is removed from your chain; you can add it back later.`), () => /** @type {LocalizedString} */ (`Esta pata de modelo se quita de tu cadena; puedes volver a añadirla más tarde.`), () => /** @type {LocalizedString} */ (`このモデルエントリーはあなたのチェーンから削除されます。後で再追加できます。`)));
export { settings_keys_confirm_remove_model_message as "settings_keys_confirm_remove_model_message" };

/** @typedef {{ model: NonNullable<unknown> }} Settings_Keys_Confirm_Remove_Model_TitleInputs */

/**
* | output |
* | --- |
* | "Remove model {model}?" |
**/
const settings_keys_confirm_remove_model_title = /** @type {__ParaglideMessage<Settings_Keys_Confirm_Remove_Model_TitleInputs>} */ (/* @__PURE__ */ __paraglideMessage("settings_keys_confirm_remove_model_title", i => /** @type {LocalizedString} */ (`移除模型 ${i?.model}？`), i => /** @type {LocalizedString} */ (`Remove model ${i?.model}?`), i => /** @type {LocalizedString} */ (`¿Quitar el modelo ${i?.model}?`), i => /** @type {LocalizedString} */ (`モデル ${i?.model} を削除しますか？`)));
export { settings_keys_confirm_remove_model_title as "settings_keys_confirm_remove_model_title" };

/** @typedef {{}} Settings_Keys_DeleteInputs */

/**
* | output |
* | --- |
* | "Delete provider" |
**/
const settings_keys_delete = /** @type {__ParaglideOptionalMessage<Settings_Keys_DeleteInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_delete", () => /** @type {LocalizedString} */ (`刪除 provider`), () => /** @type {LocalizedString} */ (`Delete provider`), () => /** @type {LocalizedString} */ (`Eliminar proveedor`), () => /** @type {LocalizedString} */ (`プロバイダーを削除`)));
export { settings_keys_delete as "settings_keys_delete" };

/** @typedef {{ name: NonNullable<unknown> }} Settings_Keys_Delete_BodyInputs */

/**
* | output |
* | --- |
* | "“{name}” will be removed from the priority order." |
**/
const settings_keys_delete_body = /** @type {__ParaglideMessage<Settings_Keys_Delete_BodyInputs>} */ (/* @__PURE__ */ __paraglideMessage("settings_keys_delete_body", i => /** @type {LocalizedString} */ (`「${i?.name}」會從使用順序中移除。`), i => /** @type {LocalizedString} */ (`“${i?.name}” will be removed from the priority order.`), i => /** @type {LocalizedString} */ (`«${i?.name}» se quitará del orden de prioridad.`), i => /** @type {LocalizedString} */ (`「${i?.name}」が優先順位から削除されます。`)));
export { settings_keys_delete_body as "settings_keys_delete_body" };

/** @typedef {{}} Settings_Keys_Delete_TitleInputs */

/**
* | output |
* | --- |
* | "Delete this entry?" |
**/
const settings_keys_delete_title = /** @type {__ParaglideOptionalMessage<Settings_Keys_Delete_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_delete_title", () => /** @type {LocalizedString} */ (`確定要刪除這一項嗎？`), () => /** @type {LocalizedString} */ (`Delete this entry?`), () => /** @type {LocalizedString} */ (`¿Eliminar esta entrada?`), () => /** @type {LocalizedString} */ (`このエントリーを削除しますか？`)));
export { settings_keys_delete_title as "settings_keys_delete_title" };

/** @typedef {{}} Settings_Keys_DescInputs */

/**
* | output |
* | --- |
* | "Your API keys take priority for solo dialogue and for dialogue and reports in classrooms you own. Add one key per provider with multiple models. Drag to chan..." |
**/
const settings_keys_desc = /** @type {__ParaglideOptionalMessage<Settings_Keys_DescInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_desc", () => /** @type {LocalizedString} */ (`這些 API keys 優先用於你的單人對話，以及你開設的教室對話與報告。每個 provider 可設定一把 key 和多個 model，拖曳可調整使用順序。`), () => /** @type {LocalizedString} */ (`Your API keys take priority for solo dialogue and for dialogue and reports in classrooms you own. Add one key per provider with multiple models. Drag to change the order.`), () => /** @type {LocalizedString} */ (`Tus claves de API tienen prioridad en el diálogo individual y en el diálogo y los informes de las aulas que administras. Añade una clave por proveedor con varios modelos. Arrastra para cambiar el orden.`), () => /** @type {LocalizedString} */ (`あなたの API キーは、個人対話と、あなたが開設した教室の対話・レポートで優先的に使われます。プロバイダーごとに1つのキーに複数モデルを登録できます。ドラッグで順序を変更できます。`)));
export { settings_keys_desc as "settings_keys_desc" };

/** @typedef {{}} Settings_Keys_DragInputs */

/**
* | output |
* | --- |
* | "Drag to reorder — the higher one is tried first" |
**/
const settings_keys_drag = /** @type {__ParaglideOptionalMessage<Settings_Keys_DragInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_drag", () => /** @type {LocalizedString} */ (`拖曳排序——上面的先使用`), () => /** @type {LocalizedString} */ (`Drag to reorder — the higher one is tried first`), () => /** @type {LocalizedString} */ (`Arrastra para ordenar — el de arriba se prueba primero`), () => /** @type {LocalizedString} */ (`ドラッグで並べ替え——上にあるものが先に使われます`)));
export { settings_keys_drag as "settings_keys_drag" };

/** @typedef {{}} Settings_Keys_Drag_HintInputs */

/**
* | output |
* | --- |
* | "Drag the handle to reorder" |
**/
const settings_keys_drag_hint = /** @type {__ParaglideOptionalMessage<Settings_Keys_Drag_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_drag_hint", () => /** @type {LocalizedString} */ (`拖曳左側把手可調整順序`), () => /** @type {LocalizedString} */ (`Drag the handle to reorder`), () => /** @type {LocalizedString} */ (`Arrastra el asa para reordenar`), () => /** @type {LocalizedString} */ (`ハンドルをドラッグして並べ替えます`)));
export { settings_keys_drag_hint as "settings_keys_drag_hint" };

/** @typedef {{}} Settings_Keys_Edit_ConcurrencyInputs */

/**
* | output |
* | --- |
* | "Edit concurrency limit" |
**/
const settings_keys_edit_concurrency = /** @type {__ParaglideOptionalMessage<Settings_Keys_Edit_ConcurrencyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_edit_concurrency", () => /** @type {LocalizedString} */ (`編輯併發上限`), () => /** @type {LocalizedString} */ (`Edit concurrency limit`), () => /** @type {LocalizedString} */ (`Editar el límite de concurrencia`), () => /** @type {LocalizedString} */ (`同時実行上限を編集`)));
export { settings_keys_edit_concurrency as "settings_keys_edit_concurrency" };