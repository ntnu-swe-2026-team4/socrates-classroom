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

/** @typedef {{}} Report_Engagement_HintInputs */

/**
* | output |
* | --- |
* | "Judged from this conversation only. 0 means it did not show here; it is not a verdict on the student's attitude." |
**/
const report_engagement_hint = /** @type {__ParaglideOptionalMessage<Report_Engagement_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_engagement_hint", () => /** @type {LocalizedString} */ (`依這場對話判斷，0 表示這場對話看不出來，不是對學生態度的評價。`), () => /** @type {LocalizedString} */ (`Judged from this conversation only. 0 means it did not show here; it is not a verdict on the student's attitude.`), () => /** @type {LocalizedString} */ (`Se juzga solo con esta conversación. 0 significa que aquí no se vio; no es un juicio sobre la actitud del estudiante.`), () => /** @type {LocalizedString} */ (`この対話だけから判断しています。0 はここでは確認できなかったという意味であり、学生の姿勢への評価ではありません。`)));
export { report_engagement_hint as "report_engagement_hint" };

/** @typedef {{ level: NonNullable<unknown> }} Report_Engagement_LevelInputs */

/**
* | output |
* | --- |
* | "{level}/3" |
**/
const report_engagement_level = /** @type {__ParaglideMessage<Report_Engagement_LevelInputs>} */ (/* @__PURE__ */ __paraglideMessage("report_engagement_level", i => /** @type {LocalizedString} */ (`${i?.level}／3`), i => /** @type {LocalizedString} */ (`${i?.level}/3`), i => /** @type {LocalizedString} */ (`${i?.level}/3`), i => /** @type {LocalizedString} */ (`${i?.level}／3`)));
export { report_engagement_level as "report_engagement_level" };

/** @typedef {{}} Report_Engagement_PseudonymInputs */

/**
* | output |
* | --- |
* | "Pseudonym" |
**/
const report_engagement_pseudonym = /** @type {__ParaglideOptionalMessage<Report_Engagement_PseudonymInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_engagement_pseudonym", () => /** @type {LocalizedString} */ (`假名`), () => /** @type {LocalizedString} */ (`Pseudonym`), () => /** @type {LocalizedString} */ (`Seudónimo`), () => /** @type {LocalizedString} */ (`仮名`)));
export { report_engagement_pseudonym as "report_engagement_pseudonym" };

/** @typedef {{}} Report_Engagement_ShareInputs */

/**
* | output |
* | --- |
* | "Also show engagement in" |
**/
const report_engagement_share = /** @type {__ParaglideOptionalMessage<Report_Engagement_ShareInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_engagement_share", () => /** @type {LocalizedString} */ (`認真度也顯示在`), () => /** @type {LocalizedString} */ (`Also show engagement in`), () => /** @type {LocalizedString} */ (`Mostrar el compromiso también en`), () => /** @type {LocalizedString} */ (`関与度をこちらにも表示`)));
export { report_engagement_share as "report_engagement_share" };

/** @typedef {{}} Report_Engagement_Share_ClassInputs */

/**
* | output |
* | --- |
* | "The group report" |
**/
const report_engagement_share_class = /** @type {__ParaglideOptionalMessage<Report_Engagement_Share_ClassInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_engagement_share_class", () => /** @type {LocalizedString} */ (`群體報告`), () => /** @type {LocalizedString} */ (`The group report`), () => /** @type {LocalizedString} */ (`El informe del grupo`), () => /** @type {LocalizedString} */ (`全体レポート`)));
export { report_engagement_share_class as "report_engagement_share_class" };

/** @typedef {{}} Report_Engagement_Share_FailedInputs */

/**
* | output |
* | --- |
* | "Couldn't save. Try again." |
**/
const report_engagement_share_failed = /** @type {__ParaglideOptionalMessage<Report_Engagement_Share_FailedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_engagement_share_failed", () => /** @type {LocalizedString} */ (`儲存失敗，請重試。`), () => /** @type {LocalizedString} */ (`Couldn't save. Try again.`), () => /** @type {LocalizedString} */ (`No se pudo guardar. Inténtalo de nuevo.`), () => /** @type {LocalizedString} */ (`保存できませんでした。もう一度お試しください。`)));
export { report_engagement_share_failed as "report_engagement_share_failed" };

