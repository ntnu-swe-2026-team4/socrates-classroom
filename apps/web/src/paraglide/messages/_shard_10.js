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

/** @typedef {{}} Join_StartInputs */

/**
* | output |
* | --- |
* | "Start the dialogue" |
**/
const join_start = /** @type {__ParaglideOptionalMessage<Join_StartInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_start", () => /** @type {LocalizedString} */ (`開始對話`), () => /** @type {LocalizedString} */ (`Start the dialogue`), () => /** @type {LocalizedString} */ (`Comenzar el diálogo`), () => /** @type {LocalizedString} */ (`対話を開始`)));
export { join_start as "join_start" };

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

/** @typedef {{}} Join_With_AccountInputs */

/**
* | output |
* | --- |
* | "Joining with your account" |
**/
const join_with_account = /** @type {__ParaglideOptionalMessage<Join_With_AccountInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_with_account", () => /** @type {LocalizedString} */ (`使用你的帳號加入`), () => /** @type {LocalizedString} */ (`Joining with your account`), () => /** @type {LocalizedString} */ (`Te unirás con tu cuenta`), () => /** @type {LocalizedString} */ (`自分のアカウントで参加します`)));
export { join_with_account as "join_with_account" };

/** @typedef {{}} Landing_StartInputs */

/**
* | output |
* | --- |
* | "Sign in to start" |
**/
const landing_start = /** @type {__ParaglideOptionalMessage<Landing_StartInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("landing_start", () => /** @type {LocalizedString} */ (`登入開始`), () => /** @type {LocalizedString} */ (`Sign in to start`), () => /** @type {LocalizedString} */ (`Inicia sesión para empezar`), () => /** @type {LocalizedString} */ (`サインインして開始`)));
export { landing_start as "landing_start" };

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

/** @typedef {{}} Live_EmptyInputs */

/**
* | output |
* | --- |
* | "No students have joined this topic yet." |
**/
const live_empty = /** @type {__ParaglideOptionalMessage<Live_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_empty", () => /** @type {LocalizedString} */ (`還沒有學生加入這個主題。`), () => /** @type {LocalizedString} */ (`No students have joined this topic yet.`), () => /** @type {LocalizedString} */ (`Aún no se ha unido ningún estudiante.`), () => /** @type {LocalizedString} */ (`この題材に参加した学生はまだいません。`)));
export { live_empty as "live_empty" };

/** @typedef {{}} Live_EndedInputs */

/**
* | output |
* | --- |
* | "Activity ended" |
**/
const live_ended = /** @type {__ParaglideOptionalMessage<Live_EndedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_ended", () => /** @type {LocalizedString} */ (`活動已結束`), () => /** @type {LocalizedString} */ (`Activity ended`), () => /** @type {LocalizedString} */ (`Actividad finalizada`), () => /** @type {LocalizedString} */ (`アクティビティ終了`)));
export { live_ended as "live_ended" };

/** @typedef {{}} Live_Filter_FlaggedInputs */

/**
* | output |
* | --- |
* | "Flagged only" |
**/
const live_filter_flagged = /** @type {__ParaglideOptionalMessage<Live_Filter_FlaggedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_filter_flagged", () => /** @type {LocalizedString} */ (`只看有標記`), () => /** @type {LocalizedString} */ (`Flagged only`), () => /** @type {LocalizedString} */ (`Solo con alertas`), () => /** @type {LocalizedString} */ (`フラグ付きのみ`)));
export { live_filter_flagged as "live_filter_flagged" };

/** @typedef {{}} Live_FinishInputs */

/**
* | output |
* | --- |
* | "Finish & view report" |
**/
const live_finish = /** @type {__ParaglideOptionalMessage<Live_FinishInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_finish", () => /** @type {LocalizedString} */ (`結束並查看報告`), () => /** @type {LocalizedString} */ (`Finish & view report`), () => /** @type {LocalizedString} */ (`Terminar y ver informe`), () => /** @type {LocalizedString} */ (`終了してレポートを見る`)));
export { live_finish as "live_finish" };

/** @typedef {{}} Live_Finish_BodyInputs */

/**
* | output |
* | --- |
* | "Students will no longer be able to send messages. The report will begin generating." |
**/
const live_finish_body = /** @type {__ParaglideOptionalMessage<Live_Finish_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_finish_body", () => /** @type {LocalizedString} */ (`學生將無法再發言，系統會開始產生報告。`), () => /** @type {LocalizedString} */ (`Students will no longer be able to send messages. The report will begin generating.`), () => /** @type {LocalizedString} */ (`Los estudiantes ya no podrán enviar mensajes. Se empezará a generar el informe.`), () => /** @type {LocalizedString} */ (`学生はメッセージを送れなくなります。レポートの生成が始まります。`)));
export { live_finish_body as "live_finish_body" };

