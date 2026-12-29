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

/** @typedef {{}} Thinking_A1_CriterionInputs */

/**
* | output |
* | --- |
* | "States the strongest reason for the other side and what would change their own mind." |
**/
const thinking_a1_criterion = /** @type {__ParaglideOptionalMessage<Thinking_A1_CriterionInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("thinking_a1_criterion", () => /** @type {LocalizedString} */ (`能說出對立立場最強的理由，以及什麼條件會讓自己改變立場。`), () => /** @type {LocalizedString} */ (`States the strongest reason for the other side and what would change their own mind.`), () => /** @type {LocalizedString} */ (`Expone la razón más fuerte del otro lado y qué le haría cambiar de opinión.`), () => /** @type {LocalizedString} */ (`対立する立場の最も強い理由と、どんな条件なら自分の立場が変わるかを述べている。`)));
export { thinking_a1_criterion as "thinking_a1_criterion" };

/** @typedef {{}} Thinking_A1_NameInputs */

/**
* | output |
* | --- |
* | "Opposing view" |
**/
const thinking_a1_name = /** @type {__ParaglideOptionalMessage<Thinking_A1_NameInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("thinking_a1_name", () => /** @type {LocalizedString} */ (`理解對立`), () => /** @type {LocalizedString} */ (`Opposing view`), () => /** @type {LocalizedString} */ (`Postura contraria`), () => /** @type {LocalizedString} */ (`対立の理解`)));
export { thinking_a1_name as "thinking_a1_name" };

/** @typedef {{}} Thinking_A2_CriterionInputs */

/**
* | output |
* | --- |
* | "Their certainty about the same judgement changes from start to end, and they can say why." |
**/
const thinking_a2_criterion = /** @type {__ParaglideOptionalMessage<Thinking_A2_CriterionInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("thinking_a2_criterion", () => /** @type {LocalizedString} */ (`活動開頭與結尾對同一判斷的確定程度有變化，而且說得出為什麼。`), () => /** @type {LocalizedString} */ (`Their certainty about the same judgement changes from start to end, and they can say why.`), () => /** @type {LocalizedString} */ (`Su certeza sobre el mismo juicio cambia entre el inicio y el final, y sabe explicar por qué.`), () => /** @type {LocalizedString} */ (`同じ判断に対する確信度が開始時と終了時で変化し、その理由を説明できる。`)));
export { thinking_a2_criterion as "thinking_a2_criterion" };

/** @typedef {{}} Thinking_A2_NameInputs */

/**
* | output |
* | --- |
* | "Shift in certainty" |
**/
const thinking_a2_name = /** @type {__ParaglideOptionalMessage<Thinking_A2_NameInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("thinking_a2_name", () => /** @type {LocalizedString} */ (`立場變化`), () => /** @type {LocalizedString} */ (`Shift in certainty`), () => /** @type {LocalizedString} */ (`Cambio de certeza`), () => /** @type {LocalizedString} */ (`立場の変化`)));
export { thinking_a2_name as "thinking_a2_name" };

/** @typedef {{}} Thinking_C1_CriterionInputs */

/**
* | output |
* | --- |
* | "Points out an unexamined premise or a possible bias in their own thinking." |
**/
const thinking_c1_criterion = /** @type {__ParaglideOptionalMessage<Thinking_C1_CriterionInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("thinking_c1_criterion", () => /** @type {LocalizedString} */ (`能指出自己思考中沒被檢視的前提，或可能的偏誤。`), () => /** @type {LocalizedString} */ (`Points out an unexamined premise or a possible bias in their own thinking.`), () => /** @type {LocalizedString} */ (`Señala una premisa no examinada o un posible sesgo en su propio pensamiento.`), () => /** @type {LocalizedString} */ (`自分の思考の中で検証されていない前提や、偏りの可能性を指摘している。`)));
export { thinking_c1_criterion as "thinking_c1_criterion" };

/** @typedef {{}} Thinking_C1_NameInputs */

