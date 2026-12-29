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

/** @typedef {{}} Setup_Axes_NeededInputs */

/**
* | output |
* | --- |
* | "This topic has no value axes yet. Add 1–3 axes in the topic editor first." |
**/
const setup_axes_needed = /** @type {__ParaglideOptionalMessage<Setup_Axes_NeededInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("setup_axes_needed", () => /** @type {LocalizedString} */ (`這個題目還沒有價值軸，請先到題目編輯設定 1–3 條。`), () => /** @type {LocalizedString} */ (`This topic has no value axes yet. Add 1–3 axes in the topic editor first.`), () => /** @type {LocalizedString} */ (`Este tema aún no tiene ejes de valor. Añade de 1 a 3 ejes en el editor del tema.`), () => /** @type {LocalizedString} */ (`このトピックにはまだ価値軸がありません。先にトピック編集で 1〜3 軸を設定してください。`)));
export { setup_axes_needed as "setup_axes_needed" };

/** @typedef {{}} Setup_Axes_Policy_ChangedInputs */

/**
* | output |
* | --- |
* | "The value-axis setting changed. Review the current mode before starting again." |
**/
const setup_axes_policy_changed = /** @type {__ParaglideOptionalMessage<Setup_Axes_Policy_ChangedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("setup_axes_policy_changed", () => /** @type {LocalizedString} */ (`價值軸設定已變更。請確認目前的模式後再開始活動。`), () => /** @type {LocalizedString} */ (`The value-axis setting changed. Review the current mode before starting again.`), () => /** @type {LocalizedString} */ (`La configuración de los ejes cambió. Revisa el modo actual antes de iniciar la actividad de nuevo.`), () => /** @type {LocalizedString} */ (`価値軸の設定が変更されました。再度開始する前に現在のモードを確認してください。`)));
export { setup_axes_policy_changed as "setup_axes_policy_changed" };

/** @typedef {{}} Setup_Axis_AddInputs */

/**
* | output |
* | --- |
* | "Add an axis" |
**/
const setup_axis_add = /** @type {__ParaglideOptionalMessage<Setup_Axis_AddInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("setup_axis_add", () => /** @type {LocalizedString} */ (`新增一條`), () => /** @type {LocalizedString} */ (`Add an axis`), () => /** @type {LocalizedString} */ (`Añadir un eje`), () => /** @type {LocalizedString} */ (`軸を追加`)));
export { setup_axis_add as "setup_axis_add" };

/** @typedef {{}} Setup_Axis_DuplicateInputs */

/**
* | output |
* | --- |
* | "Axis names must differ." |
**/
const setup_axis_duplicate = /** @type {__ParaglideOptionalMessage<Setup_Axis_DuplicateInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("setup_axis_duplicate", () => /** @type {LocalizedString} */ (`軸的名稱不能重複。`), () => /** @type {LocalizedString} */ (`Axis names must differ.`), () => /** @type {LocalizedString} */ (`Los nombres de los ejes deben ser distintos.`), () => /** @type {LocalizedString} */ (`軸の名前は重複できません。`)));
export { setup_axis_duplicate as "setup_axis_duplicate" };

/** @typedef {{}} Setup_Axis_LeftInputs */

/**
* | output |
* | --- |
* | "Left end" |
**/
const setup_axis_left = /** @type {__ParaglideOptionalMessage<Setup_Axis_LeftInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("setup_axis_left", () => /** @type {LocalizedString} */ (`左端`), () => /** @type {LocalizedString} */ (`Left end`), () => /** @type {LocalizedString} */ (`Extremo izquierdo`), () => /** @type {LocalizedString} */ (`左端`)));
export { setup_axis_left as "setup_axis_left" };

/** @typedef {{}} Setup_Axis_NameInputs */

