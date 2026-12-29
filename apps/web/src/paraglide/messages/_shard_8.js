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

/** @typedef {{}} Delete_Confirm_TitleInputs */

/**
* | output |
* | --- |
* | "Permanently delete this account?" |
**/
const delete_confirm_title = /** @type {__ParaglideOptionalMessage<Delete_Confirm_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("delete_confirm_title", () => /** @type {LocalizedString} */ (`永久刪除這個帳號？`), () => /** @type {LocalizedString} */ (`Permanently delete this account?`), () => /** @type {LocalizedString} */ (`¿Eliminar esta cuenta permanentemente?`), () => /** @type {LocalizedString} */ (`このアカウントを完全に削除しますか？`)));
export { delete_confirm_title as "delete_confirm_title" };

/** @typedef {{}} Delete_DescInputs */

/**
* | output |
* | --- |
* | "Deleting signs you out everywhere immediately and cannot be undone: the account, all conversation records, solo threads, BYOK keys, and the avatar are remove..." |
**/
const delete_desc = /** @type {__ParaglideOptionalMessage<Delete_DescInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("delete_desc", () => /** @type {LocalizedString} */ (`刪除後會立即登出所有裝置，且無法復原：帳號、所有對話紀錄、單人提問、自備金鑰與頭像都會刪除，你開設的班級也會一併刪除；已完成的匿名化報告屬教室資料，會以代號保留。詳細說明見`), () => /** @type {LocalizedString} */ (`Deleting signs you out everywhere immediately and cannot be undone: the account, all conversation records, solo threads, BYOK keys, and the avatar are removed, and classrooms you own are deleted with it. Pseudonymized reports of finished activities are classroom data and remain. Details on the`), () => /** @type {LocalizedString} */ (`Al eliminar, se cierra la sesión en todos los dispositivos de inmediato y no se puede deshacer: se eliminan la cuenta, todos los registros de conversación, los hilos individuales, las claves propias y el avatar, y las aulas que administras se eliminan con ella. Los informes seudonimizados de actividades finalizadas son datos del aula y se conservan. Detalles en la`), () => /** @type {LocalizedString} */ (`削除すると、すべての端末から即座にログアウトされ、元に戻せません。アカウント、すべての会話記録、ソロ質問、独自のキー、アバターが削除され、所有するクラスも一緒に削除されます。完了したアクティビティの匿名化レポートは教室データとして符号で保持されます。詳しくは`)));
export { delete_desc as "delete_desc" };

/** @typedef {{}} Delete_Err_Activity_RunningInputs */

/**
* | output |
* | --- |
* | "A classroom you own still has a running activity. Finish it before deleting your account." |
**/
const delete_err_activity_running = /** @type {__ParaglideOptionalMessage<Delete_Err_Activity_RunningInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("delete_err_activity_running", () => /** @type {LocalizedString} */ (`你開設的班級還有進行中的活動，請先結束活動再刪除帳號。`), () => /** @type {LocalizedString} */ (`A classroom you own still has a running activity. Finish it before deleting your account.`), () => /** @type {LocalizedString} */ (`Un aula que administras todavía tiene una actividad en curso. Finalízala antes de eliminar tu cuenta.`), () => /** @type {LocalizedString} */ (`所有しているクラスにまだ進行中のアクティビティがあります。アカウントを削除する前にアクティビティを終了してください。`)));
export { delete_err_activity_running as "delete_err_activity_running" };

/** @typedef {{}} Delete_Err_GenericInputs */

/**
* | output |
* | --- |
* | "Could not delete the account. Please try again." |
**/
const delete_err_generic = /** @type {__ParaglideOptionalMessage<Delete_Err_GenericInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("delete_err_generic", () => /** @type {LocalizedString} */ (`無法刪除帳號，請再試一次。`), () => /** @type {LocalizedString} */ (`Could not delete the account. Please try again.`), () => /** @type {LocalizedString} */ (`No se pudo eliminar la cuenta. Inténtalo de nuevo.`), () => /** @type {LocalizedString} */ (`アカウントを削除できませんでした。もう一度お試しください。`)));
export { delete_err_generic as "delete_err_generic" };

