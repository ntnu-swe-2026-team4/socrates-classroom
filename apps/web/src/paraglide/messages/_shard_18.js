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

/** @typedef {{}} Room_Activity_EmptyInputs */

/**
* | output |
* | --- |
* | "No other activities yet." |
**/
const room_activity_empty = /** @type {__ParaglideOptionalMessage<Room_Activity_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_activity_empty", () => /** @type {LocalizedString} */ (`還沒有其他活動。`), () => /** @type {LocalizedString} */ (`No other activities yet.`), () => /** @type {LocalizedString} */ (`Aún no hay otras actividades.`), () => /** @type {LocalizedString} */ (`他のアクティビティはまだありません。`)));
export { room_activity_empty as "room_activity_empty" };

/** @typedef {{}} Room_Activity_HistoryInputs */

/**
* | output |
* | --- |
* | "Activity history" |
**/
const room_activity_history = /** @type {__ParaglideOptionalMessage<Room_Activity_HistoryInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_activity_history", () => /** @type {LocalizedString} */ (`活動紀錄`), () => /** @type {LocalizedString} */ (`Activity history`), () => /** @type {LocalizedString} */ (`Historial de actividades`), () => /** @type {LocalizedString} */ (`アクティビティ履歴`)));
export { room_activity_history as "room_activity_history" };

/** @typedef {{}} Room_Activity_TestInputs */

/**
* | output |
* | --- |
* | "Test" |
**/
const room_activity_test = /** @type {__ParaglideOptionalMessage<Room_Activity_TestInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_activity_test", () => /** @type {LocalizedString} */ (`測試`), () => /** @type {LocalizedString} */ (`Test`), () => /** @type {LocalizedString} */ (`Prueba`), () => /** @type {LocalizedString} */ (`テスト`)));
export { room_activity_test as "room_activity_test" };

/** @typedef {{}} Room_Announce_Delete_TitleInputs */

/**
* | output |
* | --- |
* | "Delete this announcement?" |
**/
const room_announce_delete_title = /** @type {__ParaglideOptionalMessage<Room_Announce_Delete_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_announce_delete_title", () => /** @type {LocalizedString} */ (`確定要刪除這則公告嗎？`), () => /** @type {LocalizedString} */ (`Delete this announcement?`), () => /** @type {LocalizedString} */ (`¿Eliminar este anuncio?`), () => /** @type {LocalizedString} */ (`このお知らせを削除しますか？`)));
export { room_announce_delete_title as "room_announce_delete_title" };

/** @typedef {{}} Room_Announce_EmptyInputs */

/**
* | output |
* | --- |
* | "No announcements yet." |
**/
const room_announce_empty = /** @type {__ParaglideOptionalMessage<Room_Announce_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_announce_empty", () => /** @type {LocalizedString} */ (`還沒有公告。`), () => /** @type {LocalizedString} */ (`No announcements yet.`), () => /** @type {LocalizedString} */ (`Aún no hay anuncios.`), () => /** @type {LocalizedString} */ (`お知らせはまだありません。`)));
export { room_announce_empty as "room_announce_empty" };

/** @typedef {{}} Room_Announce_PlaceholderInputs */

/**
* | output |
* | --- |
* | "Share an announcement with the class…" |
**/
const room_announce_placeholder = /** @type {__ParaglideOptionalMessage<Room_Announce_PlaceholderInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_announce_placeholder", () => /** @type {LocalizedString} */ (`向全班發布一則公告…`), () => /** @type {LocalizedString} */ (`Share an announcement with the class…`), () => /** @type {LocalizedString} */ (`Comparte un anuncio con la clase…`), () => /** @type {LocalizedString} */ (`クラスにお知らせを共有…`)));
export { room_announce_placeholder as "room_announce_placeholder" };

/** @typedef {{}} Room_Announce_PublishInputs */

/**
* | output |
* | --- |
* | "Post" |
**/
const room_announce_publish = /** @type {__ParaglideOptionalMessage<Room_Announce_PublishInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_announce_publish", () => /** @type {LocalizedString} */ (`發布`), () => /** @type {LocalizedString} */ (`Post`), () => /** @type {LocalizedString} */ (`Publicar`), () => /** @type {LocalizedString} */ (`投稿`)));
export { room_announce_publish as "room_announce_publish" };

/** @typedef {{}} Room_Board_Delete_Reply_TitleInputs */

/**
* | output |
* | --- |
* | "Delete this reply?" |
**/
const room_board_delete_reply_title = /** @type {__ParaglideOptionalMessage<Room_Board_Delete_Reply_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_board_delete_reply_title", () => /** @type {LocalizedString} */ (`確定要刪除這則回覆嗎？`), () => /** @type {LocalizedString} */ (`Delete this reply?`), () => /** @type {LocalizedString} */ (`¿Eliminar esta respuesta?`), () => /** @type {LocalizedString} */ (`この返信を削除しますか？`)));
export { room_board_delete_reply_title as "room_board_delete_reply_title" };

/** @typedef {{}} Room_Board_Delete_Thread_BodyInputs */

