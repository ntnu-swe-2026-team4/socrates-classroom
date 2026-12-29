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

/** @typedef {{}} Privacy_Purpose_TrainingInputs */

/**
* | output |
* | --- |
* | "We do not sell your personal data and never use it for marketing or advertising; the platform dialogue chain uses zero-data-retention (ZDR) AI providers and ..." |
**/
const privacy_purpose_training = /** @type {__ParaglideOptionalMessage<Privacy_Purpose_TrainingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_purpose_training", () => /** @type {LocalizedString} */ (`本服務不會出售你的個人資料，也不會將其用於行銷或廣告；平台對話鏈採用零資料保留（ZDR）的 AI 供應商，不以你的內容訓練模型。`), () => /** @type {LocalizedString} */ (`We do not sell your personal data and never use it for marketing or advertising; the platform dialogue chain uses zero-data-retention (ZDR) AI providers and does not train models on your content.`), () => /** @type {LocalizedString} */ (`No vendemos tus datos personales ni los usamos para marketing ni publicidad; la cadena de diálogo de la plataforma usa proveedores de IA de retención cero de datos (ZDR) y no entrena modelos con tu contenido.`), () => /** @type {LocalizedString} */ (`本サービスはあなたの個人データを販売せず、マーケティングや広告に利用することもありません。プラットフォームの対話チェーンはゼロデータ保持（ZDR）の AI プロバイダーを採用し、あなたの内容でモデルを学習させません。`)));
export { privacy_purpose_training as "privacy_purpose_training" };

/** @typedef {{}} Privacy_Refusal_BodyInputs */

/**
* | output |
* | --- |
* | "Signing up and signing in require a name and email; without them you cannot create or use an account. Joining as a guest only needs a classroom display name...." |
**/
const privacy_refusal_body = /** @type {__ParaglideOptionalMessage<Privacy_Refusal_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_refusal_body", () => /** @type {LocalizedString} */ (`註冊與登入需要名稱與 email，不提供將無法建立或使用帳號；訪客入場僅需一個課堂顯示名稱。頭像、語音輸入等為選用功能，不提供不影響其他功能。拒絕提供對話內容則無法參與對話與產生報告——這是本服務的核心用途。`), () => /** @type {LocalizedString} */ (`Signing up and signing in require a name and email; without them you cannot create or use an account. Joining as a guest only needs a classroom display name. Avatar and voice input are optional features. Refusing to provide conversation content means the dialogue and reports — the core purpose of this service — cannot work.`), () => /** @type {LocalizedString} */ (`Registrarse e iniciar sesión requieren un nombre y un correo; sin ellos no puedes crear ni usar una cuenta. Entrar como invitado solo requiere un nombre visible para el aula. El avatar y la entrada por voz son opcionales. Si no facilitas el contenido de la conversación, el diálogo y los informes —la finalidad central del servicio— no pueden funcionar.`), () => /** @type {LocalizedString} */ (`登録とログインには名前と email が必要で、提供しない場合はアカウントを作成・利用できません。ゲスト参加には教室の表示名のみが必要です。アバターや音声入力は任意機能で、提供しなくても他の機能に影響はありません。会話内容の提供を拒否した場合、本サービスの中心目的である対話とレポート生成は利用できません。`)));
export { privacy_refusal_body as "privacy_refusal_body" };

/** @typedef {{}} Privacy_Refusal_TitleInputs */

/**
* | output |
* | --- |
* | "Effects of not providing data" |
**/
const privacy_refusal_title = /** @type {__ParaglideOptionalMessage<Privacy_Refusal_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_refusal_title", () => /** @type {LocalizedString} */ (`不提供資料的影響`), () => /** @type {LocalizedString} */ (`Effects of not providing data`), () => /** @type {LocalizedString} */ (`Consecuencias de no facilitar los datos`), () => /** @type {LocalizedString} */ (`データを提供しない場合の影響`)));
export { privacy_refusal_title as "privacy_refusal_title" };

/** @typedef {{}} Privacy_Region_BodyInputs */

/**
* | output |
* | --- |
* | "The service runs on Cloudflare's global network, and personal data is stored in Cloudflare data centers (D1, R2, Durable Objects)." |
**/
const privacy_region_body = /** @type {__ParaglideOptionalMessage<Privacy_Region_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_region_body", () => /** @type {LocalizedString} */ (`本服務由 Cloudflare 全球網路提供，個人資料儲存於 Cloudflare 資料中心（D1、R2、Durable Objects）。`), () => /** @type {LocalizedString} */ (`The service runs on Cloudflare's global network, and personal data is stored in Cloudflare data centers (D1, R2, Durable Objects).`), () => /** @type {LocalizedString} */ (`El servicio se ofrece sobre la red global de Cloudflare y los datos personales se almacenan en centros de datos de Cloudflare (D1, R2, Durable Objects).`), () => /** @type {LocalizedString} */ (`本サービスは Cloudflare のグローバルネットワークで提供され、個人データは Cloudflare のデータセンター（D1、R2、Durable Objects）に保存されます。`)));
export { privacy_region_body as "privacy_region_body" };