/**
* | output |
* | --- |
* | "What this axis asks" |
**/
const setup_axis_name = /** @type {__ParaglideOptionalMessage<Setup_Axis_NameInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("setup_axis_name", () => /** @type {LocalizedString} */ (`這條軸在問什麼`), () => /** @type {LocalizedString} */ (`What this axis asks`), () => /** @type {LocalizedString} */ (`Qué pregunta este eje`), () => /** @type {LocalizedString} */ (`この軸が問うこと`)));
export { setup_axis_name as "setup_axis_name" };

/** @typedef {{}} Setup_Axis_RemoveInputs */

/**
* | output |
* | --- |
* | "Remove this axis" |
**/
const setup_axis_remove = /** @type {__ParaglideOptionalMessage<Setup_Axis_RemoveInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("setup_axis_remove", () => /** @type {LocalizedString} */ (`移除這條`), () => /** @type {LocalizedString} */ (`Remove this axis`), () => /** @type {LocalizedString} */ (`Quitar este eje`), () => /** @type {LocalizedString} */ (`この軸を削除`)));
export { setup_axis_remove as "setup_axis_remove" };

/** @typedef {{}} Setup_Axis_RightInputs */

/**
* | output |
* | --- |
* | "Right end" |
**/
const setup_axis_right = /** @type {__ParaglideOptionalMessage<Setup_Axis_RightInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("setup_axis_right", () => /** @type {LocalizedString} */ (`右端`), () => /** @type {LocalizedString} */ (`Right end`), () => /** @type {LocalizedString} */ (`Extremo derecho`), () => /** @type {LocalizedString} */ (`右端`)));
export { setup_axis_right as "setup_axis_right" };

/** @typedef {{}} Setup_Class_LabelInputs */

/**
* | output |
* | --- |
* | "Classroom name" |
**/
const setup_class_label = /** @type {__ParaglideOptionalMessage<Setup_Class_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("setup_class_label", () => /** @type {LocalizedString} */ (`教室名稱`), () => /** @type {LocalizedString} */ (`Classroom name`), () => /** @type {LocalizedString} */ (`Nombre del aula`), () => /** @type {LocalizedString} */ (`教室名`)));
export { setup_class_label as "setup_class_label" };

/** @typedef {{}} Setup_Class_PlaceholderInputs */

/**
* | output |
* | --- |
* | "e.g. Civics · Week 4" |
**/
const setup_class_placeholder = /** @type {__ParaglideOptionalMessage<Setup_Class_PlaceholderInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("setup_class_placeholder", () => /** @type {LocalizedString} */ (`例如：公民課 · 第四週`), () => /** @type {LocalizedString} */ (`e.g. Civics · Week 4`), () => /** @type {LocalizedString} */ (`p. ej. Cívica · Semana 4`), () => /** @type {LocalizedString} */ (`例：公民 · 第4週`)));
export { setup_class_placeholder as "setup_class_placeholder" };

/** @typedef {{}} Setup_CopiedInputs */

/**
* | output |
* | --- |
* | "Copied" |
**/
const setup_copied = /** @type {__ParaglideOptionalMessage<Setup_CopiedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("setup_copied", () => /** @type {LocalizedString} */ (`已複製`), () => /** @type {LocalizedString} */ (`Copied`), () => /** @type {LocalizedString} */ (`Copiado`), () => /** @type {LocalizedString} */ (`コピーしました`)));
export { setup_copied as "setup_copied" };

/** @typedef {{}} Setup_CopyInputs */

/**
* | output |
* | --- |
* | "Copy link" |
**/
const setup_copy = /** @type {__ParaglideOptionalMessage<Setup_CopyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("setup_copy", () => /** @type {LocalizedString} */ (`複製連結`), () => /** @type {LocalizedString} */ (`Copy link`), () => /** @type {LocalizedString} */ (`Copiar enlace`), () => /** @type {LocalizedString} */ (`リンクをコピー`)));
export { setup_copy as "setup_copy" };

/** @typedef {{}} Setup_CreateInputs */

