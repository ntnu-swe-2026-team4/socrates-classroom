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

/** @typedef {{}} Settings_Keys_Edit_ConcurrencyInputs */

/**
* | output |
* | --- |
* | "Edit concurrency limit" |
**/
const settings_keys_edit_concurrency = /** @type {__ParaglideOptionalMessage<Settings_Keys_Edit_ConcurrencyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_edit_concurrency", () => /** @type {LocalizedString} */ (`編輯併發上限`), () => /** @type {LocalizedString} */ (`Edit concurrency limit`), () => /** @type {LocalizedString} */ (`Editar el límite de concurrencia`), () => /** @type {LocalizedString} */ (`同時実行上限を編集`)));
export { settings_keys_edit_concurrency as "settings_keys_edit_concurrency" };

/** @typedef {{}} Settings_Keys_EmptyInputs */

/**
* | output |
* | --- |
* | "No API keys yet. Solo dialogue and classrooms you own will use the platform chain." |
**/
const settings_keys_empty = /** @type {__ParaglideOptionalMessage<Settings_Keys_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_empty", () => /** @type {LocalizedString} */ (`尚未新增任何 API keys，單人對話和你開設的教室會使用平台鏈。`), () => /** @type {LocalizedString} */ (`No API keys yet. Solo dialogue and classrooms you own will use the platform chain.`), () => /** @type {LocalizedString} */ (`Aún no hay claves de API. El diálogo individual y las aulas que administras usarán la cadena de la plataforma.`), () => /** @type {LocalizedString} */ (`API キーはまだありません。個人対話とあなたの教室はプラットフォームチェーンを使います。`)));
export { settings_keys_empty as "settings_keys_empty" };

/** @typedef {{}} Settings_Keys_FindInputs */

/**
* | output |
* | --- |
* | "Find a vendor…" |
**/
const settings_keys_find = /** @type {__ParaglideOptionalMessage<Settings_Keys_FindInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_find", () => /** @type {LocalizedString} */ (`搜尋供應商…`), () => /** @type {LocalizedString} */ (`Find a vendor…`), () => /** @type {LocalizedString} */ (`Buscar proveedor…`), () => /** @type {LocalizedString} */ (`プロバイダーを検索…`)));
export { settings_keys_find as "settings_keys_find" };

/** @typedef {{}} Settings_Keys_KeyInputs */

/**
* | output |
* | --- |
* | "API key" |
**/
const settings_keys_key = /** @type {__ParaglideOptionalMessage<Settings_Keys_KeyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_key", () => /** @type {LocalizedString} */ (`API key`), () => /** @type {LocalizedString} */ (`API key`), () => /** @type {LocalizedString} */ (`Clave API`), () => /** @type {LocalizedString} */ (`API キー`)));
export { settings_keys_key as "settings_keys_key" };

/** @typedef {{}} Settings_Keys_Key_SourceInputs */

/**
* | output |
* | --- |
* | "Key" |
**/
const settings_keys_key_source = /** @type {__ParaglideOptionalMessage<Settings_Keys_Key_SourceInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_key_source", () => /** @type {LocalizedString} */ (`金鑰來源`), () => /** @type {LocalizedString} */ (`Key`), () => /** @type {LocalizedString} */ (`Clave`), () => /** @type {LocalizedString} */ (`キー`)));
export { settings_keys_key_source as "settings_keys_key_source" };

/** @typedef {{}} Settings_Keys_Kind_PlatformInputs */

/**
* | output |
* | --- |
* | "Platform keys" |
**/
const settings_keys_kind_platform = /** @type {__ParaglideOptionalMessage<Settings_Keys_Kind_PlatformInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_kind_platform", () => /** @type {LocalizedString} */ (`平台金鑰`), () => /** @type {LocalizedString} */ (`Platform keys`), () => /** @type {LocalizedString} */ (`Claves de plataforma`), () => /** @type {LocalizedString} */ (`プラットフォームキー`)));
export { settings_keys_kind_platform as "settings_keys_kind_platform" };

/** @typedef {{}} Settings_Keys_Kind_RelayInputs */

/**
* | output |
* | --- |
* | "Relay keys" |
**/
const settings_keys_kind_relay = /** @type {__ParaglideOptionalMessage<Settings_Keys_Kind_RelayInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_kind_relay", () => /** @type {LocalizedString} */ (`中繼金鑰`), () => /** @type {LocalizedString} */ (`Relay keys`), () => /** @type {LocalizedString} */ (`Claves de retransmisión`), () => /** @type {LocalizedString} */ (`リレーキー`)));
export { settings_keys_kind_relay as "settings_keys_kind_relay" };

/** @typedef {{}} Settings_Keys_Kind_Relay_HintInputs */

/**
* | output |
* | --- |
* | "one key, many vendors" |
**/
const settings_keys_kind_relay_hint = /** @type {__ParaglideOptionalMessage<Settings_Keys_Kind_Relay_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_kind_relay_hint", () => /** @type {LocalizedString} */ (`一把 key，多家供應商`), () => /** @type {LocalizedString} */ (`one key, many vendors`), () => /** @type {LocalizedString} */ (`una clave, muchos proveedores`), () => /** @type {LocalizedString} */ (`1つのキーで複数ベンダー`)));
export { settings_keys_kind_relay_hint as "settings_keys_kind_relay_hint" };

/** @typedef {{}} Settings_Keys_Kind_VendorInputs */

