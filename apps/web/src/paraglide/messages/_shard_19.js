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

/** @typedef {{}} Room_Invite_GuestInputs */

/**
* | output |
* | --- |
* | "Join the activity as a guest" |
**/
const room_invite_guest = /** @type {__ParaglideOptionalMessage<Room_Invite_GuestInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_invite_guest", () => /** @type {LocalizedString} */ (`以訪客身分參加活動`), () => /** @type {LocalizedString} */ (`Join the activity as a guest`), () => /** @type {LocalizedString} */ (`Participar como invitado`), () => /** @type {LocalizedString} */ (`ゲストとしてアクティビティに参加`)));
export { room_invite_guest as "room_invite_guest" };

/** @typedef {{}} Room_Invite_No_ActivityInputs */

/**
* | output |
* | --- |
* | "Start a live activity to create an invitation for it." |
**/
const room_invite_no_activity = /** @type {__ParaglideOptionalMessage<Room_Invite_No_ActivityInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_invite_no_activity", () => /** @type {LocalizedString} */ (`開始一場正式活動後即可發出活動邀請。`), () => /** @type {LocalizedString} */ (`Start a live activity to create an invitation for it.`), () => /** @type {LocalizedString} */ (`Inicia una actividad para crear una invitación.`), () => /** @type {LocalizedString} */ (`本番アクティビティを開始すると、そのアクティビティへの招待を作成できます。`)));
export { room_invite_no_activity as "room_invite_no_activity" };

/** @typedef {{}} Room_Invite_OnceInputs */

/**
* | output |
* | --- |
* | "Copy or share this link before leaving this screen." |
**/
const room_invite_once = /** @type {__ParaglideOptionalMessage<Room_Invite_OnceInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_invite_once", () => /** @type {LocalizedString} */ (`離開這個畫面前，請先複製或分享連結。`), () => /** @type {LocalizedString} */ (`Copy or share this link before leaving this screen.`), () => /** @type {LocalizedString} */ (`Copia o comparte el enlace antes de salir de esta pantalla.`), () => /** @type {LocalizedString} */ (`この画面を離れる前に、リンクをコピーまたは共有してください。`)));
export { room_invite_once as "room_invite_once" };

/** @typedef {{}} Room_Invite_Pick_ActivityInputs */

/**
* | output |
* | --- |
* | "Choose an active activity" |
**/
const room_invite_pick_activity = /** @type {__ParaglideOptionalMessage<Room_Invite_Pick_ActivityInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_invite_pick_activity", () => /** @type {LocalizedString} */ (`選擇進行中的活動`), () => /** @type {LocalizedString} */ (`Choose an active activity`), () => /** @type {LocalizedString} */ (`Selecciona una actividad en curso`), () => /** @type {LocalizedString} */ (`実行中のアクティビティを選択`)));
export { room_invite_pick_activity as "room_invite_pick_activity" };

/** @typedef {{}} Room_Invite_Requires_AccountInputs */

/**
* | output |
* | --- |
* | "Sign in or create an account to accept this invitation." |
**/
const room_invite_requires_account = /** @type {__ParaglideOptionalMessage<Room_Invite_Requires_AccountInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_invite_requires_account", () => /** @type {LocalizedString} */ (`登入或建立帳號後，就能接受這份邀請。`), () => /** @type {LocalizedString} */ (`Sign in or create an account to accept this invitation.`), () => /** @type {LocalizedString} */ (`Inicia sesión o crea una cuenta para aceptar la invitación.`), () => /** @type {LocalizedString} */ (`この招待を受け入れるにはサインインまたはアカウント作成が必要です。`)));
export { room_invite_requires_account as "room_invite_requires_account" };

/** @typedef {{}} Room_Invite_RevokeInputs */

/**
* | output |
* | --- |
* | "Revoke invitation" |
**/
const room_invite_revoke = /** @type {__ParaglideOptionalMessage<Room_Invite_RevokeInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_invite_revoke", () => /** @type {LocalizedString} */ (`撤銷邀請`), () => /** @type {LocalizedString} */ (`Revoke invitation`), () => /** @type {LocalizedString} */ (`Revocar invitación`), () => /** @type {LocalizedString} */ (`招待を取り消す`)));
export { room_invite_revoke as "room_invite_revoke" };

/** @typedef {{}} Room_Invite_Revoke_TitleInputs */

/**
* | output |
* | --- |
* | "Revoke this invitation?" |
**/
const room_invite_revoke_title = /** @type {__ParaglideOptionalMessage<Room_Invite_Revoke_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_invite_revoke_title", () => /** @type {LocalizedString} */ (`確定要撤銷這份邀請嗎？`), () => /** @type {LocalizedString} */ (`Revoke this invitation?`), () => /** @type {LocalizedString} */ (`¿Revocar esta invitación?`), () => /** @type {LocalizedString} */ (`この招待を取り消しますか？`)));
export { room_invite_revoke_title as "room_invite_revoke_title" };

/** @typedef {{}} Room_Invite_RevokedInputs */

/**
* | output |
* | --- |
* | "Revoked" |
**/
const room_invite_revoked = /** @type {__ParaglideOptionalMessage<Room_Invite_RevokedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_invite_revoked", () => /** @type {LocalizedString} */ (`已撤銷`), () => /** @type {LocalizedString} */ (`Revoked`), () => /** @type {LocalizedString} */ (`Revocada`), () => /** @type {LocalizedString} */ (`取り消し済み`)));
export { room_invite_revoked as "room_invite_revoked" };

/** @typedef {{}} Room_Invite_ScopeInputs */

