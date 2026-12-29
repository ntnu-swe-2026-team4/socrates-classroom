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

/** @typedef {{}} Join_Code_PlaceholderInputs */

/**
* | output |
* | --- |
* | "Invite code" |
**/
const join_code_placeholder = /** @type {__ParaglideOptionalMessage<Join_Code_PlaceholderInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_code_placeholder", () => /** @type {LocalizedString} */ (`邀請碼`), () => /** @type {LocalizedString} */ (`Invite code`), () => /** @type {LocalizedString} */ (`Código de invitación`), () => /** @type {LocalizedString} */ (`招待コード`)));
export { join_code_placeholder as "join_code_placeholder" };

/** @typedef {{}} Join_Err_FinishedInputs */

/**
* | output |
* | --- |
* | "This classroom’s activity has ended and can no longer be joined." |
**/
const join_err_finished = /** @type {__ParaglideOptionalMessage<Join_Err_FinishedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_err_finished", () => /** @type {LocalizedString} */ (`這間教室的活動已結束，無法再加入。`), () => /** @type {LocalizedString} */ (`This classroom’s activity has ended and can no longer be joined.`), () => /** @type {LocalizedString} */ (`La actividad de esta clase ya terminó y no se puede unir.`), () => /** @type {LocalizedString} */ (`この教室のアクティビティは終了したため、参加できません。`)));
export { join_err_finished as "join_err_finished" };

/** @typedef {{}} Join_Err_Name_TakenInputs */

/**
* | output |
* | --- |
* | "That name is already taken — pick another and join again." |
**/
const join_err_name_taken = /** @type {__ParaglideOptionalMessage<Join_Err_Name_TakenInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_err_name_taken", () => /** @type {LocalizedString} */ (`這個名字已被使用，換一個名字再加入。`), () => /** @type {LocalizedString} */ (`That name is already taken — pick another and join again.`), () => /** @type {LocalizedString} */ (`Ese nombre ya está en uso — elige otro y vuelve a unirte.`), () => /** @type {LocalizedString} */ (`その名前は既に使われています——別の名前を選んで再度参加してください。`)));
export { join_err_name_taken as "join_err_name_taken" };

/** @typedef {{}} Join_Err_Name_Taken_AccountInputs */

/**
* | output |
* | --- |
* | "Your account name is already taken in this classroom — switch accounts or contact your teacher." |
**/
const join_err_name_taken_account = /** @type {__ParaglideOptionalMessage<Join_Err_Name_Taken_AccountInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_err_name_taken_account", () => /** @type {LocalizedString} */ (`你的帳號名字已在此班級被使用——請切換帳號或聯絡老師。`), () => /** @type {LocalizedString} */ (`Your account name is already taken in this classroom — switch accounts or contact your teacher.`), () => /** @type {LocalizedString} */ (`El nombre de tu cuenta ya está en uso en esta clase — cambia de cuenta o avisa al profesor.`), () => /** @type {LocalizedString} */ (`あなたのアカウント名はこの教室で既に使われています——アカウントを切り替えるか教師に連絡してください。`)));
export { join_err_name_taken_account as "join_err_name_taken_account" };

/** @typedef {{}} Join_FailedInputs */

/**
* | output |
* | --- |
* | "Failed to join. Please try again later." |
**/
const join_failed = /** @type {__ParaglideOptionalMessage<Join_FailedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_failed", () => /** @type {LocalizedString} */ (`加入失敗，請稍後再試。`), () => /** @type {LocalizedString} */ (`Failed to join. Please try again later.`), () => /** @type {LocalizedString} */ (`No se pudo unir. Inténtalo más tarde.`), () => /** @type {LocalizedString} */ (`参加できませんでした。後ほどお試しください。`)));
export { join_failed as "join_failed" };

/** @typedef {{}} Join_InvalidInputs */

