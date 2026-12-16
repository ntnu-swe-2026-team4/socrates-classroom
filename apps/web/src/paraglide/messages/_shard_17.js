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

/** @typedef {{}} Settings_Nav_TeacherInputs */

/**
* | output |
* | --- |
* | "Teacher mode" |
**/
const settings_nav_teacher = /** @type {__ParaglideOptionalMessage<Settings_Nav_TeacherInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_nav_teacher", () => /** @type {LocalizedString} */ (`教師模式`), () => /** @type {LocalizedString} */ (`Teacher mode`), () => /** @type {LocalizedString} */ (`Modo docente`), () => /** @type {LocalizedString} */ (`教師モード`)));
export { settings_nav_teacher as "settings_nav_teacher" };

/** @typedef {{}} Settings_ProfileInputs */

/**
* | output |
* | --- |
* | "Profile" |
**/
const settings_profile = /** @type {__ParaglideOptionalMessage<Settings_ProfileInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_profile", () => /** @type {LocalizedString} */ (`個人資料`), () => /** @type {LocalizedString} */ (`Profile`), () => /** @type {LocalizedString} */ (`Perfil`), () => /** @type {LocalizedString} */ (`プロフィール`)));
export { settings_profile as "settings_profile" };

/** @typedef {{}} Settings_Profile_HintInputs */

/**
* | output |
* | --- |
* | "Your display name appears in the sidebar and in classes you join from now on." |
**/
const settings_profile_hint = /** @type {__ParaglideOptionalMessage<Settings_Profile_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_profile_hint", () => /** @type {LocalizedString} */ (`顯示名稱會出現在左下角與你之後加入的教室。`), () => /** @type {LocalizedString} */ (`Your display name appears in the sidebar and in classes you join from now on.`), () => /** @type {LocalizedString} */ (`Tu nombre visible aparece en la barra lateral y en las clases a las que te unas.`), () => /** @type {LocalizedString} */ (`表示名はサイドバーと、これから参加する授業に表示されます。`)));
export { settings_profile_hint as "settings_profile_hint" };

/** @typedef {{}} Settings_Profile_SavedInputs */

/**
* | output |
* | --- |
* | "Saved." |
**/
const settings_profile_saved = /** @type {__ParaglideOptionalMessage<Settings_Profile_SavedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_profile_saved", () => /** @type {LocalizedString} */ (`已儲存。`), () => /** @type {LocalizedString} */ (`Saved.`), () => /** @type {LocalizedString} */ (`Guardado.`), () => /** @type {LocalizedString} */ (`保存しました。`)));
export { settings_profile_saved as "settings_profile_saved" };

/** @typedef {{}} Settings_TitleInputs */

/**
* | output |
* | --- |
* | "Settings" |
**/
const settings_title = /** @type {__ParaglideOptionalMessage<Settings_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_title", () => /** @type {LocalizedString} */ (`設定`), () => /** @type {LocalizedString} */ (`Settings`), () => /** @type {LocalizedString} */ (`Ajustes`), () => /** @type {LocalizedString} */ (`設定`)));
export { settings_title as "settings_title" };

/** @typedef {{}} Settings_Tour_DescInputs */

/**
* | output |
* | --- |
* | "Walk through the buttons on the left again." |
**/
const settings_tour_desc = /** @type {__ParaglideOptionalMessage<Settings_Tour_DescInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_tour_desc", () => /** @type {LocalizedString} */ (`重新看一次左側按鈕的介紹。`), () => /** @type {LocalizedString} */ (`Walk through the buttons on the left again.`), () => /** @type {LocalizedString} */ (`Vuelve a ver la presentación de los botones de la izquierda.`), () => /** @type {LocalizedString} */ (`左側のボタンの説明をもう一度見られます。`)));
export { settings_tour_desc as "settings_tour_desc" };

/** @typedef {{}} Settings_Tour_ReplayInputs */

/**
* | output |
* | --- |
* | "Replay tour" |
**/
const settings_tour_replay = /** @type {__ParaglideOptionalMessage<Settings_Tour_ReplayInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_tour_replay", () => /** @type {LocalizedString} */ (`重新觀看`), () => /** @type {LocalizedString} */ (`Replay tour`), () => /** @type {LocalizedString} */ (`Repetir recorrido`), () => /** @type {LocalizedString} */ (`チュートリアルを再生`)));
export { settings_tour_replay as "settings_tour_replay" };