/**
* | output |
* | --- |
* | "Blind spots" |
**/
const thinking_c1_name = /** @type {__ParaglideOptionalMessage<Thinking_C1_NameInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("thinking_c1_name", () => /** @type {LocalizedString} */ (`看見盲點`), () => /** @type {LocalizedString} */ (`Blind spots`), () => /** @type {LocalizedString} */ (`Puntos ciegos`), () => /** @type {LocalizedString} */ (`盲点の発見`)));
export { thinking_c1_name as "thinking_c1_name" };

/** @typedef {{}} Thinking_C2_CriterionInputs */

/**
* | output |
* | --- |
* | "Separates what the case gives from a premise they brought in without justifying it." |
**/
const thinking_c2_criterion = /** @type {__ParaglideOptionalMessage<Thinking_C2_CriterionInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("thinking_c2_criterion", () => /** @type {LocalizedString} */ (`能分清楚案例給定的條件，和自己加進去、沒有說明理由的前提。`), () => /** @type {LocalizedString} */ (`Separates what the case gives from a premise they brought in without justifying it.`), () => /** @type {LocalizedString} */ (`Distingue lo que da el caso de una premisa que añadió sin justificarla.`), () => /** @type {LocalizedString} */ (`事例が与えた条件と、根拠なく自分が持ち込んだ前提を区別できている。`)));
export { thinking_c2_criterion as "thinking_c2_criterion" };

/** @typedef {{}} Thinking_C2_NameInputs */

/**
* | output |
* | --- |
* | "Hidden premises" |
**/
const thinking_c2_name = /** @type {__ParaglideOptionalMessage<Thinking_C2_NameInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("thinking_c2_name", () => /** @type {LocalizedString} */ (`分辨前提`), () => /** @type {LocalizedString} */ (`Hidden premises`), () => /** @type {LocalizedString} */ (`Premisas ocultas`), () => /** @type {LocalizedString} */ (`前提の見分け`)));
export { thinking_c2_name as "thinking_c2_name" };

/** @typedef {{ n: NonNullable<unknown> }} Thinking_Chart_LabelInputs */

/**
* | output |
* | --- |
* | "Thinking chart: {n} goals" |
**/
const thinking_chart_label = /** @type {__ParaglideMessage<Thinking_Chart_LabelInputs>} */ (/* @__PURE__ */ __paraglideMessage("thinking_chart_label", i => /** @type {LocalizedString} */ (`思辨表現圖：${i?.n} 項目標`), i => /** @type {LocalizedString} */ (`Thinking chart: ${i?.n} goals`), i => /** @type {LocalizedString} */ (`Gráfico de pensamiento: ${i?.n} metas`), i => /** @type {LocalizedString} */ (`思考チャート：${i?.n} 項目の目標`)));
export { thinking_chart_label as "thinking_chart_label" };

/** @typedef {{}} Thinking_HintInputs */

/**
* | output |
* | --- |
* | "Six axes for six thinking goals, showing what was observed in this dialogue. This is not a grade." |
**/
const thinking_hint = /** @type {__ParaglideOptionalMessage<Thinking_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("thinking_hint", () => /** @type {LocalizedString} */ (`六條軸對應六項思辨力目標，呈現這場對話裡觀察到的表現。這不是成績。`), () => /** @type {LocalizedString} */ (`Six axes for six thinking goals, showing what was observed in this dialogue. This is not a grade.`), () => /** @type {LocalizedString} */ (`Seis ejes para seis metas de pensamiento, según lo observado en este diálogo. No es una nota.`), () => /** @type {LocalizedString} */ (`6つの軸が6つの思考目標に対応し、この対話で観察された様子を示します。成績ではありません。`)));
export { thinking_hint as "thinking_hint" };

/** @typedef {{}} Thinking_Level_0Inputs */

/**
* | output |
* | --- |
* | "Not observed" |
**/
const thinking_level_0 = /** @type {__ParaglideOptionalMessage<Thinking_Level_0Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("thinking_level_0", () => /** @type {LocalizedString} */ (`未觀察到`), () => /** @type {LocalizedString} */ (`Not observed`), () => /** @type {LocalizedString} */ (`No observado`), () => /** @type {LocalizedString} */ (`未観察`)));
export { thinking_level_0 as "thinking_level_0" };

/** @typedef {{}} Thinking_Level_1Inputs */