/**
* | output |
* | --- |
* | "Invalid or expired join code" |
**/
const join_invalid = /** @type {__ParaglideOptionalMessage<Join_InvalidInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_invalid", () => /** @type {LocalizedString} */ (`邀請碼無效或已過期`), () => /** @type {LocalizedString} */ (`Invalid or expired join code`), () => /** @type {LocalizedString} */ (`Código inválido o caducado`), () => /** @type {LocalizedString} */ (`招待コードが無効か、有効期限が切れています`)));
export { join_invalid as "join_invalid" };

/** @typedef {{}} Join_Link_CopyInputs */

/**
* | output |
* | --- |
* | "Copy join link" |
**/
const join_link_copy = /** @type {__ParaglideOptionalMessage<Join_Link_CopyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_link_copy", () => /** @type {LocalizedString} */ (`複製加入連結`), () => /** @type {LocalizedString} */ (`Copy join link`), () => /** @type {LocalizedString} */ (`Copiar enlace de acceso`), () => /** @type {LocalizedString} */ (`参加リンクをコピー`)));
export { join_link_copy as "join_link_copy" };

/** @typedef {{}} Join_Multiple_ActivitiesInputs */

/**
* | output |
* | --- |
* | "This classroom has several live activities. Join the classroom, then pick which activity to enter from the classroom page." |
**/
const join_multiple_activities = /** @type {__ParaglideOptionalMessage<Join_Multiple_ActivitiesInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_multiple_activities", () => /** @type {LocalizedString} */ (`這間教室有多場進行中的活動。加入教室後，再從教室頁選擇要進入的活動。`), () => /** @type {LocalizedString} */ (`This classroom has several live activities. Join the classroom, then pick which activity to enter from the classroom page.`), () => /** @type {LocalizedString} */ (`Esta aula tiene varias actividades en directo. Únete al aula y elige en su página a qué actividad entrar.`), () => /** @type {LocalizedString} */ (`このクラスルームでは複数のライブ アクティビティが進行中です。クラスルームに参加してから、クラスルーム ページで入るアクティビティを選びます。`)));
export { join_multiple_activities as "join_multiple_activities" };

/** @typedef {{}} Join_Name_LabelInputs */

/**
* | output |
* | --- |
* | "Your name" |
**/
const join_name_label = /** @type {__ParaglideOptionalMessage<Join_Name_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_name_label", () => /** @type {LocalizedString} */ (`你的名字`), () => /** @type {LocalizedString} */ (`Your name`), () => /** @type {LocalizedString} */ (`Tu nombre`), () => /** @type {LocalizedString} */ (`あなたの名前`)));
export { join_name_label as "join_name_label" };

/** @typedef {{}} Join_Name_PlaceholderInputs */

/**
* | output |
* | --- |
* | "Shown to your teacher" |
**/
const join_name_placeholder = /** @type {__ParaglideOptionalMessage<Join_Name_PlaceholderInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_name_placeholder", () => /** @type {LocalizedString} */ (`課堂中顯示給老師看`), () => /** @type {LocalizedString} */ (`Shown to your teacher`), () => /** @type {LocalizedString} */ (`Visible para tu docente`), () => /** @type {LocalizedString} */ (`教師に表示されます`)));
export { join_name_placeholder as "join_name_placeholder" };

/** @typedef {{}} Join_No_ActivityInputs */

/**
* | output |
* | --- |
* | "There is no live activity in progress yet. Signed-in students can join the classroom now; guests can enter once a teacher starts an activity." |
**/
const join_no_activity = /** @type {__ParaglideOptionalMessage<Join_No_ActivityInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_no_activity", () => /** @type {LocalizedString} */ (`目前沒有進行中的活動。已登入的學生可以先加入教室，訪客請等老師開始活動後再進入。`), () => /** @type {LocalizedString} */ (`There is no live activity in progress yet. Signed-in students can join the classroom now; guests can enter once a teacher starts an activity.`), () => /** @type {LocalizedString} */ (`Aún no hay ninguna actividad en directo en curso. Los estudiantes con sesión iniciada pueden unirse al aula ahora; los invitados entran cuando el profesor inicie una actividad.`), () => /** @type {LocalizedString} */ (`現在進行中のライブ アクティビティはありません。ログイン済みの学生は今すぐクラスルームに参加できます。ゲストは先生がアクティビティを開始してから入室できます。`)));
export { join_no_activity as "join_no_activity" };