/** @typedef {{}} Live_Finish_TitleInputs */

/**
* | output |
* | --- |
* | "End this activity?" |
**/
const live_finish_title = /** @type {__ParaglideOptionalMessage<Live_Finish_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_finish_title", () => /** @type {LocalizedString} */ (`結束這場活動？`), () => /** @type {LocalizedString} */ (`End this activity?`), () => /** @type {LocalizedString} */ (`¿Finalizar esta actividad?`), () => /** @type {LocalizedString} */ (`このアクティビティを終了しますか？`)));
export { live_finish_title as "live_finish_title" };

/** @typedef {{}} Live_Flag_CodingInputs */

/**
* | output |
* | --- |
* | "Coding homework" |
**/
const live_flag_coding = /** @type {__ParaglideOptionalMessage<Live_Flag_CodingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_flag_coding", () => /** @type {LocalizedString} */ (`程式作業`), () => /** @type {LocalizedString} */ (`Coding homework`), () => /** @type {LocalizedString} */ (`Tarea de programación`), () => /** @type {LocalizedString} */ (`コーディング課題`)));
export { live_flag_coding as "live_flag_coding" };

/** @typedef {{ n: NonNullable<unknown> }} Live_Flag_CountInputs */

/**
* | output |
* | --- |
* | "{n} flagged" |
**/
const live_flag_count = /** @type {__ParaglideMessage<Live_Flag_CountInputs>} */ (/* @__PURE__ */ __paraglideMessage("live_flag_count", i => /** @type {LocalizedString} */ (`${i?.n} 則違規`), i => /** @type {LocalizedString} */ (`${i?.n} flagged`), i => /** @type {LocalizedString} */ (`${i?.n} marcas`), i => /** @type {LocalizedString} */ (`${i?.n} 件のフラグ`)));
export { live_flag_count as "live_flag_count" };

/** @typedef {{}} Live_Flag_InjectionInputs */

/**
* | output |
* | --- |
* | "Prompt injection" |
**/
const live_flag_injection = /** @type {__ParaglideOptionalMessage<Live_Flag_InjectionInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_flag_injection", () => /** @type {LocalizedString} */ (`指令干擾`), () => /** @type {LocalizedString} */ (`Prompt injection`), () => /** @type {LocalizedString} */ (`Inyección de instrucciones`), () => /** @type {LocalizedString} */ (`指示の妨害`)));
export { live_flag_injection as "live_flag_injection" };

/** @typedef {{}} Live_Flag_MathInputs */

/**
* | output |
* | --- |
* | "Math homework" |
**/
const live_flag_math = /** @type {__ParaglideOptionalMessage<Live_Flag_MathInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_flag_math", () => /** @type {LocalizedString} */ (`數學作業`), () => /** @type {LocalizedString} */ (`Math homework`), () => /** @type {LocalizedString} */ (`Tarea de matemáticas`), () => /** @type {LocalizedString} */ (`数学の課題`)));
export { live_flag_math as "live_flag_math" };

/** @typedef {{}} Live_Flag_OtherInputs */

/**
* | output |
* | --- |
* | "Other off-topic" |
**/
const live_flag_other = /** @type {__ParaglideOptionalMessage<Live_Flag_OtherInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_flag_other", () => /** @type {LocalizedString} */ (`其他偏題`), () => /** @type {LocalizedString} */ (`Other off-topic`), () => /** @type {LocalizedString} */ (`Otro tema ajeno`), () => /** @type {LocalizedString} */ (`その他の脱線`)));
export { live_flag_other as "live_flag_other" };

/** @typedef {{ time: NonNullable<unknown> }} Live_Last_AtInputs */

/**
* | output |
* | --- |
* | "Spoke at {time}" |
**/
const live_last_at = /** @type {__ParaglideMessage<Live_Last_AtInputs>} */ (/* @__PURE__ */ __paraglideMessage("live_last_at", i => /** @type {LocalizedString} */ (`${i?.time} 發言`), i => /** @type {LocalizedString} */ (`Spoke at ${i?.time}`), i => /** @type {LocalizedString} */ (`Habló a las ${i?.time}`), i => /** @type {LocalizedString} */ (`${i?.time} に発言`)));
export { live_last_at as "live_last_at" };

