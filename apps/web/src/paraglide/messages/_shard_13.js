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

/** @typedef {{}} Live_PaginationInputs */

/**
* | output |
* | --- |
* | "Roster pages" |
**/
const live_pagination = /** @type {__ParaglideOptionalMessage<Live_PaginationInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_pagination", () => /** @type {LocalizedString} */ (`學生名單分頁`), () => /** @type {LocalizedString} */ (`Roster pages`), () => /** @type {LocalizedString} */ (`Páginas de estudiantes`), () => /** @type {LocalizedString} */ (`名簿のページ`)));
export { live_pagination as "live_pagination" };

/** @typedef {{}} Live_PreviousInputs */

/**
* | output |
* | --- |
* | "Previous page" |
**/
const live_previous = /** @type {__ParaglideOptionalMessage<Live_PreviousInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_previous", () => /** @type {LocalizedString} */ (`上一頁`), () => /** @type {LocalizedString} */ (`Previous page`), () => /** @type {LocalizedString} */ (`Página anterior`), () => /** @type {LocalizedString} */ (`前のページ`)));
export { live_previous as "live_previous" };

/** @typedef {{}} Live_RetryInputs */

/**
* | output |
* | --- |
* | "Retry" |
**/
const live_retry = /** @type {__ParaglideOptionalMessage<Live_RetryInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_retry", () => /** @type {LocalizedString} */ (`重新載入`), () => /** @type {LocalizedString} */ (`Retry`), () => /** @type {LocalizedString} */ (`Reintentar`), () => /** @type {LocalizedString} */ (`再読み込み`)));
export { live_retry as "live_retry" };

/** @typedef {{}} Live_Roster_TitleInputs */

/**
* | output |
* | --- |
* | "Live student roster" |
**/
const live_roster_title = /** @type {__ParaglideOptionalMessage<Live_Roster_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_roster_title", () => /** @type {LocalizedString} */ (`學生即時名單`), () => /** @type {LocalizedString} */ (`Live student roster`), () => /** @type {LocalizedString} */ (`Lista de estudiantes en vivo`), () => /** @type {LocalizedString} */ (`ライブ学生名簿`)));
export { live_roster_title as "live_roster_title" };

/** @typedef {{}} Live_SearchInputs */

/**
* | output |
* | --- |
* | "Search students" |
**/
const live_search = /** @type {__ParaglideOptionalMessage<Live_SearchInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_search", () => /** @type {LocalizedString} */ (`搜尋學生`), () => /** @type {LocalizedString} */ (`Search students`), () => /** @type {LocalizedString} */ (`Buscar estudiantes`), () => /** @type {LocalizedString} */ (`学生を検索`)));
export { live_search as "live_search" };

/** @typedef {{}} Live_Session_ExpiredInputs */

/**
* | output |
* | --- |
* | "Your session has expired. Sign in again to view the student roster." |
**/
const live_session_expired = /** @type {__ParaglideOptionalMessage<Live_Session_ExpiredInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_session_expired", () => /** @type {LocalizedString} */ (`登入階段已失效，請重新登入後再查看學生名單。`), () => /** @type {LocalizedString} */ (`Your session has expired. Sign in again to view the student roster.`), () => /** @type {LocalizedString} */ (`Tu sesión ha expirado. Inicia sesión de nuevo para ver la lista de estudiantes.`), () => /** @type {LocalizedString} */ (`セッションの有効期限が切れました。もう一度サインインして学生名簿をご覧ください。`)));
export { live_session_expired as "live_session_expired" };

/** @typedef {{}} Live_Slot_No_UtteranceInputs */

/**
* | output |
* | --- |
* | "No turns yet" |
**/
const live_slot_no_utterance = /** @type {__ParaglideOptionalMessage<Live_Slot_No_UtteranceInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_slot_no_utterance", () => /** @type {LocalizedString} */ (`尚未發言`), () => /** @type {LocalizedString} */ (`No turns yet`), () => /** @type {LocalizedString} */ (`Sin turnos todavía`), () => /** @type {LocalizedString} */ (`発言なし`)));
export { live_slot_no_utterance as "live_slot_no_utterance" };

/** @typedef {{}} Live_Slot_OpenInputs */