/**
* | output |
* | --- |
* | "Create classroom" |
**/
const setup_create = /** @type {__ParaglideOptionalMessage<Setup_CreateInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("setup_create", () => /** @type {LocalizedString} */ (`建立教室`), () => /** @type {LocalizedString} */ (`Create classroom`), () => /** @type {LocalizedString} */ (`Crear aula`), () => /** @type {LocalizedString} */ (`教室を作成`)));
export { setup_create as "setup_create" };

/** @typedef {{}} Setup_TitleInputs */

/**
* | output |
* | --- |
* | "New class" |
**/
const setup_title = /** @type {__ParaglideOptionalMessage<Setup_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("setup_title", () => /** @type {LocalizedString} */ (`開課`), () => /** @type {LocalizedString} */ (`New class`), () => /** @type {LocalizedString} */ (`Nueva clase`), () => /** @type {LocalizedString} */ (`授業を開く`)));
export { setup_title as "setup_title" };

/** @typedef {{}} Setup_Topic_AddInputs */

/**
* | output |
* | --- |
* | "Add to topics" |
**/
const setup_topic_add = /** @type {__ParaglideOptionalMessage<Setup_Topic_AddInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("setup_topic_add", () => /** @type {LocalizedString} */ (`加入議題集`), () => /** @type {LocalizedString} */ (`Add to topics`), () => /** @type {LocalizedString} */ (`Añadir a los temas`), () => /** @type {LocalizedString} */ (`題材に追加`)));
export { setup_topic_add as "setup_topic_add" };

/** @typedef {{}} Setup_Topic_AddedInputs */

/**
* | output |
* | --- |
* | "Added to the topic set" |
**/
const setup_topic_added = /** @type {__ParaglideOptionalMessage<Setup_Topic_AddedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("setup_topic_added", () => /** @type {LocalizedString} */ (`已加入議題集`), () => /** @type {LocalizedString} */ (`Added to the topic set`), () => /** @type {LocalizedString} */ (`Añadido al banco de temas`), () => /** @type {LocalizedString} */ (`トピック集に追加しました`)));
export { setup_topic_added as "setup_topic_added" };

/** @typedef {{}} Setup_Topic_AiInputs */

/**
* | output |
* | --- |
* | "AI generate" |
**/
const setup_topic_ai = /** @type {__ParaglideOptionalMessage<Setup_Topic_AiInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("setup_topic_ai", () => /** @type {LocalizedString} */ (`AI 生成`), () => /** @type {LocalizedString} */ (`AI generate`), () => /** @type {LocalizedString} */ (`Generar con IA`), () => /** @type {LocalizedString} */ (`AI 生成`)));
export { setup_topic_ai as "setup_topic_ai" };

/** @typedef {{}} Setup_Topic_CustomInputs */

/**
* | output |
* | --- |
* | "Custom" |
**/
const setup_topic_custom = /** @type {__ParaglideOptionalMessage<Setup_Topic_CustomInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("setup_topic_custom", () => /** @type {LocalizedString} */ (`自訂`), () => /** @type {LocalizedString} */ (`Custom`), () => /** @type {LocalizedString} */ (`Personalizado`), () => /** @type {LocalizedString} */ (`自作`)));
export { setup_topic_custom as "setup_topic_custom" };

/** @typedef {{}} Setup_Topic_DirectionInputs */

/**
* | output |
* | --- |
* | "Topic direction" |
**/
const setup_topic_direction = /** @type {__ParaglideOptionalMessage<Setup_Topic_DirectionInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("setup_topic_direction", () => /** @type {LocalizedString} */ (`主題方向`), () => /** @type {LocalizedString} */ (`Topic direction`), () => /** @type {LocalizedString} */ (`Dirección del tema`), () => /** @type {LocalizedString} */ (`題材の方向性`)));
export { setup_topic_direction as "setup_topic_direction" };

/** @typedef {{}} Setup_Topic_GenerateInputs */