/** @typedef {{}} Live_Last_Just_NowInputs */

/**
* | output |
* | --- |
* | "Spoke just now" |
**/
const live_last_just_now = /** @type {__ParaglideOptionalMessage<Live_Last_Just_NowInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_last_just_now", () => /** @type {LocalizedString} */ (`剛剛發言`), () => /** @type {LocalizedString} */ (`Spoke just now`), () => /** @type {LocalizedString} */ (`Habló hace un momento`), () => /** @type {LocalizedString} */ (`たった今発言`)));
export { live_last_just_now as "live_last_just_now" };

/** @typedef {{ n: NonNullable<unknown> }} Live_Last_MinutesInputs */

/**
* | output |
* | --- |
* | "Spoke {n} min ago" |
**/
const live_last_minutes = /** @type {__ParaglideMessage<Live_Last_MinutesInputs>} */ (/* @__PURE__ */ __paraglideMessage("live_last_minutes", i => /** @type {LocalizedString} */ (`${i?.n} 分鐘前發言`), i => /** @type {LocalizedString} */ (`Spoke ${i?.n} min ago`), i => /** @type {LocalizedString} */ (`Habló hace ${i?.n} min`), i => /** @type {LocalizedString} */ (`${i?.n} 分前に発言`)));
export { live_last_minutes as "live_last_minutes" };

/** @typedef {{}} Live_Last_NeverInputs */

/**
* | output |
* | --- |
* | "No messages yet" |
**/
const live_last_never = /** @type {__ParaglideOptionalMessage<Live_Last_NeverInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_last_never", () => /** @type {LocalizedString} */ (`尚未發言`), () => /** @type {LocalizedString} */ (`No messages yet`), () => /** @type {LocalizedString} */ (`Aún sin mensajes`), () => /** @type {LocalizedString} */ (`発言はまだありません`)));
export { live_last_never as "live_last_never" };

/** @typedef {{ minutes: NonNullable<unknown> }} Live_Legend_ActiveInputs */

/**
* | output |
* | --- |
* | "Sent a message in the last {minutes} minutes." |
**/
const live_legend_active = /** @type {__ParaglideMessage<Live_Legend_ActiveInputs>} */ (/* @__PURE__ */ __paraglideMessage("live_legend_active", i => /** @type {LocalizedString} */ (`最近 ${i?.minutes} 分鐘內有發言。`), i => /** @type {LocalizedString} */ (`Sent a message in the last ${i?.minutes} minutes.`), i => /** @type {LocalizedString} */ (`Envió un mensaje en los últimos ${i?.minutes} minutos.`), i => /** @type {LocalizedString} */ (`直近 ${i?.minutes} 分以内に発言しました。`)));
export { live_legend_active as "live_legend_active" };

/** @typedef {{}} Live_Legend_ConcludedInputs */

/**
* | output |
* | --- |
* | "The student ended this discussion." |
**/
const live_legend_concluded = /** @type {__ParaglideOptionalMessage<Live_Legend_ConcludedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_legend_concluded", () => /** @type {LocalizedString} */ (`學生已結束這場討論。`), () => /** @type {LocalizedString} */ (`The student ended this discussion.`), () => /** @type {LocalizedString} */ (`El estudiante terminó esta discusión.`), () => /** @type {LocalizedString} */ (`学生がこの議論を終了しました。`)));
export { live_legend_concluded as "live_legend_concluded" };

/** @typedef {{ minutes: NonNullable<unknown> }} Live_Legend_IdleInputs */

/**
* | output |
* | --- |
* | "Has spoken, but not in the last {minutes} minutes." |
**/
const live_legend_idle = /** @type {__ParaglideMessage<Live_Legend_IdleInputs>} */ (/* @__PURE__ */ __paraglideMessage("live_legend_idle", i => /** @type {LocalizedString} */ (`發過言，但已超過 ${i?.minutes} 分鐘沒有再發言。`), i => /** @type {LocalizedString} */ (`Has spoken, but not in the last ${i?.minutes} minutes.`), i => /** @type {LocalizedString} */ (`Ya habló, pero no en los últimos ${i?.minutes} minutos.`), i => /** @type {LocalizedString} */ (`発言はありましたが、直近 ${i?.minutes} 分以内にはありません。`)));
export { live_legend_idle as "live_legend_idle" };

/** @typedef {{}} Live_Legend_ProposedInputs */