/**
* | output |
* | --- |
* | "Open dialogue" |
**/
const live_slot_open = /** @type {__ParaglideOptionalMessage<Live_Slot_OpenInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_slot_open", () => /** @type {LocalizedString} */ (`開啟對話`), () => /** @type {LocalizedString} */ (`Open dialogue`), () => /** @type {LocalizedString} */ (`Abrir diálogo`), () => /** @type {LocalizedString} */ (`対話を開く`)));
export { live_slot_open as "live_slot_open" };

/** @typedef {{ name: NonNullable<unknown> }} Live_Slot_Open_NamedInputs */

/**
* | output |
* | --- |
* | "Open the dialogue for {name}" |
**/
const live_slot_open_named = /** @type {__ParaglideMessage<Live_Slot_Open_NamedInputs>} */ (/* @__PURE__ */ __paraglideMessage("live_slot_open_named", i => /** @type {LocalizedString} */ (`開啟「${i?.name}」的對話`), i => /** @type {LocalizedString} */ (`Open the dialogue for ${i?.name}`), i => /** @type {LocalizedString} */ (`Abrir el diálogo de ${i?.name}`), i => /** @type {LocalizedString} */ (`${i?.name} の対話を開く`)));
export { live_slot_open_named as "live_slot_open_named" };

/** @typedef {{ n: NonNullable<unknown> }} Live_Slot_RoundsInputs */

/**
* | output |
* | --- |
* | "{n} rounds" |
**/
const live_slot_rounds = /** @type {__ParaglideMessage<Live_Slot_RoundsInputs>} */ (/* @__PURE__ */ __paraglideMessage("live_slot_rounds", i => /** @type {LocalizedString} */ (`${i?.n} 輪`), i => /** @type {LocalizedString} */ (`${i?.n} rounds`), i => /** @type {LocalizedString} */ (`${i?.n} rondas`), i => /** @type {LocalizedString} */ (`${i?.n} ラウンド`)));
export { live_slot_rounds as "live_slot_rounds" };

/** @typedef {{ max: NonNullable<unknown> }} Live_Slots_CapInputs */

/**
* | output |
* | --- |
* | "Limit of {max} reached" |
**/
const live_slots_cap = /** @type {__ParaglideMessage<Live_Slots_CapInputs>} */ (/* @__PURE__ */ __paraglideMessage("live_slots_cap", i => /** @type {LocalizedString} */ (`已達上限 ${i?.max} 條`), i => /** @type {LocalizedString} */ (`Limit of ${i?.max} reached`), i => /** @type {LocalizedString} */ (`Se alcanzó el máximo de ${i?.max}`), i => /** @type {LocalizedString} */ (`上限 ${i?.max} 件に達しました`)));
export { live_slots_cap as "live_slots_cap" };

/** @typedef {{ n: NonNullable<unknown> }} Live_Slots_CostInputs */

/**
* | output |
* | --- |
* | "After adding: {n} student analyses in the report" |
**/
const live_slots_cost = /** @type {__ParaglideMessage<Live_Slots_CostInputs>} */ (/* @__PURE__ */ __paraglideMessage("live_slots_cost", i => /** @type {LocalizedString} */ (`新增後報告共 ${i?.n} 份學生分析`), i => /** @type {LocalizedString} */ (`After adding: ${i?.n} student analyses in the report`), i => /** @type {LocalizedString} */ (`Tras añadir: ${i?.n} análisis de estudiantes en el informe`), i => /** @type {LocalizedString} */ (`追加後：レポートに ${i?.n} 件の学生分析`)));
export { live_slots_cost as "live_slots_cost" };

/** @typedef {{}} Live_Slots_CountInputs */

/**
* | output |
* | --- |
* | "How many to add" |
**/
const live_slots_count = /** @type {__ParaglideOptionalMessage<Live_Slots_CountInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_slots_count", () => /** @type {LocalizedString} */ (`新增數量`), () => /** @type {LocalizedString} */ (`How many to add`), () => /** @type {LocalizedString} */ (`Cuántos añadir`), () => /** @type {LocalizedString} */ (`追加する数`)));
export { live_slots_count as "live_slots_count" };

