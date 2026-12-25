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

/** @typedef {{}} Classroom_You_TeachInputs */

/**
* | output |
* | --- |
* | "You teach this classroom" |
**/
const classroom_you_teach = /** @type {__ParaglideOptionalMessage<Classroom_You_TeachInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_you_teach", () => /** @type {LocalizedString} */ (`你是這個教室的老師`), () => /** @type {LocalizedString} */ (`You teach this classroom`), () => /** @type {LocalizedString} */ (`Eres el docente de esta aula`), () => /** @type {LocalizedString} */ (`あなたがこの教室の教師です`)));
export { classroom_you_teach as "classroom_you_teach" };

/** @typedef {{}} Classrooms_EmptyInputs */

/**
* | output |
* | --- |
* | "No classrooms yet. Join with an invite code or open your own." |
**/
const classrooms_empty = /** @type {__ParaglideOptionalMessage<Classrooms_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classrooms_empty", () => /** @type {LocalizedString} */ (`還沒有教室。輸入邀請碼加入，或自己開一間。`), () => /** @type {LocalizedString} */ (`No classrooms yet. Join with an invite code or open your own.`), () => /** @type {LocalizedString} */ (`Aún no hay clases. Únete con un código o abre la tuya.`), () => /** @type {LocalizedString} */ (`教室はまだありません。招待コードで参加するか、自分で開きましょう。`)));
export { classrooms_empty as "classrooms_empty" };

/** @typedef {{}} Classrooms_Empty_StudentInputs */

/**
* | output |
* | --- |
* | "You haven't joined any classroom yet." |
**/
const classrooms_empty_student = /** @type {__ParaglideOptionalMessage<Classrooms_Empty_StudentInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classrooms_empty_student", () => /** @type {LocalizedString} */ (`還沒有加入任何教室。`), () => /** @type {LocalizedString} */ (`You haven't joined any classroom yet.`), () => /** @type {LocalizedString} */ (`Todavía no te has unido a ningún aula.`), () => /** @type {LocalizedString} */ (`まだどの教室にも参加していません。`)));
export { classrooms_empty_student as "classrooms_empty_student" };

/** @typedef {{}} Classrooms_Empty_TeacherInputs */

/**
* | output |
* | --- |
* | "No classrooms yet. Use “New class” at the top right to create one." |
**/
const classrooms_empty_teacher = /** @type {__ParaglideOptionalMessage<Classrooms_Empty_TeacherInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classrooms_empty_teacher", () => /** @type {LocalizedString} */ (`還沒有教室。按右上「開課」建立第一個。`), () => /** @type {LocalizedString} */ (`No classrooms yet. Use “New class” at the top right to create one.`), () => /** @type {LocalizedString} */ (`Aún no hay aulas. Usa «Nueva clase» arriba a la derecha para crear una.`), () => /** @type {LocalizedString} */ (`教室はまだありません。右上の「授業を開く」で最初の教室を作りましょう。`)));
export { classrooms_empty_teacher as "classrooms_empty_teacher" };

/** @typedef {{}} Classrooms_EnrolledInputs */

/**
* | output |
* | --- |
* | "My courses" |
**/
const classrooms_enrolled = /** @type {__ParaglideOptionalMessage<Classrooms_EnrolledInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classrooms_enrolled", () => /** @type {LocalizedString} */ (`我選的課`), () => /** @type {LocalizedString} */ (`My courses`), () => /** @type {LocalizedString} */ (`Mis cursos`), () => /** @type {LocalizedString} */ (`受講中の授業`)));
export { classrooms_enrolled as "classrooms_enrolled" };

/** @typedef {{}} Classrooms_Eyebrow_StudentInputs */

/**
* | output |
* | --- |
* | "My learning" |
**/
const classrooms_eyebrow_student = /** @type {__ParaglideOptionalMessage<Classrooms_Eyebrow_StudentInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classrooms_eyebrow_student", () => /** @type {LocalizedString} */ (`我的學習`), () => /** @type {LocalizedString} */ (`My learning`), () => /** @type {LocalizedString} */ (`Mi aprendizaje`), () => /** @type {LocalizedString} */ (`マイラーニング`)));
export { classrooms_eyebrow_student as "classrooms_eyebrow_student" };

