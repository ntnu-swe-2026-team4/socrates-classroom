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

/** @typedef {{}} Settings_Nav_RoutingInputs */

/**
* | output |
* | --- |
* | "Routing" |
**/
const settings_nav_routing = /** @type {__ParaglideOptionalMessage<Settings_Nav_RoutingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_nav_routing", () => /** @type {LocalizedString} */ (`模型路由`), () => /** @type {LocalizedString} */ (`Routing`), () => /** @type {LocalizedString} */ (`Enrutamiento`), () => /** @type {LocalizedString} */ (`ルーティング`)));
export { settings_nav_routing as "settings_nav_routing" };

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

/** @typedef {{}} Settings_Routing_Add_GroupInputs */

/**
* | output |
* | --- |
* | "Add group" |
**/
const settings_routing_add_group = /** @type {__ParaglideOptionalMessage<Settings_Routing_Add_GroupInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_routing_add_group", () => /** @type {LocalizedString} */ (`新增群組`), () => /** @type {LocalizedString} */ (`Add group`), () => /** @type {LocalizedString} */ (`Añadir grupo`), () => /** @type {LocalizedString} */ (`グループを追加`)));
export { settings_routing_add_group as "settings_routing_add_group" };

/** @typedef {{}} Settings_Routing_Add_MemberInputs */

/**
* | output |
* | --- |
* | "Add member" |
**/
const settings_routing_add_member = /** @type {__ParaglideOptionalMessage<Settings_Routing_Add_MemberInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_routing_add_member", () => /** @type {LocalizedString} */ (`加入成員`), () => /** @type {LocalizedString} */ (`Add member`), () => /** @type {LocalizedString} */ (`Añadir miembro`), () => /** @type {LocalizedString} */ (`メンバーを追加`)));
export { settings_routing_add_member as "settings_routing_add_member" };

/** @typedef {{}} Settings_Routing_Binding_FallbackInputs */

/**
* | output |
* | --- |
* | "Default key order" |
**/
const settings_routing_binding_fallback = /** @type {__ParaglideOptionalMessage<Settings_Routing_Binding_FallbackInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_routing_binding_fallback", () => /** @type {LocalizedString} */ (`預設 key 順序`), () => /** @type {LocalizedString} */ (`Default key order`), () => /** @type {LocalizedString} */ (`Orden de claves predeterminado`), () => /** @type {LocalizedString} */ (`デフォルトのキー順`)));
export { settings_routing_binding_fallback as "settings_routing_binding_fallback" };

/** @typedef {{}} Settings_Routing_BindingsInputs */

/**
* | output |
* | --- |
* | "Traffic class bindings" |
**/
const settings_routing_bindings = /** @type {__ParaglideOptionalMessage<Settings_Routing_BindingsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_routing_bindings", () => /** @type {LocalizedString} */ (`Traffic class 綁定`), () => /** @type {LocalizedString} */ (`Traffic class bindings`), () => /** @type {LocalizedString} */ (`Vínculos de clase de tráfico`), () => /** @type {LocalizedString} */ (`トラフィッククラスの割り当て`)));
export { settings_routing_bindings as "settings_routing_bindings" };

/** @typedef {{}} Settings_Routing_Bindings_DescInputs */

/**
* | output |
* | --- |
* | "Which group serves each traffic class; choose the default key order to leave a class unbound." |
**/
const settings_routing_bindings_desc = /** @type {__ParaglideOptionalMessage<Settings_Routing_Bindings_DescInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_routing_bindings_desc", () => /** @type {LocalizedString} */ (`各流量類別要使用哪個群組；選「預設 key 順序」表示不綁定。`), () => /** @type {LocalizedString} */ (`Which group serves each traffic class; choose the default key order to leave a class unbound.`), () => /** @type {LocalizedString} */ (`Qué grupo atiende cada clase de tráfico; elige el orden de claves predeterminado para no vincular.`), () => /** @type {LocalizedString} */ (`各トラフィッククラスが使うグループを選びます。「デフォルトのキー順」を選ぶと割り当てなしになります。`)));
export { settings_routing_bindings_desc as "settings_routing_bindings_desc" };

/** @typedef {{}} Settings_Routing_Class_BatchInputs */

