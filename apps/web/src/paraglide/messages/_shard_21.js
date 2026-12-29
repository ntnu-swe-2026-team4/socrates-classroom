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

/** @typedef {{}} Settings_Keys_Limit_InvalidInputs */

/**
* | output |
* | --- |
* | "Enter a whole number from 1 to 100, or leave it empty" |
**/
const settings_keys_limit_invalid = /** @type {__ParaglideOptionalMessage<Settings_Keys_Limit_InvalidInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_limit_invalid", () => /** @type {LocalizedString} */ (`需為 1–100 的整數，或留空`), () => /** @type {LocalizedString} */ (`Enter a whole number from 1 to 100, or leave it empty`), () => /** @type {LocalizedString} */ (`Un número entero del 1 al 100, o déjalo vacío`), () => /** @type {LocalizedString} */ (`1〜100 の整数を入力するか、空欄にしてください`)));
export { settings_keys_limit_invalid as "settings_keys_limit_invalid" };

/** @typedef {{ n: NonNullable<unknown> }} Settings_Keys_ModelsInputs */

/**
* | output |
* | --- |
* | "{n} models" |
**/
const settings_keys_models = /** @type {__ParaglideMessage<Settings_Keys_ModelsInputs>} */ (/* @__PURE__ */ __paraglideMessage("settings_keys_models", i => /** @type {LocalizedString} */ (`${i?.n} 個模型`), i => /** @type {LocalizedString} */ (`${i?.n} models`), i => /** @type {LocalizedString} */ (`${i?.n} modelos`), i => /** @type {LocalizedString} */ (`${i?.n} モデル`)));
export { settings_keys_models as "settings_keys_models" };

/** @typedef {{ cost: NonNullable<unknown>, tokens: NonNullable<unknown> }} Settings_Keys_Month_UsageInputs */

/**
* | output |
* | --- |
* | "~{cost} USD this month ({tokens} tokens)" |
**/
const settings_keys_month_usage = /** @type {__ParaglideMessage<Settings_Keys_Month_UsageInputs>} */ (/* @__PURE__ */ __paraglideMessage("settings_keys_month_usage", i => /** @type {LocalizedString} */ (`本月約 ${i?.cost} USD（${i?.tokens} tokens）`), i => /** @type {LocalizedString} */ (`~${i?.cost} USD this month (${i?.tokens} tokens)`), i => /** @type {LocalizedString} */ (`~${i?.cost} USD este mes (${i?.tokens} tokens)`), i => /** @type {LocalizedString} */ (`今月約 ${i?.cost} USD（${i?.tokens} トークン）`)));
export { settings_keys_month_usage as "settings_keys_month_usage" };

/** @typedef {{}} Settings_Keys_New_KeyInputs */

/**
* | output |
* | --- |
* | "Enter a new key" |
**/
const settings_keys_new_key = /** @type {__ParaglideOptionalMessage<Settings_Keys_New_KeyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_new_key", () => /** @type {LocalizedString} */ (`輸入新的金鑰`), () => /** @type {LocalizedString} */ (`Enter a new key`), () => /** @type {LocalizedString} */ (`Introducir una clave nueva`), () => /** @type {LocalizedString} */ (`新しいキーを入力`)));
export { settings_keys_new_key as "settings_keys_new_key" };

/** @typedef {{}} Settings_Keys_No_ModelInputs */

/**
* | output |
* | --- |
* | "No matching model" |
**/
const settings_keys_no_model = /** @type {__ParaglideOptionalMessage<Settings_Keys_No_ModelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_no_model", () => /** @type {LocalizedString} */ (`找不到符合的模型`), () => /** @type {LocalizedString} */ (`No matching model`), () => /** @type {LocalizedString} */ (`Ningún modelo coincide`), () => /** @type {LocalizedString} */ (`一致するモデルがありません`)));
export { settings_keys_no_model as "settings_keys_no_model" };

/** @typedef {{ q: NonNullable<unknown> }} Settings_Keys_No_ProviderInputs */