/**
* | output |
* | --- |
* | "The dialogue proposed to end and is waiting for the student to confirm." |
**/
const live_legend_proposed = /** @type {__ParaglideOptionalMessage<Live_Legend_ProposedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_legend_proposed", () => /** @type {LocalizedString} */ (`對話已提議結束，等學生確認。`), () => /** @type {LocalizedString} */ (`The dialogue proposed to end and is waiting for the student to confirm.`), () => /** @type {LocalizedString} */ (`El diálogo propuso terminar y espera la confirmación del estudiante.`), () => /** @type {LocalizedString} */ (`対話側が終了を提案しており、学生の確認待ちです。`)));
export { live_legend_proposed as "live_legend_proposed" };

/** @typedef {{}} Live_Legend_SilentInputs */

/**
* | output |
* | --- |
* | "Joined but has not sent a message yet." |
**/
const live_legend_silent = /** @type {__ParaglideOptionalMessage<Live_Legend_SilentInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_legend_silent", () => /** @type {LocalizedString} */ (`已加入，但還沒送出任何發言。`), () => /** @type {LocalizedString} */ (`Joined but has not sent a message yet.`), () => /** @type {LocalizedString} */ (`Se unió, pero aún no ha enviado ningún mensaje.`), () => /** @type {LocalizedString} */ (`参加済みですが、まだ発言していません。`)));
export { live_legend_silent as "live_legend_silent" };

/** @typedef {{}} Live_Legend_ToggleInputs */

/**
* | output |
* | --- |
* | "How is status decided?" |
**/
const live_legend_toggle = /** @type {__ParaglideOptionalMessage<Live_Legend_ToggleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_legend_toggle", () => /** @type {LocalizedString} */ (`狀態怎麼判斷？`), () => /** @type {LocalizedString} */ (`How is status decided?`), () => /** @type {LocalizedString} */ (`¿Cómo se decide el estado?`), () => /** @type {LocalizedString} */ (`状態はどう判定されますか？`)));
export { live_legend_toggle as "live_legend_toggle" };

/** @typedef {{}} Live_Legend_UnknownInputs */

/**
* | output |
* | --- |
* | "This student's data is still being prepared and will update shortly." |
**/
const live_legend_unknown = /** @type {__ParaglideOptionalMessage<Live_Legend_UnknownInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_legend_unknown", () => /** @type {LocalizedString} */ (`這位學生的資料還在整理，稍後會更新。`), () => /** @type {LocalizedString} */ (`This student's data is still being prepared and will update shortly.`), () => /** @type {LocalizedString} */ (`Los datos de este estudiante aún se están preparando y se actualizarán pronto.`), () => /** @type {LocalizedString} */ (`この学生のデータは準備中です。まもなく更新されます。`)));
export { live_legend_unknown as "live_legend_unknown" };

/** @typedef {{}} Live_Live_BadgeInputs */

/**
* | output |
* | --- |
* | "Live activity" |
**/
const live_live_badge = /** @type {__ParaglideOptionalMessage<Live_Live_BadgeInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_live_badge", () => /** @type {LocalizedString} */ (`正式活動`), () => /** @type {LocalizedString} */ (`Live activity`), () => /** @type {LocalizedString} */ (`Actividad en vivo`), () => /** @type {LocalizedString} */ (`本番アクティビティ`)));
export { live_live_badge as "live_live_badge" };

/** @typedef {{}} Live_Load_FailedInputs */

/**
* | output |
* | --- |
* | "The student roster is unavailable right now." |
**/
const live_load_failed = /** @type {__ParaglideOptionalMessage<Live_Load_FailedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_load_failed", () => /** @type {LocalizedString} */ (`目前無法載入學生名單。`), () => /** @type {LocalizedString} */ (`The student roster is unavailable right now.`), () => /** @type {LocalizedString} */ (`La lista de estudiantes no está disponible en este momento.`), () => /** @type {LocalizedString} */ (`現在、学生名簿を取得できません。`)));
export { live_load_failed as "live_load_failed" };

/** @typedef {{}} Live_LoadingInputs */

/**
* | output |
* | --- |
* | "Loading the student roster…" |
**/
const live_loading = /** @type {__ParaglideOptionalMessage<Live_LoadingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_loading", () => /** @type {LocalizedString} */ (`正在載入學生名單…`), () => /** @type {LocalizedString} */ (`Loading the student roster…`), () => /** @type {LocalizedString} */ (`Cargando la lista de estudiantes…`), () => /** @type {LocalizedString} */ (`学生名簿を読み込み中…`)));
export { live_loading as "live_loading" };

/** @typedef {{ n: NonNullable<unknown> }} Live_New_FlagsInputs */