/** @typedef {{}} Delete_Err_ReauthInputs */

/**
* | output |
* | --- |
* | "Confirm your identity again before deleting the account." |
**/
const delete_err_reauth = /** @type {__ParaglideOptionalMessage<Delete_Err_ReauthInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("delete_err_reauth", () => /** @type {LocalizedString} */ (`請先完成身分再驗證，再刪除帳號。`), () => /** @type {LocalizedString} */ (`Confirm your identity again before deleting the account.`), () => /** @type {LocalizedString} */ (`Confirma tu identidad de nuevo antes de eliminar la cuenta.`), () => /** @type {LocalizedString} */ (`アカウントを削除する前に本人再認証を完了してください。`)));
export { delete_err_reauth as "delete_err_reauth" };

/** @typedef {{}} Delete_LinkInputs */

/**
* | output |
* | --- |
* | "data deletion instructions page" |
**/
const delete_link = /** @type {__ParaglideOptionalMessage<Delete_LinkInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("delete_link", () => /** @type {LocalizedString} */ (`資料刪除說明頁`), () => /** @type {LocalizedString} */ (`data deletion instructions page`), () => /** @type {LocalizedString} */ (`página de instrucciones de eliminación de datos`), () => /** @type {LocalizedString} */ (`データ削除の説明ページ`)));
export { delete_link as "delete_link" };

/** @typedef {{}} Delete_SubmitInputs */

/**
* | output |
* | --- |
* | "Delete account" |
**/
const delete_submit = /** @type {__ParaglideOptionalMessage<Delete_SubmitInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("delete_submit", () => /** @type {LocalizedString} */ (`刪除帳號`), () => /** @type {LocalizedString} */ (`Delete account`), () => /** @type {LocalizedString} */ (`Eliminar cuenta`), () => /** @type {LocalizedString} */ (`アカウントを削除`)));
export { delete_submit as "delete_submit" };

/** @typedef {{}} Delete_TitleInputs */

/**
* | output |
* | --- |
* | "Delete account" |
**/
const delete_title = /** @type {__ParaglideOptionalMessage<Delete_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("delete_title", () => /** @type {LocalizedString} */ (`刪除帳號`), () => /** @type {LocalizedString} */ (`Delete account`), () => /** @type {LocalizedString} */ (`Eliminar cuenta`), () => /** @type {LocalizedString} */ (`アカウント削除`)));
export { delete_title as "delete_title" };

/** @typedef {{}} Dev_Admin_HintInputs */

/**
* | output |
* | --- |
* | "The admin account opens /admin to manage accounts and system notices." |
**/
const dev_admin_hint = /** @type {__ParaglideOptionalMessage<Dev_Admin_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dev_admin_hint", () => /** @type {LocalizedString} */ (`管理員帳號可開啟 /admin 管理帳號與系統通知。`), () => /** @type {LocalizedString} */ (`The admin account opens /admin to manage accounts and system notices.`), () => /** @type {LocalizedString} */ (`La cuenta de administración abre /admin para gestionar cuentas y avisos del sistema.`), () => /** @type {LocalizedString} */ (`管理者アカウントは /admin を開いてアカウントとシステム通知を管理できます。`)));
export { dev_admin_hint as "dev_admin_hint" };

/** @typedef {{}} Dev_ClassroomsInputs */

/**
* | output |
* | --- |
* | "Classrooms" |
**/
const dev_classrooms = /** @type {__ParaglideOptionalMessage<Dev_ClassroomsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dev_classrooms", () => /** @type {LocalizedString} */ (`班級`), () => /** @type {LocalizedString} */ (`Classrooms`), () => /** @type {LocalizedString} */ (`Aulas`), () => /** @type {LocalizedString} */ (`クラスルーム`)));
export { dev_classrooms as "dev_classrooms" };

/** @typedef {{}} Dev_EyebrowInputs */