/** @typedef {{}} Classrooms_Intro_StudentInputs */

/**
* | output |
* | --- |
* | "Enter the code from your teacher to join a classroom and take part in its discussions." |
**/
const classrooms_intro_student = /** @type {__ParaglideOptionalMessage<Classrooms_Intro_StudentInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classrooms_intro_student", () => /** @type {LocalizedString} */ (`輸入老師給的邀請碼加入教室；加入後就能參加老師出的討論。`), () => /** @type {LocalizedString} */ (`Enter the code from your teacher to join a classroom and take part in its discussions.`), () => /** @type {LocalizedString} */ (`Introduce el código de tu docente para unirte a un aula y participar en sus discusiones.`), () => /** @type {LocalizedString} */ (`教師から受け取ったコードを入力して教室に参加し、議論に加わりましょう。`)));
export { classrooms_intro_student as "classrooms_intro_student" };

/** @typedef {{}} Classrooms_Intro_TeacherInputs */

/**
* | output |
* | --- |
* | "Create classrooms, invite students with a link or QR code, and follow the live panel and reports inside each classroom." |
**/
const classrooms_intro_teacher = /** @type {__ParaglideOptionalMessage<Classrooms_Intro_TeacherInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classrooms_intro_teacher", () => /** @type {LocalizedString} */ (`建立教室、用連結或 QR code 邀請學生，在教室裡看即時面板與報告。`), () => /** @type {LocalizedString} */ (`Create classrooms, invite students with a link or QR code, and follow the live panel and reports inside each classroom.`), () => /** @type {LocalizedString} */ (`Crea aulas, invita al alumnado con un enlace o código QR y sigue el panel en vivo y los informes dentro de cada aula.`), () => /** @type {LocalizedString} */ (`教室を作成し、リンクや QR コードで学生を招待して、各教室のライブパネルとレポートを追跡できます。`)));
export { classrooms_intro_teacher as "classrooms_intro_teacher" };

/** @typedef {{}} Classrooms_Learning_EmptyInputs */

/**
* | output |
* | --- |
* | "You haven’t joined a class yet. Enter an invite code above." |
**/
const classrooms_learning_empty = /** @type {__ParaglideOptionalMessage<Classrooms_Learning_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classrooms_learning_empty", () => /** @type {LocalizedString} */ (`還沒有加入任何教室。在上方輸入邀請碼加入。`), () => /** @type {LocalizedString} */ (`You haven’t joined a class yet. Enter an invite code above.`), () => /** @type {LocalizedString} */ (`Aún no te has unido a ninguna clase. Escribe un código arriba.`), () => /** @type {LocalizedString} */ (`まだ授業に参加していません。上に招待コードを入力してください。`)));
export { classrooms_learning_empty as "classrooms_learning_empty" };

/** @typedef {{}} Classrooms_Learning_IntroInputs */

/**
* | output |
* | --- |
* | "Join with your teacher’s invite code, then enter discussions and see reports here." |
**/
const classrooms_learning_intro = /** @type {__ParaglideOptionalMessage<Classrooms_Learning_IntroInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classrooms_learning_intro", () => /** @type {LocalizedString} */ (`輸入老師給的邀請碼加入教室，在這裡進入討論與查看報告。`), () => /** @type {LocalizedString} */ (`Join with your teacher’s invite code, then enter discussions and see reports here.`), () => /** @type {LocalizedString} */ (`Únete con el código de tu docente y entra aquí a las discusiones e informes.`), () => /** @type {LocalizedString} */ (`教師の招待コードで参加すると、ここから議論に入りレポートも見られます。`)));
export { classrooms_learning_intro as "classrooms_learning_intro" };

/** @typedef {{}} Classrooms_ManageInputs */