/**
* | output |
* | --- |
* | "Vendor keys" |
**/
const settings_keys_kind_vendor = /** @type {__ParaglideOptionalMessage<Settings_Keys_Kind_VendorInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_kind_vendor", () => /** @type {LocalizedString} */ (`廠商金鑰`), () => /** @type {LocalizedString} */ (`Vendor keys`), () => /** @type {LocalizedString} */ (`Claves de proveedor`), () => /** @type {LocalizedString} */ (`ベンダーキー`)));
export { settings_keys_kind_vendor as "settings_keys_kind_vendor" };

/** @typedef {{}} Settings_Keys_Kind_Vendor_HintInputs */

/**
* | output |
* | --- |
* | "the makers' own APIs" |
**/
const settings_keys_kind_vendor_hint = /** @type {__ParaglideOptionalMessage<Settings_Keys_Kind_Vendor_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_kind_vendor_hint", () => /** @type {LocalizedString} */ (`各家模型商的 API`), () => /** @type {LocalizedString} */ (`the makers' own APIs`), () => /** @type {LocalizedString} */ (`las API de cada fabricante`), () => /** @type {LocalizedString} */ (`各ベンダー独自の API`)));
export { settings_keys_kind_vendor_hint as "settings_keys_kind_vendor_hint" };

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
* | "Quota {n} USD/mo" |
**/
const settings_keys_quota = /** @type {__ParaglideMessage<Settings_Keys_QuotaInputs>} */ (/* @__PURE__ */ __paraglideMessage("settings_keys_quota", i => /** @type {LocalizedString} */ (`額度 ${i?.n} USD／月`), i => /** @type {LocalizedString} */ (`Quota ${i?.n} USD/mo`), i => /** @type {LocalizedString} */ (`Cuota ${i?.n} USD/mes`), i => /** @type {LocalizedString} */ (`クォータ ${i?.n} USD／月`)));
export { settings_keys_quota as "settings_keys_quota" };

/** @typedef {{}} Settings_Keys_Quota_EditInputs */

/**
* | output |
* | --- |
* | "Edit the monthly quota (USD)" |
**/
const settings_keys_quota_edit = /** @type {__ParaglideOptionalMessage<Settings_Keys_Quota_EditInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_quota_edit", () => /** @type {LocalizedString} */ (`編輯每月額度（USD）`), () => /** @type {LocalizedString} */ (`Edit the monthly quota (USD)`), () => /** @type {LocalizedString} */ (`Editar la cuota mensual (USD)`), () => /** @type {LocalizedString} */ (`月次クォータ（USD）を編集`)));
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
* | "Save the monthly quota" |
**/
const settings_keys_quota_save = /** @type {__ParaglideOptionalMessage<Settings_Keys_Quota_SaveInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_quota_save", () => /** @type {LocalizedString} */ (`儲存每月額度`), () => /** @type {LocalizedString} */ (`Save the monthly quota`), () => /** @type {LocalizedString} */ (`Guardar la cuota mensual`), () => /** @type {LocalizedString} */ (`月次クォータを保存`)));
export { settings_keys_quota_save as "settings_keys_quota_save" };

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

/** @typedef {{}} Settings_Keys_TitleInputs */

/**
* | output |
* | --- |
* | "API keys (bring your own)" |
**/
const settings_keys_title = /** @type {__ParaglideOptionalMessage<Settings_Keys_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_title", () => /** @type {LocalizedString} */ (`API keys（自備金鑰）`), () => /** @type {LocalizedString} */ (`API keys (bring your own)`), () => /** @type {LocalizedString} */ (`Claves API (propias)`), () => /** @type {LocalizedString} */ (`API キー（自前キー）`)));
export { settings_keys_title as "settings_keys_title" };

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

/** @typedef {{}} Settings_Nav_AccountInputs */

/**
* | output |
* | --- |
* | "Account" |
**/
const settings_nav_account = /** @type {__ParaglideOptionalMessage<Settings_Nav_AccountInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_nav_account", () => /** @type {LocalizedString} */ (`帳號與登入方式`), () => /** @type {LocalizedString} */ (`Account`), () => /** @type {LocalizedString} */ (`Cuenta`), () => /** @type {LocalizedString} */ (`アカウント`)));
export { settings_nav_account as "settings_nav_account" };

/** @typedef {{}} Settings_Nav_DialogueInputs */

/**
* | output |
* | --- |
* | "Dialogue" |
**/
const settings_nav_dialogue = /** @type {__ParaglideOptionalMessage<Settings_Nav_DialogueInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_nav_dialogue", () => /** @type {LocalizedString} */ (`對話體驗`), () => /** @type {LocalizedString} */ (`Dialogue`), () => /** @type {LocalizedString} */ (`Diálogo`), () => /** @type {LocalizedString} */ (`対話`)));
export { settings_nav_dialogue as "settings_nav_dialogue" };

/** @typedef {{}} Settings_Nav_GeneralInputs */

/**
* | output |
* | --- |
* | "General" |
**/
const settings_nav_general = /** @type {__ParaglideOptionalMessage<Settings_Nav_GeneralInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_nav_general", () => /** @type {LocalizedString} */ (`一般`), () => /** @type {LocalizedString} */ (`General`), () => /** @type {LocalizedString} */ (`General`), () => /** @type {LocalizedString} */ (`一般`)));
export { settings_nav_general as "settings_nav_general" };

/** @typedef {{}} Settings_Nav_KeysInputs */

/**
* | output |
* | --- |
* | "API keys" |
**/
const settings_nav_keys = /** @type {__ParaglideOptionalMessage<Settings_Nav_KeysInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_nav_keys", () => /** @type {LocalizedString} */ (`API keys`), () => /** @type {LocalizedString} */ (`API keys`), () => /** @type {LocalizedString} */ (`Claves API`), () => /** @type {LocalizedString} */ (`API キー`)));
export { settings_nav_keys as "settings_nav_keys" };