/** @typedef {{}} Privacy_Rights_BodyInputs */

/**
* | output |
* | --- |
* | "For the personal data this service holds about you, you may exercise the rights to query, review, obtain a copy, supplement or correct, stop the collection, ..." |
**/
const privacy_rights_body = /** @type {__ParaglideOptionalMessage<Privacy_Rights_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_rights_body", () => /** @type {LocalizedString} */ (`就本服務保有的你的個人資料，你可行使以下權利：查詢、閱覽、複製、補充或更正、停止蒐集、處理或利用、刪除。`), () => /** @type {LocalizedString} */ (`For the personal data this service holds about you, you may exercise the rights to query, review, obtain a copy, supplement or correct, stop the collection, processing or use, and request deletion.`), () => /** @type {LocalizedString} */ (`Sobre los datos personales que este servicio conserva sobre ti, puedes ejercer los derechos de consulta, acceso, obtención de copia, complemento o rectificación, cese de la recopilación, del tratamiento o del uso, y supresión.`), () => /** @type {LocalizedString} */ (`本サービスが保持するあなたの個人データについて、照会、閲覧、複製、補完または訂正、収集・処理・利用の停止、削除の権利を行使できます。`)));
export { privacy_rights_body as "privacy_rights_body" };

/** @typedef {{ email: NonNullable<unknown> }} Privacy_Rights_HowInputs */

/**
* | output |
* | --- |
* | "How to exercise them: email {email} (preferably from your account email so we can verify your identity), or ask your teacher to forward the request; we will ..." |
**/
const privacy_rights_how = /** @type {__ParaglideMessage<Privacy_Rights_HowInputs>} */ (/* @__PURE__ */ __paraglideMessage("privacy_rights_how", i => /** @type {LocalizedString} */ (`行使方式：來信 ${i?.email}（建議由帳號信箱寄出以便核對身分），或請任課老師協助轉達，我們會於合理期間內回覆。查詢紀錄、介面語言等偏好可直接在介面設定中清除或變更。`), i => /** @type {LocalizedString} */ (`How to exercise them: email ${i?.email} (preferably from your account email so we can verify your identity), or ask your teacher to forward the request; we will respond within a reasonable period. Preferences such as term lookup history and interface language can be cleared or changed directly in the interface.`), i => /** @type {LocalizedString} */ (`Cómo ejercerlos: escribe a ${i?.email} (preferiblemente desde el correo de tu cuenta para verificar tu identidad) o pide a tu docente que reenvíe la solicitud; responderemos en un plazo razonable. Las preferencias como el historial de consultas o el idioma pueden borrarse o cambiarse directamente en la interfaz.`), i => /** @type {LocalizedString} */ (`行使方法：${i?.email} までご連絡いただくか（本人確認のためアカウントのメールアドレスからの送信をお勧めします）、担当教師に取り次ぎを依頼してください。合理的な期間内に返信します。検索履歴やインターフェース言語などの設定は、画面設定から直接消去または変更できます。`)));
export { privacy_rights_how as "privacy_rights_how" };

/** @typedef {{}} Privacy_Rights_TitleInputs */

/**
* | output |
* | --- |
* | "Your rights and how to exercise them" |
**/
const privacy_rights_title = /** @type {__ParaglideOptionalMessage<Privacy_Rights_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_rights_title", () => /** @type {LocalizedString} */ (`當事人權利與行使方式`), () => /** @type {LocalizedString} */ (`Your rights and how to exercise them`), () => /** @type {LocalizedString} */ (`Tus derechos y cómo ejercerlos`), () => /** @type {LocalizedString} */ (`本人の権利と行使方法`)));
export { privacy_rights_title as "privacy_rights_title" };

/** @typedef {{}} Privacy_Thirdparty_IntroInputs */

/**
* | output |
* | --- |
* | "To provide the service, your data is shared with the following third parties:" |
**/
const privacy_thirdparty_intro = /** @type {__ParaglideOptionalMessage<Privacy_Thirdparty_IntroInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_thirdparty_intro", () => /** @type {LocalizedString} */ (`為提供服務，你的資料會傳給以下第三方：`), () => /** @type {LocalizedString} */ (`To provide the service, your data is shared with the following third parties:`), () => /** @type {LocalizedString} */ (`Para prestar el servicio, tus datos se comparten con estos terceros:`), () => /** @type {LocalizedString} */ (`サービスを提供するため、あなたのデータは以下の第三者に提供されます：`)));
export { privacy_thirdparty_intro as "privacy_thirdparty_intro" };