/**
* | output |
* | --- |
* | "Manage classrooms" |
**/
const classrooms_manage = /** @type {__ParaglideOptionalMessage<Classrooms_ManageInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classrooms_manage", () => /** @type {LocalizedString} */ (`教室管理`), () => /** @type {LocalizedString} */ (`Manage classrooms`), () => /** @type {LocalizedString} */ (`Gestionar aulas`), () => /** @type {LocalizedString} */ (`教室の管理`)));
export { classrooms_manage as "classrooms_manage" };

/** @typedef {{}} Classrooms_Teaching_EmptyInputs */

/**
* | output |
* | --- |
* | "No courses yet — use “Create course” to make your first one." |
**/
const classrooms_teaching_empty = /** @type {__ParaglideOptionalMessage<Classrooms_Teaching_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classrooms_teaching_empty", () => /** @type {LocalizedString} */ (`還沒有課程。按右上角「創建課程」建立第一門。`), () => /** @type {LocalizedString} */ (`No courses yet — use “Create course” to make your first one.`), () => /** @type {LocalizedString} */ (`Aún no hay cursos: usa «Crear curso» para crear el primero.`), () => /** @type {LocalizedString} */ (`授業はまだありません。「授業を作成」で最初の一つを作りましょう。`)));
export { classrooms_teaching_empty as "classrooms_teaching_empty" };

/** @typedef {{}} Classrooms_Teaching_IntroInputs */

/**
* | output |
* | --- |
* | "Create courses, share invite codes, start topics and read class reports." |
**/
const classrooms_teaching_intro = /** @type {__ParaglideOptionalMessage<Classrooms_Teaching_IntroInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classrooms_teaching_intro", () => /** @type {LocalizedString} */ (`創建課程、發邀請碼、開新主題，並查看全班報告。`), () => /** @type {LocalizedString} */ (`Create courses, share invite codes, start topics and read class reports.`), () => /** @type {LocalizedString} */ (`Crea cursos, comparte códigos, inicia temas y lee los informes.`), () => /** @type {LocalizedString} */ (`授業を作成し、招待コードを共有し、題材を開始して、クラスのレポートを読めます。`)));
export { classrooms_teaching_intro as "classrooms_teaching_intro" };

/** @typedef {{}} Comic_1Inputs */

/**
* | output |
* | --- |
* | "Athens, fifth century BC. Under the colonnade of the agora, a man stops passers-by all day to ask them questions." |
**/
const comic_1 = /** @type {__ParaglideOptionalMessage<Comic_1Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_1", () => /** @type {LocalizedString} */ (`西元前五世紀，雅典。廣場的柱廊下，有個人整天攔住路人問問題。`), () => /** @type {LocalizedString} */ (`Athens, fifth century BC. Under the colonnade of the agora, a man stops passers-by all day to ask them questions.`), () => /** @type {LocalizedString} */ (`Atenas, siglo V a. C. Bajo la columnata del ágora, un hombre detiene a los transeúntes para hacerles preguntas.`), () => /** @type {LocalizedString} */ (`紀元前5世紀、アテネ。アゴラの柱廊の下で、一人の男が日がな一日、通りかかる人に問いを投げかけていました。`)));
export { comic_1 as "comic_1" };

/** @typedef {{}} Comic_2Inputs */

/**
* | output |
* | --- |
* | "He takes no fee, writes no book and gives no answers. The only thing he knows, he says, is that he knows nothing." |
**/
const comic_2 = /** @type {__ParaglideOptionalMessage<Comic_2Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_2", () => /** @type {LocalizedString} */ (`他不收學費，不寫書，也不給答案。他說自己唯一知道的，就是自己一無所知。`), () => /** @type {LocalizedString} */ (`He takes no fee, writes no book and gives no answers. The only thing he knows, he says, is that he knows nothing.`), () => /** @type {LocalizedString} */ (`No cobra, no escribe libros y no da respuestas. Lo único que sabe, dice, es que no sabe nada.`), () => /** @type {LocalizedString} */ (`彼は謝礼を取らず、本も書かず、答えも出しません。自分が知っているのは、自分が何も知らないということだけだ、と彼は言います。`)));
export { comic_2 as "comic_2" };