/**
* | output |
* | --- |
* | "Generate" |
**/
const setup_topic_generate = /** @type {__ParaglideOptionalMessage<Setup_Topic_GenerateInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("setup_topic_generate", () => /** @type {LocalizedString} */ (`生成候選`), () => /** @type {LocalizedString} */ (`Generate`), () => /** @type {LocalizedString} */ (`Generar`), () => /** @type {LocalizedString} */ (`生成`)));
export { setup_topic_generate as "setup_topic_generate" };

/** @typedef {{}} Setup_Topic_LanguageInputs */

/**
* | output |
* | --- |
* | "Topic language" |
**/
const setup_topic_language = /** @type {__ParaglideOptionalMessage<Setup_Topic_LanguageInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("setup_topic_language", () => /** @type {LocalizedString} */ (`題目語言`), () => /** @type {LocalizedString} */ (`Topic language`), () => /** @type {LocalizedString} */ (`Idioma del tema`), () => /** @type {LocalizedString} */ (`題材の言語`)));
export { setup_topic_language as "setup_topic_language" };

/** @typedef {{}} Setup_Topic_StatementInputs */

/**
* | output |
* | --- |
* | "Statement under discussion" |
**/
const setup_topic_statement = /** @type {__ParaglideOptionalMessage<Setup_Topic_StatementInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("setup_topic_statement", () => /** @type {LocalizedString} */ (`討論命題`), () => /** @type {LocalizedString} */ (`Statement under discussion`), () => /** @type {LocalizedString} */ (`Propuesta en debate`), () => /** @type {LocalizedString} */ (`議題の命題`)));
export { setup_topic_statement as "setup_topic_statement" };

/** @typedef {{}} Setup_Topic_SystemInputs */

/**
* | output |
* | --- |
* | "System topics" |
**/
const setup_topic_system = /** @type {__ParaglideOptionalMessage<Setup_Topic_SystemInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("setup_topic_system", () => /** @type {LocalizedString} */ (`系統題`), () => /** @type {LocalizedString} */ (`System topics`), () => /** @type {LocalizedString} */ (`Temas del sistema`), () => /** @type {LocalizedString} */ (`システム題材`)));
export { setup_topic_system as "setup_topic_system" };

/** @typedef {{}} Setup_Topic_TitleInputs */

/**
* | output |
* | --- |
* | "Custom topic title" |
**/
const setup_topic_title = /** @type {__ParaglideOptionalMessage<Setup_Topic_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("setup_topic_title", () => /** @type {LocalizedString} */ (`自訂主題標題`), () => /** @type {LocalizedString} */ (`Custom topic title`), () => /** @type {LocalizedString} */ (`Título del tema personalizado`), () => /** @type {LocalizedString} */ (`題材タイトル（自作）`)));
export { setup_topic_title as "setup_topic_title" };

/** @typedef {{}} Setup_Topics_EmptyInputs */

/**
* | output |
* | --- |
* | "This classroom has no topics yet." |
**/
const setup_topics_empty = /** @type {__ParaglideOptionalMessage<Setup_Topics_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("setup_topics_empty", () => /** @type {LocalizedString} */ (`這個班級還沒有議題。`), () => /** @type {LocalizedString} */ (`This classroom has no topics yet.`), () => /** @type {LocalizedString} */ (`Esta aula aún no tiene temas.`), () => /** @type {LocalizedString} */ (`この教室にはまだ題材がありません。`)));
export { setup_topics_empty as "setup_topics_empty" };

/** @typedef {{}} Shell_Failure_BodyInputs */

/**
* | output |
* | --- |
* | "The page failed to load. Please refresh." |
**/
const shell_failure_body = /** @type {__ParaglideOptionalMessage<Shell_Failure_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("shell_failure_body", () => /** @type {LocalizedString} */ (`頁面載入失敗，請重新整理。`), () => /** @type {LocalizedString} */ (`The page failed to load. Please refresh.`), () => /** @type {LocalizedString} */ (`La página no se pudo cargar. Recarga.`), () => /** @type {LocalizedString} */ (`ページを読み込めませんでした。再読み込みしてください。`)));
export { shell_failure_body as "shell_failure_body" };