/** @typedef {{}} Join_Option_AccountInputs */

/**
* | output |
* | --- |
* | "Use my account" |
**/
const join_option_account = /** @type {__ParaglideOptionalMessage<Join_Option_AccountInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_option_account", () => /** @type {LocalizedString} */ (`使用我的帳號`), () => /** @type {LocalizedString} */ (`Use my account`), () => /** @type {LocalizedString} */ (`Usar mi cuenta`), () => /** @type {LocalizedString} */ (`自分のアカウントを使う`)));
export { join_option_account as "join_option_account" };

/** @typedef {{}} Join_Option_Account_HintInputs */

/**
* | output |
* | --- |
* | "Sign in or register (email or Google) — your history stays with your account" |
**/
const join_option_account_hint = /** @type {__ParaglideOptionalMessage<Join_Option_Account_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_option_account_hint", () => /** @type {LocalizedString} */ (`登入或註冊（Email 或 Google），紀錄跟著帳號走`), () => /** @type {LocalizedString} */ (`Sign in or register (email or Google) — your history stays with your account`), () => /** @type {LocalizedString} */ (`Inicia sesión o regístrate (correo o Google); tu historial queda en tu cuenta`), () => /** @type {LocalizedString} */ (`サインインまたは登録（メールか Google）——履歴はアカウントに紐付きます`)));
export { join_option_account_hint as "join_option_account_hint" };

/** @typedef {{}} Join_Option_GuestInputs */

/**
* | output |
* | --- |
* | "Join as a guest" |
**/
const join_option_guest = /** @type {__ParaglideOptionalMessage<Join_Option_GuestInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_option_guest", () => /** @type {LocalizedString} */ (`以訪客身分加入`), () => /** @type {LocalizedString} */ (`Join as a guest`), () => /** @type {LocalizedString} */ (`Unirme como invitado`), () => /** @type {LocalizedString} */ (`ゲストとして参加`)));
export { join_option_guest as "join_option_guest" };

/** @typedef {{}} Join_Option_Guest_HintInputs */

/**
* | output |
* | --- |
* | "Join just this activity, no sign-up. Expires 24 hours after the activity ends." |
**/
const join_option_guest_hint = /** @type {__ParaglideOptionalMessage<Join_Option_Guest_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_option_guest_hint", () => /** @type {LocalizedString} */ (`只參加這一場活動，不需註冊；活動結束 24 小時後失效。`), () => /** @type {LocalizedString} */ (`Join just this activity, no sign-up. Expires 24 hours after the activity ends.`), () => /** @type {LocalizedString} */ (`Solo esta actividad, sin registro. Caduca 24 horas después de que termine.`), () => /** @type {LocalizedString} */ (`このアクティビティのみ参加。登録は不要で、アクティビティ終了から24時間後に無効になります。`)));
export { join_option_guest_hint as "join_option_guest_hint" };

/** @typedef {{}} Join_Pick_ActivityInputs */

/**
* | output |
* | --- |
* | "Choose an activity to join" |
**/
const join_pick_activity = /** @type {__ParaglideOptionalMessage<Join_Pick_ActivityInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_pick_activity", () => /** @type {LocalizedString} */ (`選擇要加入的活動`), () => /** @type {LocalizedString} */ (`Choose an activity to join`), () => /** @type {LocalizedString} */ (`Elige la actividad a la que unirte`), () => /** @type {LocalizedString} */ (`参加するアクティビティを選択`)));
export { join_pick_activity as "join_pick_activity" };

/** @typedef {{}} Join_Pick_Activity_HintInputs */

