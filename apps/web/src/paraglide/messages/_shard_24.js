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

/** @typedef {{}} Terms_Ai_BodyInputs */

/**
* | output |
* | --- |
* | "Socrates' replies are generated by AI and may be wrong, incomplete or factually incorrect; report summaries, indicators and stance readings are likewise gene..." |
**/
const terms_ai_body = /** @type {__ParaglideOptionalMessage<Terms_Ai_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("terms_ai_body", () => /** @type {LocalizedString} */ (`蘇格拉底的回覆由 AI 生成，可能有誤、不完整或與事實不符；報告中的摘要、指標與立場判讀同為自動產生，僅供課堂討論與自我檢視參考，不是成績。`), () => /** @type {LocalizedString} */ (`Socrates' replies are generated by AI and may be wrong, incomplete or factually incorrect; report summaries, indicators and stance readings are likewise generated automatically and are for classroom discussion and self-review only — they are not grades.`), () => /** @type {LocalizedString} */ (`Las respuestas de Sócrates las genera una IA y pueden ser erróneas, incompletas o inexactas; los resúmenes, indicadores y lecturas de postura de los informes también se generan automáticamente y son solo para la discusión del aula y la autorrevisión — no son notas.`), () => /** @type {LocalizedString} */ (`ソクラテスの返信は AI によって生成され、誤りや不完全な内容、事実と異なる内容を含むことがあります。レポートの要約、指標、立場の読み取りも同様に自動生成され、教室での討論と自己点検の参考のみであり、成績ではありません。`)));
export { terms_ai_body as "terms_ai_body" };

/** @typedef {{}} Terms_Ai_TitleInputs */

/**
* | output |
* | --- |
* | "Nature of AI replies" |
**/
const terms_ai_title = /** @type {__ParaglideOptionalMessage<Terms_Ai_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("terms_ai_title", () => /** @type {LocalizedString} */ (`AI 回覆的性質`), () => /** @type {LocalizedString} */ (`Nature of AI replies`), () => /** @type {LocalizedString} */ (`Naturaleza de las respuestas de la IA`), () => /** @type {LocalizedString} */ (`AI の返信の性質`)));
export { terms_ai_title as "terms_ai_title" };

/** @typedef {{}} Terms_Ai_VerifyInputs */

/**
* | output |
* | --- |
* | "Verify important judgements with your teacher or the original sources." |
**/
const terms_ai_verify = /** @type {__ParaglideOptionalMessage<Terms_Ai_VerifyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("terms_ai_verify", () => /** @type {LocalizedString} */ (`重要判斷請與任課老師或原始資料核對。`), () => /** @type {LocalizedString} */ (`Verify important judgements with your teacher or the original sources.`), () => /** @type {LocalizedString} */ (`Contrasta los juicios importantes con tu docente o con las fuentes originales.`), () => /** @type {LocalizedString} */ (`重要な判断は担当教師または一次資料と照らし合わせてください。`)));
export { terms_ai_verify as "terms_ai_verify" };

/** @typedef {{}} Terms_Changes_BodyInputs */

/**
* | output |
* | --- |
* | "When these terms change, we will update this page and revise the effective date; material changes will also be announced through system announcements. Contin..." |
**/
const terms_changes_body = /** @type {__ParaglideOptionalMessage<Terms_Changes_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("terms_changes_body", () => /** @type {LocalizedString} */ (`本條款如有變更，我們會在本頁更新並修改生效日期；重大變更會另以系統公告通知。變更後你繼續使用本服務，即視為同意修改後的條款；不同意時請停止使用，並可依隱私權政策申請刪除資料。`), () => /** @type {LocalizedString} */ (`When these terms change, we will update this page and revise the effective date; material changes will also be announced through system announcements. Continuing to use the service after a change means you accept the updated terms; if you do not accept them, stop using the service and request data deletion as described in the Privacy Policy.`), () => /** @type {LocalizedString} */ (`Si estos términos cambian, actualizaremos esta página y revisaremos la fecha de entrada en vigor; los cambios importantes se anunciarán además mediante avisos del sistema. Si sigues usando el servicio después de un cambio, se entiende que aceptas los términos actualizados; si no los aceptas, deja de usar el servicio y solicita la eliminación de tus datos como se describe en la Política de privacidad.`), () => /** @type {LocalizedString} */ (`本規約に変更がある場合は、このページを更新し発効日を変更します。重要な変更は別途システムのお知らせで通知します。変更後も本サービスの利用を続けることは、変更後の規約に同意したものとみなされます。同意しない場合は利用を停止し、プライバシーポリシーに従ってデータ削除を申請できます。`)));
export { terms_changes_body as "terms_changes_body" };