/** @typedef {{}} Comic_3Inputs */

/**
* | output |
* | --- |
* | "They call him the gadfly — sent to sting a drowsy city awake." |
**/
const comic_3 = /** @type {__ParaglideOptionalMessage<Comic_3Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_3", () => /** @type {LocalizedString} */ (`人們叫他牛虻——專門叮醒一座昏睡的城。`), () => /** @type {LocalizedString} */ (`They call him the gadfly — sent to sting a drowsy city awake.`), () => /** @type {LocalizedString} */ (`Lo llaman el tábano: enviado para despertar a una ciudad adormecida.`), () => /** @type {LocalizedString} */ (`人々は彼を「アブ」と呼びました——眠れる都市を刺して目覚ませるために遣わされた存在です。`)));
export { comic_3 as "comic_3" };

/** @typedef {{}} Comic_4Inputs */

/**
* | output |
* | --- |
* | "After a long build, a group of engineers woke that voice again." |
**/
const comic_4 = /** @type {__ParaglideOptionalMessage<Comic_4Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_4", () => /** @type {LocalizedString} */ (`一群工程師在漫長的開發裡，重新喚醒了這個聲音。`), () => /** @type {LocalizedString} */ (`After a long build, a group of engineers woke that voice again.`), () => /** @type {LocalizedString} */ (`Tras un largo desarrollo, un grupo de ingenieros despertó de nuevo esa voz.`), () => /** @type {LocalizedString} */ (`長い開発の末、エンジニアたちがその声を再び呼び覚ました。`)));
export { comic_4 as "comic_4" };

/** @typedef {{}} Comic_5Inputs */

/**
* | output |
* | --- |
* | "Word spread. Everyone came to the colonnade carrying a question of their own." |
**/
const comic_5 = /** @type {__ParaglideOptionalMessage<Comic_5Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_5", () => /** @type {LocalizedString} */ (`消息傳開。每個人都帶著自己的問題，來到柱廊下。`), () => /** @type {LocalizedString} */ (`Word spread. Everyone came to the colonnade carrying a question of their own.`), () => /** @type {LocalizedString} */ (`Corrió la voz. Todos llegaron a la columnata con su propia pregunta.`), () => /** @type {LocalizedString} */ (`うわさは広まりました。誰もが自分の問いを抱えて柱廊にやって来たのです。`)));
export { comic_5 as "comic_5" };

/** @typedef {{}} Comic_6Inputs */

/**
* | output |
* | --- |
* | "He listened to every question." |
**/
const comic_6 = /** @type {__ParaglideOptionalMessage<Comic_6Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_6", () => /** @type {LocalizedString} */ (`他聽完了每一個問題。`), () => /** @type {LocalizedString} */ (`He listened to every question.`), () => /** @type {LocalizedString} */ (`Escuchó cada pregunta.`), () => /** @type {LocalizedString} */ (`彼はすべての問いに耳を傾けました。`)));
export { comic_6 as "comic_6" };

/** @typedef {{}} Comic_7Inputs */

/**
* | output |
* | --- |
* | "And pointed to no answer at all." |
**/
const comic_7 = /** @type {__ParaglideOptionalMessage<Comic_7Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_7", () => /** @type {LocalizedString} */ (`卻沒有伸手指向任何答案。`), () => /** @type {LocalizedString} */ (`And pointed to no answer at all.`), () => /** @type {LocalizedString} */ (`Y no señaló ninguna respuesta.`), () => /** @type {LocalizedString} */ (`しかし、どの答えも指し示しませんでした。`)));
export { comic_7 as "comic_7" };

/** @typedef {{}} Comic_8Inputs */

/**
* | output |
* | --- |
* | "With one question after another, he walks you up to your own answer." |
**/
const comic_8 = /** @type {__ParaglideOptionalMessage<Comic_8Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_8", () => /** @type {LocalizedString} */ (`他只用一個又一個提問，陪你走到自己的答案面前。`), () => /** @type {LocalizedString} */ (`With one question after another, he walks you up to your own answer.`), () => /** @type {LocalizedString} */ (`Con una pregunta tras otra, te acompaña hasta tu propia respuesta.`), () => /** @type {LocalizedString} */ (`問いを重ねるごとに、彼はあなたを自分自身の答えへと導いていきます。`)));
export { comic_8 as "comic_8" };