/**
* | output |
* | --- |
* | "This classroom has several active activities. Choose which one to join first." |
**/
const join_pick_activity_hint = /** @type {__ParaglideOptionalMessage<Join_Pick_Activity_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_pick_activity_hint", () => /** @type {LocalizedString} */ (`這個班級有多個進行中的活動，請先選擇要加入哪一個。`), () => /** @type {LocalizedString} */ (`This classroom has several active activities. Choose which one to join first.`), () => /** @type {LocalizedString} */ (`Esta aula tiene varias actividades activas. Elige primero a cuál unirte.`), () => /** @type {LocalizedString} */ (`このクラスには進行中のアクティビティが複数あります。先に参加するものを選んでください。`)));
export { join_pick_activity_hint as "join_pick_activity_hint" };

/** @typedef {{}} Join_Scope_ActivityInputs */

/**
* | output |
* | --- |
* | "Join activity" |
**/
const join_scope_activity = /** @type {__ParaglideOptionalMessage<Join_Scope_ActivityInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_scope_activity", () => /** @type {LocalizedString} */ (`加入活動`), () => /** @type {LocalizedString} */ (`Join activity`), () => /** @type {LocalizedString} */ (`Unirse a la actividad`), () => /** @type {LocalizedString} */ (`活動に参加`)));
export { join_scope_activity as "join_scope_activity" };

/** @typedef {{}} Join_Scope_Activity_HintInputs */

/**
* | output |
* | --- |
* | "This code opens one live activity — joining takes you straight into its dialogue." |
**/
const join_scope_activity_hint = /** @type {__ParaglideOptionalMessage<Join_Scope_Activity_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_scope_activity_hint", () => /** @type {LocalizedString} */ (`這組代碼對應一場進行中的活動，加入後會直接進入這場活動的對話。`), () => /** @type {LocalizedString} */ (`This code opens one live activity — joining takes you straight into its dialogue.`), () => /** @type {LocalizedString} */ (`Este código abre una actividad en directo: al unirte entras directamente en su diálogo.`), () => /** @type {LocalizedString} */ (`このコードは進行中の 1 つの活動に対応しています。参加するとその活動の対話に直接入ります。`)));
export { join_scope_activity_hint as "join_scope_activity_hint" };

/** @typedef {{}} Join_Scope_ClassroomInputs */

/**
* | output |
* | --- |
* | "Join class" |
**/
const join_scope_classroom = /** @type {__ParaglideOptionalMessage<Join_Scope_ClassroomInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_scope_classroom", () => /** @type {LocalizedString} */ (`加入班級`), () => /** @type {LocalizedString} */ (`Join class`), () => /** @type {LocalizedString} */ (`Unirse a la clase`), () => /** @type {LocalizedString} */ (`クラスに参加`)));
export { join_scope_classroom as "join_scope_classroom" };

/** @typedef {{}} Join_Scope_Classroom_HintInputs */

/**
* | output |
* | --- |
* | "This code belongs to a class — joining enrolls you in the class or lets you pick an activity." |
**/
const join_scope_classroom_hint = /** @type {__ParaglideOptionalMessage<Join_Scope_Classroom_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_scope_classroom_hint", () => /** @type {LocalizedString} */ (`這組代碼屬於班級，加入後會先進入教室或選擇要參加的活動。`), () => /** @type {LocalizedString} */ (`This code belongs to a class — joining enrolls you in the class or lets you pick an activity.`), () => /** @type {LocalizedString} */ (`Este código pertenece a una clase: al unirte quedas inscrito en la clase o eliges una actividad.`), () => /** @type {LocalizedString} */ (`このコードはクラスのものです。参加するとクラスに入るか、活動を選んで参加します。`)));
export { join_scope_classroom_hint as "join_scope_classroom_hint" };

/** @typedef {{}} Join_StartInputs */