/** @typedef {{}} Privacy_Tp_AiInputs */

/**
* | output |
* | --- |
* | "AI services: the platform dialogue chain uses zero-data-retention (ZDR) providers (Cloudflare Workers AI and others); conversation content is sent to them to..." |
**/
const privacy_tp_ai = /** @type {__ParaglideOptionalMessage<Privacy_Tp_AiInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_tp_ai", () => /** @type {LocalizedString} */ (`AI 服務：平台對話鏈採零資料保留（ZDR）供應商（Cloudflare Workers AI 等），對話內容會傳給它們以產生回覆與報告。`), () => /** @type {LocalizedString} */ (`AI services: the platform dialogue chain uses zero-data-retention (ZDR) providers (Cloudflare Workers AI and others); conversation content is sent to them to produce replies and reports.`), () => /** @type {LocalizedString} */ (`Servicios de IA: la cadena de diálogo de la plataforma usa proveedores de retención cero (ZDR) (Cloudflare Workers AI y otros); el contenido de la conversación se les envía para generar respuestas e informes.`), () => /** @type {LocalizedString} */ (`AI サービス：プラットフォームの対話チェーンはゼロデータ保持（ZDR）プロバイダー（Cloudflare Workers AI など）を採用しており、返信とレポートを生成するために対話内容が送信されます。`)));
export { privacy_tp_ai as "privacy_tp_ai" };

/** @typedef {{}} Privacy_Tp_CloudflareInputs */

/**
* | output |
* | --- |
* | "Cloudflare (Workers, D1, R2, Durable Objects): infrastructure and storage." |
**/
const privacy_tp_cloudflare = /** @type {__ParaglideOptionalMessage<Privacy_Tp_CloudflareInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_tp_cloudflare", () => /** @type {LocalizedString} */ (`Cloudflare（Workers、D1、R2、Durable Objects）：基礎設施與儲存。`), () => /** @type {LocalizedString} */ (`Cloudflare (Workers, D1, R2, Durable Objects): infrastructure and storage.`), () => /** @type {LocalizedString} */ (`Cloudflare (Workers, D1, R2, Durable Objects): infraestructura y almacenamiento.`), () => /** @type {LocalizedString} */ (`Cloudflare（Workers、D1、R2、Durable Objects）：インフラストラクチャとストレージ。`)));
export { privacy_tp_cloudflare as "privacy_tp_cloudflare" };

/** @typedef {{}} Privacy_Tp_EmailInputs */

/**
* | output |
* | --- |
* | "System emails (verification, password reset, quota alerts) are sent through Cloudflare Email Service." |
**/
const privacy_tp_email = /** @type {__ParaglideOptionalMessage<Privacy_Tp_EmailInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_tp_email", () => /** @type {LocalizedString} */ (`系統信件（驗證信、密碼重設信、額度警示）經 Cloudflare Email Service 寄送。`), () => /** @type {LocalizedString} */ (`System emails (verification, password reset, quota alerts) are sent through Cloudflare Email Service.`), () => /** @type {LocalizedString} */ (`Los correos del sistema (verificación, restablecimiento de contraseña, avisos de cuota) se envían mediante Cloudflare Email Service.`), () => /** @type {LocalizedString} */ (`システムメール（確認メール、パスワードリセットメール、割り当て警告）は Cloudflare Email Service を通じて送信されます。`)));
export { privacy_tp_email as "privacy_tp_email" };

/** @typedef {{}} Privacy_Tp_SsoInputs */

/**
* | output |
* | --- |
* | "Google/Facebook: when you use third-party sign-in, those platforms process the sign-in data under their own privacy policies." |
**/
const privacy_tp_sso = /** @type {__ParaglideOptionalMessage<Privacy_Tp_SsoInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_tp_sso", () => /** @type {LocalizedString} */ (`Google／Facebook：使用第三方登入時，這些平台依其自身隱私政策處理登入資料。`), () => /** @type {LocalizedString} */ (`Google/Facebook: when you use third-party sign-in, those platforms process the sign-in data under their own privacy policies.`), () => /** @type {LocalizedString} */ (`Google/Facebook: si usas el inicio de sesión externo, esas plataformas tratan los datos de inicio de sesión según sus propias políticas de privacidad.`), () => /** @type {LocalizedString} */ (`Google／Facebook：第三者ログインを利用する場合、それらのプラットフォームは各自のプライバシーポリシーに従ってログインデータを処理します。`)));
export { privacy_tp_sso as "privacy_tp_sso" };