/** @typedef {{}} Settings_Tour_TitleInputs */

/**
* | output |
* | --- |
* | "Getting started tour" |
**/
const settings_tour_title = /** @type {__ParaglideOptionalMessage<Settings_Tour_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_tour_title", () => /** @type {LocalizedString} */ (`新手教學`), () => /** @type {LocalizedString} */ (`Getting started tour`), () => /** @type {LocalizedString} */ (`Recorrido inicial`), () => /** @type {LocalizedString} */ (`はじめてのガイド`)));
export { settings_tour_title as "settings_tour_title" };

/** @typedef {{}} Settings_ViewpointInputs */

/**
* | output |
* | --- |
* | "Classroom viewpoint" |
**/
const settings_viewpoint = /** @type {__ParaglideOptionalMessage<Settings_ViewpointInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_viewpoint", () => /** @type {LocalizedString} */ (`教室視角`), () => /** @type {LocalizedString} */ (`Classroom viewpoint`), () => /** @type {LocalizedString} */ (`Perspectiva del aula`), () => /** @type {LocalizedString} */ (`教室の視点`)));
export { settings_viewpoint as "settings_viewpoint" };

/** @typedef {{}} Settings_Viewpoint_DescInputs */

/**
* | output |
* | --- |
* | "Choose which view the classroom list opens with. This preference is saved on this device only and never synced across devices." |
**/
const settings_viewpoint_desc = /** @type {__ParaglideOptionalMessage<Settings_Viewpoint_DescInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_viewpoint_desc", () => /** @type {LocalizedString} */ (`選擇進入教室列表時要開啟的視角；此偏好只保存在這個裝置上，不會跨裝置同步。`), () => /** @type {LocalizedString} */ (`Choose which view the classroom list opens with. This preference is saved on this device only and never synced across devices.`), () => /** @type {LocalizedString} */ (`Elige qué vista se abre al entrar a la lista de aulas. Esta preferencia se guarda solo en este dispositivo y nunca se sincroniza entre dispositivos.`), () => /** @type {LocalizedString} */ (`教室一覧を開いたときに表示するビューを選びます。この設定はこの端末にのみ保存され、端末間では同期されません。`)));
export { settings_viewpoint_desc as "settings_viewpoint_desc" };

/** @typedef {{}} Settings_VoiceInputs */

/**
* | output |
* | --- |
* | "Voice playback" |
**/
const settings_voice = /** @type {__ParaglideOptionalMessage<Settings_VoiceInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_voice", () => /** @type {LocalizedString} */ (`語音朗讀`), () => /** @type {LocalizedString} */ (`Voice playback`), () => /** @type {LocalizedString} */ (`Lectura en voz alta`), () => /** @type {LocalizedString} */ (`音声読み上げ`)));
export { settings_voice as "settings_voice" };

/** @typedef {{}} Settings_Voice_ElderInputs */

/**
* | output |
* | --- |
* | "Old man" |
**/
const settings_voice_elder = /** @type {__ParaglideOptionalMessage<Settings_Voice_ElderInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_voice_elder", () => /** @type {LocalizedString} */ (`老爺爺`), () => /** @type {LocalizedString} */ (`Old man`), () => /** @type {LocalizedString} */ (`Anciano`), () => /** @type {LocalizedString} */ (`老人の声`)));
export { settings_voice_elder as "settings_voice_elder" };

/** @typedef {{}} Settings_Voice_HintInputs */

/**
* | output |
* | --- |
* | "When off, Socrates’ replies are not read aloud." |
**/
const settings_voice_hint = /** @type {__ParaglideOptionalMessage<Settings_Voice_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_voice_hint", () => /** @type {LocalizedString} */ (`關閉後，蘇格拉底的回覆不會被朗讀。`), () => /** @type {LocalizedString} */ (`When off, Socrates’ replies are not read aloud.`), () => /** @type {LocalizedString} */ (`Si está desactivado, las respuestas de Sócrates no se leen en voz alta.`), () => /** @type {LocalizedString} */ (`オフの間、ソクラテスの返答は読み上げられません。`)));
export { settings_voice_hint as "settings_voice_hint" };