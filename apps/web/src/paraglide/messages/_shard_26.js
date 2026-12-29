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

/** @typedef {{}} Usage_Dimension_ModelInputs */

/**
* | output |
* | --- |
* | "Model" |
**/
const usage_dimension_model = /** @type {__ParaglideOptionalMessage<Usage_Dimension_ModelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_dimension_model", () => /** @type {LocalizedString} */ (`模型`), () => /** @type {LocalizedString} */ (`Model`), () => /** @type {LocalizedString} */ (`Modelo`), () => /** @type {LocalizedString} */ (`モデル`)));
export { usage_dimension_model as "usage_dimension_model" };

/** @typedef {{}} Usage_Dimension_ProviderInputs */

/**
* | output |
* | --- |
* | "Provider" |
**/
const usage_dimension_provider = /** @type {__ParaglideOptionalMessage<Usage_Dimension_ProviderInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_dimension_provider", () => /** @type {LocalizedString} */ (`供應商`), () => /** @type {LocalizedString} */ (`Provider`), () => /** @type {LocalizedString} */ (`Proveedor`), () => /** @type {LocalizedString} */ (`プロバイダー`)));
export { usage_dimension_provider as "usage_dimension_provider" };

/** @typedef {{}} Usage_Email_OffInputs */

/**
* | output |
* | --- |
* | "Email delivery is not switched on yet, so alerts only show here and in the admin console for now." |
**/
const usage_email_off = /** @type {__ParaglideOptionalMessage<Usage_Email_OffInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_email_off", () => /** @type {LocalizedString} */ (`Email 寄送尚未啟用，警示目前只顯示在這裡和管理後台。`), () => /** @type {LocalizedString} */ (`Email delivery is not switched on yet, so alerts only show here and in the admin console for now.`), () => /** @type {LocalizedString} */ (`El envío de correo aún no está activado; por ahora los avisos solo se muestran aquí y en el panel de administración.`), () => /** @type {LocalizedString} */ (`メール送信はまだ有効になっていないため、アラートは当面ここと管理コンソールにのみ表示されます。`)));
export { usage_email_off as "usage_email_off" };

/** @typedef {{}} Usage_EmptyInputs */

/**
* | output |
* | --- |
* | "No usage in this range yet." |
**/
const usage_empty = /** @type {__ParaglideOptionalMessage<Usage_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_empty", () => /** @type {LocalizedString} */ (`此區間尚無用量。`), () => /** @type {LocalizedString} */ (`No usage in this range yet.`), () => /** @type {LocalizedString} */ (`Aún no hay uso en este rango.`), () => /** @type {LocalizedString} */ (`この期間の使用量はまだありません。`)));
export { usage_empty as "usage_empty" };

/** @typedef {{}} Usage_ErrorInputs */

/**
* | output |
* | --- |
* | "Couldn't load usage data." |
**/
const usage_error = /** @type {__ParaglideOptionalMessage<Usage_ErrorInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_error", () => /** @type {LocalizedString} */ (`用量資料載入失敗。`), () => /** @type {LocalizedString} */ (`Couldn't load usage data.`), () => /** @type {LocalizedString} */ (`No se pudieron cargar los datos de uso.`), () => /** @type {LocalizedString} */ (`使用量データを読み込めませんでした。`)));
export { usage_error as "usage_error" };

/** @typedef {{}} Usage_Load_MoreInputs */

/**
* | output |
* | --- |
* | "Load more" |
**/
const usage_load_more = /** @type {__ParaglideOptionalMessage<Usage_Load_MoreInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_load_more", () => /** @type {LocalizedString} */ (`載入更多`), () => /** @type {LocalizedString} */ (`Load more`), () => /** @type {LocalizedString} */ (`Cargar más`), () => /** @type {LocalizedString} */ (`さらに読み込む`)));
export { usage_load_more as "usage_load_more" };

/** @typedef {{}} Usage_LoadingInputs */