/**
* | output |
* | --- |
* | "Start the dialogue" |
**/
const join_start = /** @type {__ParaglideOptionalMessage<Join_StartInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_start", () => /** @type {LocalizedString} */ (`開始對話`), () => /** @type {LocalizedString} */ (`Start the dialogue`), () => /** @type {LocalizedString} */ (`Comenzar el diálogo`), () => /** @type {LocalizedString} */ (`対話を開始`)));
export { join_start as "join_start" };

/** @typedef {{}} Join_Teacher_GotoInputs */

/**
* | output |
* | --- |
* | "Go to your classroom" |
**/
const join_teacher_goto = /** @type {__ParaglideOptionalMessage<Join_Teacher_GotoInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_teacher_goto", () => /** @type {LocalizedString} */ (`前往教室`), () => /** @type {LocalizedString} */ (`Go to your classroom`), () => /** @type {LocalizedString} */ (`Ir a tu clase`), () => /** @type {LocalizedString} */ (`教室へ移動`)));
export { join_teacher_goto as "join_teacher_goto" };

/** @typedef {{}} Join_Teacher_HintInputs */

/**
* | output |
* | --- |
* | "Teachers don't join their own classroom with an invite code — you are not counted as a student." |
**/
const join_teacher_hint = /** @type {__ParaglideOptionalMessage<Join_Teacher_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_teacher_hint", () => /** @type {LocalizedString} */ (`老師不必用邀請碼加入自己的教室——你不會被列入學生名單。`), () => /** @type {LocalizedString} */ (`Teachers don't join their own classroom with an invite code — you are not counted as a student.`), () => /** @type {LocalizedString} */ (`Quien imparte la clase no se une a su propia clase con un código de invitación; no se te contará como estudiante.`), () => /** @type {LocalizedString} */ (`教師は招待コードで自分の教室に参加する必要はありません——学生名簿には含まれません。`)));
export { join_teacher_hint as "join_teacher_hint" };

/** @typedef {{}} Join_Teacher_TitleInputs */

/**
* | output |
* | --- |
* | "This is your own classroom" |
**/
const join_teacher_title = /** @type {__ParaglideOptionalMessage<Join_Teacher_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_teacher_title", () => /** @type {LocalizedString} */ (`這是你自己的教室`), () => /** @type {LocalizedString} */ (`This is your own classroom`), () => /** @type {LocalizedString} */ (`Esta es tu propia clase`), () => /** @type {LocalizedString} */ (`これはあなた自身の教室です`)));
export { join_teacher_title as "join_teacher_title" };

/** @typedef {{}} Join_TitleInputs */

/**
* | output |
* | --- |
* | "You're about to begin" |
**/
const join_title = /** @type {__ParaglideOptionalMessage<Join_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_title", () => /** @type {LocalizedString} */ (`即將開始`), () => /** @type {LocalizedString} */ (`You're about to begin`), () => /** @type {LocalizedString} */ (`Estás a punto de empezar`), () => /** @type {LocalizedString} */ (`まもなく開始です`)));
export { join_title as "join_title" };

/** @typedef {{}} Join_TosInputs */

/**
* | output |
* | --- |
* | "I agree to use this classroom for philosophical inquiry — not for homework, coding, or testing the system." |
**/
const join_tos = /** @type {__ParaglideOptionalMessage<Join_TosInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_tos", () => /** @type {LocalizedString} */ (`我同意以哲學思辨為目的使用本教室，不用它寫作業、寫程式或測試系統。`), () => /** @type {LocalizedString} */ (`I agree to use this classroom for philosophical inquiry — not for homework, coding, or testing the system.`), () => /** @type {LocalizedString} */ (`Acepto usar este aula para el razonamiento filosófico — no para tareas, programación ni probar el sistema.`), () => /** @type {LocalizedString} */ (`哲学的な探究のためにこの教室を使うことに同意します。宿題、コーディング、システムのテストには使いません。`)));
export { join_tos as "join_tos" };

/** @typedef {{}} Join_Unavailable_TitleInputs */