/**
* | output |
* | --- |
* | "Dev fixtures" |
**/
const dev_eyebrow = /** @type {__ParaglideOptionalMessage<Dev_EyebrowInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dev_eyebrow", () => /** @type {LocalizedString} */ (`開發用 fixture`), () => /** @type {LocalizedString} */ (`Dev fixtures`), () => /** @type {LocalizedString} */ (`Fixtures de desarrollo`), () => /** @type {LocalizedString} */ (`開発用フィクスチャ`)));
export { dev_eyebrow as "dev_eyebrow" };

/** @typedef {{}} Dev_IntroInputs */

/**
* | output |
* | --- |
* | "Open any fixture identity with one click, no password needed. Switching replaces the current session; use a private window to act as several roles at once." |
**/
const dev_intro = /** @type {__ParaglideOptionalMessage<Dev_IntroInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dev_intro", () => /** @type {LocalizedString} */ (`一鍵以 fixture 身分進入，不必輸入密碼。切換會覆蓋目前 session；要同時扮演多個角色請另開無痕視窗。`), () => /** @type {LocalizedString} */ (`Open any fixture identity with one click, no password needed. Switching replaces the current session; use a private window to act as several roles at once.`), () => /** @type {LocalizedString} */ (`Abre cualquier identidad de fixture con un clic, sin contraseña. Cambiar reemplaza la sesión actual; usa una ventana privada para actuar como varios roles a la vez.`), () => /** @type {LocalizedString} */ (`ワンクリックでフィクスチャの人物として入場できます。パスワード不要。切り替えは現在のセッションを上書きします。複数ロールを同時に演じるにはシークレットウィンドウを使ってください。`)));
export { dev_intro as "dev_intro" };

/** @typedef {{}} Dev_Join_LinkInputs */

/**
* | output |
* | --- |
* | "Invite link" |
**/
const dev_join_link = /** @type {__ParaglideOptionalMessage<Dev_Join_LinkInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dev_join_link", () => /** @type {LocalizedString} */ (`邀請連結`), () => /** @type {LocalizedString} */ (`Invite link`), () => /** @type {LocalizedString} */ (`Enlace de invitación`), () => /** @type {LocalizedString} */ (`招待リンク`)));
export { dev_join_link as "dev_join_link" };

/** @typedef {{}} Dev_No_ClassroomsInputs */

/**
* | output |
* | --- |
* | "Not a member of any classroom" |
**/
const dev_no_classrooms = /** @type {__ParaglideOptionalMessage<Dev_No_ClassroomsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dev_no_classrooms", () => /** @type {LocalizedString} */ (`尚未加入任何班級`), () => /** @type {LocalizedString} */ (`Not a member of any classroom`), () => /** @type {LocalizedString} */ (`No pertenece a ninguna aula`), () => /** @type {LocalizedString} */ (`どの教室にも所属していません`)));
export { dev_no_classrooms as "dev_no_classrooms" };

/** @typedef {{}} Dev_Not_SeededInputs */

/**
* | output |
* | --- |
* | "The local database has no fixtures yet. Run in another terminal:" |
**/
const dev_not_seeded = /** @type {__ParaglideOptionalMessage<Dev_Not_SeededInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dev_not_seeded", () => /** @type {LocalizedString} */ (`本地資料庫還沒有 fixture。在另一個終端機執行：`), () => /** @type {LocalizedString} */ (`The local database has no fixtures yet. Run in another terminal:`), () => /** @type {LocalizedString} */ (`La base de datos local aún no tiene fixtures. Ejecuta en otra terminal:`), () => /** @type {LocalizedString} */ (`ローカルデータベースにはフィクスチャがありません。別のターミナルで実行してください：`)));
export { dev_not_seeded as "dev_not_seeded" };

/** @typedef {{ password: NonNullable<unknown> }} Dev_PasswordInputs */

/**
* | output |
* | --- |
* | "Fixture password (also works in the normal login form): {password}" |
**/
const dev_password = /** @type {__ParaglideMessage<Dev_PasswordInputs>} */ (/* @__PURE__ */ __paraglideMessage("dev_password", i => /** @type {LocalizedString} */ (`fixture 密碼（一般登入表單可用）：${i?.password}`), i => /** @type {LocalizedString} */ (`Fixture password (also works in the normal login form): ${i?.password}`), i => /** @type {LocalizedString} */ (`Contraseña de las fixtures (también sirve en el formulario de acceso): ${i?.password}`), i => /** @type {LocalizedString} */ (`フィクスチャのパスワード（通常のログインフォームでも使えます）：${i?.password}`)));
export { dev_password as "dev_password" };