/** @typedef {{}} Report_Engagement_Share_StudentInputs */

/**
* | output |
* | --- |
* | "Each student's own report" |
**/
const report_engagement_share_student = /** @type {__ParaglideOptionalMessage<Report_Engagement_Share_StudentInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_engagement_share_student", () => /** @type {LocalizedString} */ (`學生本人的報告`), () => /** @type {LocalizedString} */ (`Each student's own report`), () => /** @type {LocalizedString} */ (`El informe de cada estudiante`), () => /** @type {LocalizedString} */ (`学生本人のレポート`)));
export { report_engagement_share_student as "report_engagement_share_student" };

/** @typedef {{}} Report_Engagement_SubstanceInputs */

/**
* | output |
* | --- |
* | "Substance" |
**/
const report_engagement_substance = /** @type {__ParaglideOptionalMessage<Report_Engagement_SubstanceInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_engagement_substance", () => /** @type {LocalizedString} */ (`實質發言`), () => /** @type {LocalizedString} */ (`Substance`), () => /** @type {LocalizedString} */ (`Aporte propio`), () => /** @type {LocalizedString} */ (`中身のある発言`)));
export { report_engagement_substance as "report_engagement_substance" };

/** @typedef {{}} Report_Engagement_UnseenInputs */

/**
* | output |
* | --- |
* | "Not seen in this conversation" |
**/
const report_engagement_unseen = /** @type {__ParaglideOptionalMessage<Report_Engagement_UnseenInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_engagement_unseen", () => /** @type {LocalizedString} */ (`這場對話沒有出現`), () => /** @type {LocalizedString} */ (`Not seen in this conversation`), () => /** @type {LocalizedString} */ (`No apareció en esta conversación`), () => /** @type {LocalizedString} */ (`この対話では見られませんでした`)));
export { report_engagement_unseen as "report_engagement_unseen" };

/** @typedef {{}} Report_Engagement_UptakeInputs */

/**
* | output |
* | --- |
* | "Uptake" |
**/
const report_engagement_uptake = /** @type {__ParaglideOptionalMessage<Report_Engagement_UptakeInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_engagement_uptake", () => /** @type {LocalizedString} */ (`回應追問`), () => /** @type {LocalizedString} */ (`Uptake`), () => /** @type {LocalizedString} */ (`Respuesta a las preguntas`), () => /** @type {LocalizedString} */ (`問いかけへの応答`)));
export { report_engagement_uptake as "report_engagement_uptake" };

/** @typedef {{}} Report_Failed_OtherInputs */

/**
* | output |
* | --- |
* | "Report generation failed — the model's response could not be parsed, or something else went wrong." |
**/
const report_failed_other = /** @type {__ParaglideOptionalMessage<Report_Failed_OtherInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_failed_other", () => /** @type {LocalizedString} */ (`報告生成失敗，可能是模型回應無法解析或其他錯誤。`), () => /** @type {LocalizedString} */ (`Report generation failed — the model's response could not be parsed, or something else went wrong.`), () => /** @type {LocalizedString} */ (`La generación del informe falló — no se pudo interpretar la respuesta del modelo u ocurrió otro error.`), () => /** @type {LocalizedString} */ (`レポート生成に失敗しました。モデルの応答を解析できなかったか、その他のエラーが発生しました。`)));
export { report_failed_other as "report_failed_other" };

/** @typedef {{}} Report_Failed_StudentInputs */

/**
* | output |
* | --- |
* | "Report generation failed — ask your teacher to run it again." |
**/
const report_failed_student = /** @type {__ParaglideOptionalMessage<Report_Failed_StudentInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_failed_student", () => /** @type {LocalizedString} */ (`報告生成失敗，請通知老師重新生成。`), () => /** @type {LocalizedString} */ (`Report generation failed — ask your teacher to run it again.`), () => /** @type {LocalizedString} */ (`La generación del informe falló — pide a tu profesor que lo ejecute de nuevo.`), () => /** @type {LocalizedString} */ (`レポートの生成に失敗しました——教師に再実行を依頼してください。`)));
export { report_failed_student as "report_failed_student" };

/** @typedef {{}} Report_Failed_TimeoutInputs */