/**
* | output |
* | --- |
* | "Nothing called “{q}”" |
**/
const settings_keys_no_provider = /** @type {__ParaglideMessage<Settings_Keys_No_ProviderInputs>} */ (/* @__PURE__ */ __paraglideMessage("settings_keys_no_provider", i => /** @type {LocalizedString} */ (`找不到「${i?.q}」`), i => /** @type {LocalizedString} */ (`Nothing called “${i?.q}”`), i => /** @type {LocalizedString} */ (`Nada llamado «${i?.q}»`), i => /** @type {LocalizedString} */ (`「${i?.q}」というものは見つかりません`)));
export { settings_keys_no_provider as "settings_keys_no_provider" };

/** @typedef {{}} Settings_Keys_One_ModelInputs */

/**
* | output |
* | --- |
* | "1 model" |
**/
const settings_keys_one_model = /** @type {__ParaglideOptionalMessage<Settings_Keys_One_ModelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_one_model", () => /** @type {LocalizedString} */ (`1 個模型`), () => /** @type {LocalizedString} */ (`1 model`), () => /** @type {LocalizedString} */ (`1 modelo`), () => /** @type {LocalizedString} */ (`1 モデル`)));
export { settings_keys_one_model as "settings_keys_one_model" };

/** @typedef {{}} Settings_Keys_PlaceholderInputs */

/**
* | output |
* | --- |
* | "Paste the key your provider gave you" |
**/
const settings_keys_placeholder = /** @type {__ParaglideOptionalMessage<Settings_Keys_PlaceholderInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_placeholder", () => /** @type {LocalizedString} */ (`貼上服務商給你的 API key`), () => /** @type {LocalizedString} */ (`Paste the key your provider gave you`), () => /** @type {LocalizedString} */ (`Pega la clave que te dio tu proveedor`), () => /** @type {LocalizedString} */ (`プロバイダーから発行されたキーを貼り付け`)));
export { settings_keys_placeholder as "settings_keys_placeholder" };

/** @typedef {{}} Settings_Keys_PlatformInputs */

/**
* | output |
* | --- |
* | "Platform models (final fallback)" |
**/
const settings_keys_platform = /** @type {__ParaglideOptionalMessage<Settings_Keys_PlatformInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_platform", () => /** @type {LocalizedString} */ (`平台模型（最後備援）`), () => /** @type {LocalizedString} */ (`Platform models (final fallback)`), () => /** @type {LocalizedString} */ (`Modelos de la plataforma (último recurso)`), () => /** @type {LocalizedString} */ (`プラットフォームモデル（最終フォールバック）`)));
export { settings_keys_platform as "settings_keys_platform" };

/** @typedef {{}} Settings_Keys_PriorityInputs */

/**
* | output |
* | --- |
* | "Priority order" |
**/
const settings_keys_priority = /** @type {__ParaglideOptionalMessage<Settings_Keys_PriorityInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_priority", () => /** @type {LocalizedString} */ (`使用順序`), () => /** @type {LocalizedString} */ (`Priority order`), () => /** @type {LocalizedString} */ (`Orden de prioridad`), () => /** @type {LocalizedString} */ (`使用順序`)));
export { settings_keys_priority as "settings_keys_priority" };

/** @typedef {{ n: NonNullable<unknown> }} Settings_Keys_Provider_LimitInputs */

/**
* | output |
* | --- |
* | "Total limit {n}" |
**/
const settings_keys_provider_limit = /** @type {__ParaglideMessage<Settings_Keys_Provider_LimitInputs>} */ (/* @__PURE__ */ __paraglideMessage("settings_keys_provider_limit", i => /** @type {LocalizedString} */ (`總上限 ${i?.n}`), i => /** @type {LocalizedString} */ (`Total limit ${i?.n}`), i => /** @type {LocalizedString} */ (`Límite total ${i?.n}`), i => /** @type {LocalizedString} */ (`合計上限 ${i?.n}`)));
export { settings_keys_provider_limit as "settings_keys_provider_limit" };

/** @typedef {{}} Settings_Keys_Provider_Limit_EditInputs */

/**
* | output |
* | --- |
* | "Edit the provider's total concurrency cap" |
**/
const settings_keys_provider_limit_edit = /** @type {__ParaglideOptionalMessage<Settings_Keys_Provider_Limit_EditInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_provider_limit_edit", () => /** @type {LocalizedString} */ (`編輯 provider 總併發上限`), () => /** @type {LocalizedString} */ (`Edit the provider's total concurrency cap`), () => /** @type {LocalizedString} */ (`Editar el tope total de simultaneidad del proveedor`), () => /** @type {LocalizedString} */ (`プロバイダーの合計同時実行上限を編集`)));
export { settings_keys_provider_limit_edit as "settings_keys_provider_limit_edit" };