/**
* | output |
* | --- |
* | "Batch" |
**/
const settings_routing_class_batch = /** @type {__ParaglideOptionalMessage<Settings_Routing_Class_BatchInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_routing_class_batch", () => /** @type {LocalizedString} */ (`批次（batch）`), () => /** @type {LocalizedString} */ (`Batch`), () => /** @type {LocalizedString} */ (`Lote`), () => /** @type {LocalizedString} */ (`バッチ（batch）`)));
export { settings_routing_class_batch as "settings_routing_class_batch" };

/** @typedef {{}} Settings_Routing_Class_InteractiveInputs */

/**
* | output |
* | --- |
* | "Interactive" |
**/
const settings_routing_class_interactive = /** @type {__ParaglideOptionalMessage<Settings_Routing_Class_InteractiveInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_routing_class_interactive", () => /** @type {LocalizedString} */ (`互動（interactive）`), () => /** @type {LocalizedString} */ (`Interactive`), () => /** @type {LocalizedString} */ (`Interactiva`), () => /** @type {LocalizedString} */ (`インタラクティブ（interactive）`)));
export { settings_routing_class_interactive as "settings_routing_class_interactive" };

/** @typedef {{}} Settings_Routing_Class_JudgmentInputs */

/**
* | output |
* | --- |
* | "Judgment" |
**/
const settings_routing_class_judgment = /** @type {__ParaglideOptionalMessage<Settings_Routing_Class_JudgmentInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_routing_class_judgment", () => /** @type {LocalizedString} */ (`判斷（judgment）`), () => /** @type {LocalizedString} */ (`Judgment`), () => /** @type {LocalizedString} */ (`Juicio`), () => /** @type {LocalizedString} */ (`判定（judgment）`)));
export { settings_routing_class_judgment as "settings_routing_class_judgment" };

/** @typedef {{}} Settings_Routing_Confirm_Delete_MessageInputs */

/**
* | output |
* | --- |
* | "The group's members and traffic class bindings are removed too; affected traffic classes fall back to the key order on the API keys page." |
**/
const settings_routing_confirm_delete_message = /** @type {__ParaglideOptionalMessage<Settings_Routing_Confirm_Delete_MessageInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_routing_confirm_delete_message", () => /** @type {LocalizedString} */ (`群組成員與其 traffic class 綁定會一併移除；受影響的流量類別將改用 API keys 頁的 key 順序。`), () => /** @type {LocalizedString} */ (`The group's members and traffic class bindings are removed too; affected traffic classes fall back to the key order on the API keys page.`), () => /** @type {LocalizedString} */ (`Los miembros del grupo y sus vínculos de clase de tráfico también se eliminan; las clases afectadas vuelven al orden de claves de la página de claves API.`), () => /** @type {LocalizedString} */ (`グループのメンバーとトラフィッククラスの割り当ても削除されます。影響を受けるトラフィッククラスは API keys ページのキー順に戻ります。`)));
export { settings_routing_confirm_delete_message as "settings_routing_confirm_delete_message" };

/** @typedef {{ name: NonNullable<unknown> }} Settings_Routing_Confirm_Delete_TitleInputs */

/**
* | output |
* | --- |
* | "Delete routing group \"{name}\"?" |
**/
const settings_routing_confirm_delete_title = /** @type {__ParaglideMessage<Settings_Routing_Confirm_Delete_TitleInputs>} */ (/* @__PURE__ */ __paraglideMessage("settings_routing_confirm_delete_title", i => /** @type {LocalizedString} */ (`刪除路由群組「${i?.name}」？`), i => /** @type {LocalizedString} */ (`Delete routing group "${i?.name}"?`), i => /** @type {LocalizedString} */ (`¿Eliminar el grupo de enrutamiento «${i?.name}»?`), i => /** @type {LocalizedString} */ (`ルーティンググループ「${i?.name}」を削除しますか？`)));
export { settings_routing_confirm_delete_title as "settings_routing_confirm_delete_title" };

/** @typedef {{}} Settings_Routing_DeleteInputs */

/**
* | output |
* | --- |
* | "Delete group" |
**/
const settings_routing_delete = /** @type {__ParaglideOptionalMessage<Settings_Routing_DeleteInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_routing_delete", () => /** @type {LocalizedString} */ (`刪除群組`), () => /** @type {LocalizedString} */ (`Delete group`), () => /** @type {LocalizedString} */ (`Eliminar grupo`), () => /** @type {LocalizedString} */ (`グループを削除`)));
export { settings_routing_delete as "settings_routing_delete" };

/** @typedef {{}} Settings_Routing_DescInputs */

