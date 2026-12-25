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

/** @typedef {{}} Tour_Notifications_TitleInputs */

/**
* | output |
* | --- |
* | "Notifications" |
**/
const tour_notifications_title = /** @type {__ParaglideOptionalMessage<Tour_Notifications_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("tour_notifications_title", () => /** @type {LocalizedString} */ (`通知`), () => /** @type {LocalizedString} */ (`Notifications`), () => /** @type {LocalizedString} */ (`Notificaciones`), () => /** @type {LocalizedString} */ (`通知`)));
export { tour_notifications_title as "tour_notifications_title" };

/** @typedef {{}} Tour_SkipInputs */

/**
* | output |
* | --- |
* | "Skip" |
**/
const tour_skip = /** @type {__ParaglideOptionalMessage<Tour_SkipInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("tour_skip", () => /** @type {LocalizedString} */ (`略過`), () => /** @type {LocalizedString} */ (`Skip`), () => /** @type {LocalizedString} */ (`Omitir`), () => /** @type {LocalizedString} */ (`スキップ`)));
export { tour_skip as "tour_skip" };

/** @typedef {{}} Tour_Theme_BodyInputs */

/**
* | output |
* | --- |
* | "Switch between the light and dark look." |
**/
const tour_theme_body = /** @type {__ParaglideOptionalMessage<Tour_Theme_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("tour_theme_body", () => /** @type {LocalizedString} */ (`切換淺色或深色畫面。`), () => /** @type {LocalizedString} */ (`Switch between the light and dark look.`), () => /** @type {LocalizedString} */ (`Cambia entre el aspecto claro y el oscuro.`), () => /** @type {LocalizedString} */ (`ライトとダークの見た目を切り替えます。`)));
export { tour_theme_body as "tour_theme_body" };

/** @typedef {{}} Tour_Theme_TitleInputs */

/**
* | output |
* | --- |
* | "Light and dark" |
**/
const tour_theme_title = /** @type {__ParaglideOptionalMessage<Tour_Theme_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("tour_theme_title", () => /** @type {LocalizedString} */ (`深淺色切換`), () => /** @type {LocalizedString} */ (`Light and dark`), () => /** @type {LocalizedString} */ (`Claro y oscuro`), () => /** @type {LocalizedString} */ (`ライトとダーク`)));
export { tour_theme_title as "tour_theme_title" };

/** @typedef {{}} Usage_Alert_HintInputs */

/**
* | output |
* | --- |
* | "When usage reaches 60%, 80% and 100% of the quota, you and the administrators get an email. Each level is sent once a month." |
**/
const usage_alert_hint = /** @type {__ParaglideOptionalMessage<Usage_Alert_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_alert_hint", () => /** @type {LocalizedString} */ (`用量達到額度的 60%、80%、100% 時，會寄 Email 給你和管理員；每個門檻每月只通知一次。`), () => /** @type {LocalizedString} */ (`When usage reaches 60%, 80% and 100% of the quota, you and the administrators get an email. Each level is sent once a month.`), () => /** @type {LocalizedString} */ (`Cuando el uso llega al 60 %, 80 % y 100 % de la cuota, tú y los administradores recibís un correo. Cada nivel se envía una vez al mes.`), () => /** @type {LocalizedString} */ (`使用量がクォータの 60%・80%・100% に達すると、あなたと管理者にメールが届きます。各レベルは月に1回だけ送られます。`)));
export { usage_alert_hint as "usage_alert_hint" };