/** @typedef {{}} Privacy_Tp_Teacher_KeysInputs */

/**
* | output |
* | --- |
* | "Providers with teacher-supplied keys: when a teacher configures Teacher keys, conversation content is sent to that provider per their configuration; its rete..." |
**/
const privacy_tp_teacher_keys = /** @type {__ParaglideOptionalMessage<Privacy_Tp_Teacher_KeysInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_tp_teacher_keys", () => /** @type {LocalizedString} */ (`老師自帶 key 的 provider：老師設定 Teacher keys 時，對話內容會依其設定傳給該供應商，其資料保留與訓練政策由老師自行確認（設定頁有相關說明）。`), () => /** @type {LocalizedString} */ (`Providers with teacher-supplied keys: when a teacher configures Teacher keys, conversation content is sent to that provider per their configuration; its retention and training practices are confirmed by the teacher (see the note in Settings).`), () => /** @type {LocalizedString} */ (`Proveedores con claves del docente: cuando un docente configura Teacher keys, el contenido de la conversación se envía a ese proveedor según su configuración; sus prácticas de retención y entrenamiento las confirma el docente (ver la nota en Ajustes).`), () => /** @type {LocalizedString} */ (`教師の独自キーを使うプロバイダー：教師が Teacher keys を設定した場合、会話内容はその設定に従って当該プロバイダーに送信されます。そのデータ保持と学習ポリシーは教師ご自身で確認してください（設定ページに関連する説明があります）。`)));
export { privacy_tp_teacher_keys as "privacy_tp_teacher_keys" };

/** @typedef {{}} Privacy_Tp_VoiceInputs */

/**
* | output |
* | --- |
* | "Voice: speech recognition (Cloudflare Workers AI Whisper) and speech synthesis (the TTS model) receive the current audio or text; recordings are not retained..." |
**/
const privacy_tp_voice = /** @type {__ParaglideOptionalMessage<Privacy_Tp_VoiceInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_tp_voice", () => /** @type {LocalizedString} */ (`語音：語音辨識（Cloudflare Workers AI Whisper）與語音合成（TTS 模型）會收到當次音訊或文字；錄音處理後不留存。`), () => /** @type {LocalizedString} */ (`Voice: speech recognition (Cloudflare Workers AI Whisper) and speech synthesis (the TTS model) receive the current audio or text; recordings are not retained after processing.`), () => /** @type {LocalizedString} */ (`Voz: el reconocimiento de voz (Cloudflare Workers AI Whisper) y la síntesis de voz (el modelo TTS) reciben el audio o el texto de ese momento; las grabaciones no se conservan tras procesarse.`), () => /** @type {LocalizedString} */ (`音声：音声認識（Cloudflare Workers AI Whisper）と音声合成（TTS モデル）は、その時点の音声またはテキストを受け取ります。録音は処理後に保持されません。`)));
export { privacy_tp_voice as "privacy_tp_voice" };

/** @typedef {{}} Profile_AvatarInputs */

/**
* | output |
* | --- |
* | "Background colour" |
**/
const profile_avatar = /** @type {__ParaglideOptionalMessage<Profile_AvatarInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_avatar", () => /** @type {LocalizedString} */ (`頭像底色`), () => /** @type {LocalizedString} */ (`Background colour`), () => /** @type {LocalizedString} */ (`Color de fondo`), () => /** @type {LocalizedString} */ (`背景色`)));
export { profile_avatar as "profile_avatar" };

/** @typedef {{}} Profile_Avatar_ApplyInputs */

/**
* | output |
* | --- |
* | "Apply crop" |
**/
const profile_avatar_apply = /** @type {__ParaglideOptionalMessage<Profile_Avatar_ApplyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_avatar_apply", () => /** @type {LocalizedString} */ (`套用裁切`), () => /** @type {LocalizedString} */ (`Apply crop`), () => /** @type {LocalizedString} */ (`Aplicar recorte`), () => /** @type {LocalizedString} */ (`切り抜きを適用`)));
export { profile_avatar_apply as "profile_avatar_apply" };

/** @typedef {{}} Profile_Avatar_DiscardInputs */

/**
* | output |
* | --- |
* | "Discard image" |
**/
const profile_avatar_discard = /** @type {__ParaglideOptionalMessage<Profile_Avatar_DiscardInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_avatar_discard", () => /** @type {LocalizedString} */ (`捨棄圖片`), () => /** @type {LocalizedString} */ (`Discard image`), () => /** @type {LocalizedString} */ (`Descartar imagen`), () => /** @type {LocalizedString} */ (`画像を破棄`)));
export { profile_avatar_discard as "profile_avatar_discard" };

/** @typedef {{}} Profile_Avatar_ErrorInputs */