/**
* | output |
* | --- |
* | "Emerging" |
**/
const thinking_level_1 = /** @type {__ParaglideOptionalMessage<Thinking_Level_1Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("thinking_level_1", () => /** @type {LocalizedString} */ (`初步`), () => /** @type {LocalizedString} */ (`Emerging`), () => /** @type {LocalizedString} */ (`Inicial`), () => /** @type {LocalizedString} */ (`萌芽`)));
export { thinking_level_1 as "thinking_level_1" };

/** @typedef {{}} Thinking_Level_2Inputs */

/**
* | output |
* | --- |
* | "Partly" |
**/
const thinking_level_2 = /** @type {__ParaglideOptionalMessage<Thinking_Level_2Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("thinking_level_2", () => /** @type {LocalizedString} */ (`部分`), () => /** @type {LocalizedString} */ (`Partly`), () => /** @type {LocalizedString} */ (`En parte`), () => /** @type {LocalizedString} */ (`部分的`)));
export { thinking_level_2 as "thinking_level_2" };

/** @typedef {{}} Thinking_Level_3Inputs */

/**
* | output |
* | --- |
* | "Met" |
**/
const thinking_level_3 = /** @type {__ParaglideOptionalMessage<Thinking_Level_3Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("thinking_level_3", () => /** @type {LocalizedString} */ (`達成`), () => /** @type {LocalizedString} */ (`Met`), () => /** @type {LocalizedString} */ (`Logrado`), () => /** @type {LocalizedString} */ (`達成`)));
export { thinking_level_3 as "thinking_level_3" };

/** @typedef {{}} Thinking_S1_CriterionInputs */

/**
* | output |
* | --- |
* | "States a rule that applies beyond this case and names the value it rests on." |
**/
const thinking_s1_criterion = /** @type {__ParaglideOptionalMessage<Thinking_S1_CriterionInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("thinking_s1_criterion", () => /** @type {LocalizedString} */ (`能提出一條不只適用本案、可用在同類情境的規則，並說出它依據的價值。`), () => /** @type {LocalizedString} */ (`States a rule that applies beyond this case and names the value it rests on.`), () => /** @type {LocalizedString} */ (`Formula una regla que vale más allá de este caso y nombra el valor en que se apoya.`), () => /** @type {LocalizedString} */ (`この事例だけでなく同種の状況にも当てはまる規則を提起し、その根拠となる価値を明示している。`)));
export { thinking_s1_criterion as "thinking_s1_criterion" };

/** @typedef {{}} Thinking_S1_NameInputs */

/**
* | output |
* | --- |
* | "General principle" |
**/
const thinking_s1_name = /** @type {__ParaglideOptionalMessage<Thinking_S1_NameInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("thinking_s1_name", () => /** @type {LocalizedString} */ (`提出原則`), () => /** @type {LocalizedString} */ (`General principle`), () => /** @type {LocalizedString} */ (`Principio general`), () => /** @type {LocalizedString} */ (`原則の提起`)));
export { thinking_s1_name as "thinking_s1_name" };

/** @typedef {{}} Thinking_S2_CriterionInputs */

/**
* | output |
* | --- |
* | "Gives reasons for the judgement that point to the consequences, duties or rights involved." |
**/
const thinking_s2_criterion = /** @type {__ParaglideOptionalMessage<Thinking_S2_CriterionInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("thinking_s2_criterion", () => /** @type {LocalizedString} */ (`能為自己的判斷提出理由，而且理由指向判斷涉及的後果、義務或權利。`), () => /** @type {LocalizedString} */ (`Gives reasons for the judgement that point to the consequences, duties or rights involved.`), () => /** @type {LocalizedString} */ (`Da razones de su juicio que apuntan a las consecuencias, deberes o derechos en juego.`), () => /** @type {LocalizedString} */ (`判断の根拠となる理由を示し、それが関わる帰結・義務・権利へと向かっている。`)));
export { thinking_s2_criterion as "thinking_s2_criterion" };

/** @typedef {{}} Thinking_S2_NameInputs */