/**
* | output |
* | --- |
* | "Group the model slots of your API keys and bind one group per traffic class (interactive / judgment / batch). Members are tried in order: the first one that ..." |
**/
const settings_routing_desc = /** @type {__ParaglideOptionalMessage<Settings_Routing_DescInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_routing_desc", () => /** @type {LocalizedString} */ (`把自備金鑰的 model 腳位組成群組：互動／判斷／批次流量可各自綁定一個群組，群組成員依序嘗試，第一位能回答的就會一直使用；成員在回應開始前失敗會進入冷卻，由下一位接手。未綁定的流量類別沿用 API keys 頁的 key 順序，平台鏈仍是最後防線。`), () => /** @type {LocalizedString} */ (`Group the model slots of your API keys and bind one group per traffic class (interactive / judgment / batch). Members are tried in order: the first one that answers keeps serving; a member failing before the response starts cools down and the next one takes over. Unbound classes follow the key order from the API keys page, and the platform chain remains the last resort.`), () => /** @type {LocalizedString} */ (`Agrupa los modelos de tus claves API y vincula un grupo a cada clase de tráfico (interactiva / juicio / lote). Los miembros se prueban en orden: el primero que responde sigue sirviendo; un miembro que falla antes de que empiece la respuesta entra en enfriamiento y el siguiente toma el relevo. Las clases sin vincular siguen el orden de claves de la página de claves API, y la cadena de plataforma sigue siendo el último recurso.`), () => /** @type {LocalizedString} */ (`自前キーのモデルスロットをグループにまとめ、トラフィッククラス（インタラクティブ／判定／バッチ）ごとに1つのグループを割り当てます。メンバーは順番に試され、最初に応答できたものが引き続き使われます。応答開始前に失敗したメンバーはクールダウンに入り、次のメンバーが引き継ぎます。未割り当てのクラスは API keys ページのキー順に従い、プラットフォームチェーンが最後の砦です。`)));
export { settings_routing_desc as "settings_routing_desc" };

/** @typedef {{}} Settings_Routing_EmptyInputs */

/**
* | output |
* | --- |
* | "No routing groups yet." |
**/
const settings_routing_empty = /** @type {__ParaglideOptionalMessage<Settings_Routing_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_routing_empty", () => /** @type {LocalizedString} */ (`尚無路由群組。`), () => /** @type {LocalizedString} */ (`No routing groups yet.`), () => /** @type {LocalizedString} */ (`Aún no hay grupos de enrutamiento.`), () => /** @type {LocalizedString} */ (`ルーティンググループはまだありません。`)));
export { settings_routing_empty as "settings_routing_empty" };

/** @typedef {{}} Settings_Routing_Group_NameInputs */

/**
* | output |
* | --- |
* | "Group name" |
**/
const settings_routing_group_name = /** @type {__ParaglideOptionalMessage<Settings_Routing_Group_NameInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_routing_group_name", () => /** @type {LocalizedString} */ (`群組名稱`), () => /** @type {LocalizedString} */ (`Group name`), () => /** @type {LocalizedString} */ (`Nombre del grupo`), () => /** @type {LocalizedString} */ (`グループ名`)));
export { settings_routing_group_name as "settings_routing_group_name" };

/** @typedef {{}} Settings_Routing_Group_Name_PlaceholderInputs */

/**
* | output |
* | --- |
* | "e.g. Primary chain" |
**/
const settings_routing_group_name_placeholder = /** @type {__ParaglideOptionalMessage<Settings_Routing_Group_Name_PlaceholderInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_routing_group_name_placeholder", () => /** @type {LocalizedString} */ (`例如：主鏈`), () => /** @type {LocalizedString} */ (`e.g. Primary chain`), () => /** @type {LocalizedString} */ (`p. ej. Cadena principal`), () => /** @type {LocalizedString} */ (`例：メインチェーン`)));
export { settings_routing_group_name_placeholder as "settings_routing_group_name_placeholder" };

/** @typedef {{}} Settings_Routing_Member_ModelInputs */

/**
* | output |
* | --- |
* | "Model" |
**/
const settings_routing_member_model = /** @type {__ParaglideOptionalMessage<Settings_Routing_Member_ModelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_routing_member_model", () => /** @type {LocalizedString} */ (`Model`), () => /** @type {LocalizedString} */ (`Model`), () => /** @type {LocalizedString} */ (`Modelo`), () => /** @type {LocalizedString} */ (`モデル`)));
export { settings_routing_member_model as "settings_routing_member_model" };

/** @typedef {{}} Settings_Routing_Member_ProviderInputs */