/**
* | output |
* | --- |
* | "This image could not be read. Try another one." |
**/
const profile_avatar_error = /** @type {__ParaglideOptionalMessage<Profile_Avatar_ErrorInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_avatar_error", () => /** @type {LocalizedString} */ (`無法讀取這張圖片，請換一張試試。`), () => /** @type {LocalizedString} */ (`This image could not be read. Try another one.`), () => /** @type {LocalizedString} */ (`No se pudo leer esta imagen. Prueba con otra.`), () => /** @type {LocalizedString} */ (`この画像は読み込めませんでした。別の画像をお試しください。`)));
export { profile_avatar_error as "profile_avatar_error" };

/** @typedef {{}} Profile_Avatar_GraphiteInputs */

/**
* | output |
* | --- |
* | "Graphite" |
**/
const profile_avatar_graphite = /** @type {__ParaglideOptionalMessage<Profile_Avatar_GraphiteInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_avatar_graphite", () => /** @type {LocalizedString} */ (`石墨灰`), () => /** @type {LocalizedString} */ (`Graphite`), () => /** @type {LocalizedString} */ (`Grafito`), () => /** @type {LocalizedString} */ (`石墨`)));
export { profile_avatar_graphite as "profile_avatar_graphite" };

/** @typedef {{}} Profile_Avatar_InkInputs */

/**
* | output |
* | --- |
* | "Ink black" |
**/
const profile_avatar_ink = /** @type {__ParaglideOptionalMessage<Profile_Avatar_InkInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_avatar_ink", () => /** @type {LocalizedString} */ (`墨黑`), () => /** @type {LocalizedString} */ (`Ink black`), () => /** @type {LocalizedString} */ (`Negro tinta`), () => /** @type {LocalizedString} */ (`墨黒`)));
export { profile_avatar_ink as "profile_avatar_ink" };

/** @typedef {{}} Profile_Avatar_MossInputs */

/**
* | output |
* | --- |
* | "Moss green" |
**/
const profile_avatar_moss = /** @type {__ParaglideOptionalMessage<Profile_Avatar_MossInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_avatar_moss", () => /** @type {LocalizedString} */ (`苔綠`), () => /** @type {LocalizedString} */ (`Moss green`), () => /** @type {LocalizedString} */ (`Verde musgo`), () => /** @type {LocalizedString} */ (`苔緑`)));
export { profile_avatar_moss as "profile_avatar_moss" };

/** @typedef {{}} Profile_Avatar_OchreInputs */

/**
* | output |
* | --- |
* | "Ochre" |
**/
const profile_avatar_ochre = /** @type {__ParaglideOptionalMessage<Profile_Avatar_OchreInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_avatar_ochre", () => /** @type {LocalizedString} */ (`赭金`), () => /** @type {LocalizedString} */ (`Ochre`), () => /** @type {LocalizedString} */ (`Ocre`), () => /** @type {LocalizedString} */ (`黄土`)));
export { profile_avatar_ochre as "profile_avatar_ochre" };

/** @typedef {{}} Profile_Avatar_PreviewInputs */

/**
* | output |
* | --- |
* | "Avatar crop preview" |
**/
const profile_avatar_preview = /** @type {__ParaglideOptionalMessage<Profile_Avatar_PreviewInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_avatar_preview", () => /** @type {LocalizedString} */ (`頭像裁切預覽`), () => /** @type {LocalizedString} */ (`Avatar crop preview`), () => /** @type {LocalizedString} */ (`Vista previa del recorte`), () => /** @type {LocalizedString} */ (`アバター切り抜きプレビュー`)));
export { profile_avatar_preview as "profile_avatar_preview" };

/** @typedef {{}} Profile_Avatar_RemoveInputs */

/**
* | output |
* | --- |
* | "Remove image" |
**/
const profile_avatar_remove = /** @type {__ParaglideOptionalMessage<Profile_Avatar_RemoveInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_avatar_remove", () => /** @type {LocalizedString} */ (`移除圖片`), () => /** @type {LocalizedString} */ (`Remove image`), () => /** @type {LocalizedString} */ (`Quitar imagen`), () => /** @type {LocalizedString} */ (`画像を削除`)));
export { profile_avatar_remove as "profile_avatar_remove" };

/** @typedef {{}} Profile_Avatar_UploadInputs */

/**
* | output |
* | --- |
* | "Upload image" |
**/
const profile_avatar_upload = /** @type {__ParaglideOptionalMessage<Profile_Avatar_UploadInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_avatar_upload", () => /** @type {LocalizedString} */ (`上傳圖片`), () => /** @type {LocalizedString} */ (`Upload image`), () => /** @type {LocalizedString} */ (`Subir imagen`), () => /** @type {LocalizedString} */ (`画像をアップロード`)));
export { profile_avatar_upload as "profile_avatar_upload" };