/** @typedef {{}} Settings_Keys_Provider_Limit_NoneInputs */

/**
* | output |
* | --- |
* | "No total limit" |
**/
const settings_keys_provider_limit_none = /** @type {__ParaglideOptionalMessage<Settings_Keys_Provider_Limit_NoneInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_provider_limit_none", () => /** @type {LocalizedString} */ (`無總上限`), () => /** @type {LocalizedString} */ (`No total limit`), () => /** @type {LocalizedString} */ (`Sin límite total`), () => /** @type {LocalizedString} */ (`合計上限なし`)));
export { settings_keys_provider_limit_none as "settings_keys_provider_limit_none" };

/** @typedef {{}} Settings_Keys_Provider_Limit_SaveInputs */

/**
* | output |
* | --- |
* | "Save the total concurrency cap" |
**/
const settings_keys_provider_limit_save = /** @type {__ParaglideOptionalMessage<Settings_Keys_Provider_Limit_SaveInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_provider_limit_save", () => /** @type {LocalizedString} */ (`儲存總併發上限`), () => /** @type {LocalizedString} */ (`Save the total concurrency cap`), () => /** @type {LocalizedString} */ (`Guardar el tope total de simultaneidad`), () => /** @type {LocalizedString} */ (`合計同時実行上限を保存`)));
export { settings_keys_provider_limit_save as "settings_keys_provider_limit_save" };

/** @typedef {{ n: NonNullable<unknown> }} Settings_Keys_QuotaInputs */

/**
* | output |
* | --- |
* | "Quota {n} USD" |
**/
const settings_keys_quota = /** @type {__ParaglideMessage<Settings_Keys_QuotaInputs>} */ (/* @__PURE__ */ __paraglideMessage("settings_keys_quota", i => /** @type {LocalizedString} */ (`額度 ${i?.n} USD`), i => /** @type {LocalizedString} */ (`Quota ${i?.n} USD`), i => /** @type {LocalizedString} */ (`Cuota ${i?.n} USD`), i => /** @type {LocalizedString} */ (`クォータ ${i?.n} USD`)));
export { settings_keys_quota as "settings_keys_quota" };

/** @typedef {{}} Settings_Keys_Quota_EditInputs */

/**
* | output |
* | --- |
* | "Edit the quota (USD)" |
**/
const settings_keys_quota_edit = /** @type {__ParaglideOptionalMessage<Settings_Keys_Quota_EditInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_quota_edit", () => /** @type {LocalizedString} */ (`編輯額度（USD）`), () => /** @type {LocalizedString} */ (`Edit the quota (USD)`), () => /** @type {LocalizedString} */ (`Editar la cuota (USD)`), () => /** @type {LocalizedString} */ (`クォータ（USD）を編集`)));
export { settings_keys_quota_edit as "settings_keys_quota_edit" };

/** @typedef {{}} Settings_Keys_Quota_InvalidInputs */

/**
* | output |
* | --- |
* | "Enter a positive amount in USD, or leave it empty" |
**/
const settings_keys_quota_invalid = /** @type {__ParaglideOptionalMessage<Settings_Keys_Quota_InvalidInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_quota_invalid", () => /** @type {LocalizedString} */ (`需為正數金額（USD），或留空`), () => /** @type {LocalizedString} */ (`Enter a positive amount in USD, or leave it empty`), () => /** @type {LocalizedString} */ (`Introduce un importe positivo en USD, o déjalo vacío`), () => /** @type {LocalizedString} */ (`正の金額（USD）を入力するか、空欄にしてください`)));
export { settings_keys_quota_invalid as "settings_keys_quota_invalid" };

/** @typedef {{}} Settings_Keys_Quota_NoneInputs */

/**
* | output |
* | --- |
* | "No quota" |
**/
const settings_keys_quota_none = /** @type {__ParaglideOptionalMessage<Settings_Keys_Quota_NoneInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_quota_none", () => /** @type {LocalizedString} */ (`無額度`), () => /** @type {LocalizedString} */ (`No quota`), () => /** @type {LocalizedString} */ (`Sin cuota`), () => /** @type {LocalizedString} */ (`クォータなし`)));
export { settings_keys_quota_none as "settings_keys_quota_none" };