/**
* | output |
* | --- |
* | "Reasons" |
**/
const thinking_s2_name = /** @type {__ParaglideOptionalMessage<Thinking_S2_NameInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("thinking_s2_name", () => /** @type {LocalizedString} */ (`說明理由`), () => /** @type {LocalizedString} */ (`Reasons`), () => /** @type {LocalizedString} */ (`Razones`), () => /** @type {LocalizedString} */ (`理由の説明`)));
export { thinking_s2_name as "thinking_s2_name" };

/** @typedef {{}} Thinking_TitleInputs */

/**
* | output |
* | --- |
* | "Thinking in this dialogue" |
**/
const thinking_title = /** @type {__ParaglideOptionalMessage<Thinking_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("thinking_title", () => /** @type {LocalizedString} */ (`思辨表現`), () => /** @type {LocalizedString} */ (`Thinking in this dialogue`), () => /** @type {LocalizedString} */ (`Pensamiento en este diálogo`), () => /** @type {LocalizedString} */ (`この対話での思考`)));
export { thinking_title as "thinking_title" };

/** @typedef {{}} Topic_Edit_ActionInputs */

/**
* | output |
* | --- |
* | "Edit topic" |
**/
const topic_edit_action = /** @type {__ParaglideOptionalMessage<Topic_Edit_ActionInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("topic_edit_action", () => /** @type {LocalizedString} */ (`編輯題目`), () => /** @type {LocalizedString} */ (`Edit topic`), () => /** @type {LocalizedString} */ (`Editar tema`), () => /** @type {LocalizedString} */ (`トピックを編集`)));
export { topic_edit_action as "topic_edit_action" };

/** @typedef {{}} Topic_Edit_Add_PromptInputs */

/**
* | output |
* | --- |
* | "Add prompt" |
**/
const topic_edit_add_prompt = /** @type {__ParaglideOptionalMessage<Topic_Edit_Add_PromptInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("topic_edit_add_prompt", () => /** @type {LocalizedString} */ (`新增引導問題`), () => /** @type {LocalizedString} */ (`Add prompt`), () => /** @type {LocalizedString} */ (`Añadir pregunta`), () => /** @type {LocalizedString} */ (`問いを追加`)));
export { topic_edit_add_prompt as "topic_edit_add_prompt" };

/** @typedef {{}} Topic_Edit_Auto_LanguageInputs */

/**
* | output |
* | --- |
* | "Detect automatically" |
**/
const topic_edit_auto_language = /** @type {__ParaglideOptionalMessage<Topic_Edit_Auto_LanguageInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("topic_edit_auto_language", () => /** @type {LocalizedString} */ (`自動辨識`), () => /** @type {LocalizedString} */ (`Detect automatically`), () => /** @type {LocalizedString} */ (`Detectar automáticamente`), () => /** @type {LocalizedString} */ (`自動で判別`)));
export { topic_edit_auto_language as "topic_edit_auto_language" };

/** @typedef {{}} Topic_Edit_AxesInputs */

/**
* | output |
* | --- |
* | "Value axes (optional)" |
**/
const topic_edit_axes = /** @type {__ParaglideOptionalMessage<Topic_Edit_AxesInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("topic_edit_axes", () => /** @type {LocalizedString} */ (`價值軸（選填）`), () => /** @type {LocalizedString} */ (`Value axes (optional)`), () => /** @type {LocalizedString} */ (`Ejes de valor (opcional)`), () => /** @type {LocalizedString} */ (`価値の軸（任意）`)));
export { topic_edit_axes as "topic_edit_axes" };

/** @typedef {{}} Topic_Edit_FailedInputs */

/**
* | output |
* | --- |
* | "Could not save the topic. Try again." |
**/
const topic_edit_failed = /** @type {__ParaglideOptionalMessage<Topic_Edit_FailedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("topic_edit_failed", () => /** @type {LocalizedString} */ (`儲存失敗，請再試一次。`), () => /** @type {LocalizedString} */ (`Could not save the topic. Try again.`), () => /** @type {LocalizedString} */ (`No se pudo guardar el tema. Inténtalo de nuevo.`), () => /** @type {LocalizedString} */ (`保存に失敗しました。もう一度お試しください。`)));
export { topic_edit_failed as "topic_edit_failed" };