/**
* | output |
* | --- |
* | "Loading…" |
**/
const usage_loading = /** @type {__ParaglideOptionalMessage<Usage_LoadingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_loading", () => /** @type {LocalizedString} */ (`載入中⋯`), () => /** @type {LocalizedString} */ (`Loading…`), () => /** @type {LocalizedString} */ (`Cargando…`), () => /** @type {LocalizedString} */ (`読み込み中…`)));
export { usage_loading as "usage_loading" };

/** @typedef {{}} Usage_Metric_CostInputs */

/**
* | output |
* | --- |
* | "Cost (USD)" |
**/
const usage_metric_cost = /** @type {__ParaglideOptionalMessage<Usage_Metric_CostInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_metric_cost", () => /** @type {LocalizedString} */ (`花費（USD）`), () => /** @type {LocalizedString} */ (`Cost (USD)`), () => /** @type {LocalizedString} */ (`Costo (USD)`), () => /** @type {LocalizedString} */ (`費用（USD）`)));
export { usage_metric_cost as "usage_metric_cost" };

/** @typedef {{}} Usage_Metric_LabelInputs */

/**
* | output |
* | --- |
* | "Metric" |
**/
const usage_metric_label = /** @type {__ParaglideOptionalMessage<Usage_Metric_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_metric_label", () => /** @type {LocalizedString} */ (`指標`), () => /** @type {LocalizedString} */ (`Metric`), () => /** @type {LocalizedString} */ (`Métrica`), () => /** @type {LocalizedString} */ (`指標`)));
export { usage_metric_label as "usage_metric_label" };

/** @typedef {{}} Usage_Metric_RequestsInputs */

/**
* | output |
* | --- |
* | "Requests" |
**/
const usage_metric_requests = /** @type {__ParaglideOptionalMessage<Usage_Metric_RequestsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_metric_requests", () => /** @type {LocalizedString} */ (`請求數`), () => /** @type {LocalizedString} */ (`Requests`), () => /** @type {LocalizedString} */ (`Solicitudes`), () => /** @type {LocalizedString} */ (`リクエスト数`)));
export { usage_metric_requests as "usage_metric_requests" };

/** @typedef {{}} Usage_Metric_TokensInputs */

/**
* | output |
* | --- |
* | "Tokens" |
**/
const usage_metric_tokens = /** @type {__ParaglideOptionalMessage<Usage_Metric_TokensInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_metric_tokens", () => /** @type {LocalizedString} */ (`Tokens`), () => /** @type {LocalizedString} */ (`Tokens`), () => /** @type {LocalizedString} */ (`Tokens`), () => /** @type {LocalizedString} */ (`トークン数`)));
export { usage_metric_tokens as "usage_metric_tokens" };

/** @typedef {{}} Usage_Metric_Tokens_InInputs */

/**
* | output |
* | --- |
* | "Input tokens" |
**/
const usage_metric_tokens_in = /** @type {__ParaglideOptionalMessage<Usage_Metric_Tokens_InInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_metric_tokens_in", () => /** @type {LocalizedString} */ (`輸入 tokens`), () => /** @type {LocalizedString} */ (`Input tokens`), () => /** @type {LocalizedString} */ (`Tokens de entrada`), () => /** @type {LocalizedString} */ (`入力トークン`)));
export { usage_metric_tokens_in as "usage_metric_tokens_in" };

/** @typedef {{}} Usage_Metric_Tokens_OutInputs */

/**
* | output |
* | --- |
* | "Output tokens" |
**/
const usage_metric_tokens_out = /** @type {__ParaglideOptionalMessage<Usage_Metric_Tokens_OutInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_metric_tokens_out", () => /** @type {LocalizedString} */ (`輸出 tokens`), () => /** @type {LocalizedString} */ (`Output tokens`), () => /** @type {LocalizedString} */ (`Tokens de salida`), () => /** @type {LocalizedString} */ (`出力トークン`)));
export { usage_metric_tokens_out as "usage_metric_tokens_out" };

