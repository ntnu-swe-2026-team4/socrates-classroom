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

/** @typedef {{ n: NonNullable<unknown>, axes: NonNullable<unknown> }} Stance_Stage_LabelInputs */

/**
* | output |
* | --- |
* | "Stance map: {n} students across {axes} axes" |
**/
const stance_stage_label = /** @type {__ParaglideMessage<Stance_Stage_LabelInputs>} */ (/* @__PURE__ */ __paraglideMessage("stance_stage_label", i => /** @type {LocalizedString} */ (`立場星圖：${i?.n} 位學生，展開 ${i?.axes} 條軸`), i => /** @type {LocalizedString} */ (`Stance map: ${i?.n} students across ${i?.axes} axes`), i => /** @type {LocalizedString} */ (`Mapa de posturas: ${i?.n} estudiantes en ${i?.axes} ejes`), i => /** @type {LocalizedString} */ (`立場星図：${i?.n} 人の学生、展開 ${i?.axes} 軸`)));
export { stance_stage_label as "stance_stage_label" };

/** @typedef {{}} Stance_TitleInputs */

/**
* | output |
* | --- |
* | "Stance map" |
**/
const stance_title = /** @type {__ParaglideOptionalMessage<Stance_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("stance_title", () => /** @type {LocalizedString} */ (`立場星圖`), () => /** @type {LocalizedString} */ (`Stance map`), () => /** @type {LocalizedString} */ (`Mapa de posturas`), () => /** @type {LocalizedString} */ (`立場星図`)));
export { stance_title as "stance_title" };

/** @typedef {{}} Story_End_TitleInputs */

/**
* | output |
* | --- |
* | "Ready to be questioned?" |
**/
const story_end_title = /** @type {__ParaglideOptionalMessage<Story_End_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("story_end_title", () => /** @type {LocalizedString} */ (`準備好接受詰問了嗎？`), () => /** @type {LocalizedString} */ (`Ready to be questioned?`), () => /** @type {LocalizedString} */ (`¿Listo para el interrogatorio?`), () => /** @type {LocalizedString} */ (`問い詰められる準備はできましたか？`)));
export { story_end_title as "story_end_title" };

/** @typedef {{}} Student_Profile_HintInputs */

/**
* | output |
* | --- |
* | "Your teacher manages your name and password — ask them to reset it if you forget." |
**/
const student_profile_hint = /** @type {__ParaglideOptionalMessage<Student_Profile_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("student_profile_hint", () => /** @type {LocalizedString} */ (`姓名與密碼由老師管理；忘記密碼請找老師重設。`), () => /** @type {LocalizedString} */ (`Your teacher manages your name and password — ask them to reset it if you forget.`), () => /** @type {LocalizedString} */ (`Tu docente gestiona tu nombre y contraseña; pídele que la restablezca si la olvidas.`), () => /** @type {LocalizedString} */ (`名前とパスワードは教師が管理します。忘れたら教師に再設定を依頼してください。`)));
export { student_profile_hint as "student_profile_hint" };

/** @typedef {{}} Term_Back_ToInputs */

/**
* | output |
* | --- |
* | "Back to" |
**/
const term_back_to = /** @type {__ParaglideOptionalMessage<Term_Back_ToInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("term_back_to", () => /** @type {LocalizedString} */ (`回到`), () => /** @type {LocalizedString} */ (`Back to`), () => /** @type {LocalizedString} */ (`Volver a`), () => /** @type {LocalizedString} */ (`戻る：`)));
export { term_back_to as "term_back_to" };

/** @typedef {{}} Term_HintInputs */

/**
* | output |
* | --- |
* | "Select a word in the dialogue or the explanation to look it up. Your queries stay here." |
**/
const term_hint = /** @type {__ParaglideOptionalMessage<Term_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("term_hint", () => /** @type {LocalizedString} */ (`在對話或解釋中框選一個詞，即可查詢精確定義。查詢紀錄會留在這裡。`), () => /** @type {LocalizedString} */ (`Select a word in the dialogue or the explanation to look it up. Your queries stay here.`), () => /** @type {LocalizedString} */ (`Selecciona una palabra del diálogo o de la explicación para consultarla. Tus consultas quedan aquí.`), () => /** @type {LocalizedString} */ (`対話や解説の中の言葉を選択すると、正確な定義を調べられます。調べた記録はここに残ります。`)));
export { term_hint as "term_hint" };

/** @typedef {{}} Term_HistoryInputs */

/**
* | output |
* | --- |
* | "Query history" |
**/
const term_history = /** @type {__ParaglideOptionalMessage<Term_HistoryInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("term_history", () => /** @type {LocalizedString} */ (`查詢紀錄`), () => /** @type {LocalizedString} */ (`Query history`), () => /** @type {LocalizedString} */ (`Historial de consultas`), () => /** @type {LocalizedString} */ (`検索履歴`)));
export { term_history as "term_history" };

/** @typedef {{}} Term_LookupInputs */

/**
* | output |
* | --- |
* | "Look up" |
**/
const term_lookup = /** @type {__ParaglideOptionalMessage<Term_LookupInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("term_lookup", () => /** @type {LocalizedString} */ (`查詢`), () => /** @type {LocalizedString} */ (`Look up`), () => /** @type {LocalizedString} */ (`Consultar`), () => /** @type {LocalizedString} */ (`検索`)));
export { term_lookup as "term_lookup" };

/** @typedef {{}} Term_No_QueryInputs */

/**
* | output |
* | --- |
* | "No queries yet" |
**/
const term_no_query = /** @type {__ParaglideOptionalMessage<Term_No_QueryInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("term_no_query", () => /** @type {LocalizedString} */ (`還沒有查詢紀錄`), () => /** @type {LocalizedString} */ (`No queries yet`), () => /** @type {LocalizedString} */ (`Aún no hay consultas`), () => /** @type {LocalizedString} */ (`検索履歴はまだありません`)));
export { term_no_query as "term_no_query" };

/** @typedef {{}} Term_PanelInputs */

/**
* | output |
* | --- |
* | "Lookup" |
**/
const term_panel = /** @type {__ParaglideOptionalMessage<Term_PanelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("term_panel", () => /** @type {LocalizedString} */ (`查詢`), () => /** @type {LocalizedString} */ (`Lookup`), () => /** @type {LocalizedString} */ (`Consulta`), () => /** @type {LocalizedString} */ (`検索`)));
export { term_panel as "term_panel" };

/** @typedef {{}} Term_RetryInputs */

/**
* | output |
* | --- |
* | "Look up again" |
**/
const term_retry = /** @type {__ParaglideOptionalMessage<Term_RetryInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("term_retry", () => /** @type {LocalizedString} */ (`重新查詢`), () => /** @type {LocalizedString} */ (`Look up again`), () => /** @type {LocalizedString} */ (`Volver a buscar`), () => /** @type {LocalizedString} */ (`もう一度検索`)));
export { term_retry as "term_retry" };

/** @typedef {{}} Theme_ToggleInputs */

/**
* | output |
* | --- |
* | "Toggle dark / light" |
**/
const theme_toggle = /** @type {__ParaglideOptionalMessage<Theme_ToggleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("theme_toggle", () => /** @type {LocalizedString} */ (`切換深色／淺色`), () => /** @type {LocalizedString} */ (`Toggle dark / light`), () => /** @type {LocalizedString} */ (`Cambiar oscuro / claro`), () => /** @type {LocalizedString} */ (`ダーク／ライトを切り替え`)));
export { theme_toggle as "theme_toggle" };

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