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

/** @typedef {{}} Datadeletion_How_StepsInputs */

/**
* | output |
* | --- |
* | "Sign in and open the Account section in Settings. Use the Delete account card at the bottom: confirm your identity again (password or any linked SSO), then c..." |
**/
const datadeletion_how_steps = /** @type {__ParaglideOptionalMessage<Datadeletion_How_StepsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("datadeletion_how_steps", () => /** @type {LocalizedString} */ (`登入後開啟「設定」頁的「帳號」區塊，使用最下方的「刪除帳號」卡片：先完成身分再驗證（密碼或任一已綁 SSO），於確認對話框按下「永久刪除」即立即生效，並登出所有裝置。`), () => /** @type {LocalizedString} */ (`Sign in and open the Account section in Settings. Use the Delete account card at the bottom: confirm your identity again (password or any linked SSO), then confirm the dialog — the deletion takes effect immediately and signs out every device.`), () => /** @type {LocalizedString} */ (`Inicia sesión y abre la sección Cuenta en Ajustes. Usa la tarjeta Eliminar cuenta al final: verifica tu identidad de nuevo (contraseña o cualquier SSO vinculado) y confirma el diálogo; la eliminación surte efecto de inmediato y cierra la sesión en todos los dispositivos.`), () => /** @type {LocalizedString} */ (`ログイン後、「設定」ページの「アカウント」セクションを開き、一番下の「アカウント削除」カードを使用します。本人再認証（パスワードまたは連携済みの SSO のいずれか）を完了し、確認ダイアログで「完全に削除」を押すと即座に有効になり、すべての端末からログアウトされます。`)));
export { datadeletion_how_steps as "datadeletion_how_steps" };

/** @typedef {{}} Datadeletion_How_TitleInputs */

/**
* | output |
* | --- |
* | "How to delete" |
**/
const datadeletion_how_title = /** @type {__ParaglideOptionalMessage<Datadeletion_How_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("datadeletion_how_title", () => /** @type {LocalizedString} */ (`如何刪除`), () => /** @type {LocalizedString} */ (`How to delete`), () => /** @type {LocalizedString} */ (`Cómo eliminar`), () => /** @type {LocalizedString} */ (`削除方法`)));
export { datadeletion_how_title as "datadeletion_how_title" };

/** @typedef {{}} Datadeletion_IntroInputs */

/**
* | output |
* | --- |
* | "This page explains how to delete your account and data on this platform, as the Data Deletion Instructions URL required for Facebook Login." |
**/
const datadeletion_intro = /** @type {__ParaglideOptionalMessage<Datadeletion_IntroInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("datadeletion_intro", () => /** @type {LocalizedString} */ (`本頁說明如何刪除你在本平台的帳號與資料，作為 Facebook 登入要求的 Data Deletion Instructions URL。`), () => /** @type {LocalizedString} */ (`This page explains how to delete your account and data on this platform, as the Data Deletion Instructions URL required for Facebook Login.`), () => /** @type {LocalizedString} */ (`Esta página explica cómo eliminar tu cuenta y tus datos en esta plataforma, como la URL de Data Deletion Instructions requerida para el inicio de sesión con Facebook.`), () => /** @type {LocalizedString} */ (`このページでは、本プラットフォーム上のアカウントとデータを削除する方法を説明します。Facebook ログインで求められる Data Deletion Instructions URL として提供しています。`)));
export { datadeletion_intro as "datadeletion_intro" };

/** @typedef {{}} Datadeletion_Removed_BodyInputs */