/** @typedef {{}} Dev_Role_AdminInputs */

/**
* | output |
* | --- |
* | "Admin" |
**/
const dev_role_admin = /** @type {__ParaglideOptionalMessage<Dev_Role_AdminInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dev_role_admin", () => /** @type {LocalizedString} */ (`管理員`), () => /** @type {LocalizedString} */ (`Admin`), () => /** @type {LocalizedString} */ (`Administración`), () => /** @type {LocalizedString} */ (`管理者`)));
export { dev_role_admin as "dev_role_admin" };

/** @typedef {{}} Dev_Role_StudentInputs */

/**
* | output |
* | --- |
* | "Student" |
**/
const dev_role_student = /** @type {__ParaglideOptionalMessage<Dev_Role_StudentInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dev_role_student", () => /** @type {LocalizedString} */ (`學生`), () => /** @type {LocalizedString} */ (`Student`), () => /** @type {LocalizedString} */ (`Estudiante`), () => /** @type {LocalizedString} */ (`学生`)));
export { dev_role_student as "dev_role_student" };

/** @typedef {{}} Dev_Role_TeacherInputs */

/**
* | output |
* | --- |
* | "Teacher" |
**/
const dev_role_teacher = /** @type {__ParaglideOptionalMessage<Dev_Role_TeacherInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dev_role_teacher", () => /** @type {LocalizedString} */ (`老師`), () => /** @type {LocalizedString} */ (`Teacher`), () => /** @type {LocalizedString} */ (`Docente`), () => /** @type {LocalizedString} */ (`教師`)));
export { dev_role_teacher as "dev_role_teacher" };

/** @typedef {{}} Dev_SwitchInputs */

/**
* | output |
* | --- |
* | "Open as this identity" |
**/
const dev_switch = /** @type {__ParaglideOptionalMessage<Dev_SwitchInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dev_switch", () => /** @type {LocalizedString} */ (`以此身分開啟`), () => /** @type {LocalizedString} */ (`Open as this identity`), () => /** @type {LocalizedString} */ (`Abrir como esta identidad`), () => /** @type {LocalizedString} */ (`この人物で開く`)));
export { dev_switch as "dev_switch" };

/** @typedef {{}} Dev_SwitchingInputs */

/**
* | output |
* | --- |
* | "Switching…" |
**/
const dev_switching = /** @type {__ParaglideOptionalMessage<Dev_SwitchingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dev_switching", () => /** @type {LocalizedString} */ (`切換中…`), () => /** @type {LocalizedString} */ (`Switching…`), () => /** @type {LocalizedString} */ (`Cambiando…`), () => /** @type {LocalizedString} */ (`切り替え中…`)));
export { dev_switching as "dev_switching" };

/** @typedef {{}} Dev_TitleInputs */

/**
* | output |
* | --- |
* | "Dev console" |
**/
const dev_title = /** @type {__ParaglideOptionalMessage<Dev_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dev_title", () => /** @type {LocalizedString} */ (`開發操作台`), () => /** @type {LocalizedString} */ (`Dev console`), () => /** @type {LocalizedString} */ (`Consola de desarrollo`), () => /** @type {LocalizedString} */ (`開発コンソール`)));
export { dev_title as "dev_title" };

/** @typedef {{}} Dev_UnavailableInputs */

/**
* | output |
* | --- |
* | "This page is only served when ENVIRONMENT=dev." |
**/
const dev_unavailable = /** @type {__ParaglideOptionalMessage<Dev_UnavailableInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dev_unavailable", () => /** @type {LocalizedString} */ (`這個頁面只在開發環境（ENVIRONMENT=dev）提供。`), () => /** @type {LocalizedString} */ (`This page is only served when ENVIRONMENT=dev.`), () => /** @type {LocalizedString} */ (`Esta página solo se sirve con ENVIRONMENT=dev.`), () => /** @type {LocalizedString} */ (`このページは ENVIRONMENT=dev のときにのみ提供されます。`)));
export { dev_unavailable as "dev_unavailable" };