/** @typedef {{ title: NonNullable<unknown> }} Topic_Edit_LabelInputs */

/**
* | output |
* | --- |
* | "Edit topic \"{title}\"" |
**/
const topic_edit_label = /** @type {__ParaglideMessage<Topic_Edit_LabelInputs>} */ (/* @__PURE__ */ __paraglideMessage("topic_edit_label", i => /** @type {LocalizedString} */ (`編輯題目「${i?.title}」`), i => /** @type {LocalizedString} */ (`Edit topic "${i?.title}"`), i => /** @type {LocalizedString} */ (`Editar tema "${i?.title}"`), i => /** @type {LocalizedString} */ (`トピックを編集：${i?.title}`)));
export { topic_edit_label as "topic_edit_label" };

/** @typedef {{ number: NonNullable<unknown> }} Topic_Edit_PromptInputs */

/**
* | output |
* | --- |
* | "Prompt {number}" |
**/
const topic_edit_prompt = /** @type {__ParaglideMessage<Topic_Edit_PromptInputs>} */ (/* @__PURE__ */ __paraglideMessage("topic_edit_prompt", i => /** @type {LocalizedString} */ (`引導問題 ${i?.number}`), i => /** @type {LocalizedString} */ (`Prompt ${i?.number}`), i => /** @type {LocalizedString} */ (`Pregunta ${i?.number}`), i => /** @type {LocalizedString} */ (`問い ${i?.number}`)));
export { topic_edit_prompt as "topic_edit_prompt" };

/** @typedef {{}} Topic_Edit_PromptsInputs */

/**
* | output |
* | --- |
* | "Discussion prompts (optional)" |
**/
const topic_edit_prompts = /** @type {__ParaglideOptionalMessage<Topic_Edit_PromptsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("topic_edit_prompts", () => /** @type {LocalizedString} */ (`引導問題（選填）`), () => /** @type {LocalizedString} */ (`Discussion prompts (optional)`), () => /** @type {LocalizedString} */ (`Preguntas de debate (opcional)`), () => /** @type {LocalizedString} */ (`議論の問い（任意）`)));
export { topic_edit_prompts as "topic_edit_prompts" };

/** @typedef {{ number: NonNullable<unknown> }} Topic_Edit_Remove_PromptInputs */

/**
* | output |
* | --- |
* | "Remove prompt {number}" |
**/
const topic_edit_remove_prompt = /** @type {__ParaglideMessage<Topic_Edit_Remove_PromptInputs>} */ (/* @__PURE__ */ __paraglideMessage("topic_edit_remove_prompt", i => /** @type {LocalizedString} */ (`移除引導問題 ${i?.number}`), i => /** @type {LocalizedString} */ (`Remove prompt ${i?.number}`), i => /** @type {LocalizedString} */ (`Quitar pregunta ${i?.number}`), i => /** @type {LocalizedString} */ (`問い ${i?.number} を削除`)));
export { topic_edit_remove_prompt as "topic_edit_remove_prompt" };

/** @typedef {{}} Topic_Edit_Same_LanguageInputs */

/**
* | output |
* | --- |
* | "Same as the topic language" |
**/
const topic_edit_same_language = /** @type {__ParaglideOptionalMessage<Topic_Edit_Same_LanguageInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("topic_edit_same_language", () => /** @type {LocalizedString} */ (`與題目語言相同`), () => /** @type {LocalizedString} */ (`Same as the topic language`), () => /** @type {LocalizedString} */ (`Igual que el idioma del tema`), () => /** @type {LocalizedString} */ (`トピックと同じ言語`)));
export { topic_edit_same_language as "topic_edit_same_language" };

/** @typedef {{}} Topic_Edit_SaveInputs */

/**
* | output |
* | --- |
* | "Save topic" |
**/
const topic_edit_save = /** @type {__ParaglideOptionalMessage<Topic_Edit_SaveInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("topic_edit_save", () => /** @type {LocalizedString} */ (`儲存題目`), () => /** @type {LocalizedString} */ (`Save topic`), () => /** @type {LocalizedString} */ (`Guardar tema`), () => /** @type {LocalizedString} */ (`トピックを保存`)));
export { topic_edit_save as "topic_edit_save" };