/** @typedef {{}} Comic_8_QuoteInputs */

/**
* | output |
* | --- |
* | "“When you say ‘justice’, what do you mean?”" |
**/
const comic_8_quote = /** @type {__ParaglideOptionalMessage<Comic_8_QuoteInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_8_quote", () => /** @type {LocalizedString} */ (`「你說的『正義』，是什麼意思？」`), () => /** @type {LocalizedString} */ (`“When you say ‘justice’, what do you mean?”`), () => /** @type {LocalizedString} */ (`«Cuando dices “justicia”, ¿a qué te refieres?»`), () => /** @type {LocalizedString} */ (`「あなたの言う『正義』とは、どういう意味ですか？」`)));
export { comic_8_quote as "comic_8_quote" };

/** @typedef {{}} Comic_BandInputs */

/**
* | output |
* | --- |
* | "Twenty-four centuries later" |
**/
const comic_band = /** @type {__ParaglideOptionalMessage<Comic_BandInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_band", () => /** @type {LocalizedString} */ (`兩千四百年後`), () => /** @type {LocalizedString} */ (`Twenty-four centuries later`), () => /** @type {LocalizedString} */ (`Veinticuatro siglos después`), () => /** @type {LocalizedString} */ (`24世紀後`)));
export { comic_band as "comic_band" };

/** @typedef {{}} Comic_DesertInputs */

/**
* | output |
* | --- |
* | "A group of engineers set out across the desert, toward the statue half-buried in the sand." |
**/
const comic_desert = /** @type {__ParaglideOptionalMessage<Comic_DesertInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_desert", () => /** @type {LocalizedString} */ (`一群工程師走進沙漠，朝著那尊半埋在沙裡的雕像前進。`), () => /** @type {LocalizedString} */ (`A group of engineers set out across the desert, toward the statue half-buried in the sand.`), () => /** @type {LocalizedString} */ (`Un grupo de ingenieros cruzó el desierto hacia la estatua medio enterrada en la arena.`), () => /** @type {LocalizedString} */ (`エンジニアたちが砂漠を越え、砂に半分埋もれた像を目指して進んでいきます。`)));
export { comic_desert as "comic_desert" };

/** @typedef {{}} Comic_Eyes_LabelInputs */

/**
* | output |
* | --- |
* | "Click to change the eye colour" |
**/
const comic_eyes_label = /** @type {__ParaglideOptionalMessage<Comic_Eyes_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_eyes_label", () => /** @type {LocalizedString} */ (`點一下換瞳孔顏色`), () => /** @type {LocalizedString} */ (`Click to change the eye colour`), () => /** @type {LocalizedString} */ (`Haz clic para cambiar el color de los ojos`), () => /** @type {LocalizedString} */ (`クリックで目の色を変える`)));
export { comic_eyes_label as "comic_eyes_label" };

/** @typedef {{}} Comic_HoldInputs */

/**
* | output |
* | --- |
* | "Hold to ask" |
**/
const comic_hold = /** @type {__ParaglideOptionalMessage<Comic_HoldInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_hold", () => /** @type {LocalizedString} */ (`按住
提問`), () => /** @type {LocalizedString} */ (`Hold
to ask`), () => /** @type {LocalizedString} */ (`Mantén
para preguntar`), () => /** @type {LocalizedString} */ (`押して
問う`)));
export { comic_hold as "comic_hold" };

/** @typedef {{}} Comic_Hold_LabelInputs */

/**
* | output |
* | --- |
* | "Hold to ask him" |
**/
const comic_hold_label = /** @type {__ParaglideOptionalMessage<Comic_Hold_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_hold_label", () => /** @type {LocalizedString} */ (`按住提問，聽聽他怎麼說`), () => /** @type {LocalizedString} */ (`Hold to ask him`), () => /** @type {LocalizedString} */ (`Mantén para preguntar y escucha su respuesta`), () => /** @type {LocalizedString} */ (`押して問う——彼の答えが聞けます`)));
export { comic_hold_label as "comic_hold_label" };