/** @typedef {{}} Disposition_Action_BanInputs */

/**
* | output |
* | --- |
* | "Ban" |
**/
const disposition_action_ban = /** @type {__ParaglideOptionalMessage<Disposition_Action_BanInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("disposition_action_ban", () => /** @type {LocalizedString} */ (`封禁`), () => /** @type {LocalizedString} */ (`Ban`), () => /** @type {LocalizedString} */ (`Bloqueo`), () => /** @type {LocalizedString} */ (`禁止`)));
export { disposition_action_ban as "disposition_action_ban" };

/** @typedef {{}} Disposition_Action_MuteInputs */

/**
* | output |
* | --- |
* | "Mute" |
**/
const disposition_action_mute = /** @type {__ParaglideOptionalMessage<Disposition_Action_MuteInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("disposition_action_mute", () => /** @type {LocalizedString} */ (`禁言`), () => /** @type {LocalizedString} */ (`Mute`), () => /** @type {LocalizedString} */ (`Silencio`), () => /** @type {LocalizedString} */ (`ミュート`)));
export { disposition_action_mute as "disposition_action_mute" };

/** @typedef {{}} Disposition_BanInputs */

/**
* | output |
* | --- |
* | "Ban" |
**/
const disposition_ban = /** @type {__ParaglideOptionalMessage<Disposition_BanInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("disposition_ban", () => /** @type {LocalizedString} */ (`封禁`), () => /** @type {LocalizedString} */ (`Ban`), () => /** @type {LocalizedString} */ (`Bloquear`), () => /** @type {LocalizedString} */ (`禁止`)));
export { disposition_ban as "disposition_ban" };

/** @typedef {{}} Disposition_Ban_ConfirmInputs */

/**
* | output |
* | --- |
* | "Confirm ban" |
**/
const disposition_ban_confirm = /** @type {__ParaglideOptionalMessage<Disposition_Ban_ConfirmInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("disposition_ban_confirm", () => /** @type {LocalizedString} */ (`確認封禁`), () => /** @type {LocalizedString} */ (`Confirm ban`), () => /** @type {LocalizedString} */ (`Confirmar bloqueo`), () => /** @type {LocalizedString} */ (`禁止を確定`)));
export { disposition_ban_confirm as "disposition_ban_confirm" };

/** @typedef {{ name: NonNullable<unknown> }} Disposition_Ban_NamedInputs */

/**
* | output |
* | --- |
* | "Ban {name} from this classroom" |
**/
const disposition_ban_named = /** @type {__ParaglideMessage<Disposition_Ban_NamedInputs>} */ (/* @__PURE__ */ __paraglideMessage("disposition_ban_named", i => /** @type {LocalizedString} */ (`將 ${i?.name} 封禁於本班`), i => /** @type {LocalizedString} */ (`Ban ${i?.name} from this classroom`), i => /** @type {LocalizedString} */ (`Bloquear a ${i?.name} en esta aula`), i => /** @type {LocalizedString} */ (`${i?.name} をこの教室から禁止`)));
export { disposition_ban_named as "disposition_ban_named" };

/** @typedef {{}} Disposition_ConflictInputs */

/**
* | output |
* | --- |
* | "This account already has an active restriction." |
**/
const disposition_conflict = /** @type {__ParaglideOptionalMessage<Disposition_ConflictInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("disposition_conflict", () => /** @type {LocalizedString} */ (`這個帳號已有生效中的處置。`), () => /** @type {LocalizedString} */ (`This account already has an active restriction.`), () => /** @type {LocalizedString} */ (`Esta cuenta ya tiene una sanción activa.`), () => /** @type {LocalizedString} */ (`このアカウントには有効な処分がすでにあります。`)));
export { disposition_conflict as "disposition_conflict" };

/** @typedef {{ time: NonNullable<unknown> }} Disposition_ExpiresInputs */