/**
* | output |
* | --- |
* | "Unable to join" |
**/
const join_unavailable_title = /** @type {__ParaglideOptionalMessage<Join_Unavailable_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_unavailable_title", () => /** @type {LocalizedString} */ (`無法加入`), () => /** @type {LocalizedString} */ (`Unable to join`), () => /** @type {LocalizedString} */ (`No se puede unir`), () => /** @type {LocalizedString} */ (`参加できません`)));
export { join_unavailable_title as "join_unavailable_title" };

/** @typedef {{}} Join_With_AccountInputs */

/**
* | output |
* | --- |
* | "Joining with your account" |
**/
const join_with_account = /** @type {__ParaglideOptionalMessage<Join_With_AccountInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_with_account", () => /** @type {LocalizedString} */ (`使用你的帳號加入`), () => /** @type {LocalizedString} */ (`Joining with your account`), () => /** @type {LocalizedString} */ (`Te unirás con tu cuenta`), () => /** @type {LocalizedString} */ (`自分のアカウントで参加します`)));
export { join_with_account as "join_with_account" };

/** @typedef {{}} Landing_Code_LabelInputs */

/**
* | output |
* | --- |
* | "Enter an invite code to join a classroom" |
**/
const landing_code_label = /** @type {__ParaglideOptionalMessage<Landing_Code_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("landing_code_label", () => /** @type {LocalizedString} */ (`輸入邀請碼加入教室`), () => /** @type {LocalizedString} */ (`Enter an invite code to join a classroom`), () => /** @type {LocalizedString} */ (`Introduce un código de invitación para unirte`), () => /** @type {LocalizedString} */ (`招待コードを入力して教室に参加`)));
export { landing_code_label as "landing_code_label" };

/** @typedef {{}} Landing_StartInputs */

/**
* | output |
* | --- |
* | "Sign in to start" |
**/
const landing_start = /** @type {__ParaglideOptionalMessage<Landing_StartInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("landing_start", () => /** @type {LocalizedString} */ (`登入開始`), () => /** @type {LocalizedString} */ (`Sign in to start`), () => /** @type {LocalizedString} */ (`Inicia sesión para empezar`), () => /** @type {LocalizedString} */ (`サインインして開始`)));
export { landing_start as "landing_start" };

/** @typedef {{ date: NonNullable<unknown> }} Legal_EffectiveInputs */

/**
* | output |
* | --- |
* | "Effective date: {date}" |
**/
const legal_effective = /** @type {__ParaglideMessage<Legal_EffectiveInputs>} */ (/* @__PURE__ */ __paraglideMessage("legal_effective", i => /** @type {LocalizedString} */ (`生效日期：${i?.date}`), i => /** @type {LocalizedString} */ (`Effective date: ${i?.date}`), i => /** @type {LocalizedString} */ (`Fecha de entrada en vigor: ${i?.date}`), i => /** @type {LocalizedString} */ (`発効日：${i?.date}`)));
export { legal_effective as "legal_effective" };

/** @typedef {{}} Legal_Other_DocsInputs */

/**
* | output |
* | --- |
* | "Related documents" |
**/
const legal_other_docs = /** @type {__ParaglideOptionalMessage<Legal_Other_DocsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("legal_other_docs", () => /** @type {LocalizedString} */ (`相關文件`), () => /** @type {LocalizedString} */ (`Related documents`), () => /** @type {LocalizedString} */ (`Documentos relacionados`), () => /** @type {LocalizedString} */ (`関連文書`)));
export { legal_other_docs as "legal_other_docs" };

/** @typedef {{}} Legal_Privacy_LinkInputs */

/**
* | output |
* | --- |
* | "Privacy Policy" |
**/
const legal_privacy_link = /** @type {__ParaglideOptionalMessage<Legal_Privacy_LinkInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("legal_privacy_link", () => /** @type {LocalizedString} */ (`隱私權政策`), () => /** @type {LocalizedString} */ (`Privacy Policy`), () => /** @type {LocalizedString} */ (`Política de privacidad`), () => /** @type {LocalizedString} */ (`プライバシーポリシー`)));
export { legal_privacy_link as "legal_privacy_link" };