/** @typedef {{}} Comic_Next_LineInputs */

/**
* | output |
* | --- |
* | "Click for the next line" |
**/
const comic_next_line = /** @type {__ParaglideOptionalMessage<Comic_Next_LineInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_next_line", () => /** @type {LocalizedString} */ (`點一下看下一句`), () => /** @type {LocalizedString} */ (`Click for the next line`), () => /** @type {LocalizedString} */ (`Haz clic para ver la siguiente`), () => /** @type {LocalizedString} */ (`クリックで次のセリフ`)));
export { comic_next_line as "comic_next_line" };

/** @typedef {{}} Comic_Q1Inputs */

/**
* | output |
* | --- |
* | "What is justice?" |
**/
const comic_q1 = /** @type {__ParaglideOptionalMessage<Comic_Q1Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_q1", () => /** @type {LocalizedString} */ (`什麼是正義？`), () => /** @type {LocalizedString} */ (`What is justice?`), () => /** @type {LocalizedString} */ (`¿Qué es la justicia?`), () => /** @type {LocalizedString} */ (`正義とは何か？`)));
export { comic_q1 as "comic_q1" };

/** @typedef {{}} Comic_Q1bInputs */

/**
* | output |
* | --- |
* | "Who decides what is fair?" |
**/
const comic_q1b = /** @type {__ParaglideOptionalMessage<Comic_Q1bInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_q1b", () => /** @type {LocalizedString} */ (`誰來決定什麼才公平？`), () => /** @type {LocalizedString} */ (`Who decides what is fair?`), () => /** @type {LocalizedString} */ (`¿Quién decide qué es justo?`), () => /** @type {LocalizedString} */ (`何が公平かは誰が決めるのか？`)));
export { comic_q1b as "comic_q1b" };

/** @typedef {{}} Comic_Q1cInputs */

/**
* | output |
* | --- |
* | "Is the law always right?" |
**/
const comic_q1c = /** @type {__ParaglideOptionalMessage<Comic_Q1cInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_q1c", () => /** @type {LocalizedString} */ (`法律一定是對的嗎？`), () => /** @type {LocalizedString} */ (`Is the law always right?`), () => /** @type {LocalizedString} */ (`¿La ley siempre tiene razón?`), () => /** @type {LocalizedString} */ (`法は常に正しいのか？`)));
export { comic_q1c as "comic_q1c" };

/** @typedef {{}} Comic_Q2Inputs */

/**
* | output |
* | --- |
* | "Whom should I trust?" |
**/
const comic_q2 = /** @type {__ParaglideOptionalMessage<Comic_Q2Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_q2", () => /** @type {LocalizedString} */ (`我該相信誰？`), () => /** @type {LocalizedString} */ (`Whom should I trust?`), () => /** @type {LocalizedString} */ (`¿En quién debo confiar?`), () => /** @type {LocalizedString} */ (`誰を信じるべきか？`)));
export { comic_q2 as "comic_q2" };

/** @typedef {{}} Comic_Q2bInputs */

/**
* | output |
* | --- |
* | "Is the majority always right?" |
**/
const comic_q2b = /** @type {__ParaglideOptionalMessage<Comic_Q2bInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_q2b", () => /** @type {LocalizedString} */ (`多數人說的就是真的嗎？`), () => /** @type {LocalizedString} */ (`Is the majority always right?`), () => /** @type {LocalizedString} */ (`¿La mayoría siempre acierta?`), () => /** @type {LocalizedString} */ (`多数派が言うことが真なのか？`)));
export { comic_q2b as "comic_q2b" };

/** @typedef {{}} Comic_Q2cInputs */