/**
* | output |
* | --- |
* | "Report generation timed out — the model did not respond in time." |
**/
const report_failed_timeout = /** @type {__ParaglideOptionalMessage<Report_Failed_TimeoutInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_failed_timeout", () => /** @type {LocalizedString} */ (`報告生成逾時，模型未能在時間內完成回應。`), () => /** @type {LocalizedString} */ (`Report generation timed out — the model did not respond in time.`), () => /** @type {LocalizedString} */ (`La generación del informe agotó el tiempo de espera — el modelo no respondió a tiempo.`), () => /** @type {LocalizedString} */ (`レポート生成がタイムアウトしました。モデルが時間内に応答しませんでした。`)));
export { report_failed_timeout as "report_failed_timeout" };

/** @typedef {{}} Report_GeneratingInputs */

/**
* | output |
* | --- |
* | "Generating the report — check back in a moment…" |
**/
const report_generating = /** @type {__ParaglideOptionalMessage<Report_GeneratingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_generating", () => /** @type {LocalizedString} */ (`報告生成中，稍候片刻……`), () => /** @type {LocalizedString} */ (`Generating the report — check back in a moment…`), () => /** @type {LocalizedString} */ (`Generando el informe — vuelve en un momento…`), () => /** @type {LocalizedString} */ (`レポートを生成中です。少々お待ちください……`)));
export { report_generating as "report_generating" };

/** @typedef {{}} Report_GroupInputs */

/**
* | output |
* | --- |
* | "Group" |
**/
const report_group = /** @type {__ParaglideOptionalMessage<Report_GroupInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_group", () => /** @type {LocalizedString} */ (`群體`), () => /** @type {LocalizedString} */ (`Group`), () => /** @type {LocalizedString} */ (`Grupo`), () => /** @type {LocalizedString} */ (`全体`)));
export { report_group as "report_group" };

/** @typedef {{}} Report_IndividualInputs */

/**
* | output |
* | --- |
* | "Individual" |
**/
const report_individual = /** @type {__ParaglideOptionalMessage<Report_IndividualInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_individual", () => /** @type {LocalizedString} */ (`單人`), () => /** @type {LocalizedString} */ (`Individual`), () => /** @type {LocalizedString} */ (`Individual`), () => /** @type {LocalizedString} */ (`個人`)));
export { report_individual as "report_individual" };

/** @typedef {{}} Report_No_DataInputs */

/**
* | output |
* | --- |
* | "No analysis available" |
**/
const report_no_data = /** @type {__ParaglideOptionalMessage<Report_No_DataInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_no_data", () => /** @type {LocalizedString} */ (`無分析資料`), () => /** @type {LocalizedString} */ (`No analysis available`), () => /** @type {LocalizedString} */ (`Sin análisis`), () => /** @type {LocalizedString} */ (`分析データなし`)));
export { report_no_data as "report_no_data" };

/** @typedef {{}} Report_Not_FinishedInputs */

/**
* | output |
* | --- |
* | "This discussion is still running. The report is created once it ends." |
**/
const report_not_finished = /** @type {__ParaglideOptionalMessage<Report_Not_FinishedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_not_finished", () => /** @type {LocalizedString} */ (`這場討論還在進行中，結束後才會產生報告。`), () => /** @type {LocalizedString} */ (`This discussion is still running. The report is created once it ends.`), () => /** @type {LocalizedString} */ (`Este debate sigue en curso. El informe se genera cuando termina.`), () => /** @type {LocalizedString} */ (`この議論はまだ進行中です。終了後にレポートが作成されます。`)));
export { report_not_finished as "report_not_finished" };

/** @typedef {{}} Report_OverviewInputs */

/**
* | output |
* | --- |
* | "Class overview" |
**/
const report_overview = /** @type {__ParaglideOptionalMessage<Report_OverviewInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_overview", () => /** @type {LocalizedString} */ (`全班整理`), () => /** @type {LocalizedString} */ (`Class overview`), () => /** @type {LocalizedString} */ (`Resumen general`), () => /** @type {LocalizedString} */ (`クラス全体のまとめ`)));
export { report_overview as "report_overview" };

/** @typedef {{}} Report_PartialInputs */