/**
* | output |
* | --- |
* | "Expires {time}" |
**/
const disposition_expires = /** @type {__ParaglideMessage<Disposition_ExpiresInputs>} */ (/* @__PURE__ */ __paraglideMessage("disposition_expires", i => /** @type {LocalizedString} */ (`到期：${i?.time}`), i => /** @type {LocalizedString} */ (`Expires ${i?.time}`), i => /** @type {LocalizedString} */ (`Caduca: ${i?.time}`), i => /** @type {LocalizedString} */ (`期限：${i?.time}`)));
export { disposition_expires as "disposition_expires" };

/** @typedef {{}} Disposition_Former_AccountInputs */

/**
* | output |
* | --- |
* | "Former account" |
**/
const disposition_former_account = /** @type {__ParaglideOptionalMessage<Disposition_Former_AccountInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("disposition_former_account", () => /** @type {LocalizedString} */ (`已刪除帳號`), () => /** @type {LocalizedString} */ (`Former account`), () => /** @type {LocalizedString} */ (`Cuenta eliminada`), () => /** @type {LocalizedString} */ (`削除済みアカウント`)));
export { disposition_former_account as "disposition_former_account" };

/** @typedef {{}} Disposition_HistoryInputs */

/**
* | output |
* | --- |
* | "Disposition log" |
**/
const disposition_history = /** @type {__ParaglideOptionalMessage<Disposition_HistoryInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("disposition_history", () => /** @type {LocalizedString} */ (`處置紀錄`), () => /** @type {LocalizedString} */ (`Disposition log`), () => /** @type {LocalizedString} */ (`Registro de sanciones`), () => /** @type {LocalizedString} */ (`処分履歴`)));
export { disposition_history as "disposition_history" };

/** @typedef {{}} Disposition_History_EmptyInputs */

/**
* | output |
* | --- |
* | "No dispositions have been recorded." |
**/
const disposition_history_empty = /** @type {__ParaglideOptionalMessage<Disposition_History_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("disposition_history_empty", () => /** @type {LocalizedString} */ (`目前沒有處置紀錄。`), () => /** @type {LocalizedString} */ (`No dispositions have been recorded.`), () => /** @type {LocalizedString} */ (`Todavía no hay sanciones registradas.`), () => /** @type {LocalizedString} */ (`処分の記録はまだありません。`)));
export { disposition_history_empty as "disposition_history_empty" };

/** @typedef {{}} Disposition_InvalidInputs */

/**
* | output |
* | --- |
* | "Choose a future time and enter a reason." |
**/
const disposition_invalid = /** @type {__ParaglideOptionalMessage<Disposition_InvalidInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("disposition_invalid", () => /** @type {LocalizedString} */ (`請選擇未來的時間並填寫理由。`), () => /** @type {LocalizedString} */ (`Choose a future time and enter a reason.`), () => /** @type {LocalizedString} */ (`Elige una hora futura e indica un motivo.`), () => /** @type {LocalizedString} */ (`未来の時刻と理由を入力してください。`)));
export { disposition_invalid as "disposition_invalid" };

/** @typedef {{}} Disposition_LiftInputs */

/**
* | output |
* | --- |
* | "Lift restriction" |
**/
const disposition_lift = /** @type {__ParaglideOptionalMessage<Disposition_LiftInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("disposition_lift", () => /** @type {LocalizedString} */ (`解除處置`), () => /** @type {LocalizedString} */ (`Lift restriction`), () => /** @type {LocalizedString} */ (`Levantar sanción`), () => /** @type {LocalizedString} */ (`処分を解除`)));
export { disposition_lift as "disposition_lift" };

/** @typedef {{}} Disposition_Lift_ConfirmInputs */

/**
* | output |
* | --- |
* | "Lift restriction" |
**/
const disposition_lift_confirm = /** @type {__ParaglideOptionalMessage<Disposition_Lift_ConfirmInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("disposition_lift_confirm", () => /** @type {LocalizedString} */ (`解除`), () => /** @type {LocalizedString} */ (`Lift restriction`), () => /** @type {LocalizedString} */ (`Levantar sanción`), () => /** @type {LocalizedString} */ (`解除する`)));
export { disposition_lift_confirm as "disposition_lift_confirm" };