/**
* | output |
* | --- |
* | "All of its replies will be deleted too. This can't be undone." |
**/
const room_board_delete_thread_body = /** @type {__ParaglideOptionalMessage<Room_Board_Delete_Thread_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_board_delete_thread_body", () => /** @type {LocalizedString} */ (`串內的所有回覆也會一起刪除，無法復原。`), () => /** @type {LocalizedString} */ (`All of its replies will be deleted too. This can't be undone.`), () => /** @type {LocalizedString} */ (`También se eliminarán todas sus respuestas. Esta acción no se puede deshacer.`), () => /** @type {LocalizedString} */ (`スレッド内のすべての返信も削除されます。取り消せません。`)));
export { room_board_delete_thread_body as "room_board_delete_thread_body" };

/** @typedef {{}} Room_Board_Delete_Thread_TitleInputs */

/**
* | output |
* | --- |
* | "Delete this thread?" |
**/
const room_board_delete_thread_title = /** @type {__ParaglideOptionalMessage<Room_Board_Delete_Thread_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_board_delete_thread_title", () => /** @type {LocalizedString} */ (`確定要刪除這個討論串嗎？`), () => /** @type {LocalizedString} */ (`Delete this thread?`), () => /** @type {LocalizedString} */ (`¿Eliminar este hilo?`), () => /** @type {LocalizedString} */ (`このスレッドを削除しますか？`)));
export { room_board_delete_thread_title as "room_board_delete_thread_title" };

/** @typedef {{}} Room_Board_EmptyInputs */

/**
* | output |
* | --- |
* | "No discussions yet — start the first one." |
**/
const room_board_empty = /** @type {__ParaglideOptionalMessage<Room_Board_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_board_empty", () => /** @type {LocalizedString} */ (`還沒有討論，發起第一個話題吧。`), () => /** @type {LocalizedString} */ (`No discussions yet — start the first one.`), () => /** @type {LocalizedString} */ (`Aún no hay debates; inicia el primero.`), () => /** @type {LocalizedString} */ (`議論はまだありません——最初のスレッドを立てましょう。`)));
export { room_board_empty as "room_board_empty" };

/** @typedef {{}} Room_Board_Hide_RepliesInputs */

/**
* | output |
* | --- |
* | "Hide replies" |
**/
const room_board_hide_replies = /** @type {__ParaglideOptionalMessage<Room_Board_Hide_RepliesInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_board_hide_replies", () => /** @type {LocalizedString} */ (`收合回覆`), () => /** @type {LocalizedString} */ (`Hide replies`), () => /** @type {LocalizedString} */ (`Ocultar respuestas`), () => /** @type {LocalizedString} */ (`返信を隠す`)));
export { room_board_hide_replies as "room_board_hide_replies" };

/** @typedef {{}} Room_Board_PlaceholderInputs */

/**
* | output |
* | --- |
* | "Ask a question or share an idea with the class…" |
**/
const room_board_placeholder = /** @type {__ParaglideOptionalMessage<Room_Board_PlaceholderInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_board_placeholder", () => /** @type {LocalizedString} */ (`提出一個問題或想法，和同學一起討論…`), () => /** @type {LocalizedString} */ (`Ask a question or share an idea with the class…`), () => /** @type {LocalizedString} */ (`Haz una pregunta o comparte una idea con la clase…`), () => /** @type {LocalizedString} */ (`質問やアイデアをクラスに投げかけ…`)));
export { room_board_placeholder as "room_board_placeholder" };

/** @typedef {{}} Room_Board_PostInputs */

/**
* | output |
* | --- |
* | "Post" |
**/
const room_board_post = /** @type {__ParaglideOptionalMessage<Room_Board_PostInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_board_post", () => /** @type {LocalizedString} */ (`發表`), () => /** @type {LocalizedString} */ (`Post`), () => /** @type {LocalizedString} */ (`Publicar`), () => /** @type {LocalizedString} */ (`投稿`)));
export { room_board_post as "room_board_post" };

/** @typedef {{ n: NonNullable<unknown> }} Room_Board_RepliesInputs */

/**
* | output |
* | --- |
* | "{n} replies" |
**/
const room_board_replies = /** @type {__ParaglideMessage<Room_Board_RepliesInputs>} */ (/* @__PURE__ */ __paraglideMessage("room_board_replies", i => /** @type {LocalizedString} */ (`${i?.n} 則回覆`), i => /** @type {LocalizedString} */ (`${i?.n} replies`), i => /** @type {LocalizedString} */ (`${i?.n} respuestas`), i => /** @type {LocalizedString} */ (`${i?.n} 件の返信`)));
export { room_board_replies as "room_board_replies" };

/** @typedef {{}} Room_Board_ReplyInputs */

/**
* | output |
* | --- |
* | "Reply" |
**/
const room_board_reply = /** @type {__ParaglideOptionalMessage<Room_Board_ReplyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_board_reply", () => /** @type {LocalizedString} */ (`回覆`), () => /** @type {LocalizedString} */ (`Reply`), () => /** @type {LocalizedString} */ (`Responder`), () => /** @type {LocalizedString} */ (`返信`)));
export { room_board_reply as "room_board_reply" };