/** @typedef {{}} Terms_Changes_TitleInputs */

/**
* | output |
* | --- |
* | "Changes to these terms" |
**/
const terms_changes_title = /** @type {__ParaglideOptionalMessage<Terms_Changes_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("terms_changes_title", () => /** @type {LocalizedString} */ (`條款的變更`), () => /** @type {LocalizedString} */ (`Changes to these terms`), () => /** @type {LocalizedString} */ (`Cambios en estos términos`), () => /** @type {LocalizedString} */ (`規約の変更`)));
export { terms_changes_title as "terms_changes_title" };

/** @typedef {{ email: NonNullable<unknown> }} Terms_Contact_BodyInputs */

/**
* | output |
* | --- |
* | "For questions about these terms or the service, email {email}, or reach out through your teacher." |
**/
const terms_contact_body = /** @type {__ParaglideMessage<Terms_Contact_BodyInputs>} */ (/* @__PURE__ */ __paraglideMessage("terms_contact_body", i => /** @type {LocalizedString} */ (`對本條款或服務有任何問題，請來信 ${i?.email}，或請任課老師轉達。`), i => /** @type {LocalizedString} */ (`For questions about these terms or the service, email ${i?.email}, or reach out through your teacher.`), i => /** @type {LocalizedString} */ (`Para dudas sobre estos términos o sobre el servicio, escribe a ${i?.email} o comunícate a través de tu docente.`), i => /** @type {LocalizedString} */ (`本規約またはサービスについてご質問がある場合は、${i?.email} までご連絡いただくか、担当の教師を通じてお伝えください。`)));
export { terms_contact_body as "terms_contact_body" };

/** @typedef {{}} Terms_Contact_TitleInputs */

/**
* | output |
* | --- |
* | "Contact" |
**/
const terms_contact_title = /** @type {__ParaglideOptionalMessage<Terms_Contact_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("terms_contact_title", () => /** @type {LocalizedString} */ (`聯絡方式`), () => /** @type {LocalizedString} */ (`Contact`), () => /** @type {LocalizedString} */ (`Contacto`), () => /** @type {LocalizedString} */ (`連絡方法`)));
export { terms_contact_title as "terms_contact_title" };

/** @typedef {{}} Terms_IntroInputs */

/**
* | output |
* | --- |
* | "These terms govern how you use this service (Enji · Socratic Dialogue Classroom). By starting to use it — including joining as a guest — you confirm that you..." |
**/
const terms_intro = /** @type {__ParaglideOptionalMessage<Terms_IntroInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("terms_intro", () => /** @type {LocalizedString} */ (`本條款規範你使用本服務（Enji 詰問教室）的方式。開始使用（包含以訪客身分加入）即表示你已閱讀並同意本條款。`), () => /** @type {LocalizedString} */ (`These terms govern how you use this service (Enji · Socratic Dialogue Classroom). By starting to use it — including joining as a guest — you confirm that you have read and accept these terms.`), () => /** @type {LocalizedString} */ (`Estos términos regulan cómo usas este servicio (Enji · Aula de diálogo socrático). Al empezar a usarlo —incluido entrar como invitado— confirmas que los has leído y aceptado.`), () => /** @type {LocalizedString} */ (`本規約は、本サービス（Enji 詰問教室）の利用方法を定めます。利用を開始する（ゲストとして参加することを含む）ことにより、本規約を読み同意したものとみなされます。`)));
export { terms_intro as "terms_intro" };

/** @typedef {{}} Terms_Prohibited_1Inputs */