/** @typedef {{}} Settings_Keys_Quota_SaveInputs */

/**
* | output |
* | --- |
* | "Save the quota" |
**/
const settings_keys_quota_save = /** @type {__ParaglideOptionalMessage<Settings_Keys_Quota_SaveInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_quota_save", () => /** @type {LocalizedString} */ (`儲存額度`), () => /** @type {LocalizedString} */ (`Save the quota`), () => /** @type {LocalizedString} */ (`Guardar la cuota`), () => /** @type {LocalizedString} */ (`クォータを保存`)));
export { settings_keys_quota_save as "settings_keys_quota_save" };

/** @typedef {{}} Settings_Keys_Quota_WindowInputs */

/**
* | output |
* | --- |
* | "Quota window" |
**/
const settings_keys_quota_window = /** @type {__ParaglideOptionalMessage<Settings_Keys_Quota_WindowInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_quota_window", () => /** @type {LocalizedString} */ (`額度窗口`), () => /** @type {LocalizedString} */ (`Quota window`), () => /** @type {LocalizedString} */ (`Ventana de cuota`), () => /** @type {LocalizedString} */ (`クォータウィンドウ`)));
export { settings_keys_quota_window as "settings_keys_quota_window" };

/** @typedef {{}} Settings_Keys_Remove_ModelInputs */

/**
* | output |
* | --- |
* | "Remove model" |
**/
const settings_keys_remove_model = /** @type {__ParaglideOptionalMessage<Settings_Keys_Remove_ModelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_remove_model", () => /** @type {LocalizedString} */ (`移除模型`), () => /** @type {LocalizedString} */ (`Remove model`), () => /** @type {LocalizedString} */ (`Quitar modelo`), () => /** @type {LocalizedString} */ (`モデルを削除`)));
export { settings_keys_remove_model as "settings_keys_remove_model" };

/** @typedef {{}} Settings_Keys_ReplaceInputs */

/**
* | output |
* | --- |
* | "Replace key" |
**/
const settings_keys_replace = /** @type {__ParaglideOptionalMessage<Settings_Keys_ReplaceInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_replace", () => /** @type {LocalizedString} */ (`更換金鑰`), () => /** @type {LocalizedString} */ (`Replace key`), () => /** @type {LocalizedString} */ (`Cambiar clave`), () => /** @type {LocalizedString} */ (`キーを変更`)));
export { settings_keys_replace as "settings_keys_replace" };

/** @typedef {{}} Settings_Keys_Replace_KeyInputs */

/**
* | output |
* | --- |
* | "Replace key" |
**/
const settings_keys_replace_key = /** @type {__ParaglideOptionalMessage<Settings_Keys_Replace_KeyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_replace_key", () => /** @type {LocalizedString} */ (`更換 key`), () => /** @type {LocalizedString} */ (`Replace key`), () => /** @type {LocalizedString} */ (`Reemplazar clave`), () => /** @type {LocalizedString} */ (`キーを変更`)));
export { settings_keys_replace_key as "settings_keys_replace_key" };

/** @typedef {{}} Settings_Keys_ResponsibilityInputs */

/**
* | output |
* | --- |
* | "You are responsible for the data practices (retention, training use) of the providers you choose; the platform guarantees zero data retention only on its own..." |
**/
const settings_keys_responsibility = /** @type {__ParaglideOptionalMessage<Settings_Keys_ResponsibilityInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_responsibility", () => /** @type {LocalizedString} */ (`你選擇的 provider 之資料處理慣例（留存、訓練用途）由你自行確認並承擔；平台僅保證自身鏈路的零資料留存。`), () => /** @type {LocalizedString} */ (`You are responsible for the data practices (retention, training use) of the providers you choose; the platform guarantees zero data retention only on its own chain.`), () => /** @type {LocalizedString} */ (`Tú eres responsable de las prácticas de datos (retención, uso en entrenamiento) de los proveedores que elijas; la plataforma solo garantiza cero retención en su propia cadena.`), () => /** @type {LocalizedString} */ (`選択したプロバイダーのデータ取り扱い（保持、学習利用）はご自身で確認のうえ判断してください。プラットフォームがゼロデータ保持を保証するのは自社チェーンのみです。`)));
export { settings_keys_responsibility as "settings_keys_responsibility" };