/** @typedef {{}} Profile_Avatar_VermilionInputs */

/**
* | output |
* | --- |
* | "Vermilion" |
**/
const profile_avatar_vermilion = /** @type {__ParaglideOptionalMessage<Profile_Avatar_VermilionInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_avatar_vermilion", () => /** @type {LocalizedString} */ (`朱紅`), () => /** @type {LocalizedString} */ (`Vermilion`), () => /** @type {LocalizedString} */ (`Bermellón`), () => /** @type {LocalizedString} */ (`朱紅`)));
export { profile_avatar_vermilion as "profile_avatar_vermilion" };

/** @typedef {{}} Profile_Avatar_ZoomInputs */

/**
* | output |
* | --- |
* | "Zoom" |
**/
const profile_avatar_zoom = /** @type {__ParaglideOptionalMessage<Profile_Avatar_ZoomInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_avatar_zoom", () => /** @type {LocalizedString} */ (`縮放`), () => /** @type {LocalizedString} */ (`Zoom`), () => /** @type {LocalizedString} */ (`Zoom`), () => /** @type {LocalizedString} */ (`ズーム`)));
export { profile_avatar_zoom as "profile_avatar_zoom" };

/** @typedef {{}} Profile_DescInputs */

/**
* | output |
* | --- |
* | "Your name and avatar appear in the sidebar, the account menu, and what others see; class rosters and past activities keep the name they were given." |
**/
const profile_desc = /** @type {__ParaglideOptionalMessage<Profile_DescInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_desc", () => /** @type {LocalizedString} */ (`名稱與頭像會出現在側邊欄、帳號選單與其他人的畫面；班級名冊與既有活動的顯示名不會改變。`), () => /** @type {LocalizedString} */ (`Your name and avatar appear in the sidebar, the account menu, and what others see; class rosters and past activities keep the name they were given.`), () => /** @type {LocalizedString} */ (`Tu nombre y avatar aparecen en la barra lateral, en el menú de cuenta y en lo que ven los demás; las listas de clase y las actividades pasadas conservan el nombre que tenían.`), () => /** @type {LocalizedString} */ (`名前とアバターはサイドバー、アカウントメニュー、他の人が見る画面に表示されます。名簿や過去のアクティビティでは当時の名前のまま表示されます。`)));
export { profile_desc as "profile_desc" };

/** @typedef {{}} Profile_ErrorInputs */

/**
* | output |
* | --- |
* | "Saving failed. Please try again." |
**/
const profile_error = /** @type {__ParaglideOptionalMessage<Profile_ErrorInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_error", () => /** @type {LocalizedString} */ (`儲存失敗，請再試一次。`), () => /** @type {LocalizedString} */ (`Saving failed. Please try again.`), () => /** @type {LocalizedString} */ (`No se pudo guardar. Inténtalo de nuevo.`), () => /** @type {LocalizedString} */ (`保存できませんでした。もう一度お試しください。`)));
export { profile_error as "profile_error" };

/** @typedef {{}} Profile_NameInputs */

/**
* | output |
* | --- |
* | "Display name" |
**/
const profile_name = /** @type {__ParaglideOptionalMessage<Profile_NameInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_name", () => /** @type {LocalizedString} */ (`顯示名稱`), () => /** @type {LocalizedString} */ (`Display name`), () => /** @type {LocalizedString} */ (`Nombre visible`), () => /** @type {LocalizedString} */ (`表示名`)));
export { profile_name as "profile_name" };

/** @typedef {{}} Profile_SavedInputs */

/**
* | output |
* | --- |
* | "Saved" |
**/
const profile_saved = /** @type {__ParaglideOptionalMessage<Profile_SavedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_saved", () => /** @type {LocalizedString} */ (`已儲存`), () => /** @type {LocalizedString} */ (`Saved`), () => /** @type {LocalizedString} */ (`Guardado`), () => /** @type {LocalizedString} */ (`保存しました`)));
export { profile_saved as "profile_saved" };

/** @typedef {{}} Profile_TitleInputs */

/**
* | output |
* | --- |
* | "Profile" |
**/
const profile_title = /** @type {__ParaglideOptionalMessage<Profile_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_title", () => /** @type {LocalizedString} */ (`個人資料`), () => /** @type {LocalizedString} */ (`Profile`), () => /** @type {LocalizedString} */ (`Perfil`), () => /** @type {LocalizedString} */ (`プロフィール`)));
export { profile_title as "profile_title" };

/** @typedef {{}} Qr_AltInputs */