/** @typedef {{}} Legal_Read_AfterInputs */

/**
* | output |
* | --- |
* | "before continuing." |
**/
const legal_read_after = /** @type {__ParaglideOptionalMessage<Legal_Read_AfterInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("legal_read_after", () => /** @type {LocalizedString} */ (`。`), () => /** @type {LocalizedString} */ (` before continuing.`), () => /** @type {LocalizedString} */ (`.`), () => /** @type {LocalizedString} */ (`をお読みください。`)));
export { legal_read_after as "legal_read_after" };

/** @typedef {{}} Legal_Read_AndInputs */

/**
* | output |
* | --- |
* | "and the" |
**/
const legal_read_and = /** @type {__ParaglideOptionalMessage<Legal_Read_AndInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("legal_read_and", () => /** @type {LocalizedString} */ (`與`), () => /** @type {LocalizedString} */ (` and the `), () => /** @type {LocalizedString} */ (` y la `), () => /** @type {LocalizedString} */ (`と`)));
export { legal_read_and as "legal_read_and" };

/** @typedef {{}} Legal_Read_BeforeInputs */

/**
* | output |
* | --- |
* | "Read the" |
**/
const legal_read_before = /** @type {__ParaglideOptionalMessage<Legal_Read_BeforeInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("legal_read_before", () => /** @type {LocalizedString} */ (`繼續之前，請先閱讀`), () => /** @type {LocalizedString} */ (`Read the `), () => /** @type {LocalizedString} */ (`Antes de continuar, lee los `), () => /** @type {LocalizedString} */ (`続行する前に`)));
export { legal_read_before as "legal_read_before" };

/** @typedef {{}} Legal_Terms_LinkInputs */

/**
* | output |
* | --- |
* | "Terms of Service" |
**/
const legal_terms_link = /** @type {__ParaglideOptionalMessage<Legal_Terms_LinkInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("legal_terms_link", () => /** @type {LocalizedString} */ (`服務條款`), () => /** @type {LocalizedString} */ (`Terms of Service`), () => /** @type {LocalizedString} */ (`Términos del servicio`), () => /** @type {LocalizedString} */ (`利用規約`)));
export { legal_terms_link as "legal_terms_link" };

/** @typedef {{}} Live_Alert_DismissInputs */

/**
* | output |
* | --- |
* | "Dismiss" |
**/
const live_alert_dismiss = /** @type {__ParaglideOptionalMessage<Live_Alert_DismissInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_alert_dismiss", () => /** @type {LocalizedString} */ (`關閉提醒`), () => /** @type {LocalizedString} */ (`Dismiss`), () => /** @type {LocalizedString} */ (`Cerrar aviso`), () => /** @type {LocalizedString} */ (`閉じる`)));
export { live_alert_dismiss as "live_alert_dismiss" };

/** @typedef {{ name: NonNullable<unknown> }} Live_Alert_FlagInputs */

/**
* | output |
* | --- |
* | "{name} was flagged" |
**/
const live_alert_flag = /** @type {__ParaglideMessage<Live_Alert_FlagInputs>} */ (/* @__PURE__ */ __paraglideMessage("live_alert_flag", i => /** @type {LocalizedString} */ (`${i?.name} 出現違規標記`), i => /** @type {LocalizedString} */ (`${i?.name} was flagged`), i => /** @type {LocalizedString} */ (`${i?.name} fue marcado`), i => /** @type {LocalizedString} */ (`${i?.name} に違反フラグ`)));
export { live_alert_flag as "live_alert_flag" };

/** @typedef {{}} Live_All_StatusesInputs */

/**
* | output |
* | --- |
* | "All statuses" |
**/
const live_all_statuses = /** @type {__ParaglideOptionalMessage<Live_All_StatusesInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_all_statuses", () => /** @type {LocalizedString} */ (`全部狀態`), () => /** @type {LocalizedString} */ (`All statuses`), () => /** @type {LocalizedString} */ (`Todos los estados`), () => /** @type {LocalizedString} */ (`すべての状態`)));
export { live_all_statuses as "live_all_statuses" };