/**
* | output |
* | --- |
* | "Using the service to write homework or code, or treating it as a test target." |
**/
const terms_prohibited_1 = /** @type {__ParaglideOptionalMessage<Terms_Prohibited_1Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("terms_prohibited_1", () => /** @type {LocalizedString} */ (`用本服務寫作業、寫程式，或把它當成被測試的對象。`), () => /** @type {LocalizedString} */ (`Using the service to write homework or code, or treating it as a test target.`), () => /** @type {LocalizedString} */ (`Usar el servicio para hacer tareas o programar, o tratarlo como objeto de pruebas.`), () => /** @type {LocalizedString} */ (`本サービスを宿題やプログラミングに使い、またはテスト対象として扱うこと。`)));
export { terms_prohibited_1 as "terms_prohibited_1" };

/** @typedef {{}} Terms_Prohibited_2Inputs */

/**
* | output |
* | --- |
* | "Disrupting or breaking the normal operation of the service, including automated bulk requests or attempts to bypass system limits." |
**/
const terms_prohibited_2 = /** @type {__ParaglideOptionalMessage<Terms_Prohibited_2Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("terms_prohibited_2", () => /** @type {LocalizedString} */ (`干擾或破壞服務的正常運作，包括自動化大量請求或嘗試繞過系統限制。`), () => /** @type {LocalizedString} */ (`Disrupting or breaking the normal operation of the service, including automated bulk requests or attempts to bypass system limits.`), () => /** @type {LocalizedString} */ (`Perturbar o dañar el funcionamiento normal del servicio, incluidas solicitudes automatizadas masivas o intentar eludir los límites del sistema.`), () => /** @type {LocalizedString} */ (`サービスの正常な運営を妨害または破壊すること（自動化された大量リクエストやシステム制限の回避の試みを含む）。`)));
export { terms_prohibited_2 as "terms_prohibited_2" };

/** @typedef {{}} Terms_Prohibited_3Inputs */

/**
* | output |
* | --- |
* | "Submitting unlawful content, content that infringes others' rights, content unrelated to the classroom, or impersonating another person." |
**/
const terms_prohibited_3 = /** @type {__ParaglideOptionalMessage<Terms_Prohibited_3Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("terms_prohibited_3", () => /** @type {LocalizedString} */ (`送出違法、侵害他人權益、與課堂無關，或假冒他人身分的內容。`), () => /** @type {LocalizedString} */ (`Submitting unlawful content, content that infringes others' rights, content unrelated to the classroom, or impersonating another person.`), () => /** @type {LocalizedString} */ (`Enviar contenido ilegal, que vulnere derechos ajenos o ajeno al aula, o suplantar la identidad de otra persona.`), () => /** @type {LocalizedString} */ (`違法な内容、他人の権利を侵害する内容、教室と無関係な内容、または他人になりすます内容を送信すること。`)));
export { terms_prohibited_3 as "terms_prohibited_3" };

/** @typedef {{}} Terms_Prohibited_4Inputs */

/**
* | output |
* | --- |
* | "Accessing other accounts or data that is not yours without authorization." |
**/
const terms_prohibited_4 = /** @type {__ParaglideOptionalMessage<Terms_Prohibited_4Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("terms_prohibited_4", () => /** @type {LocalizedString} */ (`未經授權存取其他帳號或非屬你的資料。`), () => /** @type {LocalizedString} */ (`Accessing other accounts or data that is not yours without authorization.`), () => /** @type {LocalizedString} */ (`Acceder sin autorización a otras cuentas o a datos que no son tuyos.`), () => /** @type {LocalizedString} */ (`許可なく他のアカウントや自分に属さないデータにアクセスすること。`)));
export { terms_prohibited_4 as "terms_prohibited_4" };

/** @typedef {{}} Terms_Prohibited_TitleInputs */

/**
* | output |
* | --- |
* | "Prohibited conduct" |
**/
const terms_prohibited_title = /** @type {__ParaglideOptionalMessage<Terms_Prohibited_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("terms_prohibited_title", () => /** @type {LocalizedString} */ (`禁止的行為`), () => /** @type {LocalizedString} */ (`Prohibited conduct`), () => /** @type {LocalizedString} */ (`Conductas prohibidas`), () => /** @type {LocalizedString} */ (`禁止行為`)));
export { terms_prohibited_title as "terms_prohibited_title" };