/** @typedef {{ last4: NonNullable<unknown>, model: NonNullable<unknown> }} Settings_Keys_ReuseInputs */

/**
* | output |
* | --- |
* | "Reuse •••• {last4} ({model})" |
**/
const settings_keys_reuse = /** @type {__ParaglideMessage<Settings_Keys_ReuseInputs>} */ (/* @__PURE__ */ __paraglideMessage("settings_keys_reuse", i => /** @type {LocalizedString} */ (`沿用 •••• ${i?.last4}（${i?.model}）`), i => /** @type {LocalizedString} */ (`Reuse •••• ${i?.last4} (${i?.model})`), i => /** @type {LocalizedString} */ (`Reutilizar •••• ${i?.last4} (${i?.model})`), i => /** @type {LocalizedString} */ (`•••• ${i?.last4}（${i?.model}）を再利用`)));
export { settings_keys_reuse as "settings_keys_reuse" };

/** @typedef {{ n: NonNullable<unknown> }} Settings_Keys_RpmInputs */

/**
* | output |
* | --- |
* | "RPM {n}" |
**/
const settings_keys_rpm = /** @type {__ParaglideMessage<Settings_Keys_RpmInputs>} */ (/* @__PURE__ */ __paraglideMessage("settings_keys_rpm", i => /** @type {LocalizedString} */ (`RPM ${i?.n}`), i => /** @type {LocalizedString} */ (`RPM ${i?.n}`), i => /** @type {LocalizedString} */ (`RPM ${i?.n}`), i => /** @type {LocalizedString} */ (`RPM ${i?.n}`)));
export { settings_keys_rpm as "settings_keys_rpm" };

/** @typedef {{}} Settings_Keys_Rpm_EditInputs */

/**
* | output |
* | --- |
* | "Requests per minute cap (RPM)" |
**/
const settings_keys_rpm_edit = /** @type {__ParaglideOptionalMessage<Settings_Keys_Rpm_EditInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_rpm_edit", () => /** @type {LocalizedString} */ (`每分鐘請求上限（RPM）`), () => /** @type {LocalizedString} */ (`Requests per minute cap (RPM)`), () => /** @type {LocalizedString} */ (`Límite de solicitudes por minuto (RPM)`), () => /** @type {LocalizedString} */ (`1分間のリクエスト上限（RPM）`)));
export { settings_keys_rpm_edit as "settings_keys_rpm_edit" };

/** @typedef {{}} Settings_Keys_Rpm_InvalidInputs */

/**
* | output |
* | --- |
* | "Enter a whole number from 1 to 10000, or leave it empty" |
**/
const settings_keys_rpm_invalid = /** @type {__ParaglideOptionalMessage<Settings_Keys_Rpm_InvalidInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_rpm_invalid", () => /** @type {LocalizedString} */ (`需為 1–10000 的整數，或留空`), () => /** @type {LocalizedString} */ (`Enter a whole number from 1 to 10000, or leave it empty`), () => /** @type {LocalizedString} */ (`Un número entero del 1 al 10000, o déjalo vacío`), () => /** @type {LocalizedString} */ (`1〜10000 の整数を入力するか、空欄にしてください`)));
export { settings_keys_rpm_invalid as "settings_keys_rpm_invalid" };

/** @typedef {{}} Settings_Keys_Rpm_NoneInputs */

/**
* | output |
* | --- |
* | "No RPM cap" |
**/
const settings_keys_rpm_none = /** @type {__ParaglideOptionalMessage<Settings_Keys_Rpm_NoneInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_rpm_none", () => /** @type {LocalizedString} */ (`不限 RPM`), () => /** @type {LocalizedString} */ (`No RPM cap`), () => /** @type {LocalizedString} */ (`Sin límite de RPM`), () => /** @type {LocalizedString} */ (`RPM 上限なし`)));
export { settings_keys_rpm_none as "settings_keys_rpm_none" };

/** @typedef {{}} Settings_Keys_Rpm_SaveInputs */