/**
* | output |
* | --- |
* | "The class report failed to generate (retryable); the completed individual reports follow." |
**/
const report_partial = /** @type {__ParaglideOptionalMessage<Report_PartialInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_partial", () => /** @type {LocalizedString} */ (`全班報告生成失敗（可重試），以下為已完成的個別報告。`), () => /** @type {LocalizedString} */ (`The class report failed to generate (retryable); the completed individual reports follow.`), () => /** @type {LocalizedString} */ (`El informe de la clase no se pudo generar (reintentable); a continuación, los informes individuales completados.`), () => /** @type {LocalizedString} */ (`クラスレポートの生成に失敗しました（再試行可能）。完了した個人レポートを以下に表示します。`)));
export { report_partial as "report_partial" };

/** @typedef {{}} Report_Pdf_AllInputs */

/**
* | output |
* | --- |
* | "Download all student reports PDF" |
**/
const report_pdf_all = /** @type {__ParaglideOptionalMessage<Report_Pdf_AllInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_pdf_all", () => /** @type {LocalizedString} */ (`下載全班個人報告 PDF`), () => /** @type {LocalizedString} */ (`Download all student reports PDF`), () => /** @type {LocalizedString} */ (`Descargar PDF de todos los informes individuales`), () => /** @type {LocalizedString} */ (`全学生レポート PDF をダウンロード`)));
export { report_pdf_all as "report_pdf_all" };

/** @typedef {{}} Report_Pdf_ErrorInputs */

/**
* | output |
* | --- |
* | "Could not download the PDF. Try again." |
**/
const report_pdf_error = /** @type {__ParaglideOptionalMessage<Report_Pdf_ErrorInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_pdf_error", () => /** @type {LocalizedString} */ (`PDF 下載失敗，請重試。`), () => /** @type {LocalizedString} */ (`Could not download the PDF. Try again.`), () => /** @type {LocalizedString} */ (`No se pudo descargar el PDF. Inténtalo de nuevo.`), () => /** @type {LocalizedString} */ (`PDF をダウンロードできませんでした。もう一度お試しください。`)));
export { report_pdf_error as "report_pdf_error" };

/** @typedef {{}} Report_Pdf_GeneratingInputs */

/**
* | output |
* | --- |
* | "Preparing PDF…" |
**/
const report_pdf_generating = /** @type {__ParaglideOptionalMessage<Report_Pdf_GeneratingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_pdf_generating", () => /** @type {LocalizedString} */ (`正在產生 PDF…`), () => /** @type {LocalizedString} */ (`Preparing PDF…`), () => /** @type {LocalizedString} */ (`Preparando PDF…`), () => /** @type {LocalizedString} */ (`PDF を準備中…`)));
export { report_pdf_generating as "report_pdf_generating" };

/** @typedef {{}} Report_Pdf_GroupInputs */

/**
* | output |
* | --- |
* | "Download group report PDF" |
**/
const report_pdf_group = /** @type {__ParaglideOptionalMessage<Report_Pdf_GroupInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_pdf_group", () => /** @type {LocalizedString} */ (`下載全班報告 PDF`), () => /** @type {LocalizedString} */ (`Download group report PDF`), () => /** @type {LocalizedString} */ (`Descargar PDF del informe grupal`), () => /** @type {LocalizedString} */ (`全体レポート PDF をダウンロード`)));
export { report_pdf_group as "report_pdf_group" };

/** @typedef {{ page: NonNullable<unknown>, pages: NonNullable<unknown> }} Report_Pdf_PageInputs */

/**
* | output |
* | --- |
* | "Page {page} of {pages}" |
**/
const report_pdf_page = /** @type {__ParaglideMessage<Report_Pdf_PageInputs>} */ (/* @__PURE__ */ __paraglideMessage("report_pdf_page", i => /** @type {LocalizedString} */ (`第 ${i?.page} 頁／共 ${i?.pages} 頁`), i => /** @type {LocalizedString} */ (`Page ${i?.page} of ${i?.pages}`), i => /** @type {LocalizedString} */ (`Página ${i?.page} de ${i?.pages}`), i => /** @type {LocalizedString} */ (`${i?.pages} ページ中 ${i?.page} ページ`)));
export { report_pdf_page as "report_pdf_page" };

/** @typedef {{}} Report_Pdf_PersonInputs */