/**
* | output |
* | --- |
* | "Invite QR code" |
**/
const qr_alt = /** @type {__ParaglideOptionalMessage<Qr_AltInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("qr_alt", () => /** @type {LocalizedString} */ (`邀請 QR Code`), () => /** @type {LocalizedString} */ (`Invite QR code`), () => /** @type {LocalizedString} */ (`Código QR de invitación`), () => /** @type {LocalizedString} */ (`招待 QR コード`)));
export { qr_alt as "qr_alt" };

/** @typedef {{}} Register_Err_ValidationInputs */

/**
* | output |
* | --- |
* | "Check the email format; passwords need 15–128 characters." |
**/
const register_err_validation = /** @type {__ParaglideOptionalMessage<Register_Err_ValidationInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("register_err_validation", () => /** @type {LocalizedString} */ (`請確認 Email 格式，密碼需 15–128 個字元。`), () => /** @type {LocalizedString} */ (`Check the email format; passwords need 15–128 characters.`), () => /** @type {LocalizedString} */ (`Revisa el correo; la contraseña necesita 15–128 caracteres.`), () => /** @type {LocalizedString} */ (`Email の形式を確認してください。パスワードは 15〜128 文字必要です。`)));
export { register_err_validation as "register_err_validation" };

/** @typedef {{}} Register_NameInputs */

/**
* | output |
* | --- |
* | "Display name" |
**/
const register_name = /** @type {__ParaglideOptionalMessage<Register_NameInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("register_name", () => /** @type {LocalizedString} */ (`顯示名稱`), () => /** @type {LocalizedString} */ (`Display name`), () => /** @type {LocalizedString} */ (`Nombre visible`), () => /** @type {LocalizedString} */ (`表示名`)));
export { register_name as "register_name" };

/** @typedef {{}} Register_SubmitInputs */

/**
* | output |
* | --- |
* | "Create account" |
**/
const register_submit = /** @type {__ParaglideOptionalMessage<Register_SubmitInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("register_submit", () => /** @type {LocalizedString} */ (`建立帳號`), () => /** @type {LocalizedString} */ (`Create account`), () => /** @type {LocalizedString} */ (`Crear cuenta`), () => /** @type {LocalizedString} */ (`アカウントを作成`)));
export { register_submit as "register_submit" };

/** @typedef {{}} Register_TitleInputs */

/**
* | output |
* | --- |
* | "Register" |
**/
const register_title = /** @type {__ParaglideOptionalMessage<Register_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("register_title", () => /** @type {LocalizedString} */ (`註冊`), () => /** @type {LocalizedString} */ (`Register`), () => /** @type {LocalizedString} */ (`Registrarse`), () => /** @type {LocalizedString} */ (`登録`)));
export { register_title as "register_title" };

/** @typedef {{}} Report_AxesInputs */

/**
* | output |
* | --- |
* | "Stance distribution" |
**/
const report_axes = /** @type {__ParaglideOptionalMessage<Report_AxesInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_axes", () => /** @type {LocalizedString} */ (`立場分佈`), () => /** @type {LocalizedString} */ (`Stance distribution`), () => /** @type {LocalizedString} */ (`Distribución de posturas`), () => /** @type {LocalizedString} */ (`立場の分布`)));
export { report_axes as "report_axes" };

/** @typedef {{}} Report_ClaimInputs */

/**
* | output |
* | --- |
* | "Claim" |
**/
const report_claim = /** @type {__ParaglideOptionalMessage<Report_ClaimInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_claim", () => /** @type {LocalizedString} */ (`主張`), () => /** @type {LocalizedString} */ (`Claim`), () => /** @type {LocalizedString} */ (`Tesis`), () => /** @type {LocalizedString} */ (`主張`)));
export { report_claim as "report_claim" };

/** @typedef {{}} Report_DoingInputs */

/**
* | output |
* | --- |
* | "What they did" |
**/
const report_doing = /** @type {__ParaglideOptionalMessage<Report_DoingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_doing", () => /** @type {LocalizedString} */ (`實際表現`), () => /** @type {LocalizedString} */ (`What they did`), () => /** @type {LocalizedString} */ (`Qué hizo`), () => /** @type {LocalizedString} */ (`実際の発言`)));
export { report_doing as "report_doing" };

/** @typedef {{}} Report_EngagementInputs */

/**
* | output |
* | --- |
* | "Engagement" |
**/
const report_engagement = /** @type {__ParaglideOptionalMessage<Report_EngagementInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_engagement", () => /** @type {LocalizedString} */ (`認真度`), () => /** @type {LocalizedString} */ (`Engagement`), () => /** @type {LocalizedString} */ (`Compromiso`), () => /** @type {LocalizedString} */ (`関与度`)));
export { report_engagement as "report_engagement" };

/** @typedef {{}} Report_Engagement_FocusInputs */