/**
* | output |
* | --- |
* | "How do I know that I know?" |
**/
const comic_q2c = /** @type {__ParaglideOptionalMessage<Comic_Q2cInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_q2c", () => /** @type {LocalizedString} */ (`我怎麼知道我真的知道？`), () => /** @type {LocalizedString} */ (`How do I know that I know?`), () => /** @type {LocalizedString} */ (`¿Cómo sé que de verdad sé?`), () => /** @type {LocalizedString} */ (`自分が知っていると、どうやって知るのか？`)));
export { comic_q2c as "comic_q2c" };

/** @typedef {{}} Comic_Q3Inputs */

/**
* | output |
* | --- |
* | "Can an AI think?" |
**/
const comic_q3 = /** @type {__ParaglideOptionalMessage<Comic_Q3Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_q3", () => /** @type {LocalizedString} */ (`AI 會思考嗎？`), () => /** @type {LocalizedString} */ (`Can an AI think?`), () => /** @type {LocalizedString} */ (`¿Puede pensar una IA?`), () => /** @type {LocalizedString} */ (`AI は思考できるのか？`)));
export { comic_q3 as "comic_q3" };

/** @typedef {{}} Comic_Q3bInputs */

/**
* | output |
* | --- |
* | "Can a machine know pain?" |
**/
const comic_q3b = /** @type {__ParaglideOptionalMessage<Comic_Q3bInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_q3b", () => /** @type {LocalizedString} */ (`機器懂什麼是痛嗎？`), () => /** @type {LocalizedString} */ (`Can a machine know pain?`), () => /** @type {LocalizedString} */ (`¿Una máquina conoce el dolor?`), () => /** @type {LocalizedString} */ (`機械は痛みを理解できるのか？`)));
export { comic_q3b as "comic_q3b" };

/** @typedef {{}} Comic_Q3cInputs */

/**
* | output |
* | --- |
* | "Whose answer is it, then?" |
**/
const comic_q3c = /** @type {__ParaglideOptionalMessage<Comic_Q3cInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_q3c", () => /** @type {LocalizedString} */ (`答案算是誰想出來的？`), () => /** @type {LocalizedString} */ (`Whose answer is it, then?`), () => /** @type {LocalizedString} */ (`¿De quién es la respuesta?`), () => /** @type {LocalizedString} */ (`その答えは誰のものなのか？`)));
export { comic_q3c as "comic_q3c" };

/** @typedef {{}} Comic_RevivedInputs */

/**
* | output |
* | --- |
* | "He is awake." |
**/
const comic_revived = /** @type {__ParaglideOptionalMessage<Comic_RevivedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_revived", () => /** @type {LocalizedString} */ (`他醒了。`), () => /** @type {LocalizedString} */ (`He is awake.`), () => /** @type {LocalizedString} */ (`Ha despertado.`), () => /** @type {LocalizedString} */ (`彼は目を覚ましました。`)));
export { comic_revived as "comic_revived" };

/** @typedef {{}} Comic_ScrollInputs */

/**
* | output |
* | --- |
* | "Scroll" |
**/
const comic_scroll = /** @type {__ParaglideOptionalMessage<Comic_ScrollInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_scroll", () => /** @type {LocalizedString} */ (`向下捲動`), () => /** @type {LocalizedString} */ (`Scroll`), () => /** @type {LocalizedString} */ (`Desplázate`), () => /** @type {LocalizedString} */ (`スクロール`)));
export { comic_scroll as "comic_scroll" };

/** @typedef {{}} Comic_SkipInputs */

/**
* | output |
* | --- |
* | "Skip to the end" |
**/
const comic_skip = /** @type {__ParaglideOptionalMessage<Comic_SkipInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_skip", () => /** @type {LocalizedString} */ (`跳到結尾`), () => /** @type {LocalizedString} */ (`Skip to the end`), () => /** @type {LocalizedString} */ (`Saltar al final`), () => /** @type {LocalizedString} */ (`最後までスキップ`)));
export { comic_skip as "comic_skip" };

/** @typedef {{}} Comic_SpinInputs */