/**
* | output |
* | --- |
* | "The account itself, all sign-in methods (including the Facebook link), all conversation records (including Durable Object transcripts), solo threads, BYOK AP..." |
**/
const datadeletion_removed_body = /** @type {__ParaglideOptionalMessage<Datadeletion_Removed_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("datadeletion_removed_body", () => /** @type {LocalizedString} */ (`帳號本身、全部登入方式（含 Facebook 連結）、所有對話紀錄（含 Durable Object transcript）、單人提問紀錄、自備 API keys、頭像，以及你開設的班級與其活動與成員關係。`), () => /** @type {LocalizedString} */ (`The account itself, all sign-in methods (including the Facebook link), all conversation records (including Durable Object transcripts), solo threads, BYOK API keys, the avatar, and any classroom you own together with its activities and memberships.`), () => /** @type {LocalizedString} */ (`La cuenta en sí, todos los métodos de acceso (incluido el vínculo de Facebook), todos los registros de conversación (incluidos los transcripts de Durable Object), los hilos individuales, las claves API propias, el avatar y cualquier aula que administras junto con sus actividades y membresías.`), () => /** @type {LocalizedString} */ (`アカウント本体、すべてのログイン方法（Facebook の連携を含む）、すべての会話記録（Durable Object transcript を含む）、ソロ質問の記録、独自の API キー、アバター、および所有するクラスとそのアクティビティおよびメンバー関係。`)));
export { datadeletion_removed_body as "datadeletion_removed_body" };

/** @typedef {{}} Datadeletion_Removed_TitleInputs */

/**
* | output |
* | --- |
* | "What is deleted" |
**/
const datadeletion_removed_title = /** @type {__ParaglideOptionalMessage<Datadeletion_Removed_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("datadeletion_removed_title", () => /** @type {LocalizedString} */ (`會刪除的資料`), () => /** @type {LocalizedString} */ (`What is deleted`), () => /** @type {LocalizedString} */ (`Qué se elimina`), () => /** @type {LocalizedString} */ (`削除されるデータ`)));
export { datadeletion_removed_title as "datadeletion_removed_title" };

/** @typedef {{}} Datadeletion_Retained_BodyInputs */

/**
* | output |
* | --- |
* | "Pseudonymized reports of finished activities are classroom data and remain under a pseudonym no longer linked to any identity; activity participation records..." |
**/
const datadeletion_retained_body = /** @type {__ParaglideOptionalMessage<Datadeletion_Retained_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("datadeletion_retained_body", () => /** @type {LocalizedString} */ (`已完成活動的匿名化報告屬教室資料，會以代號（pseudonym）保留，刪除後不再與任何身分連結；你參與過的活動參與紀錄與你在班級布告欄留下的公告、發文會與帳號脫鉤（user_id／author_id 清空）。`), () => /** @type {LocalizedString} */ (`Pseudonymized reports of finished activities are classroom data and remain under a pseudonym no longer linked to any identity; activity participation records and the announcements and posts you left on a classroom's board are detached from the account (user_id/author_id cleared).`), () => /** @type {LocalizedString} */ (`Los informes seudonimizados de actividades finalizadas son datos del aula y se conservan bajo un seudónimo que ya no está vinculado a ninguna identidad; los registros de participación y los anuncios y publicaciones que dejaste en el tablero de un aula se desvinculan de la cuenta (user_id/author_id vaciados).`), () => /** @type {LocalizedString} */ (`完了したアクティビティの匿名化レポートは教室データとして符号（pseudonym）で保持され、削除後はどの身元とも結び付かなくなります。参加したアクティビティの参加記録や、クラスの掲示板に残したお知らせ・投稿はアカウントから切り離されます（user_id／author_id は空になります）。`)));
export { datadeletion_retained_body as "datadeletion_retained_body" };

/** @typedef {{}} Datadeletion_Retained_TitleInputs */

/**
* | output |
* | --- |
* | "What is retained" |
**/
const datadeletion_retained_title = /** @type {__ParaglideOptionalMessage<Datadeletion_Retained_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("datadeletion_retained_title", () => /** @type {LocalizedString} */ (`會保留的資料`), () => /** @type {LocalizedString} */ (`What is retained`), () => /** @type {LocalizedString} */ (`Qué se conserva`), () => /** @type {LocalizedString} */ (`保持されるデータ`)));
export { datadeletion_retained_title as "datadeletion_retained_title" };

/** @typedef {{}} Datadeletion_TitleInputs */

/**
* | output |
* | --- |
* | "Data deletion instructions" |
**/
const datadeletion_title = /** @type {__ParaglideOptionalMessage<Datadeletion_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("datadeletion_title", () => /** @type {LocalizedString} */ (`資料刪除說明`), () => /** @type {LocalizedString} */ (`Data deletion instructions`), () => /** @type {LocalizedString} */ (`Instrucciones para eliminar datos`), () => /** @type {LocalizedString} */ (`データ削除の説明`)));
export { datadeletion_title as "datadeletion_title" };