/**
* | output |
* | --- |
* | "Save the RPM cap" |
**/
const settings_keys_rpm_save = /** @type {__ParaglideOptionalMessage<Settings_Keys_Rpm_SaveInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_rpm_save", () => /** @type {LocalizedString} */ (`儲存 RPM 上限`), () => /** @type {LocalizedString} */ (`Save the RPM cap`), () => /** @type {LocalizedString} */ (`Guardar el límite de RPM`), () => /** @type {LocalizedString} */ (`RPM 上限を保存`)));
export { settings_keys_rpm_save as "settings_keys_rpm_save" };

/** @typedef {{}} Settings_Keys_SaveInputs */

/**
* | output |
* | --- |
* | "Save key" |
**/
const settings_keys_save = /** @type {__ParaglideOptionalMessage<Settings_Keys_SaveInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_save", () => /** @type {LocalizedString} */ (`儲存金鑰`), () => /** @type {LocalizedString} */ (`Save key`), () => /** @type {LocalizedString} */ (`Guardar clave`), () => /** @type {LocalizedString} */ (`キーを保存`)));
export { settings_keys_save as "settings_keys_save" };

/** @typedef {{}} Settings_Keys_SavingInputs */

/**
* | output |
* | --- |
* | "Saving…" |
**/
const settings_keys_saving = /** @type {__ParaglideOptionalMessage<Settings_Keys_SavingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_saving", () => /** @type {LocalizedString} */ (`儲存中…`), () => /** @type {LocalizedString} */ (`Saving…`), () => /** @type {LocalizedString} */ (`Guardando…`), () => /** @type {LocalizedString} */ (`保存中…`)));
export { settings_keys_saving as "settings_keys_saving" };

/** @typedef {{}} Settings_Keys_Search_ModelInputs */

/**
* | output |
* | --- |
* | "Search models…" |
**/
const settings_keys_search_model = /** @type {__ParaglideOptionalMessage<Settings_Keys_Search_ModelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_search_model", () => /** @type {LocalizedString} */ (`搜尋模型…`), () => /** @type {LocalizedString} */ (`Search models…`), () => /** @type {LocalizedString} */ (`Buscar modelos…`), () => /** @type {LocalizedString} */ (`モデルを検索…`)));
export { settings_keys_search_model as "settings_keys_search_model" };

/** @typedef {{ n: NonNullable<unknown> }} Settings_Keys_Spend_CapInputs */

/**
* | output |
* | --- |
* | "Model cap {n} USD/mo" |
**/
const settings_keys_spend_cap = /** @type {__ParaglideMessage<Settings_Keys_Spend_CapInputs>} */ (/* @__PURE__ */ __paraglideMessage("settings_keys_spend_cap", i => /** @type {LocalizedString} */ (`模型上限 ${i?.n} USD／月`), i => /** @type {LocalizedString} */ (`Model cap ${i?.n} USD/mo`), i => /** @type {LocalizedString} */ (`Límite del modelo ${i?.n} USD/mes`), i => /** @type {LocalizedString} */ (`モデル上限 ${i?.n} USD／月`)));
export { settings_keys_spend_cap as "settings_keys_spend_cap" };

/** @typedef {{}} Settings_Keys_Spend_Cap_EditInputs */

/**
* | output |
* | --- |
* | "Monthly model spend cap (USD)" |
**/
const settings_keys_spend_cap_edit = /** @type {__ParaglideOptionalMessage<Settings_Keys_Spend_Cap_EditInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_spend_cap_edit", () => /** @type {LocalizedString} */ (`模型單月花費上限（USD）`), () => /** @type {LocalizedString} */ (`Monthly model spend cap (USD)`), () => /** @type {LocalizedString} */ (`Límite de gasto mensual del modelo (USD)`), () => /** @type {LocalizedString} */ (`モデルの月次支出上限（USD）`)));
export { settings_keys_spend_cap_edit as "settings_keys_spend_cap_edit" };

/** @typedef {{}} Settings_Keys_Spend_Cap_InvalidInputs */

/**
* | output |
* | --- |
* | "Enter a positive amount in USD, or leave it empty" |
**/
const settings_keys_spend_cap_invalid = /** @type {__ParaglideOptionalMessage<Settings_Keys_Spend_Cap_InvalidInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_spend_cap_invalid", () => /** @type {LocalizedString} */ (`需為正數金額（USD），或留空`), () => /** @type {LocalizedString} */ (`Enter a positive amount in USD, or leave it empty`), () => /** @type {LocalizedString} */ (`Introduce un importe positivo en USD, o déjalo vacío`), () => /** @type {LocalizedString} */ (`正の金額（USD）を入力するか、空欄にしてください`)));
export { settings_keys_spend_cap_invalid as "settings_keys_spend_cap_invalid" };