/** @typedef {{}} Terms_Suspension_BodyInputs */

/**
* | output |
* | --- |
* | "If these terms are violated (especially disrupting the service or abusive use), an administrator may disable the account or remove a guest's participation. A..." |
**/
const terms_suspension_body = /** @type {__ParaglideOptionalMessage<Terms_Suspension_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("terms_suspension_body", () => /** @type {LocalizedString} */ (`違反本條款時（尤其是干擾服務或濫用行為），管理員可停用帳號或移除訪客的參與資格。停用後會立即登出且無法再登入；其資料會保留，帳號可依申請恢復。`), () => /** @type {LocalizedString} */ (`If these terms are violated (especially disrupting the service or abusive use), an administrator may disable the account or remove a guest's participation. A disabled account is signed out immediately and cannot sign in again; its data is retained and the account can be restored on request.`), () => /** @type {LocalizedString} */ (`Si se incumplen estos términos (en especial perturbar el servicio o el uso abusivo), un administrador puede deshabilitar la cuenta o retirar la participación de un invitado. Una cuenta deshabilitada se cierra de inmediato y no puede volver a iniciar sesión; sus datos se conservan y la cuenta puede restaurarse a petición.`), () => /** @type {LocalizedString} */ (`本規約に違反した場合（特にサービスの妨害や不正利用）、管理者はアカウントを停止したり、ゲストの参加資格を削除したりできます。停止後は即座にログアウトされ、再ログインできません。データは保持され、申請によりアカウントを復元できます。`)));
export { terms_suspension_body as "terms_suspension_body" };

/** @typedef {{}} Terms_Suspension_TitleInputs */

/**
* | output |
* | --- |
* | "Account suspension" |
**/
const terms_suspension_title = /** @type {__ParaglideOptionalMessage<Terms_Suspension_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("terms_suspension_title", () => /** @type {LocalizedString} */ (`帳號停用`), () => /** @type {LocalizedString} */ (`Account suspension`), () => /** @type {LocalizedString} */ (`Suspensión de cuentas`), () => /** @type {LocalizedString} */ (`アカウントの停止`)));
export { terms_suspension_title as "terms_suspension_title" };

/** @typedef {{}} Terms_Use_BodyInputs */

/**
* | output |
* | --- |
* | "This classroom exists for philosophical inquiry: dialoguing with the AI Socrates, practising expression and argument, taking part in classroom discussions, a..." |
**/
const terms_use_body = /** @type {__ParaglideOptionalMessage<Terms_Use_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("terms_use_body", () => /** @type {LocalizedString} */ (`本教室以哲學思辨為目的：與 AI 蘇格拉底對話、練習表達與論證、參與課堂討論，以及檢視自己的報告。`), () => /** @type {LocalizedString} */ (`This classroom exists for philosophical inquiry: dialoguing with the AI Socrates, practising expression and argument, taking part in classroom discussions, and reviewing your own reports.`), () => /** @type {LocalizedString} */ (`Esta aula existe para el razonamiento filosófico: dialogar con el Sócrates de IA, practicar la expresión y la argumentación, participar en las discusiones del aula y revisar tus propios informes.`), () => /** @type {LocalizedString} */ (`本教室は哲学的な思索を目的としています：AI ソクラテスとの対話、表現と論証の練習、教室での討論への参加、そして自分のレポートの確認。`)));
export { terms_use_body as "terms_use_body" };

/** @typedef {{}} Terms_Use_TitleInputs */

/**
* | output |
* | --- |
* | "Permitted use" |
**/
const terms_use_title = /** @type {__ParaglideOptionalMessage<Terms_Use_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("terms_use_title", () => /** @type {LocalizedString} */ (`允許的使用方式`), () => /** @type {LocalizedString} */ (`Permitted use`), () => /** @type {LocalizedString} */ (`Uso permitido`), () => /** @type {LocalizedString} */ (`許可される利用方法`)));
export { terms_use_title as "terms_use_title" };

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