/** @typedef {{}} Delete_Confirm_BodyInputs */

/**
* | output |
* | --- |
* | "All conversations, solo threads, BYOK keys, and classrooms you own will be deleted and cannot be recovered. Identity re-verification is required first (box a..." |
**/
const delete_confirm_body = /** @type {__ParaglideOptionalMessage<Delete_Confirm_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("delete_confirm_body", () => /** @type {LocalizedString} */ (`所有對話、單人提問紀錄、自備金鑰與你開設的班級都會刪除，無法復原。系統會先要求身分再驗證（上方或下方表單），確認後立即生效。`), () => /** @type {LocalizedString} */ (`All conversations, solo threads, BYOK keys, and classrooms you own will be deleted and cannot be recovered. Identity re-verification is required first (box above), then the deletion takes effect immediately.`), () => /** @type {LocalizedString} */ (`Se eliminarán todas las conversaciones, los hilos individuales, las claves propias y las aulas que administras, sin posibilidad de recuperación. Primero se requiere una nueva verificación de identidad (recuadro superior); la eliminación surte efecto de inmediato.`), () => /** @type {LocalizedString} */ (`すべての会話、ソロ質問の記録、独自のキー、所有するクラスが削除され、復旧できません。先に本人再認証が必要です（上のフォームまたは下のフォーム）。確認後すぐに有効になります。`)));
export { delete_confirm_body as "delete_confirm_body" };

/** @typedef {{}} Delete_Confirm_SubmitInputs */

/**
* | output |
* | --- |
* | "Delete permanently" |
**/
const delete_confirm_submit = /** @type {__ParaglideOptionalMessage<Delete_Confirm_SubmitInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("delete_confirm_submit", () => /** @type {LocalizedString} */ (`永久刪除`), () => /** @type {LocalizedString} */ (`Delete permanently`), () => /** @type {LocalizedString} */ (`Eliminar permanentemente`), () => /** @type {LocalizedString} */ (`完全に削除`)));
export { delete_confirm_submit as "delete_confirm_submit" };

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

/** @typedef {{}} Dlg_Another_QuestionInputs */

/**
* | output |
* | --- |
* | "Another question" |
**/
const dlg_another_question = /** @type {__ParaglideOptionalMessage<Dlg_Another_QuestionInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_another_question", () => /** @type {LocalizedString} */ (`換一個問題`), () => /** @type {LocalizedString} */ (`Another question`), () => /** @type {LocalizedString} */ (`Otra pregunta`), () => /** @type {LocalizedString} */ (`別の質問`)));
export { dlg_another_question as "dlg_another_question" };

/** @typedef {{}} Dlg_ConcludeInputs */

/**
* | output |
* | --- |
* | "End discussion" |
**/
const dlg_conclude = /** @type {__ParaglideOptionalMessage<Dlg_ConcludeInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_conclude", () => /** @type {LocalizedString} */ (`結束討論`), () => /** @type {LocalizedString} */ (`End discussion`), () => /** @type {LocalizedString} */ (`Terminar la discusión`), () => /** @type {LocalizedString} */ (`議論を終える`)));
export { dlg_conclude as "dlg_conclude" };

/** @typedef {{}} Dlg_Conclude_HintInputs */

/**
* | output |
* | --- |
* | "The discussion has reached a natural close. You can end it now." |
**/
const dlg_conclude_hint = /** @type {__ParaglideOptionalMessage<Dlg_Conclude_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_conclude_hint", () => /** @type {LocalizedString} */ (`討論已告一段落，可以結束這次討論。`), () => /** @type {LocalizedString} */ (`The discussion has reached a natural close. You can end it now.`), () => /** @type {LocalizedString} */ (`La discusión ha llegado a un cierre. Puedes terminarla ahora.`), () => /** @type {LocalizedString} */ (`議論は自然な終わりに達しました。今終了できます。`)));
export { dlg_conclude_hint as "dlg_conclude_hint" };

/** @typedef {{}} Dlg_ConcludedInputs */