/** @typedef {{}} Settings_Keys_Spend_Cap_NoneInputs */

/**
* | output |
* | --- |
* | "No spend cap" |
**/
const settings_keys_spend_cap_none = /** @type {__ParaglideOptionalMessage<Settings_Keys_Spend_Cap_NoneInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_spend_cap_none", () => /** @type {LocalizedString} */ (`不限花費`), () => /** @type {LocalizedString} */ (`No spend cap`), () => /** @type {LocalizedString} */ (`Sin límite de gasto`), () => /** @type {LocalizedString} */ (`支出上限なし`)));
export { settings_keys_spend_cap_none as "settings_keys_spend_cap_none" };

/** @typedef {{}} Settings_Keys_Spend_Cap_SaveInputs */

/**
* | output |
* | --- |
* | "Save the model spend cap" |
**/
const settings_keys_spend_cap_save = /** @type {__ParaglideOptionalMessage<Settings_Keys_Spend_Cap_SaveInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_spend_cap_save", () => /** @type {LocalizedString} */ (`儲存模型花費上限`), () => /** @type {LocalizedString} */ (`Save the model spend cap`), () => /** @type {LocalizedString} */ (`Guardar el límite de gasto del modelo`), () => /** @type {LocalizedString} */ (`モデル支出上限を保存`)));
export { settings_keys_spend_cap_save as "settings_keys_spend_cap_save" };

/** @typedef {{}} Settings_Keys_TitleInputs */

/**
* | output |
* | --- |
* | "API keys (bring your own)" |
**/
const settings_keys_title = /** @type {__ParaglideOptionalMessage<Settings_Keys_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_title", () => /** @type {LocalizedString} */ (`API keys（自備金鑰）`), () => /** @type {LocalizedString} */ (`API keys (bring your own)`), () => /** @type {LocalizedString} */ (`Claves API (propias)`), () => /** @type {LocalizedString} */ (`API キー（自前キー）`)));
export { settings_keys_title as "settings_keys_title" };

/** @typedef {{}} Settings_Keys_Window_MonthlyInputs */

/**
* | output |
* | --- |
* | "Monthly" |
**/
const settings_keys_window_monthly = /** @type {__ParaglideOptionalMessage<Settings_Keys_Window_MonthlyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_window_monthly", () => /** @type {LocalizedString} */ (`每月`), () => /** @type {LocalizedString} */ (`Monthly`), () => /** @type {LocalizedString} */ (`Mensual`), () => /** @type {LocalizedString} */ (`毎月`)));
export { settings_keys_window_monthly as "settings_keys_window_monthly" };

/** @typedef {{}} Settings_Keys_Window_Rolling7dInputs */

/**
* | output |
* | --- |
* | "Rolling 7 days" |
**/
const settings_keys_window_rolling7d = /** @type {__ParaglideOptionalMessage<Settings_Keys_Window_Rolling7dInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_window_rolling7d", () => /** @type {LocalizedString} */ (`7 天滾動`), () => /** @type {LocalizedString} */ (`Rolling 7 days`), () => /** @type {LocalizedString} */ (`7 días móviles`), () => /** @type {LocalizedString} */ (`7日間ローリング`)));
export { settings_keys_window_rolling7d as "settings_keys_window_rolling7d" };

/** @typedef {{}} Settings_Keys_Window_WeeklyInputs */

/**
* | output |
* | --- |
* | "Weekly" |
**/
const settings_keys_window_weekly = /** @type {__ParaglideOptionalMessage<Settings_Keys_Window_WeeklyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_window_weekly", () => /** @type {LocalizedString} */ (`每週`), () => /** @type {LocalizedString} */ (`Weekly`), () => /** @type {LocalizedString} */ (`Semanal`), () => /** @type {LocalizedString} */ (`毎週`)));
export { settings_keys_window_weekly as "settings_keys_window_weekly" };

/** @typedef {{}} Settings_LangInputs */