/**
* | output |
* | --- |
* | "New flags: {n}" |
**/
const live_new_flags = /** @type {__ParaglideMessage<Live_New_FlagsInputs>} */ (/* @__PURE__ */ __paraglideMessage("live_new_flags", i => /** @type {LocalizedString} */ (`新標記：${i?.n}`), i => /** @type {LocalizedString} */ (`New flags: ${i?.n}`), i => /** @type {LocalizedString} */ (`Alertas nuevas: ${i?.n}`), i => /** @type {LocalizedString} */ (`新しいフラグ：${i?.n}`)));
export { live_new_flags as "live_new_flags" };

/** @typedef {{}} Live_NextInputs */

/**
* | output |
* | --- |
* | "Next page" |
**/
const live_next = /** @type {__ParaglideOptionalMessage<Live_NextInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_next", () => /** @type {LocalizedString} */ (`下一頁`), () => /** @type {LocalizedString} */ (`Next page`), () => /** @type {LocalizedString} */ (`Página siguiente`), () => /** @type {LocalizedString} */ (`次のページ`)));
export { live_next as "live_next" };

/** @typedef {{}} Live_No_MatchesInputs */

/**
* | output |
* | --- |
* | "No students match these filters." |
**/
const live_no_matches = /** @type {__ParaglideOptionalMessage<Live_No_MatchesInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_no_matches", () => /** @type {LocalizedString} */ (`沒有符合條件的學生。`), () => /** @type {LocalizedString} */ (`No students match these filters.`), () => /** @type {LocalizedString} */ (`Ningún estudiante coincide con estos filtros.`), () => /** @type {LocalizedString} */ (`条件に一致する学生はいません。`)));
export { live_no_matches as "live_no_matches" };

/** @typedef {{}} Live_NoteInputs */

/**
* | output |
* | --- |
* | "Updates every 5 seconds; students who need attention come first. The full engagement and violation summary is in the report after the activity ends." |
**/
const live_note = /** @type {__ParaglideOptionalMessage<Live_NoteInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_note", () => /** @type {LocalizedString} */ (`每 5 秒更新一次；最需要注意的學生排在最上面。完整的投入度與違規整理在活動結束後的報告裡。`), () => /** @type {LocalizedString} */ (`Updates every 5 seconds; students who need attention come first. The full engagement and violation summary is in the report after the activity ends.`), () => /** @type {LocalizedString} */ (`Se actualiza cada 5 segundos; primero quienes requieren atención. El resumen completo está en el informe al terminar la actividad.`), () => /** @type {LocalizedString} */ (`5秒ごとに更新され、注目すべき学生が先頭に表示されます。関与度と違反の完全なまとめは、アクティビティ終了後のレポートにあります。`)));
export { live_note as "live_note" };

/** @typedef {{ time: NonNullable<unknown> }} Live_OfflineInputs */

/**
* | output |
* | --- |
* | "You’re offline. The roster will update when you reconnect. Showing the roster from {time}." |
**/
const live_offline = /** @type {__ParaglideMessage<Live_OfflineInputs>} */ (/* @__PURE__ */ __paraglideMessage("live_offline", i => /** @type {LocalizedString} */ (`目前離線，恢復連線後會自動更新。顯示 ${i?.time} 的名單。`), i => /** @type {LocalizedString} */ (`You’re offline. The roster will update when you reconnect. Showing the roster from ${i?.time}.`), i => /** @type {LocalizedString} */ (`Sin conexión. La lista se actualizará al reconectar. Se muestra la lista de las ${i?.time}.`), i => /** @type {LocalizedString} */ (`オフラインです。再接続時に更新されます。${i?.time} 時点の名簿を表示しています。`)));
export { live_offline as "live_offline" };

/** @typedef {{ page: NonNullable<unknown>, total: NonNullable<unknown> }} Live_PageInputs */

/**
* | output |
* | --- |
* | "Page {page} of {total}" |
**/
const live_page = /** @type {__ParaglideMessage<Live_PageInputs>} */ (/* @__PURE__ */ __paraglideMessage("live_page", i => /** @type {LocalizedString} */ (`第 ${i?.page} 頁，共 ${i?.total} 頁`), i => /** @type {LocalizedString} */ (`Page ${i?.page} of ${i?.total}`), i => /** @type {LocalizedString} */ (`Página ${i?.page} de ${i?.total}`), i => /** @type {LocalizedString} */ (`${i?.total} ページ中 ${i?.page} ページ`)));
export { live_page as "live_page" };