/**
* | output |
* | --- |
* | "Download student report PDF" |
**/
const report_pdf_person = /** @type {__ParaglideOptionalMessage<Report_Pdf_PersonInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_pdf_person", () => /** @type {LocalizedString} */ (`下載個人報告 PDF`), () => /** @type {LocalizedString} */ (`Download student report PDF`), () => /** @type {LocalizedString} */ (`Descargar PDF del informe individual`), () => /** @type {LocalizedString} */ (`学生レポート PDF をダウンロード`)));
export { report_pdf_person as "report_pdf_person" };

/** @typedef {{}} Report_Pdf_Title_AllInputs */

/**
* | output |
* | --- |
* | "All student reports" |
**/
const report_pdf_title_all = /** @type {__ParaglideOptionalMessage<Report_Pdf_Title_AllInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_pdf_title_all", () => /** @type {LocalizedString} */ (`全班個人報告`), () => /** @type {LocalizedString} */ (`All student reports`), () => /** @type {LocalizedString} */ (`Informes individuales de la clase`), () => /** @type {LocalizedString} */ (`全学生レポート`)));
export { report_pdf_title_all as "report_pdf_title_all" };

/** @typedef {{}} Report_Pdf_Title_GroupInputs */

/**
* | output |
* | --- |
* | "Class discussion report" |
**/
const report_pdf_title_group = /** @type {__ParaglideOptionalMessage<Report_Pdf_Title_GroupInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_pdf_title_group", () => /** @type {LocalizedString} */ (`全班討論報告`), () => /** @type {LocalizedString} */ (`Class discussion report`), () => /** @type {LocalizedString} */ (`Informe de discusión de la clase`), () => /** @type {LocalizedString} */ (`クラス討論レポート`)));
export { report_pdf_title_group as "report_pdf_title_group" };

/** @typedef {{}} Report_Pdf_Title_PersonInputs */

/**
* | output |
* | --- |
* | "Individual discussion report" |
**/
const report_pdf_title_person = /** @type {__ParaglideOptionalMessage<Report_Pdf_Title_PersonInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_pdf_title_person", () => /** @type {LocalizedString} */ (`個人討論報告`), () => /** @type {LocalizedString} */ (`Individual discussion report`), () => /** @type {LocalizedString} */ (`Informe de discusión individual`), () => /** @type {LocalizedString} */ (`個人討論レポート`)));
export { report_pdf_title_person as "report_pdf_title_person" };

/** @typedef {{ at: NonNullable<unknown> }} Report_PositionInputs */

/**
* | output |
* | --- |
* | "Position {at}" |
**/
const report_position = /** @type {__ParaglideMessage<Report_PositionInputs>} */ (/* @__PURE__ */ __paraglideMessage("report_position", i => /** @type {LocalizedString} */ (`落點 ${i?.at}`), i => /** @type {LocalizedString} */ (`Position ${i?.at}`), i => /** @type {LocalizedString} */ (`Postura ${i?.at}`), i => /** @type {LocalizedString} */ (`位置 ${i?.at}`)));
export { report_position as "report_position" };

/** @typedef {{}} Report_PositionsInputs */

/**
* | output |
* | --- |
* | "My positions" |
**/
const report_positions = /** @type {__ParaglideOptionalMessage<Report_PositionsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_positions", () => /** @type {LocalizedString} */ (`我的立場落點`), () => /** @type {LocalizedString} */ (`My positions`), () => /** @type {LocalizedString} */ (`Mis posturas`), () => /** @type {LocalizedString} */ (`自分の立場`)));
export { report_positions as "report_positions" };

/** @typedef {{ n: NonNullable<unknown> }} Report_ProgressInputs */

/**
* | output |
* | --- |
* | "{n}% generated" |
**/
const report_progress = /** @type {__ParaglideMessage<Report_ProgressInputs>} */ (/* @__PURE__ */ __paraglideMessage("report_progress", i => /** @type {LocalizedString} */ (`已生成 ${i?.n}%`), i => /** @type {LocalizedString} */ (`${i?.n}% generated`), i => /** @type {LocalizedString} */ (`${i?.n}% generado`), i => /** @type {LocalizedString} */ (`${i?.n}% 生成済み`)));
export { report_progress as "report_progress" };

/** @typedef {{}} Report_ReasonInputs */

/**
* | output |
* | --- |
* | "Reason" |
**/
const report_reason = /** @type {__ParaglideOptionalMessage<Report_ReasonInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_reason", () => /** @type {LocalizedString} */ (`理由`), () => /** @type {LocalizedString} */ (`Reason`), () => /** @type {LocalizedString} */ (`Razón`), () => /** @type {LocalizedString} */ (`理由`)));
export { report_reason as "report_reason" };