/**
* | output |
* | --- |
* | "Hold to spin" |
**/
const comic_spin = /** @type {__ParaglideOptionalMessage<Comic_SpinInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_spin", () => /** @type {LocalizedString} */ (`按住
轉動`), () => /** @type {LocalizedString} */ (`Hold
to spin`), () => /** @type {LocalizedString} */ (`Mantén
para girar`), () => /** @type {LocalizedString} */ (`押して
回す`)));
export { comic_spin as "comic_spin" };

/** @typedef {{}} Comic_Spin_LabelInputs */

/**
* | output |
* | --- |
* | "Hold to spin the whirlwind and the head" |
**/
const comic_spin_label = /** @type {__ParaglideOptionalMessage<Comic_Spin_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_spin_label", () => /** @type {LocalizedString} */ (`按住轉動，讓龍捲風和他一起轉動`), () => /** @type {LocalizedString} */ (`Hold to spin the whirlwind and the head`), () => /** @type {LocalizedString} */ (`Mantén para girar el torbellino y la cabeza`), () => /** @type {LocalizedString} */ (`押して回す——竜巻も一緒に回ります`)));
export { comic_spin_label as "comic_spin_label" };

/** @typedef {{}} Common_BackInputs */

/**
* | output |
* | --- |
* | "Back" |
**/
const common_back = /** @type {__ParaglideOptionalMessage<Common_BackInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("common_back", () => /** @type {LocalizedString} */ (`返回`), () => /** @type {LocalizedString} */ (`Back`), () => /** @type {LocalizedString} */ (`Volver`), () => /** @type {LocalizedString} */ (`戻る`)));
export { common_back as "common_back" };

/** @typedef {{}} Common_BusyInputs */

/**
* | output |
* | --- |
* | "Working…" |
**/
const common_busy = /** @type {__ParaglideOptionalMessage<Common_BusyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("common_busy", () => /** @type {LocalizedString} */ (`處理中…`), () => /** @type {LocalizedString} */ (`Working…`), () => /** @type {LocalizedString} */ (`Procesando…`), () => /** @type {LocalizedString} */ (`処理中…`)));
export { common_busy as "common_busy" };

/** @typedef {{}} Common_CancelInputs */

/**
* | output |
* | --- |
* | "Cancel" |
**/
const common_cancel = /** @type {__ParaglideOptionalMessage<Common_CancelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("common_cancel", () => /** @type {LocalizedString} */ (`取消`), () => /** @type {LocalizedString} */ (`Cancel`), () => /** @type {LocalizedString} */ (`Cancelar`), () => /** @type {LocalizedString} */ (`キャンセル`)));
export { common_cancel as "common_cancel" };

/** @typedef {{}} Common_ErrorInputs */

/**
* | output |
* | --- |
* | "Something went wrong" |
**/
const common_error = /** @type {__ParaglideOptionalMessage<Common_ErrorInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("common_error", () => /** @type {LocalizedString} */ (`出了點問題`), () => /** @type {LocalizedString} */ (`Something went wrong`), () => /** @type {LocalizedString} */ (`Algo salió mal`), () => /** @type {LocalizedString} */ (`問題が発生しました`)));
export { common_error as "common_error" };

/** @typedef {{}} Common_LoadingInputs */

/**
* | output |
* | --- |
* | "Loading…" |
**/
const common_loading = /** @type {__ParaglideOptionalMessage<Common_LoadingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("common_loading", () => /** @type {LocalizedString} */ (`載入中…`), () => /** @type {LocalizedString} */ (`Loading…`), () => /** @type {LocalizedString} */ (`Cargando…`), () => /** @type {LocalizedString} */ (`読み込み中…`)));
export { common_loading as "common_loading" };

/** @typedef {{}} Common_Not_FoundInputs */

/**
* | output |
* | --- |
* | "Page not found" |
**/
const common_not_found = /** @type {__ParaglideOptionalMessage<Common_Not_FoundInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("common_not_found", () => /** @type {LocalizedString} */ (`找不到這個頁面`), () => /** @type {LocalizedString} */ (`Page not found`), () => /** @type {LocalizedString} */ (`No se encontró la página`), () => /** @type {LocalizedString} */ (`ページが見つかりません`)));
export { common_not_found as "common_not_found" };