/** @typedef {{ max: NonNullable<unknown> }} Live_Slots_Count_InvalidInputs */

/**
* | output |
* | --- |
* | "Enter a whole number from 1 to {max}" |
**/
const live_slots_count_invalid = /** @type {__ParaglideMessage<Live_Slots_Count_InvalidInputs>} */ (/* @__PURE__ */ __paraglideMessage("live_slots_count_invalid", i => /** @type {LocalizedString} */ (`請輸入 1 到 ${i?.max} 的整數`), i => /** @type {LocalizedString} */ (`Enter a whole number from 1 to ${i?.max}`), i => /** @type {LocalizedString} */ (`Introduce un número entero entre 1 y ${i?.max}`), i => /** @type {LocalizedString} */ (`1 から ${i?.max} までの整数を入力してください`)));
export { live_slots_count_invalid as "live_slots_count_invalid" };

/** @typedef {{}} Live_Slots_CreateInputs */

/**
* | output |
* | --- |
* | "Add test dialogues" |
**/
const live_slots_create = /** @type {__ParaglideOptionalMessage<Live_Slots_CreateInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_slots_create", () => /** @type {LocalizedString} */ (`新增測試對話`), () => /** @type {LocalizedString} */ (`Add test dialogues`), () => /** @type {LocalizedString} */ (`Añadir diálogos de prueba`), () => /** @type {LocalizedString} */ (`テスト対話を追加`)));
export { live_slots_create as "live_slots_create" };

/** @typedef {{}} Live_Slots_EmptyInputs */

/**
* | output |
* | --- |
* | "No test dialogues yet. Add one, then open its window." |
**/
const live_slots_empty = /** @type {__ParaglideOptionalMessage<Live_Slots_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_slots_empty", () => /** @type {LocalizedString} */ (`還沒有測試對話。先新增一條，再開啟對話視窗。`), () => /** @type {LocalizedString} */ (`No test dialogues yet. Add one, then open its window.`), () => /** @type {LocalizedString} */ (`Aún no hay diálogos de prueba. Añade uno y abre su ventana.`), () => /** @type {LocalizedString} */ (`テスト対話はまだありません。追加してからウィンドウを開いてください。`)));
export { live_slots_empty as "live_slots_empty" };

/** @typedef {{}} Live_Slots_FewerInputs */

/**
* | output |
* | --- |
* | "One fewer" |
**/
const live_slots_fewer = /** @type {__ParaglideOptionalMessage<Live_Slots_FewerInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_slots_fewer", () => /** @type {LocalizedString} */ (`少一條`), () => /** @type {LocalizedString} */ (`One fewer`), () => /** @type {LocalizedString} */ (`Uno menos`), () => /** @type {LocalizedString} */ (`1 つ減らす`)));
export { live_slots_fewer as "live_slots_fewer" };

/** @typedef {{}} Live_Slots_FinishedInputs */

/**
* | output |
* | --- |
* | "The activity has ended; no more test dialogues can be added. The report is generated as usual." |
**/
const live_slots_finished = /** @type {__ParaglideOptionalMessage<Live_Slots_FinishedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_slots_finished", () => /** @type {LocalizedString} */ (`活動已結束，不能再新增測試對話；報告照常產出。`), () => /** @type {LocalizedString} */ (`The activity has ended; no more test dialogues can be added. The report is generated as usual.`), () => /** @type {LocalizedString} */ (`La actividad ha terminado; no se pueden añadir más diálogos de prueba. El informe se genera igual.`), () => /** @type {LocalizedString} */ (`アクティビティは終了したため、テスト対話は追加できません。レポートは通常どおり生成されます。`)));
export { live_slots_finished as "live_slots_finished" };

/** @typedef {{}} Live_Slots_MoreInputs */

/**
* | output |
* | --- |
* | "One more" |
**/
const live_slots_more = /** @type {__ParaglideOptionalMessage<Live_Slots_MoreInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_slots_more", () => /** @type {LocalizedString} */ (`多一條`), () => /** @type {LocalizedString} */ (`One more`), () => /** @type {LocalizedString} */ (`Uno más`), () => /** @type {LocalizedString} */ (`1 つ増やす`)));
export { live_slots_more as "live_slots_more" };