/** @typedef {{}} Usage_Metric_Tokens_TotalInputs */

/**
* | output |
* | --- |
* | "Total tokens" |
**/
const usage_metric_tokens_total = /** @type {__ParaglideOptionalMessage<Usage_Metric_Tokens_TotalInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_metric_tokens_total", () => /** @type {LocalizedString} */ (`總 tokens`), () => /** @type {LocalizedString} */ (`Total tokens`), () => /** @type {LocalizedString} */ (`Tokens totales`), () => /** @type {LocalizedString} */ (`合計トークン`)));
export { usage_metric_tokens_total as "usage_metric_tokens_total" };

/** @typedef {{}} Usage_MonthInputs */

/**
* | output |
* | --- |
* | "This month" |
**/
const usage_month = /** @type {__ParaglideOptionalMessage<Usage_MonthInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_month", () => /** @type {LocalizedString} */ (`本月用量`), () => /** @type {LocalizedString} */ (`This month`), () => /** @type {LocalizedString} */ (`Este mes`), () => /** @type {LocalizedString} */ (`今月`)));
export { usage_month as "usage_month" };

/** @typedef {{}} Usage_Month_EmptyInputs */

/**
* | output |
* | --- |
* | "No usage this month yet." |
**/
const usage_month_empty = /** @type {__ParaglideOptionalMessage<Usage_Month_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_month_empty", () => /** @type {LocalizedString} */ (`本月尚無用量。`), () => /** @type {LocalizedString} */ (`No usage this month yet.`), () => /** @type {LocalizedString} */ (`Aún no hay uso este mes.`), () => /** @type {LocalizedString} */ (`今月の使用量はまだありません。`)));
export { usage_month_empty as "usage_month_empty" };

/** @typedef {{ month: NonNullable<unknown> }} Usage_Month_LabelInputs */

/**
* | output |
* | --- |
* | "{month} (UTC)" |
**/
const usage_month_label = /** @type {__ParaglideMessage<Usage_Month_LabelInputs>} */ (/* @__PURE__ */ __paraglideMessage("usage_month_label", i => /** @type {LocalizedString} */ (`${i?.month}（UTC）`), i => /** @type {LocalizedString} */ (`${i?.month} (UTC)`), i => /** @type {LocalizedString} */ (`${i?.month} (UTC)`), i => /** @type {LocalizedString} */ (`${i?.month}（UTC）`)));
export { usage_month_label as "usage_month_label" };

/** @typedef {{}} Usage_Month_SubtitleInputs */

/**
* | output |
* | --- |
* | "LLM usage and spend attributed to your account, accumulated on the UTC calendar month." |
**/
const usage_month_subtitle = /** @type {__ParaglideOptionalMessage<Usage_Month_SubtitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_month_subtitle", () => /** @type {LocalizedString} */ (`記在你帳上的本月 LLM 用量與花費，依 UTC 月曆累計。`), () => /** @type {LocalizedString} */ (`LLM usage and spend attributed to your account, accumulated on the UTC calendar month.`), () => /** @type {LocalizedString} */ (`Uso y gasto de LLM atribuidos a tu cuenta, acumulados en el mes calendario UTC.`), () => /** @type {LocalizedString} */ (`あなたのアカウントに紐づく今月の LLM 使用量と支出（UTC の暦月で累計）。`)));
export { usage_month_subtitle as "usage_month_subtitle" };

/** @typedef {{}} Usage_Month_TitleInputs */

/**
* | output |
* | --- |
* | "This month's spend" |
**/
const usage_month_title = /** @type {__ParaglideOptionalMessage<Usage_Month_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_month_title", () => /** @type {LocalizedString} */ (`本月花費`), () => /** @type {LocalizedString} */ (`This month's spend`), () => /** @type {LocalizedString} */ (`Gasto de este mes`), () => /** @type {LocalizedString} */ (`今月の支出`)));
export { usage_month_title as "usage_month_title" };

/** @typedef {{}} Usage_No_KeysInputs */