/**
* | output |
* | --- |
* | "Language" |
**/
const settings_lang = /** @type {__ParaglideOptionalMessage<Settings_LangInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_lang", () => /** @type {LocalizedString} */ (`介面語言`), () => /** @type {LocalizedString} */ (`Language`), () => /** @type {LocalizedString} */ (`Idioma`), () => /** @type {LocalizedString} */ (`言語`)));
export { settings_lang as "settings_lang" };

/** @typedef {{}} Settings_ModelInputs */

/**
* | output |
* | --- |
* | "Socrates 3D model" |
**/
const settings_model = /** @type {__ParaglideOptionalMessage<Settings_ModelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_model", () => /** @type {LocalizedString} */ (`蘇格拉底 3D 模型`), () => /** @type {LocalizedString} */ (`Socrates 3D model`), () => /** @type {LocalizedString} */ (`Modelo 3D de Sócrates`), () => /** @type {LocalizedString} */ (`ソクラテス 3D モデル`)));
export { settings_model as "settings_model" };

/** @typedef {{}} Settings_Model_HintInputs */

/**
* | output |
* | --- |
* | "When on, a small window with a 3D portrait of Socrates sits on the right edge of the dialogue: drag it up or down, tuck it away to the right, or drag the mod..." |
**/
const settings_model_hint = /** @type {__ParaglideOptionalMessage<Settings_Model_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_model_hint", () => /** @type {LocalizedString} */ (`開啟時，對話畫面右邊緣會有一個蘇格拉底的 3D 頭像小窗：可以上下拖曳調整位置、向右收合成一顆小鈕，也可以拖曳模型轉動。關閉後整個介面不會出現模型，語音朗讀不受影響。`), () => /** @type {LocalizedString} */ (`When on, a small window with a 3D portrait of Socrates sits on the right edge of the dialogue: drag it up or down, tuck it away to the right, or drag the model to turn it. When off, the model never appears; voice readout is unaffected.`), () => /** @type {LocalizedString} */ (`Si está activado, una ventanita con un retrato 3D de Sócrates aparece en el borde derecho del diálogo: arrástrala arriba o abajo, pliégala hacia la derecha o arrastra el modelo para girarlo. Si está desactivado, el modelo no aparece; la lectura en voz alta no cambia.`), () => /** @type {LocalizedString} */ (`オンにすると、対話画面の右端にソクラテスの 3D 肖像の小窓が表示されます。上下にドラッグして移動、右へ格納、モデルをドラッグして回転できます。オフにするとモデルは一切表示されません。音声読み上げには影響しません。`)));
export { settings_model_hint as "settings_model_hint" };

/** @typedef {{}} Settings_Model_OffInputs */

/**
* | output |
* | --- |
* | "Model off" |
**/
const settings_model_off = /** @type {__ParaglideOptionalMessage<Settings_Model_OffInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_model_off", () => /** @type {LocalizedString} */ (`不使用模型`), () => /** @type {LocalizedString} */ (`Model off`), () => /** @type {LocalizedString} */ (`Modelo desactivado`), () => /** @type {LocalizedString} */ (`モデルオフ`)));
export { settings_model_off as "settings_model_off" };

/** @typedef {{}} Settings_Model_OnInputs */

/**
* | output |
* | --- |
* | "Model on" |
**/
const settings_model_on = /** @type {__ParaglideOptionalMessage<Settings_Model_OnInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_model_on", () => /** @type {LocalizedString} */ (`使用模型`), () => /** @type {LocalizedString} */ (`Model on`), () => /** @type {LocalizedString} */ (`Modelo activado`), () => /** @type {LocalizedString} */ (`モデルオン`)));
export { settings_model_on as "settings_model_on" };

/** @typedef {{}} Settings_Model_ToggleInputs */

/**
* | output |
* | --- |
* | "Use the 3D model" |
**/
const settings_model_toggle = /** @type {__ParaglideOptionalMessage<Settings_Model_ToggleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_model_toggle", () => /** @type {LocalizedString} */ (`使用 3D 模型`), () => /** @type {LocalizedString} */ (`Use the 3D model`), () => /** @type {LocalizedString} */ (`Usar el modelo 3D`), () => /** @type {LocalizedString} */ (`3D モデルを使う`)));
export { settings_model_toggle as "settings_model_toggle" };