/**
* | output |
* | --- |
* | "Provider" |
**/
const settings_routing_member_provider = /** @type {__ParaglideOptionalMessage<Settings_Routing_Member_ProviderInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_routing_member_provider", () => /** @type {LocalizedString} */ (`Provider`), () => /** @type {LocalizedString} */ (`Provider`), () => /** @type {LocalizedString} */ (`Proveedor`), () => /** @type {LocalizedString} */ (`プロバイダー`)));
export { settings_routing_member_provider as "settings_routing_member_provider" };

/** @typedef {{}} Settings_Routing_No_MembersInputs */

/**
* | output |
* | --- |
* | "No members yet." |
**/
const settings_routing_no_members = /** @type {__ParaglideOptionalMessage<Settings_Routing_No_MembersInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_routing_no_members", () => /** @type {LocalizedString} */ (`尚無成員。`), () => /** @type {LocalizedString} */ (`No members yet.`), () => /** @type {LocalizedString} */ (`Aún no hay miembros.`), () => /** @type {LocalizedString} */ (`メンバーはまだありません。`)));
export { settings_routing_no_members as "settings_routing_no_members" };

/** @typedef {{}} Settings_Routing_No_ModelsInputs */

/**
* | output |
* | --- |
* | "Add a key and its models on the API keys page first, then add the slots to a group." |
**/
const settings_routing_no_models = /** @type {__ParaglideOptionalMessage<Settings_Routing_No_ModelsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_routing_no_models", () => /** @type {LocalizedString} */ (`先到 API keys 頁新增金鑰與 model，才能把腳位加入群組。`), () => /** @type {LocalizedString} */ (`Add a key and its models on the API keys page first, then add the slots to a group.`), () => /** @type {LocalizedString} */ (`Añade primero una clave con sus modelos en la página de claves API y luego añade los modelos al grupo.`), () => /** @type {LocalizedString} */ (`先に API keys ページでキーとモデルを追加すると、スロットをグループに追加できます。`)));
export { settings_routing_no_models as "settings_routing_no_models" };

/** @typedef {{}} Settings_Routing_Remove_MemberInputs */

/**
* | output |
* | --- |
* | "Remove member" |
**/
const settings_routing_remove_member = /** @type {__ParaglideOptionalMessage<Settings_Routing_Remove_MemberInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_routing_remove_member", () => /** @type {LocalizedString} */ (`移除成員`), () => /** @type {LocalizedString} */ (`Remove member`), () => /** @type {LocalizedString} */ (`Quitar miembro`), () => /** @type {LocalizedString} */ (`メンバーを削除`)));
export { settings_routing_remove_member as "settings_routing_remove_member" };

/** @typedef {{}} Settings_Routing_RenameInputs */

/**
* | output |
* | --- |
* | "Rename group" |
**/
const settings_routing_rename = /** @type {__ParaglideOptionalMessage<Settings_Routing_RenameInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_routing_rename", () => /** @type {LocalizedString} */ (`重新命名群組`), () => /** @type {LocalizedString} */ (`Rename group`), () => /** @type {LocalizedString} */ (`Renombrar grupo`), () => /** @type {LocalizedString} */ (`グループ名を変更`)));
export { settings_routing_rename as "settings_routing_rename" };

/** @typedef {{}} Settings_Routing_SaveInputs */

/**
* | output |
* | --- |
* | "Save" |
**/
const settings_routing_save = /** @type {__ParaglideOptionalMessage<Settings_Routing_SaveInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_routing_save", () => /** @type {LocalizedString} */ (`儲存`), () => /** @type {LocalizedString} */ (`Save`), () => /** @type {LocalizedString} */ (`Guardar`), () => /** @type {LocalizedString} */ (`保存`)));
export { settings_routing_save as "settings_routing_save" };

/** @typedef {{}} Settings_Routing_Strategy_OrderInputs */

/**
* | output |
* | --- |
* | "order: try in sequence" |
**/
const settings_routing_strategy_order = /** @type {__ParaglideOptionalMessage<Settings_Routing_Strategy_OrderInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_routing_strategy_order", () => /** @type {LocalizedString} */ (`order：依序嘗試`), () => /** @type {LocalizedString} */ (`order: try in sequence`), () => /** @type {LocalizedString} */ (`order: probar en secuencia`), () => /** @type {LocalizedString} */ (`order：順番に試す`)));
export { settings_routing_strategy_order as "settings_routing_strategy_order" };