/**
* | output |
* | --- |
* | "Invitation type" |
**/
const room_invite_scope = /** @type {__ParaglideOptionalMessage<Room_Invite_ScopeInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_invite_scope", () => /** @type {LocalizedString} */ (`邀請類型`), () => /** @type {LocalizedString} */ (`Invitation type`), () => /** @type {LocalizedString} */ (`Tipo de invitación`), () => /** @type {LocalizedString} */ (`招待の種類`)));
export { room_invite_scope as "room_invite_scope" };

/** @typedef {{}} Room_InvitesInputs */

/**
* | output |
* | --- |
* | "Invitation links" |
**/
const room_invites = /** @type {__ParaglideOptionalMessage<Room_InvitesInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_invites", () => /** @type {LocalizedString} */ (`邀請連結`), () => /** @type {LocalizedString} */ (`Invitation links`), () => /** @type {LocalizedString} */ (`Enlaces de invitación`), () => /** @type {LocalizedString} */ (`招待リンク`)));
export { room_invites as "room_invites" };

/** @typedef {{}} Room_Invites_EmptyInputs */

/**
* | output |
* | --- |
* | "No invitation links yet." |
**/
const room_invites_empty = /** @type {__ParaglideOptionalMessage<Room_Invites_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_invites_empty", () => /** @type {LocalizedString} */ (`還沒有邀請連結。`), () => /** @type {LocalizedString} */ (`No invitation links yet.`), () => /** @type {LocalizedString} */ (`Aún no hay enlaces de invitación.`), () => /** @type {LocalizedString} */ (`招待リンクはまだありません。`)));
export { room_invites_empty as "room_invites_empty" };

/** @typedef {{}} Room_LeaveInputs */

/**
* | output |
* | --- |
* | "Leave classroom" |
**/
const room_leave = /** @type {__ParaglideOptionalMessage<Room_LeaveInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_leave", () => /** @type {LocalizedString} */ (`退出教室`), () => /** @type {LocalizedString} */ (`Leave classroom`), () => /** @type {LocalizedString} */ (`Salir del aula`), () => /** @type {LocalizedString} */ (`教室から退出`)));
export { room_leave as "room_leave" };

/** @typedef {{}} Room_Leave_BodyInputs */

/**
* | output |
* | --- |
* | "You'll need an invite code to rejoin. Your posts stay." |
**/
const room_leave_body = /** @type {__ParaglideOptionalMessage<Room_Leave_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_leave_body", () => /** @type {LocalizedString} */ (`退出後需要邀請碼才能再次加入，你發表過的討論會保留。`), () => /** @type {LocalizedString} */ (`You'll need an invite code to rejoin. Your posts stay.`), () => /** @type {LocalizedString} */ (`Necesitarás un código de invitación para volver a unirte. Tus publicaciones se conservan.`), () => /** @type {LocalizedString} */ (`再参加には招待コードが必要です。あなたの投稿は残ります。`)));
export { room_leave_body as "room_leave_body" };

/** @typedef {{}} Room_Leave_TitleInputs */

/**
* | output |
* | --- |
* | "Leave this classroom?" |
**/
const room_leave_title = /** @type {__ParaglideOptionalMessage<Room_Leave_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_leave_title", () => /** @type {LocalizedString} */ (`確定要退出這間教室嗎？`), () => /** @type {LocalizedString} */ (`Leave this classroom?`), () => /** @type {LocalizedString} */ (`¿Salir de esta aula?`), () => /** @type {LocalizedString} */ (`この教室から退出しますか？`)));
export { room_leave_title as "room_leave_title" };

/** @typedef {{}} Room_Load_MoreInputs */

/**
* | output |
* | --- |
* | "Load more" |
**/
const room_load_more = /** @type {__ParaglideOptionalMessage<Room_Load_MoreInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_load_more", () => /** @type {LocalizedString} */ (`載入更多`), () => /** @type {LocalizedString} */ (`Load more`), () => /** @type {LocalizedString} */ (`Cargar más`), () => /** @type {LocalizedString} */ (`さらに読み込む`)));
export { room_load_more as "room_load_more" };

/** @typedef {{}} Room_LoadingInputs */

/**
* | output |
* | --- |
* | "Loading" |
**/
const room_loading = /** @type {__ParaglideOptionalMessage<Room_LoadingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_loading", () => /** @type {LocalizedString} */ (`載入中`), () => /** @type {LocalizedString} */ (`Loading`), () => /** @type {LocalizedString} */ (`Cargando`), () => /** @type {LocalizedString} */ (`読み込み中`)));
export { room_loading as "room_loading" };

/** @typedef {{}} Room_Members_EmptyInputs */

/**
* | output |
* | --- |
* | "No students have joined yet." |
**/
const room_members_empty = /** @type {__ParaglideOptionalMessage<Room_Members_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_members_empty", () => /** @type {LocalizedString} */ (`還沒有學生加入。`), () => /** @type {LocalizedString} */ (`No students have joined yet.`), () => /** @type {LocalizedString} */ (`Aún no se ha unido ningún estudiante.`), () => /** @type {LocalizedString} */ (`参加した学生はまだいません。`)));
export { room_members_empty as "room_members_empty" };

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

/** @typedef {{}} Room_Tab_ActivityInputs */

/**
* | output |
* | --- |
* | "Activities" |
**/
const room_tab_activity = /** @type {__ParaglideOptionalMessage<Room_Tab_ActivityInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_tab_activity", () => /** @type {LocalizedString} */ (`活動`), () => /** @type {LocalizedString} */ (`Activities`), () => /** @type {LocalizedString} */ (`Actividades`), () => /** @type {LocalizedString} */ (`アクティビティ`)));
export { room_tab_activity as "room_tab_activity" };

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