/**
* | output |
* | --- |
* | "The discussion has ended; the dialogue is closed." |
**/
const dlg_concluded = /** @type {__ParaglideOptionalMessage<Dlg_ConcludedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_concluded", () => /** @type {LocalizedString} */ (`討論已結束，對話已關閉。`), () => /** @type {LocalizedString} */ (`The discussion has ended; the dialogue is closed.`), () => /** @type {LocalizedString} */ (`La discusión ha terminado; el diálogo está cerrado.`), () => /** @type {LocalizedString} */ (`議論は終了し、対話は閉じられました。`)));
export { dlg_concluded as "dlg_concluded" };

/** @typedef {{}} Dlg_ConnectingInputs */

/**
* | output |
* | --- |
* | "Connecting…" |
**/
const dlg_connecting = /** @type {__ParaglideOptionalMessage<Dlg_ConnectingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_connecting", () => /** @type {LocalizedString} */ (`連線中…`), () => /** @type {LocalizedString} */ (`Connecting…`), () => /** @type {LocalizedString} */ (`Conectando…`), () => /** @type {LocalizedString} */ (`接続中…`)));
export { dlg_connecting as "dlg_connecting" };

/** @typedef {{}} Dlg_Diagram_AltInputs */

/**
* | output |
* | --- |
* | "Diagram" |
**/
const dlg_diagram_alt = /** @type {__ParaglideOptionalMessage<Dlg_Diagram_AltInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_diagram_alt", () => /** @type {LocalizedString} */ (`示意圖`), () => /** @type {LocalizedString} */ (`Diagram`), () => /** @type {LocalizedString} */ (`Diagrama`), () => /** @type {LocalizedString} */ (`模式図`)));
export { dlg_diagram_alt as "dlg_diagram_alt" };

/** @typedef {{}} Dlg_Err_FinishedInputs */

/**
* | output |
* | --- |
* | "The activity has ended; the dialogue is closed." |
**/
const dlg_err_finished = /** @type {__ParaglideOptionalMessage<Dlg_Err_FinishedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_err_finished", () => /** @type {LocalizedString} */ (`活動已結束，對話已關閉。`), () => /** @type {LocalizedString} */ (`The activity has ended; the dialogue is closed.`), () => /** @type {LocalizedString} */ (`La actividad ha terminado; el diálogo está cerrado.`), () => /** @type {LocalizedString} */ (`アクティビティが終了したため、対話は閉じられました。`)));
export { dlg_err_finished as "dlg_err_finished" };

/** @typedef {{}} Dlg_Err_ReloadInputs */

/**
* | output |
* | --- |
* | "This session has expired. Reload the page to continue." |
**/
const dlg_err_reload = /** @type {__ParaglideOptionalMessage<Dlg_Err_ReloadInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_err_reload", () => /** @type {LocalizedString} */ (`連線階段已過期，請重新載入頁面。`), () => /** @type {LocalizedString} */ (`This session has expired. Reload the page to continue.`), () => /** @type {LocalizedString} */ (`Esta sesión ha expirado. Recarga la página para continuar.`), () => /** @type {LocalizedString} */ (`セッションの有効期限が切れました。ページを再読み込みして続行してください。`)));
export { dlg_err_reload as "dlg_err_reload" };

/** @typedef {{}} Dlg_ErrorInputs */

/**
* | output |
* | --- |
* | "The response was interrupted. Please try again." |
**/
const dlg_error = /** @type {__ParaglideOptionalMessage<Dlg_ErrorInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_error", () => /** @type {LocalizedString} */ (`回應中斷了，請再試一次。`), () => /** @type {LocalizedString} */ (`The response was interrupted. Please try again.`), () => /** @type {LocalizedString} */ (`La respuesta se interrumpió. Inténtalo de nuevo.`), () => /** @type {LocalizedString} */ (`応答が途切れました。もう一度お試しください。`)));
export { dlg_error as "dlg_error" };

/** @typedef {{}} Dlg_Hold_To_TalkInputs */