/**
* | output |
* | --- |
* | "You have no API keys yet. This panel only tracks usage on your own keys, so it starts recording once you add one." |
**/
const usage_no_keys = /** @type {__ParaglideOptionalMessage<Usage_No_KeysInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_no_keys", () => /** @type {LocalizedString} */ (`你還沒有自備 API key。這裡只記錄你自己的 key 用掉的量，新增 key 之後就會開始記錄。`), () => /** @type {LocalizedString} */ (`You have no API keys yet. This panel only tracks usage on your own keys, so it starts recording once you add one.`), () => /** @type {LocalizedString} */ (`Aún no tienes keys de API propias. Este panel solo registra el uso de tus propias keys y empieza a registrar cuando agregues una.`), () => /** @type {LocalizedString} */ (`API キーはまだありません。このパネルは自分のキーの使用量のみを記録するため、キーを追加すると記録が始まります。`)));
export { usage_no_keys as "usage_no_keys" };

/** @typedef {{}} Usage_No_Keys_ActionInputs */

/**
* | output |
* | --- |
* | "Add an API key" |
**/
const usage_no_keys_action = /** @type {__ParaglideOptionalMessage<Usage_No_Keys_ActionInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_no_keys_action", () => /** @type {LocalizedString} */ (`前往新增 API key`), () => /** @type {LocalizedString} */ (`Add an API key`), () => /** @type {LocalizedString} */ (`Agregar una key de API`), () => /** @type {LocalizedString} */ (`API キーを追加`)));
export { usage_no_keys_action as "usage_no_keys_action" };

/** @typedef {{}} Usage_No_QuotaInputs */

/**
* | output |
* | --- |
* | "No quota set" |
**/
const usage_no_quota = /** @type {__ParaglideOptionalMessage<Usage_No_QuotaInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_no_quota", () => /** @type {LocalizedString} */ (`未設定額度`), () => /** @type {LocalizedString} */ (`No quota set`), () => /** @type {LocalizedString} */ (`Sin cuota`), () => /** @type {LocalizedString} */ (`クォータ未設定`)));
export { usage_no_quota as "usage_no_quota" };

/** @typedef {{ quota: NonNullable<unknown> }} Usage_Of_QuotaInputs */

/**
* | output |
* | --- |
* | "quota {quota} tokens" |
**/
const usage_of_quota = /** @type {__ParaglideMessage<Usage_Of_QuotaInputs>} */ (/* @__PURE__ */ __paraglideMessage("usage_of_quota", i => /** @type {LocalizedString} */ (`額度 ${i?.quota} tokens`), i => /** @type {LocalizedString} */ (`quota ${i?.quota} tokens`), i => /** @type {LocalizedString} */ (`cuota ${i?.quota} tokens`), i => /** @type {LocalizedString} */ (`クォータ ${i?.quota} トークン`)));
export { usage_of_quota as "usage_of_quota" };

/** @typedef {{}} Usage_Owner_PlatformInputs */

/**
* | output |
* | --- |
* | "Platform key" |
**/
const usage_owner_platform = /** @type {__ParaglideOptionalMessage<Usage_Owner_PlatformInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_owner_platform", () => /** @type {LocalizedString} */ (`平台 key`), () => /** @type {LocalizedString} */ (`Platform key`), () => /** @type {LocalizedString} */ (`Key de plataforma`), () => /** @type {LocalizedString} */ (`プラットフォームキー`)));
export { usage_owner_platform as "usage_owner_platform" };

/** @typedef {{}} Usage_Panel_TitleInputs */

/**
* | output |
* | --- |
* | "LLM usage" |
**/
const usage_panel_title = /** @type {__ParaglideOptionalMessage<Usage_Panel_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_panel_title", () => /** @type {LocalizedString} */ (`LLM 用量`), () => /** @type {LocalizedString} */ (`LLM usage`), () => /** @type {LocalizedString} */ (`Uso de LLM`), () => /** @type {LocalizedString} */ (`LLM 使用量`)));
export { usage_panel_title as "usage_panel_title" };