/** @typedef {{ name: NonNullable<unknown> }} Disposition_Lift_NamedInputs */

/**
* | output |
* | --- |
* | "Lift restriction for {name}" |
**/
const disposition_lift_named = /** @type {__ParaglideMessage<Disposition_Lift_NamedInputs>} */ (/* @__PURE__ */ __paraglideMessage("disposition_lift_named", i => /** @type {LocalizedString} */ (`解除 ${i?.name} 的處置`), i => /** @type {LocalizedString} */ (`Lift restriction for ${i?.name}`), i => /** @type {LocalizedString} */ (`Levantar la sanción de ${i?.name}`), i => /** @type {LocalizedString} */ (`${i?.name} の処分を解除`)));
export { disposition_lift_named as "disposition_lift_named" };

/** @typedef {{}} Disposition_ManageInputs */

/**
* | output |
* | --- |
* | "Manage restriction" |
**/
const disposition_manage = /** @type {__ParaglideOptionalMessage<Disposition_ManageInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("disposition_manage", () => /** @type {LocalizedString} */ (`管理處置`), () => /** @type {LocalizedString} */ (`Manage restriction`), () => /** @type {LocalizedString} */ (`Gestionar sanción`), () => /** @type {LocalizedString} */ (`処分を管理`)));
export { disposition_manage as "disposition_manage" };

/** @typedef {{ name: NonNullable<unknown> }} Disposition_Manage_NamedInputs */

/**
* | output |
* | --- |
* | "Manage restriction for {name}" |
**/
const disposition_manage_named = /** @type {__ParaglideMessage<Disposition_Manage_NamedInputs>} */ (/* @__PURE__ */ __paraglideMessage("disposition_manage_named", i => /** @type {LocalizedString} */ (`管理 ${i?.name} 的處置`), i => /** @type {LocalizedString} */ (`Manage restriction for ${i?.name}`), i => /** @type {LocalizedString} */ (`Gestionar sanción de ${i?.name}`), i => /** @type {LocalizedString} */ (`${i?.name} の処分を管理`)));
export { disposition_manage_named as "disposition_manage_named" };

/** @typedef {{}} Disposition_Manage_RestrictionsInputs */

/**
* | output |
* | --- |
* | "Manage classroom restrictions" |
**/
const disposition_manage_restrictions = /** @type {__ParaglideOptionalMessage<Disposition_Manage_RestrictionsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("disposition_manage_restrictions", () => /** @type {LocalizedString} */ (`管理班級處置`), () => /** @type {LocalizedString} */ (`Manage classroom restrictions`), () => /** @type {LocalizedString} */ (`Gestionar sanciones del aula`), () => /** @type {LocalizedString} */ (`教室の処分を管理`)));
export { disposition_manage_restrictions as "disposition_manage_restrictions" };

/** @typedef {{}} Disposition_MuteInputs */

/**
* | output |
* | --- |
* | "Mute" |
**/
const disposition_mute = /** @type {__ParaglideOptionalMessage<Disposition_MuteInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("disposition_mute", () => /** @type {LocalizedString} */ (`禁言`), () => /** @type {LocalizedString} */ (`Mute`), () => /** @type {LocalizedString} */ (`Silenciar`), () => /** @type {LocalizedString} */ (`ミュート`)));
export { disposition_mute as "disposition_mute" };

/** @typedef {{}} Disposition_Mute_ConfirmInputs */

/**
* | output |
* | --- |
* | "Confirm mute" |
**/
const disposition_mute_confirm = /** @type {__ParaglideOptionalMessage<Disposition_Mute_ConfirmInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("disposition_mute_confirm", () => /** @type {LocalizedString} */ (`確認禁言`), () => /** @type {LocalizedString} */ (`Confirm mute`), () => /** @type {LocalizedString} */ (`Confirmar silencio`), () => /** @type {LocalizedString} */ (`ミュートを確定`)));
export { disposition_mute_confirm as "disposition_mute_confirm" };

/** @typedef {{ name: NonNullable<unknown> }} Disposition_Mute_NamedInputs */