/** @typedef {{}} Report_RegenerateInputs */

/**
* | output |
* | --- |
* | "Regenerate report" |
**/
const report_regenerate = /** @type {__ParaglideOptionalMessage<Report_RegenerateInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_regenerate", () => /** @type {LocalizedString} */ (`重新產生報告`), () => /** @type {LocalizedString} */ (`Regenerate report`), () => /** @type {LocalizedString} */ (`Regenerar informe`), () => /** @type {LocalizedString} */ (`レポートを再生成`)));
export { report_regenerate as "report_regenerate" };

/** @typedef {{}} Report_RetryInputs */

/**
* | output |
* | --- |
* | "Retry" |
**/
const report_retry = /** @type {__ParaglideOptionalMessage<Report_RetryInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_retry", () => /** @type {LocalizedString} */ (`重試`), () => /** @type {LocalizedString} */ (`Retry`), () => /** @type {LocalizedString} */ (`Reintentar`), () => /** @type {LocalizedString} */ (`再試行`)));
export { report_retry as "report_retry" };

/** @typedef {{}} Report_SummaryInputs */

/**
* | output |
* | --- |
* | "Argument summary" |
**/
const report_summary = /** @type {__ParaglideOptionalMessage<Report_SummaryInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_summary", () => /** @type {LocalizedString} */ (`論點總結`), () => /** @type {LocalizedString} */ (`Argument summary`), () => /** @type {LocalizedString} */ (`Resumen de argumentos`), () => /** @type {LocalizedString} */ (`論点のまとめ`)));
export { report_summary as "report_summary" };

/** @typedef {{}} Report_TensionInputs */

/**
* | output |
* | --- |
* | "Tension" |
**/
const report_tension = /** @type {__ParaglideOptionalMessage<Report_TensionInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_tension", () => /** @type {LocalizedString} */ (`張力`), () => /** @type {LocalizedString} */ (`Tension`), () => /** @type {LocalizedString} */ (`Tensión`), () => /** @type {LocalizedString} */ (`緊張関係`)));
export { report_tension as "report_tension" };

/** @typedef {{}} Report_TitleInputs */

/**
* | output |
* | --- |
* | "Class report" |
**/
const report_title = /** @type {__ParaglideOptionalMessage<Report_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_title", () => /** @type {LocalizedString} */ (`班級報告`), () => /** @type {LocalizedString} */ (`Class report`), () => /** @type {LocalizedString} */ (`Informe de la clase`), () => /** @type {LocalizedString} */ (`クラスレポート`)));
export { report_title as "report_title" };

/** @typedef {{ turns: NonNullable<unknown> }} Report_Turn_RefInputs */

/**
* | output |
* | --- |
* | "Line {turns}" |
**/
const report_turn_ref = /** @type {__ParaglideMessage<Report_Turn_RefInputs>} */ (/* @__PURE__ */ __paraglideMessage("report_turn_ref", i => /** @type {LocalizedString} */ (`第 ${i?.turns} 行`), i => /** @type {LocalizedString} */ (`Line ${i?.turns}`), i => /** @type {LocalizedString} */ (`Línea ${i?.turns}`), i => /** @type {LocalizedString} */ (`${i?.turns} 行目`)));
export { report_turn_ref as "report_turn_ref" };

/** @typedef {{}} Report_UnstatedInputs */

/**
* | output |
* | --- |
* | "Not yet stated" |
**/
const report_unstated = /** @type {__ParaglideOptionalMessage<Report_UnstatedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_unstated", () => /** @type {LocalizedString} */ (`未表態`), () => /** @type {LocalizedString} */ (`Not yet stated`), () => /** @type {LocalizedString} */ (`Sin postura`), () => /** @type {LocalizedString} */ (`未表明`)));
export { report_unstated as "report_unstated" };

/** @typedef {{}} Report_ViolationsInputs */

/**
* | output |
* | --- |
* | "Violations" |
**/
const report_violations = /** @type {__ParaglideOptionalMessage<Report_ViolationsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_violations", () => /** @type {LocalizedString} */ (`違規切片`), () => /** @type {LocalizedString} */ (`Violations`), () => /** @type {LocalizedString} */ (`Infracciones`), () => /** @type {LocalizedString} */ (`違反の切り取り`)));
export { report_violations as "report_violations" };