/** @typedef {{ percent: NonNullable<unknown> }} Usage_PercentInputs */

/**
* | output |
* | --- |
* | "{percent}% used" |
**/
const usage_percent = /** @type {__ParaglideMessage<Usage_PercentInputs>} */ (/* @__PURE__ */ __paraglideMessage("usage_percent", i => /** @type {LocalizedString} */ (`已使用 ${i?.percent}%`), i => /** @type {LocalizedString} */ (`${i?.percent}% used`), i => /** @type {LocalizedString} */ (`${i?.percent}% usado`), i => /** @type {LocalizedString} */ (`${i?.percent}% 使用`)));
export { usage_percent as "usage_percent" };

/** @typedef {{}} Usage_Quota_InvalidInputs */

/**
* | output |
* | --- |
* | "Enter a whole number of at least 1,000 tokens." |
**/
const usage_quota_invalid = /** @type {__ParaglideOptionalMessage<Usage_Quota_InvalidInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_quota_invalid", () => /** @type {LocalizedString} */ (`額度請填整數，至少 1,000 tokens。`), () => /** @type {LocalizedString} */ (`Enter a whole number of at least 1,000 tokens.`), () => /** @type {LocalizedString} */ (`Escribe un número entero de al menos 1.000 tokens.`), () => /** @type {LocalizedString} */ (`1,000 トークン以上の整数を入力してください。`)));
export { usage_quota_invalid as "usage_quota_invalid" };

/** @typedef {{}} Usage_Quota_LabelInputs */

/**
* | output |
* | --- |
* | "Monthly quota (tokens)" |
**/
const usage_quota_label = /** @type {__ParaglideOptionalMessage<Usage_Quota_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_quota_label", () => /** @type {LocalizedString} */ (`每月額度（tokens）`), () => /** @type {LocalizedString} */ (`Monthly quota (tokens)`), () => /** @type {LocalizedString} */ (`Cuota mensual (tokens)`), () => /** @type {LocalizedString} */ (`月次クォータ（トークン）`)));
export { usage_quota_label as "usage_quota_label" };

/** @typedef {{}} Usage_Quota_RemoveInputs */

/**
* | output |
* | --- |
* | "Remove quota" |
**/
const usage_quota_remove = /** @type {__ParaglideOptionalMessage<Usage_Quota_RemoveInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_quota_remove", () => /** @type {LocalizedString} */ (`移除額度`), () => /** @type {LocalizedString} */ (`Remove quota`), () => /** @type {LocalizedString} */ (`Quitar cuota`), () => /** @type {LocalizedString} */ (`クォータを削除`)));
export { usage_quota_remove as "usage_quota_remove" };

/** @typedef {{ from: NonNullable<unknown>, to: NonNullable<unknown> }} Usage_RangeInputs */

/**
* | output |
* | --- |
* | "{from} to {to}" |
**/
const usage_range = /** @type {__ParaglideMessage<Usage_RangeInputs>} */ (/* @__PURE__ */ __paraglideMessage("usage_range", i => /** @type {LocalizedString} */ (`${i?.from} 至 ${i?.to}`), i => /** @type {LocalizedString} */ (`${i?.from} to ${i?.to}`), i => /** @type {LocalizedString} */ (`${i?.from} a ${i?.to}`), i => /** @type {LocalizedString} */ (`${i?.from} 〜 ${i?.to}`)));
export { usage_range as "usage_range" };

/** @typedef {{ date: NonNullable<unknown> }} Usage_ResetsInputs */

/**
* | output |
* | --- |
* | "Resets {date}" |
**/
const usage_resets = /** @type {__ParaglideMessage<Usage_ResetsInputs>} */ (/* @__PURE__ */ __paraglideMessage("usage_resets", i => /** @type {LocalizedString} */ (`${i?.date} 重置`), i => /** @type {LocalizedString} */ (`Resets ${i?.date}`), i => /** @type {LocalizedString} */ (`Se reinicia el ${i?.date}`), i => /** @type {LocalizedString} */ (`${i?.date} にリセット`)));
export { usage_resets as "usage_resets" };

