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

/** @typedef {{}} Settings_Routing_TitleInputs */

/**
* | output |
* | --- |
* | "Routing groups" |
**/
const settings_routing_title = /** @type {__ParaglideOptionalMessage<Settings_Routing_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_routing_title", () => /** @type {LocalizedString} */ (`Routing groups（模型路由群組）`), () => /** @type {LocalizedString} */ (`Routing groups`), () => /** @type {LocalizedString} */ (`Grupos de enrutamiento`), () => /** @type {LocalizedString} */ (`ルーティンググループ`)));
export { settings_routing_title as "settings_routing_title" };

/** @typedef {{}} Settings_SoundInputs */

/**
* | output |
* | --- |
* | "Interface sounds" |
**/
const settings_sound = /** @type {__ParaglideOptionalMessage<Settings_SoundInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_sound", () => /** @type {LocalizedString} */ (`介面音效`), () => /** @type {LocalizedString} */ (`Interface sounds`), () => /** @type {LocalizedString} */ (`Sonidos de interfaz`), () => /** @type {LocalizedString} */ (`インターフェース音`)));
export { settings_sound as "settings_sound" };

/** @typedef {{}} Settings_Sound_HintInputs */

/**
* | output |
* | --- |
* | "Short sounds for buttons, messages and alerts; muted while Socrates is reading aloud." |
**/
const settings_sound_hint = /** @type {__ParaglideOptionalMessage<Settings_Sound_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_sound_hint", () => /** @type {LocalizedString} */ (`按鈕、送出訊息與提示的短音效；蘇格拉底朗讀時會自動靜音。`), () => /** @type {LocalizedString} */ (`Short sounds for buttons, messages and alerts; muted while Socrates is reading aloud.`), () => /** @type {LocalizedString} */ (`Sonidos cortos para botones, mensajes y alertas; se silencian mientras Sócrates lee en voz alta.`), () => /** @type {LocalizedString} */ (`ボタン、メッセージ送信、通知の短い効果音。ソクラテスの読み上げ中は自動的にミュートされます。`)));
export { settings_sound_hint as "settings_sound_hint" };

/** @typedef {{}} Settings_Sound_OffInputs */

/**
* | output |
* | --- |
* | "Off" |
**/
const settings_sound_off = /** @type {__ParaglideOptionalMessage<Settings_Sound_OffInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_sound_off", () => /** @type {LocalizedString} */ (`關閉`), () => /** @type {LocalizedString} */ (`Off`), () => /** @type {LocalizedString} */ (`Desactivados`), () => /** @type {LocalizedString} */ (`オフ`)));
export { settings_sound_off as "settings_sound_off" };

/** @typedef {{}} Settings_Sound_OnInputs */

/**
* | output |
* | --- |
* | "On" |
**/
const settings_sound_on = /** @type {__ParaglideOptionalMessage<Settings_Sound_OnInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_sound_on", () => /** @type {LocalizedString} */ (`開啟`), () => /** @type {LocalizedString} */ (`On`), () => /** @type {LocalizedString} */ (`Activados`), () => /** @type {LocalizedString} */ (`オン`)));
export { settings_sound_on as "settings_sound_on" };

/** @typedef {{}} Settings_Sound_ToggleInputs */

/**
* | output |
* | --- |
* | "Play interface sounds" |
**/
const settings_sound_toggle = /** @type {__ParaglideOptionalMessage<Settings_Sound_ToggleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_sound_toggle", () => /** @type {LocalizedString} */ (`播放介面音效`), () => /** @type {LocalizedString} */ (`Play interface sounds`), () => /** @type {LocalizedString} */ (`Reproducir sonidos de interfaz`), () => /** @type {LocalizedString} */ (`インターフェース音を再生`)));
export { settings_sound_toggle as "settings_sound_toggle" };

/** @typedef {{}} Settings_Sound_VolumeInputs */

/**
* | output |
* | --- |
* | "Volume" |
**/
const settings_sound_volume = /** @type {__ParaglideOptionalMessage<Settings_Sound_VolumeInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_sound_volume", () => /** @type {LocalizedString} */ (`音量`), () => /** @type {LocalizedString} */ (`Volume`), () => /** @type {LocalizedString} */ (`Volumen`), () => /** @type {LocalizedString} */ (`音量`)));
export { settings_sound_volume as "settings_sound_volume" };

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

/** @typedef {{}} Settings_Voice_NaturalInputs */

/**
* | output |
* | --- |
* | "Original" |
**/
const settings_voice_natural = /** @type {__ParaglideOptionalMessage<Settings_Voice_NaturalInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_voice_natural", () => /** @type {LocalizedString} */ (`原聲`), () => /** @type {LocalizedString} */ (`Original`), () => /** @type {LocalizedString} */ (`Original`), () => /** @type {LocalizedString} */ (`原音`)));
export { settings_voice_natural as "settings_voice_natural" };

/** @typedef {{}} Settings_Voice_OffInputs */

/**
* | output |
* | --- |
* | "Off" |
**/
const settings_voice_off = /** @type {__ParaglideOptionalMessage<Settings_Voice_OffInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_voice_off", () => /** @type {LocalizedString} */ (`關閉`), () => /** @type {LocalizedString} */ (`Off`), () => /** @type {LocalizedString} */ (`Desactivada`), () => /** @type {LocalizedString} */ (`オフ`)));
export { settings_voice_off as "settings_voice_off" };