/** @typedef {{}} Shell_Failure_TitleInputs */

/**
* | output |
* | --- |
* | "Failed to load" |
**/
const shell_failure_title = /** @type {__ParaglideOptionalMessage<Shell_Failure_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("shell_failure_title", () => /** @type {LocalizedString} */ (`載入失敗`), () => /** @type {LocalizedString} */ (`Failed to load`), () => /** @type {LocalizedString} */ (`No se pudo cargar`), () => /** @type {LocalizedString} */ (`読み込み失敗`)));
export { shell_failure_title as "shell_failure_title" };

/** @typedef {{}} Sound_OffInputs */

/**
* | output |
* | --- |
* | "Mute interface sounds" |
**/
const sound_off = /** @type {__ParaglideOptionalMessage<Sound_OffInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("sound_off", () => /** @type {LocalizedString} */ (`關閉介面音效`), () => /** @type {LocalizedString} */ (`Mute interface sounds`), () => /** @type {LocalizedString} */ (`Silenciar sonidos`), () => /** @type {LocalizedString} */ (`操作音をミュート`)));
export { sound_off as "sound_off" };

/** @typedef {{}} Sound_OnInputs */

/**
* | output |
* | --- |
* | "Unmute interface sounds" |
**/
const sound_on = /** @type {__ParaglideOptionalMessage<Sound_OnInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("sound_on", () => /** @type {LocalizedString} */ (`開啟介面音效`), () => /** @type {LocalizedString} */ (`Unmute interface sounds`), () => /** @type {LocalizedString} */ (`Activar sonidos`), () => /** @type {LocalizedString} */ (`操作音を有効化`)));
export { sound_on as "sound_on" };

/** @typedef {{}} Stance_Cluster_AutoInputs */

/**
* | output |
* | --- |
* | "Auto" |
**/
const stance_cluster_auto = /** @type {__ParaglideOptionalMessage<Stance_Cluster_AutoInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("stance_cluster_auto", () => /** @type {LocalizedString} */ (`自動`), () => /** @type {LocalizedString} */ (`Auto`), () => /** @type {LocalizedString} */ (`Auto`), () => /** @type {LocalizedString} */ (`自動`)));
export { stance_cluster_auto as "stance_cluster_auto" };

/** @typedef {{ axis: NonNullable<unknown>, at: NonNullable<unknown> }} Stance_Cluster_AxisInputs */

/**
* | output |
* | --- |
* | "{axis}: average position {at}" |
**/
const stance_cluster_axis = /** @type {__ParaglideMessage<Stance_Cluster_AxisInputs>} */ (/* @__PURE__ */ __paraglideMessage("stance_cluster_axis", i => /** @type {LocalizedString} */ (`${i?.axis}：平均落點 ${i?.at}`), i => /** @type {LocalizedString} */ (`${i?.axis}: average position ${i?.at}`), i => /** @type {LocalizedString} */ (`${i?.axis}: posición media ${i?.at}`), i => /** @type {LocalizedString} */ (`${i?.axis}：平均位置 ${i?.at}`)));
export { stance_cluster_axis as "stance_cluster_axis" };

/** @typedef {{ n: NonNullable<unknown> }} Stance_Cluster_CountInputs */

/**
* | output |
* | --- |
* | "{n} groups" |
**/
const stance_cluster_count = /** @type {__ParaglideMessage<Stance_Cluster_CountInputs>} */ (/* @__PURE__ */ __paraglideMessage("stance_cluster_count", i => /** @type {LocalizedString} */ (`${i?.n} 群`), i => /** @type {LocalizedString} */ (`${i?.n} groups`), i => /** @type {LocalizedString} */ (`${i?.n} grupos`), i => /** @type {LocalizedString} */ (`${i?.n} 群`)));
export { stance_cluster_count as "stance_cluster_count" };