/** @typedef {{}} Usage_RetryInputs */

/**
* | output |
* | --- |
* | "Retry" |
**/
const usage_retry = /** @type {__ParaglideOptionalMessage<Usage_RetryInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_retry", () => /** @type {LocalizedString} */ (`重試`), () => /** @type {LocalizedString} */ (`Retry`), () => /** @type {LocalizedString} */ (`Reintentar`), () => /** @type {LocalizedString} */ (`再試行`)));
export { usage_retry as "usage_retry" };

/** @typedef {{}} Usage_Source_AllInputs */

/**
* | output |
* | --- |
* | "All" |
**/
const usage_source_all = /** @type {__ParaglideOptionalMessage<Usage_Source_AllInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_source_all", () => /** @type {LocalizedString} */ (`全部`), () => /** @type {LocalizedString} */ (`All`), () => /** @type {LocalizedString} */ (`Todo`), () => /** @type {LocalizedString} */ (`すべて`)));
export { usage_source_all as "usage_source_all" };

/** @typedef {{}} Usage_Source_LabelInputs */

/**
* | output |
* | --- |
* | "Source pool" |
**/
const usage_source_label = /** @type {__ParaglideOptionalMessage<Usage_Source_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_source_label", () => /** @type {LocalizedString} */ (`來源池`), () => /** @type {LocalizedString} */ (`Source pool`), () => /** @type {LocalizedString} */ (`Pool de origen`), () => /** @type {LocalizedString} */ (`ソースプール`)));
export { usage_source_label as "usage_source_label" };

/** @typedef {{}} Usage_Source_PlatformInputs */

/**
* | output |
* | --- |
* | "Platform keys" |
**/
const usage_source_platform = /** @type {__ParaglideOptionalMessage<Usage_Source_PlatformInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_source_platform", () => /** @type {LocalizedString} */ (`平台 key`), () => /** @type {LocalizedString} */ (`Platform keys`), () => /** @type {LocalizedString} */ (`Keys de plataforma`), () => /** @type {LocalizedString} */ (`プラットフォームキー`)));
export { usage_source_platform as "usage_source_platform" };

/** @typedef {{}} Usage_Source_TeacherInputs */

/**
* | output |
* | --- |
* | "Teacher keys" |
**/
const usage_source_teacher = /** @type {__ParaglideOptionalMessage<Usage_Source_TeacherInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_source_teacher", () => /** @type {LocalizedString} */ (`老師 key`), () => /** @type {LocalizedString} */ (`Teacher keys`), () => /** @type {LocalizedString} */ (`Keys de profesores`), () => /** @type {LocalizedString} */ (`教師キー`)));
export { usage_source_teacher as "usage_source_teacher" };

/** @typedef {{ platform: NonNullable<unknown>, platformPct: NonNullable<unknown>, teacher: NonNullable<unknown>, teacherPct: NonNullable<unknown> }} Usage_SplitInputs */

/**
* | output |
* | --- |
* | "Platform keys {platform} ({platformPct}%) · Teacher keys {teacher} ({teacherPct}%)" |
**/
const usage_split = /** @type {__ParaglideMessage<Usage_SplitInputs>} */ (/* @__PURE__ */ __paraglideMessage("usage_split", i => /** @type {LocalizedString} */ (`平台 key ${i?.platform}（${i?.platformPct}%）· 老師 key ${i?.teacher}（${i?.teacherPct}%）`), i => /** @type {LocalizedString} */ (`Platform keys ${i?.platform} (${i?.platformPct}%) · Teacher keys ${i?.teacher} (${i?.teacherPct}%)`), i => /** @type {LocalizedString} */ (`Keys de plataforma ${i?.platform} (${i?.platformPct}%) · Keys de profesores ${i?.teacher} (${i?.teacherPct}%)`), i => /** @type {LocalizedString} */ (`プラットフォームキー ${i?.platform}（${i?.platformPct}%）· 教師キー ${i?.teacher}（${i?.teacherPct}%）`)));
export { usage_split as "usage_split" };