/**
* | output |
* | --- |
* | "Temporarily mute {name}" |
**/
const disposition_mute_named = /** @type {__ParaglideMessage<Disposition_Mute_NamedInputs>} */ (/* @__PURE__ */ __paraglideMessage("disposition_mute_named", i => /** @type {LocalizedString} */ (`暫時禁言 ${i?.name}`), i => /** @type {LocalizedString} */ (`Temporarily mute ${i?.name}`), i => /** @type {LocalizedString} */ (`Silenciar temporalmente a ${i?.name}`), i => /** @type {LocalizedString} */ (`${i?.name} を一時ミュート`)));
export { disposition_mute_named as "disposition_mute_named" };

/** @typedef {{}} Disposition_No_TargetsInputs */

/**
* | output |
* | --- |
* | "No accounts can be restricted in this classroom yet." |
**/
const disposition_no_targets = /** @type {__ParaglideOptionalMessage<Disposition_No_TargetsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("disposition_no_targets", () => /** @type {LocalizedString} */ (`這個班級目前沒有可處置的帳號。`), () => /** @type {LocalizedString} */ (`No accounts can be restricted in this classroom yet.`), () => /** @type {LocalizedString} */ (`Aún no hay cuentas que se puedan sancionar en esta aula.`), () => /** @type {LocalizedString} */ (`この教室で処分できるアカウントはまだありません。`)));
export { disposition_no_targets as "disposition_no_targets" };

/** @typedef {{}} Disposition_ReasonInputs */

/**
* | output |
* | --- |
* | "Reason" |
**/
const disposition_reason = /** @type {__ParaglideOptionalMessage<Disposition_ReasonInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("disposition_reason", () => /** @type {LocalizedString} */ (`理由`), () => /** @type {LocalizedString} */ (`Reason`), () => /** @type {LocalizedString} */ (`Motivo`), () => /** @type {LocalizedString} */ (`理由`)));
export { disposition_reason as "disposition_reason" };

/** @typedef {{}} Disposition_Reason_HintInputs */

/**
* | output |
* | --- |
* | "Write the reason for the disposition record. Do not paste dialogue transcripts." |
**/
const disposition_reason_hint = /** @type {__ParaglideOptionalMessage<Disposition_Reason_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("disposition_reason_hint", () => /** @type {LocalizedString} */ (`寫下處置理由；請勿貼上對話原文。`), () => /** @type {LocalizedString} */ (`Write the reason for the disposition record. Do not paste dialogue transcripts.`), () => /** @type {LocalizedString} */ (`Escribe el motivo del registro. No pegues transcripciones del diálogo.`), () => /** @type {LocalizedString} */ (`処分の理由を記入してください。対話の原文は貼らないでください。`)));
export { disposition_reason_hint as "disposition_reason_hint" };

/** @typedef {{ actor: NonNullable<unknown>, time: NonNullable<unknown> }} Disposition_RecordedInputs */

/**
* | output |
* | --- |
* | "By {actor} · {time}" |
**/
const disposition_recorded = /** @type {__ParaglideMessage<Disposition_RecordedInputs>} */ (/* @__PURE__ */ __paraglideMessage("disposition_recorded", i => /** @type {LocalizedString} */ (`由 ${i?.actor} · ${i?.time}`), i => /** @type {LocalizedString} */ (`By ${i?.actor} · ${i?.time}`), i => /** @type {LocalizedString} */ (`Por ${i?.actor} · ${i?.time}`), i => /** @type {LocalizedString} */ (`${i?.actor} · ${i?.time}`)));
export { disposition_recorded as "disposition_recorded" };

/** @typedef {{}} Disposition_Report_HeadingInputs */

/**
* | output |
* | --- |
* | "Dispositions" |
**/
const disposition_report_heading = /** @type {__ParaglideOptionalMessage<Disposition_Report_HeadingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("disposition_report_heading", () => /** @type {LocalizedString} */ (`處置紀錄`), () => /** @type {LocalizedString} */ (`Dispositions`), () => /** @type {LocalizedString} */ (`Sanciones`), () => /** @type {LocalizedString} */ (`処分`)));
export { disposition_report_heading as "disposition_report_heading" };