/**
* | output |
* | --- |
* | "Hold to talk" |
**/
const dlg_hold_to_talk = /** @type {__ParaglideOptionalMessage<Dlg_Hold_To_TalkInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_hold_to_talk", () => /** @type {LocalizedString} */ (`按住說話`), () => /** @type {LocalizedString} */ (`Hold to talk`), () => /** @type {LocalizedString} */ (`Mantén para hablar`), () => /** @type {LocalizedString} */ (`押して話す`)));
export { dlg_hold_to_talk as "dlg_hold_to_talk" };

/** @typedef {{}} Dlg_Input_PlaceholderInputs */

/**
* | output |
* | --- |
* | "or type…" |
**/
const dlg_input_placeholder = /** @type {__ParaglideOptionalMessage<Dlg_Input_PlaceholderInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_input_placeholder", () => /** @type {LocalizedString} */ (`或輸入文字…`), () => /** @type {LocalizedString} */ (`or type…`), () => /** @type {LocalizedString} */ (`o escribe…`), () => /** @type {LocalizedString} */ (`または入力…`)));
export { dlg_input_placeholder as "dlg_input_placeholder" };

/** @typedef {{}} Dlg_Intro_GuidanceInputs */

/**
* | output |
* | --- |
* | "Read the question below, then say your first judgment and the reason behind it. There are no standard answers here and nothing is graded — Socrates will keep..." |
**/
const dlg_intro_guidance = /** @type {__ParaglideOptionalMessage<Dlg_Intro_GuidanceInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_intro_guidance", () => /** @type {LocalizedString} */ (`先讀完下面的討論命題，然後直接說出你的第一個判斷和理由。這裡沒有標準答案，也不會打分數——蘇格拉底會用追問陪你把想法想得更清楚。`), () => /** @type {LocalizedString} */ (`Read the question below, then say your first judgment and the reason behind it. There are no standard answers here and nothing is graded — Socrates will keep asking questions to help you think it through.`), () => /** @type {LocalizedString} */ (`Lee la pregunta de abajo y luego di tu primer juicio y el motivo que lo respalda. Aquí no hay respuestas correctas ni calificaciones: Sócrates seguirá preguntando para ayudarte a pensarlo mejor.`), () => /** @type {LocalizedString} */ (`下の討論命題を読んでから、最初の判断と理由を直接述べてください。ここに正解はなく、採点もありません——ソクラテスが問いを重ねて、考えをより明確にする手助けをします。`)));
export { dlg_intro_guidance as "dlg_intro_guidance" };

/** @typedef {{}} Dlg_Intro_Statement_LabelInputs */

/**
* | output |
* | --- |
* | "The question" |
**/
const dlg_intro_statement_label = /** @type {__ParaglideOptionalMessage<Dlg_Intro_Statement_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_intro_statement_label", () => /** @type {LocalizedString} */ (`討論命題`), () => /** @type {LocalizedString} */ (`The question`), () => /** @type {LocalizedString} */ (`La pregunta`), () => /** @type {LocalizedString} */ (`討論命題`)));
export { dlg_intro_statement_label as "dlg_intro_statement_label" };

/** @typedef {{}} Dlg_ListeningInputs */

/**
* | output |
* | --- |
* | "Listening…" |
**/
const dlg_listening = /** @type {__ParaglideOptionalMessage<Dlg_ListeningInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_listening", () => /** @type {LocalizedString} */ (`聆聽中…`), () => /** @type {LocalizedString} */ (`Listening…`), () => /** @type {LocalizedString} */ (`Escuchando…`), () => /** @type {LocalizedString} */ (`聴き取り中…`)));
export { dlg_listening as "dlg_listening" };

/** @typedef {{}} Dlg_Load_EarlierInputs */

/**
* | output |
* | --- |
* | "Load earlier messages" |
**/
const dlg_load_earlier = /** @type {__ParaglideOptionalMessage<Dlg_Load_EarlierInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_load_earlier", () => /** @type {LocalizedString} */ (`載入較早的對話`), () => /** @type {LocalizedString} */ (`Load earlier messages`), () => /** @type {LocalizedString} */ (`Cargar mensajes anteriores`), () => /** @type {LocalizedString} */ (`前のメッセージを読み込む`)));
export { dlg_load_earlier as "dlg_load_earlier" };