/** @typedef {{}} Usage_Threshold_EmailedInputs */

/**
* | output |
* | --- |
* | "Email sent" |
**/
const usage_threshold_emailed = /** @type {__ParaglideOptionalMessage<Usage_Threshold_EmailedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_threshold_emailed", () => /** @type {LocalizedString} */ (`已寄出通知`), () => /** @type {LocalizedString} */ (`Email sent`), () => /** @type {LocalizedString} */ (`Correo enviado`), () => /** @type {LocalizedString} */ (`メール送信済み`)));
export { usage_threshold_emailed as "usage_threshold_emailed" };

/** @typedef {{}} Usage_Threshold_PendingInputs */

/**
* | output |
* | --- |
* | "Reached, email pending" |
**/
const usage_threshold_pending = /** @type {__ParaglideOptionalMessage<Usage_Threshold_PendingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_threshold_pending", () => /** @type {LocalizedString} */ (`已到達，待寄送`), () => /** @type {LocalizedString} */ (`Reached, email pending`), () => /** @type {LocalizedString} */ (`Alcanzado, correo pendiente`), () => /** @type {LocalizedString} */ (`到達済み、送信待ち`)));
export { usage_threshold_pending as "usage_threshold_pending" };

/** @typedef {{}} Usage_Threshold_WaitingInputs */

/**
* | output |
* | --- |
* | "Not reached" |
**/
const usage_threshold_waiting = /** @type {__ParaglideOptionalMessage<Usage_Threshold_WaitingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_threshold_waiting", () => /** @type {LocalizedString} */ (`未到達`), () => /** @type {LocalizedString} */ (`Not reached`), () => /** @type {LocalizedString} */ (`No alcanzado`), () => /** @type {LocalizedString} */ (`未到達`)));
export { usage_threshold_waiting as "usage_threshold_waiting" };

/** @typedef {{}} Usage_TitleInputs */

/**
* | output |
* | --- |
* | "Usage" |
**/
const usage_title = /** @type {__ParaglideOptionalMessage<Usage_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_title", () => /** @type {LocalizedString} */ (`用量`), () => /** @type {LocalizedString} */ (`Usage`), () => /** @type {LocalizedString} */ (`Uso`), () => /** @type {LocalizedString} */ (`使用量`)));
export { usage_title as "usage_title" };

/** @typedef {{ tokens: NonNullable<unknown>, requests: NonNullable<unknown> }} Usage_TokensInputs */

/**
* | output |
* | --- |
* | "{tokens} tokens · {requests} turns" |
**/
const usage_tokens = /** @type {__ParaglideMessage<Usage_TokensInputs>} */ (/* @__PURE__ */ __paraglideMessage("usage_tokens", i => /** @type {LocalizedString} */ (`${i?.tokens} tokens · ${i?.requests} 輪對話`), i => /** @type {LocalizedString} */ (`${i?.tokens} tokens · ${i?.requests} turns`), i => /** @type {LocalizedString} */ (`${i?.tokens} tokens · ${i?.requests} turnos`), i => /** @type {LocalizedString} */ (`${i?.tokens} トークン · ${i?.requests} ラウンド`)));
export { usage_tokens as "usage_tokens" };

/** @typedef {{}} Verify_Account_CaptionInputs */

/**
* | output |
* | --- |
* | "This link belongs to the account:" |
**/
const verify_account_caption = /** @type {__ParaglideOptionalMessage<Verify_Account_CaptionInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_account_caption", () => /** @type {LocalizedString} */ (`這個連結屬於以下帳號：`), () => /** @type {LocalizedString} */ (`This link belongs to the account:`), () => /** @type {LocalizedString} */ (`Este enlace pertenece a la cuenta:`), () => /** @type {LocalizedString} */ (`このリンクは次のアカウントのものです：`)));
export { verify_account_caption as "verify_account_caption" };