/** @typedef {{}} Stance_Cluster_FewInputs */

/**
* | output |
* | --- |
* | "Fewer than 3 students took a position on all of these axes, so they cannot be grouped." |
**/
const stance_cluster_few = /** @type {__ParaglideOptionalMessage<Stance_Cluster_FewInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("stance_cluster_few", () => /** @type {LocalizedString} */ (`在這些軸上都有表態的學生不到 3 位，無法分群。`), () => /** @type {LocalizedString} */ (`Fewer than 3 students took a position on all of these axes, so they cannot be grouped.`), () => /** @type {LocalizedString} */ (`Menos de 3 estudiantes tomaron postura en todos estos ejes, así que no se pueden agrupar.`), () => /** @type {LocalizedString} */ (`これらの軸すべてで立場を表明した学生が3人未満のため、群分けできません。`)));
export { stance_cluster_few as "stance_cluster_few" };

/** @typedef {{}} Stance_Cluster_ManyInputs */

/**
* | output |
* | --- |
* | "Too many students to group on this view." |
**/
const stance_cluster_many = /** @type {__ParaglideOptionalMessage<Stance_Cluster_ManyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("stance_cluster_many", () => /** @type {LocalizedString} */ (`人數太多，這個畫面不做分群。`), () => /** @type {LocalizedString} */ (`Too many students to group on this view.`), () => /** @type {LocalizedString} */ (`Demasiados estudiantes para agrupar en esta vista.`), () => /** @type {LocalizedString} */ (`学生が多すぎるため、このビューでは群分けしません。`)));
export { stance_cluster_many as "stance_cluster_many" };

/** @typedef {{ n: NonNullable<unknown> }} Stance_Cluster_MembersInputs */

/**
* | output |
* | --- |
* | "{n} students" |
**/
const stance_cluster_members = /** @type {__ParaglideMessage<Stance_Cluster_MembersInputs>} */ (/* @__PURE__ */ __paraglideMessage("stance_cluster_members", i => /** @type {LocalizedString} */ (`${i?.n} 人`), i => /** @type {LocalizedString} */ (`${i?.n} students`), i => /** @type {LocalizedString} */ (`${i?.n} estudiantes`), i => /** @type {LocalizedString} */ (`${i?.n} 人`)));
export { stance_cluster_members as "stance_cluster_members" };

/** @typedef {{ n: NonNullable<unknown> }} Stance_Cluster_NameInputs */

/**
* | output |
* | --- |
* | "Group {n}" |
**/
const stance_cluster_name = /** @type {__ParaglideMessage<Stance_Cluster_NameInputs>} */ (/* @__PURE__ */ __paraglideMessage("stance_cluster_name", i => /** @type {LocalizedString} */ (`第 ${i?.n} 群`), i => /** @type {LocalizedString} */ (`Group ${i?.n}`), i => /** @type {LocalizedString} */ (`Grupo ${i?.n}`), i => /** @type {LocalizedString} */ (`第 ${i?.n} 群`)));
export { stance_cluster_name as "stance_cluster_name" };

/** @typedef {{}} Stance_Cluster_OffInputs */

/**
* | output |
* | --- |
* | "None" |
**/
const stance_cluster_off = /** @type {__ParaglideOptionalMessage<Stance_Cluster_OffInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("stance_cluster_off", () => /** @type {LocalizedString} */ (`不分群`), () => /** @type {LocalizedString} */ (`None`), () => /** @type {LocalizedString} */ (`Ninguno`), () => /** @type {LocalizedString} */ (`なし`)));
export { stance_cluster_off as "stance_cluster_off" };

/** @typedef {{ n: NonNullable<unknown> }} Stance_Cluster_ShortInputs */