/** @typedef {{}} Live_Back_ClassroomsInputs */

/**
* | output |
* | --- |
* | "Back to classrooms" |
**/
const live_back_classrooms = /** @type {__ParaglideOptionalMessage<Live_Back_ClassroomsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_back_classrooms", () => /** @type {LocalizedString} */ (`回到教室列表`), () => /** @type {LocalizedString} */ (`Back to classrooms`), () => /** @type {LocalizedString} */ (`Volver a las aulas`), () => /** @type {LocalizedString} */ (`教室一覧へ戻る`)));
export { live_back_classrooms as "live_back_classrooms" };

/** @typedef {{}} Live_Col_FlagsInputs */

/**
* | output |
* | --- |
* | "Flags" |
**/
const live_col_flags = /** @type {__ParaglideOptionalMessage<Live_Col_FlagsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_col_flags", () => /** @type {LocalizedString} */ (`標記`), () => /** @type {LocalizedString} */ (`Flags`), () => /** @type {LocalizedString} */ (`Marcas`), () => /** @type {LocalizedString} */ (`フラグ`)));
export { live_col_flags as "live_col_flags" };

/** @typedef {{}} Live_Col_LastInputs */

/**
* | output |
* | --- |
* | "Last message" |
**/
const live_col_last = /** @type {__ParaglideOptionalMessage<Live_Col_LastInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_col_last", () => /** @type {LocalizedString} */ (`最後一句`), () => /** @type {LocalizedString} */ (`Last message`), () => /** @type {LocalizedString} */ (`Último mensaje`), () => /** @type {LocalizedString} */ (`最後の発言`)));
export { live_col_last as "live_col_last" };

/** @typedef {{}} Live_Col_NameInputs */

/**
* | output |
* | --- |
* | "Student" |
**/
const live_col_name = /** @type {__ParaglideOptionalMessage<Live_Col_NameInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_col_name", () => /** @type {LocalizedString} */ (`學生`), () => /** @type {LocalizedString} */ (`Student`), () => /** @type {LocalizedString} */ (`Estudiante`), () => /** @type {LocalizedString} */ (`学生`)));
export { live_col_name as "live_col_name" };

/** @typedef {{}} Live_Col_RoundsInputs */

/**
* | output |
* | --- |
* | "Rounds" |
**/
const live_col_rounds = /** @type {__ParaglideOptionalMessage<Live_Col_RoundsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_col_rounds", () => /** @type {LocalizedString} */ (`輪數`), () => /** @type {LocalizedString} */ (`Rounds`), () => /** @type {LocalizedString} */ (`Rondas`), () => /** @type {LocalizedString} */ (`ラウンド数`)));
export { live_col_rounds as "live_col_rounds" };

/** @typedef {{}} Live_Col_StatusInputs */

/**
* | output |
* | --- |
* | "Status" |
**/
const live_col_status = /** @type {__ParaglideOptionalMessage<Live_Col_StatusInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_col_status", () => /** @type {LocalizedString} */ (`狀態`), () => /** @type {LocalizedString} */ (`Status`), () => /** @type {LocalizedString} */ (`Estado`), () => /** @type {LocalizedString} */ (`状態`)));
export { live_col_status as "live_col_status" };

/** @typedef {{}} Live_Col_ToneInputs */

/**
* | output |
* | --- |
* | "Tone" |
**/
const live_col_tone = /** @type {__ParaglideOptionalMessage<Live_Col_ToneInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_col_tone", () => /** @type {LocalizedString} */ (`語氣`), () => /** @type {LocalizedString} */ (`Tone`), () => /** @type {LocalizedString} */ (`Tono`), () => /** @type {LocalizedString} */ (`口調`)));
export { live_col_tone as "live_col_tone" };