/** @typedef {{}} Topic_Edit_SavedInputs */

/**
* | output |
* | --- |
* | "Topic saved." |
**/
const topic_edit_saved = /** @type {__ParaglideOptionalMessage<Topic_Edit_SavedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("topic_edit_saved", () => /** @type {LocalizedString} */ (`已儲存題目。`), () => /** @type {LocalizedString} */ (`Topic saved.`), () => /** @type {LocalizedString} */ (`Tema guardado.`), () => /** @type {LocalizedString} */ (`トピックを保存しました。`)));
export { topic_edit_saved as "topic_edit_saved" };

/** @typedef {{}} Topic_Edit_SummaryInputs */

/**
* | output |
* | --- |
* | "Summary (optional)" |
**/
const topic_edit_summary = /** @type {__ParaglideOptionalMessage<Topic_Edit_SummaryInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("topic_edit_summary", () => /** @type {LocalizedString} */ (`摘要（選填）`), () => /** @type {LocalizedString} */ (`Summary (optional)`), () => /** @type {LocalizedString} */ (`Resumen (opcional)`), () => /** @type {LocalizedString} */ (`概要（任意）`)));
export { topic_edit_summary as "topic_edit_summary" };

/** @typedef {{}} Topic_Edit_TitleInputs */

/**
* | output |
* | --- |
* | "Edit topic" |
**/
const topic_edit_title = /** @type {__ParaglideOptionalMessage<Topic_Edit_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("topic_edit_title", () => /** @type {LocalizedString} */ (`編輯題目`), () => /** @type {LocalizedString} */ (`Edit topic`), () => /** @type {LocalizedString} */ (`Editar tema`), () => /** @type {LocalizedString} */ (`トピックを編集`)));
export { topic_edit_title as "topic_edit_title" };

/** @typedef {{}} Topic_Edit_Title_LabelInputs */

/**
* | output |
* | --- |
* | "Topic title" |
**/
const topic_edit_title_label = /** @type {__ParaglideOptionalMessage<Topic_Edit_Title_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("topic_edit_title_label", () => /** @type {LocalizedString} */ (`題目標題`), () => /** @type {LocalizedString} */ (`Topic title`), () => /** @type {LocalizedString} */ (`Título del tema`), () => /** @type {LocalizedString} */ (`トピックのタイトル`)));
export { topic_edit_title_label as "topic_edit_title_label" };

/** @typedef {{}} Topic_Translation_FailedInputs */

/**
* | output |
* | --- |
* | "Translation failed. Untranslated text appears in the original language." |
**/
const topic_translation_failed = /** @type {__ParaglideOptionalMessage<Topic_Translation_FailedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("topic_translation_failed", () => /** @type {LocalizedString} */ (`翻譯失敗，缺少譯文的部分顯示原文。`), () => /** @type {LocalizedString} */ (`Translation failed. Untranslated text appears in the original language.`), () => /** @type {LocalizedString} */ (`Error de traducción. Las partes sin traducir se muestran en el idioma original.`), () => /** @type {LocalizedString} */ (`翻訳に失敗しました。未翻訳の部分は原文の言語で表示されます。`)));
export { topic_translation_failed as "topic_translation_failed" };

/** @typedef {{}} Topic_Translation_OriginalInputs */

/**
* | output |
* | --- |
* | "Original" |
**/
const topic_translation_original = /** @type {__ParaglideOptionalMessage<Topic_Translation_OriginalInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("topic_translation_original", () => /** @type {LocalizedString} */ (`原文`), () => /** @type {LocalizedString} */ (`Original`), () => /** @type {LocalizedString} */ (`Original`), () => /** @type {LocalizedString} */ (`原文`)));
export { topic_translation_original as "topic_translation_original" };

/** @typedef {{}} Topic_Translation_PendingInputs */