/** @typedef {{}} Reset_DoneInputs */

/**
* | output |
* | --- |
* | "Your password has been updated. Sign in with the new password." |
**/
const reset_done = /** @type {__ParaglideOptionalMessage<Reset_DoneInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("reset_done", () => /** @type {LocalizedString} */ (`密碼已更新，請用新密碼登入。`), () => /** @type {LocalizedString} */ (`Your password has been updated. Sign in with the new password.`), () => /** @type {LocalizedString} */ (`Tu contraseña se actualizó. Inicia sesión con la nueva.`), () => /** @type {LocalizedString} */ (`パスワードを更新しました。新しいパスワードでサインインしてください。`)));
export { reset_done as "reset_done" };

/** @typedef {{}} Reset_InvalidInputs */

/**
* | output |
* | --- |
* | "This reset link is invalid or has expired." |
**/
const reset_invalid = /** @type {__ParaglideOptionalMessage<Reset_InvalidInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("reset_invalid", () => /** @type {LocalizedString} */ (`這個重設連結無效或已過期。`), () => /** @type {LocalizedString} */ (`This reset link is invalid or has expired.`), () => /** @type {LocalizedString} */ (`Este enlace no es válido o ha caducado.`), () => /** @type {LocalizedString} */ (`この再設定リンクは無効か、有効期限が切れています。`)));
export { reset_invalid as "reset_invalid" };

/** @typedef {{}} Reset_New_PasswordInputs */

/**
* | output |
* | --- |
* | "New password" |
**/
const reset_new_password = /** @type {__ParaglideOptionalMessage<Reset_New_PasswordInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("reset_new_password", () => /** @type {LocalizedString} */ (`新密碼`), () => /** @type {LocalizedString} */ (`New password`), () => /** @type {LocalizedString} */ (`Nueva contraseña`), () => /** @type {LocalizedString} */ (`新しいパスワード`)));
export { reset_new_password as "reset_new_password" };

/** @typedef {{}} Reset_Request_AgainInputs */

/**
* | output |
* | --- |
* | "Request a new link" |
**/
const reset_request_again = /** @type {__ParaglideOptionalMessage<Reset_Request_AgainInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("reset_request_again", () => /** @type {LocalizedString} */ (`重新申請連結`), () => /** @type {LocalizedString} */ (`Request a new link`), () => /** @type {LocalizedString} */ (`Solicitar otro enlace`), () => /** @type {LocalizedString} */ (`新しいリンクを申請`)));
export { reset_request_again as "reset_request_again" };

/** @typedef {{}} Reset_SubmitInputs */

/**
* | output |
* | --- |
* | "Set new password" |
**/
const reset_submit = /** @type {__ParaglideOptionalMessage<Reset_SubmitInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("reset_submit", () => /** @type {LocalizedString} */ (`設定新密碼`), () => /** @type {LocalizedString} */ (`Set new password`), () => /** @type {LocalizedString} */ (`Guardar contraseña`), () => /** @type {LocalizedString} */ (`新しいパスワードを設定`)));
export { reset_submit as "reset_submit" };

/** @typedef {{}} Reset_TitleInputs */

/**
* | output |
* | --- |
* | "Reset your password" |
**/
const reset_title = /** @type {__ParaglideOptionalMessage<Reset_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("reset_title", () => /** @type {LocalizedString} */ (`重設密碼`), () => /** @type {LocalizedString} */ (`Reset your password`), () => /** @type {LocalizedString} */ (`Restablece tu contraseña`), () => /** @type {LocalizedString} */ (`パスワードの再設定`)));
export { reset_title as "reset_title" };

/** @typedef {{}} Role_AdminInputs */

/**
* | output |
* | --- |
* | "Admin" |
**/
const role_admin = /** @type {__ParaglideOptionalMessage<Role_AdminInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("role_admin", () => /** @type {LocalizedString} */ (`管理員`), () => /** @type {LocalizedString} */ (`Admin`), () => /** @type {LocalizedString} */ (`Administración`), () => /** @type {LocalizedString} */ (`管理者`)));
export { role_admin as "role_admin" };