/**
* | output |
* | --- |
* | "Not enough students for that many groups; showing {n}." |
**/
const stance_cluster_short = /** @type {__ParaglideMessage<Stance_Cluster_ShortInputs>} */ (/* @__PURE__ */ __paraglideMessage("stance_cluster_short", i => /** @type {LocalizedString} */ (`表態的學生不夠分成這麼多群，目前分成 ${i?.n} 群。`), i => /** @type {LocalizedString} */ (`Not enough students for that many groups; showing ${i?.n}.`), i => /** @type {LocalizedString} */ (`No hay suficientes estudiantes para tantos grupos; se muestran ${i?.n}.`), i => /** @type {LocalizedString} */ (`その数の群に分けるだけの学生がいません。${i?.n} 群に分けています。`)));
export { stance_cluster_short as "stance_cluster_short" };

/** @typedef {{}} Stance_ClustersInputs */

/**
* | output |
* | --- |
* | "Groups" |
**/
const stance_clusters = /** @type {__ParaglideOptionalMessage<Stance_ClustersInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("stance_clusters", () => /** @type {LocalizedString} */ (`分群`), () => /** @type {LocalizedString} */ (`Groups`), () => /** @type {LocalizedString} */ (`Grupos`), () => /** @type {LocalizedString} */ (`群分け`)));
export { stance_clusters as "stance_clusters" };

/** @typedef {{}} Stance_EmptyInputs */

/**
* | output |
* | --- |
* | "No axis picked, so everyone sits in the middle. Pick an axis to spread them out." |
**/
const stance_empty = /** @type {__ParaglideOptionalMessage<Stance_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("stance_empty", () => /** @type {LocalizedString} */ (`還沒選軸，所有人都在中間。勾一條軸讓他們散開。`), () => /** @type {LocalizedString} */ (`No axis picked, so everyone sits in the middle. Pick an axis to spread them out.`), () => /** @type {LocalizedString} */ (`Sin ejes elegidos, todos quedan en el centro. Elige un eje para separarlos.`), () => /** @type {LocalizedString} */ (`軸が未選択のため、全員が中央にいます。軸を選ぶと散らばります。`)));
export { stance_empty as "stance_empty" };

/** @typedef {{ max: NonNullable<unknown> }} Stance_HintInputs */

/**
* | output |
* | --- |
* | "Each dot is one student. Pick up to {max} axes and the map unfolds from a line to a plane to a cube." |
**/
const stance_hint = /** @type {__ParaglideMessage<Stance_HintInputs>} */ (/* @__PURE__ */ __paraglideMessage("stance_hint", i => /** @type {LocalizedString} */ (`每個點是一位學生。勾選最多 ${i?.max} 條軸，星圖會從一條線展開成平面，再展開成立體。`), i => /** @type {LocalizedString} */ (`Each dot is one student. Pick up to ${i?.max} axes and the map unfolds from a line to a plane to a cube.`), i => /** @type {LocalizedString} */ (`Cada punto es un estudiante. Elige hasta ${i?.max} ejes y el mapa se despliega de una línea a un plano y a un cubo.`), i => /** @type {LocalizedString} */ (`各ドットは1人の学生です。最大 ${i?.max} 本の軸を選ぶと、マップは線から面、そして立体へと展開します。`)));
export { stance_hint as "stance_hint" };

/** @typedef {{}} Stance_Not_On_AxisInputs */

/**
* | output |
* | --- |
* | "did not talk about this axis" |
**/
const stance_not_on_axis = /** @type {__ParaglideOptionalMessage<Stance_Not_On_AxisInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("stance_not_on_axis", () => /** @type {LocalizedString} */ (`沒談到這條軸`), () => /** @type {LocalizedString} */ (`did not talk about this axis`), () => /** @type {LocalizedString} */ (`no habló de este eje`), () => /** @type {LocalizedString} */ (`この軸については話していません`)));
export { stance_not_on_axis as "stance_not_on_axis" };

/** @typedef {{}} Stance_Partial_NoteInputs */