/**
* | output |
* | --- |
* | "Translation in progress. Untranslated text appears in the original language." |
**/
const topic_translation_pending = /** @type {__ParaglideOptionalMessage<Topic_Translation_PendingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("topic_translation_pending", () => /** @type {LocalizedString} */ (`翻譯中，未完成的部分暫時顯示原文。`), () => /** @type {LocalizedString} */ (`Translation in progress. Untranslated text appears in the original language.`), () => /** @type {LocalizedString} */ (`Traducción en curso. Las partes sin traducir se muestran en el idioma original.`), () => /** @type {LocalizedString} */ (`翻訳中です。未翻訳の部分は原文の言語で表示されます。`)));
export { topic_translation_pending as "topic_translation_pending" };

/** @typedef {{}} Topic_Translation_ReadyInputs */

/**
* | output |
* | --- |
* | "Translation ready" |
**/
const topic_translation_ready = /** @type {__ParaglideOptionalMessage<Topic_Translation_ReadyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("topic_translation_ready", () => /** @type {LocalizedString} */ (`譯文已就緒`), () => /** @type {LocalizedString} */ (`Translation ready`), () => /** @type {LocalizedString} */ (`Traducción lista`), () => /** @type {LocalizedString} */ (`翻訳の準備ができました`)));
export { topic_translation_ready as "topic_translation_ready" };

/** @typedef {{}} Topic_Translation_UnqueuedInputs */

/**
* | output |
* | --- |
* | "Translation not queued. Showing the original text." |
**/
const topic_translation_unqueued = /** @type {__ParaglideOptionalMessage<Topic_Translation_UnqueuedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("topic_translation_unqueued", () => /** @type {LocalizedString} */ (`尚未排程翻譯，目前顯示原文。`), () => /** @type {LocalizedString} */ (`Translation not queued. Showing the original text.`), () => /** @type {LocalizedString} */ (`Traducción sin programar. Se muestra el texto original.`), () => /** @type {LocalizedString} */ (`翻訳がキューに入っていません。原文を表示しています。`)));
export { topic_translation_unqueued as "topic_translation_unqueued" };

/** @typedef {{}} Tour_Account_BodyInputs */

/**
* | output |
* | --- |
* | "Open settings or sign out here. You can replay this tour any time from Settings." |
**/
const tour_account_body = /** @type {__ParaglideOptionalMessage<Tour_Account_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("tour_account_body", () => /** @type {LocalizedString} */ (`點這裡可以進入設定或登出。想再看一次這份教學，到「設定」就找得到。`), () => /** @type {LocalizedString} */ (`Open settings or sign out here. You can replay this tour any time from Settings.`), () => /** @type {LocalizedString} */ (`Abre los ajustes o cierra sesión aquí. Puedes repetir este recorrido desde Ajustes.`), () => /** @type {LocalizedString} */ (`ここから設定を開いたりサインアウトできます。このツアーは設定からいつでも再生できます。`)));
export { tour_account_body as "tour_account_body" };

/** @typedef {{}} Tour_Account_TitleInputs */

/**
* | output |
* | --- |
* | "Account" |
**/
const tour_account_title = /** @type {__ParaglideOptionalMessage<Tour_Account_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("tour_account_title", () => /** @type {LocalizedString} */ (`帳號`), () => /** @type {LocalizedString} */ (`Account`), () => /** @type {LocalizedString} */ (`Cuenta`), () => /** @type {LocalizedString} */ (`アカウント`)));
export { tour_account_title as "tour_account_title" };

/** @typedef {{}} Tour_BackInputs */

/**
* | output |
* | --- |
* | "Back" |
**/
const tour_back = /** @type {__ParaglideOptionalMessage<Tour_BackInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("tour_back", () => /** @type {LocalizedString} */ (`上一步`), () => /** @type {LocalizedString} */ (`Back`), () => /** @type {LocalizedString} */ (`Atrás`), () => /** @type {LocalizedString} */ (`戻る`)));
export { tour_back as "tour_back" };

/** @typedef {{}} Tour_Chat_BodyInputs */

