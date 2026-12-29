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

/** @typedef {{}} Settings_Keys_Confirm_RemoveInputs */

/**
* | output |
* | --- |
* | "Remove" |
**/
const settings_keys_confirm_remove = /** @type {__ParaglideOptionalMessage<Settings_Keys_Confirm_RemoveInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_confirm_remove", () => /** @type {LocalizedString} */ (`移除`), () => /** @type {LocalizedString} */ (`Remove`), () => /** @type {LocalizedString} */ (`Quitar`), () => /** @type {LocalizedString} */ (`削除`)));
export { settings_keys_confirm_remove as "settings_keys_confirm_remove" };

/** @typedef {{}} Settings_Keys_Confirm_Remove_Model_MessageInputs */

/**
* | output |
* | --- |
* | "This model entry is removed from your chain; you can add it back later." |
**/
const settings_keys_confirm_remove_model_message = /** @type {__ParaglideOptionalMessage<Settings_Keys_Confirm_Remove_Model_MessageInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_confirm_remove_model_message", () => /** @type {LocalizedString} */ (`此模型腳位將從老師鏈中移除；之後可重新加入。`), () => /** @type {LocalizedString} */ (`This model entry is removed from your chain; you can add it back later.`), () => /** @type {LocalizedString} */ (`Esta pata de modelo se quita de tu cadena; puedes volver a añadirla más tarde.`), () => /** @type {LocalizedString} */ (`このモデルエントリーはあなたのチェーンから削除されます。後で再追加できます。`)));
export { settings_keys_confirm_remove_model_message as "settings_keys_confirm_remove_model_message" };

/** @typedef {{ model: NonNullable<unknown> }} Settings_Keys_Confirm_Remove_Model_TitleInputs */

/**
* | output |
* | --- |
* | "Remove model {model}?" |
**/
const settings_keys_confirm_remove_model_title = /** @type {__ParaglideMessage<Settings_Keys_Confirm_Remove_Model_TitleInputs>} */ (/* @__PURE__ */ __paraglideMessage("settings_keys_confirm_remove_model_title", i => /** @type {LocalizedString} */ (`移除模型 ${i?.model}？`), i => /** @type {LocalizedString} */ (`Remove model ${i?.model}?`), i => /** @type {LocalizedString} */ (`¿Quitar el modelo ${i?.model}?`), i => /** @type {LocalizedString} */ (`モデル ${i?.model} を削除しますか？`)));
export { settings_keys_confirm_remove_model_title as "settings_keys_confirm_remove_model_title" };

/** @typedef {{}} Settings_Keys_DeleteInputs */

/**
* | output |
* | --- |
* | "Delete provider" |
**/
const settings_keys_delete = /** @type {__ParaglideOptionalMessage<Settings_Keys_DeleteInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_delete", () => /** @type {LocalizedString} */ (`刪除 provider`), () => /** @type {LocalizedString} */ (`Delete provider`), () => /** @type {LocalizedString} */ (`Eliminar proveedor`), () => /** @type {LocalizedString} */ (`プロバイダーを削除`)));
export { settings_keys_delete as "settings_keys_delete" };

/** @typedef {{ name: NonNullable<unknown> }} Settings_Keys_Delete_BodyInputs */

/**
* | output |
* | --- |
* | "“{name}” will be removed from the priority order." |
**/
const settings_keys_delete_body = /** @type {__ParaglideMessage<Settings_Keys_Delete_BodyInputs>} */ (/* @__PURE__ */ __paraglideMessage("settings_keys_delete_body", i => /** @type {LocalizedString} */ (`「${i?.name}」會從使用順序中移除。`), i => /** @type {LocalizedString} */ (`“${i?.name}” will be removed from the priority order.`), i => /** @type {LocalizedString} */ (`«${i?.name}» se quitará del orden de prioridad.`), i => /** @type {LocalizedString} */ (`「${i?.name}」が優先順位から削除されます。`)));
export { settings_keys_delete_body as "settings_keys_delete_body" };

/** @typedef {{}} Settings_Keys_Delete_TitleInputs */

/**
* | output |
* | --- |
* | "Delete this entry?" |
**/
const settings_keys_delete_title = /** @type {__ParaglideOptionalMessage<Settings_Keys_Delete_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_delete_title", () => /** @type {LocalizedString} */ (`確定要刪除這一項嗎？`), () => /** @type {LocalizedString} */ (`Delete this entry?`), () => /** @type {LocalizedString} */ (`¿Eliminar esta entrada?`), () => /** @type {LocalizedString} */ (`このエントリーを削除しますか？`)));
export { settings_keys_delete_title as "settings_keys_delete_title" };

/** @typedef {{}} Settings_Keys_DescInputs */

/**
* | output |
* | --- |
* | "Your API keys take priority for solo dialogue and for dialogue and reports in classrooms you own. Add one key per provider with multiple models. Drag to chan..." |
**/
const settings_keys_desc = /** @type {__ParaglideOptionalMessage<Settings_Keys_DescInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_desc", () => /** @type {LocalizedString} */ (`這些 API keys 優先用於你的單人對話，以及你開設的教室對話與報告。每個 provider 可設定一把 key 和多個 model，拖曳可調整使用順序。`), () => /** @type {LocalizedString} */ (`Your API keys take priority for solo dialogue and for dialogue and reports in classrooms you own. Add one key per provider with multiple models. Drag to change the order.`), () => /** @type {LocalizedString} */ (`Tus claves de API tienen prioridad en el diálogo individual y en el diálogo y los informes de las aulas que administras. Añade una clave por proveedor con varios modelos. Arrastra para cambiar el orden.`), () => /** @type {LocalizedString} */ (`あなたの API キーは、個人対話と、あなたが開設した教室の対話・レポートで優先的に使われます。プロバイダーごとに1つのキーに複数モデルを登録できます。ドラッグで順序を変更できます。`)));
export { settings_keys_desc as "settings_keys_desc" };

/** @typedef {{}} Settings_Keys_DragInputs */

/**
* | output |
* | --- |
* | "Drag to reorder — the higher one is tried first" |
**/
const settings_keys_drag = /** @type {__ParaglideOptionalMessage<Settings_Keys_DragInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_drag", () => /** @type {LocalizedString} */ (`拖曳排序——上面的先使用`), () => /** @type {LocalizedString} */ (`Drag to reorder — the higher one is tried first`), () => /** @type {LocalizedString} */ (`Arrastra para ordenar — el de arriba se prueba primero`), () => /** @type {LocalizedString} */ (`ドラッグで並べ替え——上にあるものが先に使われます`)));
export { settings_keys_drag as "settings_keys_drag" };

/** @typedef {{}} Settings_Keys_Drag_HintInputs */

/**
* | output |
* | --- |
* | "Drag the handle to reorder" |
**/
const settings_keys_drag_hint = /** @type {__ParaglideOptionalMessage<Settings_Keys_Drag_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_keys_drag_hint", () => /** @type {LocalizedString} */ (`拖曳左側把手可調整順序`), () => /** @type {LocalizedString} */ (`Drag the handle to reorder`), () => /** @type {LocalizedString} */ (`Arrastra el asa para reordenar`), () => /** @type {LocalizedString} */ (`ハンドルをドラッグして並べ替えます`)));
export { settings_keys_drag_hint as "settings_keys_drag_hint" };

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