/** @typedef {{}} Verify_Account_WarningInputs */

/**
* | output |
* | --- |
* | "If you did not register this account, do not verify it." |
**/
const verify_account_warning = /** @type {__ParaglideOptionalMessage<Verify_Account_WarningInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_account_warning", () => /** @type {LocalizedString} */ (`如果這個帳號不是你註冊的，請不要按驗證。`), () => /** @type {LocalizedString} */ (`If you did not register this account, do not verify it.`), () => /** @type {LocalizedString} */ (`Si no registraste esta cuenta, no la verifiques.`), () => /** @type {LocalizedString} */ (`このアカウントを登録した覚えがない場合は、認証しないでください。`)));
export { verify_account_warning as "verify_account_warning" };

/** @typedef {{}} Verify_Bind_DoneInputs */

/**
* | output |
* | --- |
* | "This email is linked. You can now sign in with email and password." |
**/
const verify_bind_done = /** @type {__ParaglideOptionalMessage<Verify_Bind_DoneInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_bind_done", () => /** @type {LocalizedString} */ (`這個信箱已綁定，之後可以用 Email＋密碼登入。`), () => /** @type {LocalizedString} */ (`This email is linked. You can now sign in with email and password.`), () => /** @type {LocalizedString} */ (`Este correo quedó vinculado. Ya puedes iniciar sesión con correo y contraseña.`), () => /** @type {LocalizedString} */ (`このメールアドレスを紐付けました。メールアドレス＋パスワードでサインインできるようになります。`)));
export { verify_bind_done as "verify_bind_done" };

/** @typedef {{}} Verify_Bind_HintInputs */

/**
* | output |
* | --- |
* | "This link adds this address as the account sign-in email. If you did not request it, just close this page." |
**/
const verify_bind_hint = /** @type {__ParaglideOptionalMessage<Verify_Bind_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_bind_hint", () => /** @type {LocalizedString} */ (`這個連結會把這個地址加為帳號的登入信箱。如果不是你申請的，請直接關閉這個頁面。`), () => /** @type {LocalizedString} */ (`This link adds this address as the account sign-in email. If you did not request it, just close this page.`), () => /** @type {LocalizedString} */ (`Este enlace añade esta dirección como correo de acceso de la cuenta. Si no lo solicitaste, cierra esta página.`), () => /** @type {LocalizedString} */ (`このリンクを開くと、このアドレスがアカウントのサインイン用メールアドレスとして追加されます。心当たりがない場合は、このページを閉じてください。`)));
export { verify_bind_hint as "verify_bind_hint" };

/** @typedef {{}} Verify_Bind_SubmitInputs */

/**
* | output |
* | --- |
* | "Finish linking" |
**/
const verify_bind_submit = /** @type {__ParaglideOptionalMessage<Verify_Bind_SubmitInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_bind_submit", () => /** @type {LocalizedString} */ (`完成綁定`), () => /** @type {LocalizedString} */ (`Finish linking`), () => /** @type {LocalizedString} */ (`Terminar la vinculación`), () => /** @type {LocalizedString} */ (`紐付けを完了`)));
export { verify_bind_submit as "verify_bind_submit" };

/** @typedef {{}} Verify_Bind_TitleInputs */

/**
* | output |
* | --- |
* | "Confirm linking this email" |
**/
const verify_bind_title = /** @type {__ParaglideOptionalMessage<Verify_Bind_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_bind_title", () => /** @type {LocalizedString} */ (`確認綁定信箱`), () => /** @type {LocalizedString} */ (`Confirm linking this email`), () => /** @type {LocalizedString} */ (`Confirmar la vinculación del correo`), () => /** @type {LocalizedString} */ (`メールアドレスの紐付けを確認`)));
export { verify_bind_title as "verify_bind_title" };