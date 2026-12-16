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

/** @typedef {{ providers: NonNullable<unknown> }} Live_Health_Byok_ExhaustedInputs */

/**
* | output |
* | --- |
* | "Your AI key ({providers}) has used up its monthly quota; top it up or adjust your settings." |
**/
const live_health_byok_exhausted = /** @type {__ParaglideMessage<Live_Health_Byok_ExhaustedInputs>} */ (/* @__PURE__ */ __paraglideMessage("live_health_byok_exhausted", i => /** @type {LocalizedString} */ (`你設定的 AI 金鑰（${i?.providers}）本月額度已用盡，請補充額度或調整設定。`), i => /** @type {LocalizedString} */ (`Your AI key (${i?.providers}) has used up its monthly quota; top it up or adjust your settings.`), i => /** @type {LocalizedString} */ (`Tu clave de IA (${i?.providers}) agotó su cuota mensual; recárgala o ajusta tu configuración.`), i => /** @type {LocalizedString} */ (`設定した AI キー（${i?.providers}）の今月のクォータを使い切りました。クォータを追加するか設定を見直してください。`)));
export { live_health_byok_exhausted as "live_health_byok_exhausted" };

/** @typedef {{ providers: NonNullable<unknown> }} Live_Health_Byok_WarningInputs */

/**
* | output |
* | --- |
* | "Your AI key ({providers}) is close to its monthly quota; top it up or adjust your settings." |
**/
const live_health_byok_warning = /** @type {__ParaglideMessage<Live_Health_Byok_WarningInputs>} */ (/* @__PURE__ */ __paraglideMessage("live_health_byok_warning", i => /** @type {LocalizedString} */ (`你設定的 AI 金鑰（${i?.providers}）本月額度即將耗盡，請補充額度或調整設定。`), i => /** @type {LocalizedString} */ (`Your AI key (${i?.providers}) is close to its monthly quota; top it up or adjust your settings.`), i => /** @type {LocalizedString} */ (`Tu clave de IA (${i?.providers}) está cerca de su cuota mensual; recárgala o ajusta tu configuración.`), i => /** @type {LocalizedString} */ (`設定した AI キー（${i?.providers}）の今月のクォータがまもなく尽きます。クォータを追加するか設定を見直してください。`)));
export { live_health_byok_warning as "live_health_byok_warning" };

/** @typedef {{ providers: NonNullable<unknown> }} Live_Health_PlatformInputs */

/**
* | output |
* | --- |
* | "The platform AI service is responding unreliably ({providers}); student replies may be delayed or fail." |
**/
const live_health_platform = /** @type {__ParaglideMessage<Live_Health_PlatformInputs>} */ (/* @__PURE__ */ __paraglideMessage("live_health_platform", i => /** @type {LocalizedString} */ (`平台 AI 服務目前回應不穩定（${i?.providers}），學生的蘇格拉底回覆可能延遲或失敗。`), i => /** @type {LocalizedString} */ (`The platform AI service is responding unreliably (${i?.providers}); student replies may be delayed or fail.`), i => /** @type {LocalizedString} */ (`El servicio de IA de la plataforma está respondiendo de forma inestable (${i?.providers}); las respuestas de los estudiantes pueden retrasarse o fallar.`), i => /** @type {LocalizedString} */ (`プラットフォームの AI サービスが不安定な応答になっています（${i?.providers}）。学生のソクラテスからの返答が遅れたり失敗したりする可能性があります。`)));
export { live_health_platform as "live_health_platform" };

/** @typedef {{ time: NonNullable<unknown> }} Live_Health_RetryInputs */

/**
* | output |
* | --- |
* | "Expected to recover after {time}" |
**/
const live_health_retry = /** @type {__ParaglideMessage<Live_Health_RetryInputs>} */ (/* @__PURE__ */ __paraglideMessage("live_health_retry", i => /** @type {LocalizedString} */ (`預計 ${i?.time} 起恢復`), i => /** @type {LocalizedString} */ (`Expected to recover after ${i?.time}`), i => /** @type {LocalizedString} */ (`Se espera recuperación después de ${i?.time}`), i => /** @type {LocalizedString} */ (`${i?.time} からの回復見込み`)));
export { live_health_retry as "live_health_retry" };

/** @typedef {{ providers: NonNullable<unknown> }} Live_Health_Teacher_KeyInputs */

/**
* | output |
* | --- |
* | "Your AI key ({providers}) is temporarily unavailable; conversations may fall back to another key or the platform pool." |
**/
const live_health_teacher_key = /** @type {__ParaglideMessage<Live_Health_Teacher_KeyInputs>} */ (/* @__PURE__ */ __paraglideMessage("live_health_teacher_key", i => /** @type {LocalizedString} */ (`你設定的 AI 金鑰（${i?.providers}）暫時無法使用，對話可能改由其他金鑰或平台備援接手。`), i => /** @type {LocalizedString} */ (`Your AI key (${i?.providers}) is temporarily unavailable; conversations may fall back to another key or the platform pool.`), i => /** @type {LocalizedString} */ (`Tu clave de IA (${i?.providers}) no está disponible temporalmente; las conversaciones pueden usar otra clave o la reserva de la plataforma.`), i => /** @type {LocalizedString} */ (`設定した AI キー（${i?.providers}）が一時的に利用できません。会話は他のキーまたはプラットフォームの予備に切り替わることがあります。`)));
export { live_health_teacher_key as "live_health_teacher_key" };

/** @typedef {{}} Live_Hive_HintInputs */

/**
* | output |
* | --- |
* | "Each dot is one student; when a status changes its dot drifts to the new cell, and the centre holds the class total." |
**/
const live_hive_hint = /** @type {__ParaglideOptionalMessage<Live_Hive_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_hive_hint", () => /** @type {LocalizedString} */ (`每個光點是一位學生；狀態改變時，光點會飛往新蜂格，中心是全班人數。`), () => /** @type {LocalizedString} */ (`Each dot is one student; when a status changes its dot drifts to the new cell, and the centre holds the class total.`), () => /** @type {LocalizedString} */ (`Cada punto es un estudiante; cuando cambia su estado el punto vuela a la nueva celda y el centro muestra el total de la clase.`), () => /** @type {LocalizedString} */ (`各ドットは一人の学生です。状態が変わるとドットが新しい巣穴へ移動し、中心にはクラスの人数が表示されます。`)));
export { live_hive_hint as "live_hive_hint" };

/** @typedef {{}} Live_Hive_TitleInputs */

/**
* | output |
* | --- |
* | "Class hive" |
**/
const live_hive_title = /** @type {__ParaglideOptionalMessage<Live_Hive_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_hive_title", () => /** @type {LocalizedString} */ (`全班狀態蜂巢`), () => /** @type {LocalizedString} */ (`Class hive`), () => /** @type {LocalizedString} */ (`Colmena de la clase`), () => /** @type {LocalizedString} */ (`クラスの蜂の巣`)));
export { live_hive_title as "live_hive_title" };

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