/**
* | output |
* | --- |
* | "Talk any question through one-on-one with Socrates. He asks questions that help you think it over." |
**/
const tour_chat_body = /** @type {__ParaglideOptionalMessage<Tour_Chat_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("tour_chat_body", () => /** @type {LocalizedString} */ (`和蘇格拉底一對一討論任何題目，他會用提問帶你把想法想清楚。`), () => /** @type {LocalizedString} */ (`Talk any question through one-on-one with Socrates. He asks questions that help you think it over.`), () => /** @type {LocalizedString} */ (`Conversa a solas con Sócrates sobre cualquier tema. Sus preguntas te ayudan a aclarar tus ideas.`), () => /** @type {LocalizedString} */ (`どんな問いでもソクラテスと一対一で話し合えます。考える手助けになる問いを彼が投げかけます。`)));
export { tour_chat_body as "tour_chat_body" };

/** @typedef {{}} Tour_Classrooms_BodyInputs */

/**
* | output |
* | --- |
* | "Click to open two entries: My courses are the classes you joined, Manage is for the classes you run." |
**/
const tour_classrooms_body = /** @type {__ParaglideOptionalMessage<Tour_Classrooms_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("tour_classrooms_body", () => /** @type {LocalizedString} */ (`點一下會展開兩個入口：「我選的課」是你加入的課程，「教室管理」是你自己開的課。`), () => /** @type {LocalizedString} */ (`Click to open two entries: My courses are the classes you joined, Manage is for the classes you run.`), () => /** @type {LocalizedString} */ (`Haz clic para abrir dos entradas: Mis cursos son las clases a las que te uniste y Gestionar es para las que impartes.`), () => /** @type {LocalizedString} */ (`クリックすると2つの入口が開きます。「受講中の授業」は参加した授業、「管理」はあなたが開いた授業です。`)));
export { tour_classrooms_body as "tour_classrooms_body" };

/** @typedef {{}} Tour_DoneInputs */

/**
* | output |
* | --- |
* | "Done" |
**/
const tour_done = /** @type {__ParaglideOptionalMessage<Tour_DoneInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("tour_done", () => /** @type {LocalizedString} */ (`完成`), () => /** @type {LocalizedString} */ (`Done`), () => /** @type {LocalizedString} */ (`Listo`), () => /** @type {LocalizedString} */ (`完了`)));
export { tour_done as "tour_done" };

/** @typedef {{}} Tour_Home_BodyInputs */

/**
* | output |
* | --- |
* | "Where you land after signing in. Jump back to your recent dialogues and classrooms from here." |
**/
const tour_home_body = /** @type {__ParaglideOptionalMessage<Tour_Home_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("tour_home_body", () => /** @type {LocalizedString} */ (`登入後的起點，可以從這裡回到最近的對話和教室。`), () => /** @type {LocalizedString} */ (`Where you land after signing in. Jump back to your recent dialogues and classrooms from here.`), () => /** @type {LocalizedString} */ (`Aquí llegas al iniciar sesión. Desde aquí vuelves a tus diálogos y aulas recientes.`), () => /** @type {LocalizedString} */ (`サインイン後に着地する場所です。ここから最近の対話や教室に戻れます。`)));
export { tour_home_body as "tour_home_body" };

/** @typedef {{}} Tour_NextInputs */

/**
* | output |
* | --- |
* | "Next" |
**/
const tour_next = /** @type {__ParaglideOptionalMessage<Tour_NextInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("tour_next", () => /** @type {LocalizedString} */ (`下一步`), () => /** @type {LocalizedString} */ (`Next`), () => /** @type {LocalizedString} */ (`Siguiente`), () => /** @type {LocalizedString} */ (`次へ`)));
export { tour_next as "tour_next" };

/** @typedef {{}} Tour_Notifications_BodyInputs */

/**
* | output |
* | --- |
* | "Announcements from teachers and news such as a discussion starting show up here." |
**/
const tour_notifications_body = /** @type {__ParaglideOptionalMessage<Tour_Notifications_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("tour_notifications_body", () => /** @type {LocalizedString} */ (`老師的公告、討論開始等消息會出現在這裡。`), () => /** @type {LocalizedString} */ (`Announcements from teachers and news such as a discussion starting show up here.`), () => /** @type {LocalizedString} */ (`Aquí aparecen los anuncios del profesorado y avisos como el inicio de un debate.`), () => /** @type {LocalizedString} */ (`教師からのお知らせや、議論の開始などの情報がここに表示されます。`)));
export { tour_notifications_body as "tour_notifications_body" };