/**
* | output |
* | --- |
* | "Hollow dots: the student did not talk about one of these axes. They sit in the middle of that axis and are left out of the groups." |
**/
const stance_partial_note = /** @type {__ParaglideOptionalMessage<Stance_Partial_NoteInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("stance_partial_note", () => /** @type {LocalizedString} */ (`空心點：這位學生沒談到其中某條軸，該軸暫時放在中間，也不納入分群。`), () => /** @type {LocalizedString} */ (`Hollow dots: the student did not talk about one of these axes. They sit in the middle of that axis and are left out of the groups.`), () => /** @type {LocalizedString} */ (`Puntos huecos: el estudiante no habló de uno de estos ejes. Queda en el centro de ese eje y fuera de los grupos.`), () => /** @type {LocalizedString} */ (`白抜きのドット：この学生はいずれかの軸について話していないため、その軸では中央に置かれ、群分けにも含まれません。`)));
export { stance_partial_note as "stance_partial_note" };

/** @typedef {{}} Stance_Pick_AxesInputs */

/**
* | output |
* | --- |
* | "Axes to unfold" |
**/
const stance_pick_axes = /** @type {__ParaglideOptionalMessage<Stance_Pick_AxesInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("stance_pick_axes", () => /** @type {LocalizedString} */ (`要展開的軸`), () => /** @type {LocalizedString} */ (`Axes to unfold`), () => /** @type {LocalizedString} */ (`Ejes a desplegar`), () => /** @type {LocalizedString} */ (`展開する軸`)));
export { stance_pick_axes as "stance_pick_axes" };

/** @typedef {{}} Stance_Reset_ViewInputs */

/**
* | output |
* | --- |
* | "Reset view" |
**/
const stance_reset_view = /** @type {__ParaglideOptionalMessage<Stance_Reset_ViewInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("stance_reset_view", () => /** @type {LocalizedString} */ (`重設視角`), () => /** @type {LocalizedString} */ (`Reset view`), () => /** @type {LocalizedString} */ (`Restablecer vista`), () => /** @type {LocalizedString} */ (`視点をリセット`)));
export { stance_reset_view as "stance_reset_view" };

/** @typedef {{}} Stance_Rotate_HintInputs */

/**
* | output |
* | --- |
* | "Drag or use the arrow keys to turn" |
**/
const stance_rotate_hint = /** @type {__ParaglideOptionalMessage<Stance_Rotate_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("stance_rotate_hint", () => /** @type {LocalizedString} */ (`拖曳或用方向鍵旋轉`), () => /** @type {LocalizedString} */ (`Drag or use the arrow keys to turn`), () => /** @type {LocalizedString} */ (`Arrastra o usa las flechas para girar`), () => /** @type {LocalizedString} */ (`ドラッグまたは矢印キーで回転`)));
export { stance_rotate_hint as "stance_rotate_hint" };

/** @typedef {{}} Stance_Select_HintInputs */

/**
* | output |
* | --- |
* | "Pick a dot to read that student's thinking on each axis." |
**/
const stance_select_hint = /** @type {__ParaglideOptionalMessage<Stance_Select_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("stance_select_hint", () => /** @type {LocalizedString} */ (`點一個點，看這位學生在各條軸上的想法。`), () => /** @type {LocalizedString} */ (`Pick a dot to read that student's thinking on each axis.`), () => /** @type {LocalizedString} */ (`Elige un punto para leer lo que piensa ese estudiante en cada eje.`), () => /** @type {LocalizedString} */ (`ドットを選ぶと、その学生の各軸についての考えが読めます。`)));
export { stance_select_hint as "stance_select_hint" };

/** @typedef {{}} Stance_SelectedInputs */

/**
* | output |
* | --- |
* | "Selected student" |
**/
const stance_selected = /** @type {__ParaglideOptionalMessage<Stance_SelectedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("stance_selected", () => /** @type {LocalizedString} */ (`所選學生`), () => /** @type {LocalizedString} */ (`Selected student`), () => /** @type {LocalizedString} */ (`Estudiante elegido`), () => /** @type {LocalizedString} */ (`選択した学生`)));
export { stance_selected as "stance_selected" };