/** @typedef {{}} Settings_Voice_OnInputs */

/**
* | output |
* | --- |
* | "On" |
**/
const settings_voice_on = /** @type {__ParaglideOptionalMessage<Settings_Voice_OnInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_voice_on", () => /** @type {LocalizedString} */ (`開啟`), () => /** @type {LocalizedString} */ (`On`), () => /** @type {LocalizedString} */ (`Activada`), () => /** @type {LocalizedString} */ (`オン`)));
export { settings_voice_on as "settings_voice_on" };

/** @typedef {{}} Settings_Voice_PreviewInputs */

/**
* | output |
* | --- |
* | "Preview" |
**/
const settings_voice_preview = /** @type {__ParaglideOptionalMessage<Settings_Voice_PreviewInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_voice_preview", () => /** @type {LocalizedString} */ (`試聽`), () => /** @type {LocalizedString} */ (`Preview`), () => /** @type {LocalizedString} */ (`Escuchar`), () => /** @type {LocalizedString} */ (`試聴`)));
export { settings_voice_preview as "settings_voice_preview" };

/** @typedef {{}} Settings_Voice_Preview_FailedInputs */

/**
* | output |
* | --- |
* | "Preview failed. Please try again later." |
**/
const settings_voice_preview_failed = /** @type {__ParaglideOptionalMessage<Settings_Voice_Preview_FailedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_voice_preview_failed", () => /** @type {LocalizedString} */ (`試聽失敗，請稍後再試。`), () => /** @type {LocalizedString} */ (`Preview failed. Please try again later.`), () => /** @type {LocalizedString} */ (`No se pudo reproducir la muestra. Inténtalo más tarde.`), () => /** @type {LocalizedString} */ (`試聴に失敗しました。しばらくしてからもう一度お試しください。`)));
export { settings_voice_preview_failed as "settings_voice_preview_failed" };

/** @typedef {{}} Settings_Voice_Preview_LineInputs */

/**
* | output |
* | --- |
* | "What is justice? Let us think about this question together." |
**/
const settings_voice_preview_line = /** @type {__ParaglideOptionalMessage<Settings_Voice_Preview_LineInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_voice_preview_line", () => /** @type {LocalizedString} */ (`正義是什麼？讓我們一起思考這個問題。`), () => /** @type {LocalizedString} */ (`What is justice? Let us think about this question together.`), () => /** @type {LocalizedString} */ (`¿Qué es la justicia? Pensemos juntos en esta pregunta.`), () => /** @type {LocalizedString} */ (`正義とは何か？一緒にこの問いについて考えてみましょう。`)));
export { settings_voice_preview_line as "settings_voice_preview_line" };

/** @typedef {{}} Settings_Voice_Preview_LoadingInputs */

/**
* | output |
* | --- |
* | "Loading preview" |
**/
const settings_voice_preview_loading = /** @type {__ParaglideOptionalMessage<Settings_Voice_Preview_LoadingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_voice_preview_loading", () => /** @type {LocalizedString} */ (`載入試聽…`), () => /** @type {LocalizedString} */ (`Loading preview`), () => /** @type {LocalizedString} */ (`Preparando la muestra`), () => /** @type {LocalizedString} */ (`試聴を読み込み中…`)));
export { settings_voice_preview_loading as "settings_voice_preview_loading" };

/** @typedef {{}} Settings_Voice_Preview_StopInputs */

/**
* | output |
* | --- |
* | "Stop preview" |
**/
const settings_voice_preview_stop = /** @type {__ParaglideOptionalMessage<Settings_Voice_Preview_StopInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_voice_preview_stop", () => /** @type {LocalizedString} */ (`停止試聽`), () => /** @type {LocalizedString} */ (`Stop preview`), () => /** @type {LocalizedString} */ (`Detener`), () => /** @type {LocalizedString} */ (`試聴を停止`)));
export { settings_voice_preview_stop as "settings_voice_preview_stop" };

/** @typedef {{}} Settings_Voice_StyleInputs */

/**
* | output |
* | --- |
* | "Voice" |
**/
const settings_voice_style = /** @type {__ParaglideOptionalMessage<Settings_Voice_StyleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_voice_style", () => /** @type {LocalizedString} */ (`聲線`), () => /** @type {LocalizedString} */ (`Voice`), () => /** @type {LocalizedString} */ (`Voz`), () => /** @type {LocalizedString} */ (`声`)));
export { settings_voice_style as "settings_voice_style" };

/** @typedef {{}} Settings_Voice_ToggleInputs */

/**
* | output |
* | --- |
* | "Read Socrates’ replies aloud" |
**/
const settings_voice_toggle = /** @type {__ParaglideOptionalMessage<Settings_Voice_ToggleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("settings_voice_toggle", () => /** @type {LocalizedString} */ (`朗讀蘇格拉底的回覆`), () => /** @type {LocalizedString} */ (`Read Socrates’ replies aloud`), () => /** @type {LocalizedString} */ (`Leer en voz alta las respuestas de Sócrates`), () => /** @type {LocalizedString} */ (`ソクラテスの返答を読み上げる`)));
export { settings_voice_toggle as "settings_voice_toggle" };