/**
* | output |
* | --- |
* | "Focus" |
**/
const report_engagement_focus = /** @type {__ParaglideOptionalMessage<Report_Engagement_FocusInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_engagement_focus", () => /** @type {LocalizedString} */ (`切題`), () => /** @type {LocalizedString} */ (`Focus`), () => /** @type {LocalizedString} */ (`Foco en el tema`), () => /** @type {LocalizedString} */ (`論点への集中`)));
export { report_engagement_focus as "report_engagement_focus" };

/** @typedef {{}} Report_Engagement_HintInputs */

/**
* | output |
* | --- |
* | "Judged from this conversation only. 0 means it did not show here; it is not a verdict on the student's attitude." |
**/
const report_engagement_hint = /** @type {__ParaglideOptionalMessage<Report_Engagement_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_engagement_hint", () => /** @type {LocalizedString} */ (`依這場對話判斷，0 表示這場對話看不出來，不是對學生態度的評價。`), () => /** @type {LocalizedString} */ (`Judged from this conversation only. 0 means it did not show here; it is not a verdict on the student's attitude.`), () => /** @type {LocalizedString} */ (`Se juzga solo con esta conversación. 0 significa que aquí no se vio; no es un juicio sobre la actitud del estudiante.`), () => /** @type {LocalizedString} */ (`この対話だけから判断しています。0 はここでは確認できなかったという意味であり、学生の姿勢への評価ではありません。`)));
export { report_engagement_hint as "report_engagement_hint" };

/** @typedef {{ level: NonNullable<unknown> }} Report_Engagement_LevelInputs */

/**
* | output |
* | --- |
* | "{level}/3" |
**/
const report_engagement_level = /** @type {__ParaglideMessage<Report_Engagement_LevelInputs>} */ (/* @__PURE__ */ __paraglideMessage("report_engagement_level", i => /** @type {LocalizedString} */ (`${i?.level}／3`), i => /** @type {LocalizedString} */ (`${i?.level}/3`), i => /** @type {LocalizedString} */ (`${i?.level}/3`), i => /** @type {LocalizedString} */ (`${i?.level}／3`)));
export { report_engagement_level as "report_engagement_level" };

/** @typedef {{}} Report_Engagement_PseudonymInputs */

/**
* | output |
* | --- |
* | "Pseudonym" |
**/
const report_engagement_pseudonym = /** @type {__ParaglideOptionalMessage<Report_Engagement_PseudonymInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_engagement_pseudonym", () => /** @type {LocalizedString} */ (`假名`), () => /** @type {LocalizedString} */ (`Pseudonym`), () => /** @type {LocalizedString} */ (`Seudónimo`), () => /** @type {LocalizedString} */ (`仮名`)));
export { report_engagement_pseudonym as "report_engagement_pseudonym" };

/** @typedef {{}} Report_Engagement_ShareInputs */

/**
* | output |
* | --- |
* | "Also show engagement in" |
**/
const report_engagement_share = /** @type {__ParaglideOptionalMessage<Report_Engagement_ShareInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_engagement_share", () => /** @type {LocalizedString} */ (`認真度也顯示在`), () => /** @type {LocalizedString} */ (`Also show engagement in`), () => /** @type {LocalizedString} */ (`Mostrar el compromiso también en`), () => /** @type {LocalizedString} */ (`関与度をこちらにも表示`)));
export { report_engagement_share as "report_engagement_share" };

/** @typedef {{}} Report_Engagement_Share_ClassInputs */

/**
* | output |
* | --- |
* | "The group report" |
**/
const report_engagement_share_class = /** @type {__ParaglideOptionalMessage<Report_Engagement_Share_ClassInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_engagement_share_class", () => /** @type {LocalizedString} */ (`群體報告`), () => /** @type {LocalizedString} */ (`The group report`), () => /** @type {LocalizedString} */ (`El informe del grupo`), () => /** @type {LocalizedString} */ (`全体レポート`)));
export { report_engagement_share_class as "report_engagement_share_class" };

/** @typedef {{}} Report_Engagement_Share_FailedInputs */

/**
* | output |
* | --- |
* | "Couldn't save. Try again." |
**/
const report_engagement_share_failed = /** @type {__ParaglideOptionalMessage<Report_Engagement_Share_FailedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_engagement_share_failed", () => /** @type {LocalizedString} */ (`儲存失敗，請重試。`), () => /** @type {LocalizedString} */ (`Couldn't save. Try again.`), () => /** @type {LocalizedString} */ (`No se pudo guardar. Inténtalo de nuevo.`), () => /** @type {LocalizedString} */ (`保存できませんでした。もう一度お試しください。`)));
export { report_engagement_share_failed as "report_engagement_share_failed" };