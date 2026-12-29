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

/** @typedef {{}} Password_TitleInputs */

/**
* | output |
* | --- |
* | "Password" |
**/
const password_title = /** @type {__ParaglideOptionalMessage<Password_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("password_title", () => /** @type {LocalizedString} */ (`密碼`), () => /** @type {LocalizedString} */ (`Password`), () => /** @type {LocalizedString} */ (`Contraseña`), () => /** @type {LocalizedString} */ (`パスワード`)));
export { password_title as "password_title" };

/** @typedef {{}} Privacy_Access_AdminInputs */

/**
* | output |
* | --- |
* | "Administrators: when needed for operation, security and abuse prevention." |
**/
const privacy_access_admin = /** @type {__ParaglideOptionalMessage<Privacy_Access_AdminInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_access_admin", () => /** @type {LocalizedString} */ (`管理員：為營運、安全與濫用防護所需時。`), () => /** @type {LocalizedString} */ (`Administrators: when needed for operation, security and abuse prevention.`), () => /** @type {LocalizedString} */ (`Los administradores: cuando sea necesario para operar, la seguridad y la prevención de abusos.`), () => /** @type {LocalizedString} */ (`管理者：運営、セキュリティ、不正利用防止のために必要な場合。`)));
export { privacy_access_admin as "privacy_access_admin" };

/** @typedef {{}} Privacy_Access_IntroInputs */

/**
* | output |
* | --- |
* | "Who can see your data:" |
**/
const privacy_access_intro = /** @type {__ParaglideOptionalMessage<Privacy_Access_IntroInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_access_intro", () => /** @type {LocalizedString} */ (`誰看得到你的資料：`), () => /** @type {LocalizedString} */ (`Who can see your data:`), () => /** @type {LocalizedString} */ (`Quién puede ver tus datos:`), () => /** @type {LocalizedString} */ (`あなたのデータを閲覧できるのは：`)));
export { privacy_access_intro as "privacy_access_intro" };

/** @typedef {{}} Privacy_Access_StudentsInputs */

/**
* | output |
* | --- |
* | "Other students: only display names within the classroom and the de-identified (pseudonymous) class report." |
**/
const privacy_access_students = /** @type {__ParaglideOptionalMessage<Privacy_Access_StudentsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_access_students", () => /** @type {LocalizedString} */ (`其他同學：僅看得到教室內的顯示名稱與去識別化（假名）的群體報告。`), () => /** @type {LocalizedString} */ (`Other students: only display names within the classroom and the de-identified (pseudonymous) class report.`), () => /** @type {LocalizedString} */ (`El resto del alumnado: solo los nombres visibles dentro del aula y el informe de grupo seudonimizado.`), () => /** @type {LocalizedString} */ (`他の学生：教室内の表示名と、匿名化（仮名）されたクラスレポートのみ閲覧できます。`)));
export { privacy_access_students as "privacy_access_students" };

/** @typedef {{}} Privacy_Access_TeacherInputs */

/**
* | output |
* | --- |
* | "Teachers of your classroom: the member list, conversation records and reports of their classroom; class reports show pseudonyms, while the teacher's per-stud..." |
**/
const privacy_access_teacher = /** @type {__ParaglideOptionalMessage<Privacy_Access_TeacherInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_access_teacher", () => /** @type {LocalizedString} */ (`授課老師：其教室的成員名單、對話紀錄與報告；群體報告以假名呈現，老師的個人報告保留本名與假名對照。`), () => /** @type {LocalizedString} */ (`Teachers of your classroom: the member list, conversation records and reports of their classroom; class reports show pseudonyms, while the teacher's per-student report keeps the real-name mapping.`), () => /** @type {LocalizedString} */ (`El docente de tu aula: la lista de miembros, los registros de conversación y los informes de su aula; los informes de grupo usan seudónimos y el informe individual del docente conserva la correspondencia con el nombre real.`), () => /** @type {LocalizedString} */ (`担当教師：その教室のメンバー名簿、会話記録、レポート。クラスレポートは仮名で表示され、教師用の個人レポートには本名と仮名の対応表が含まれます。`)));
export { privacy_access_teacher as "privacy_access_teacher" };

/** @typedef {{}} Privacy_Changes_BodyInputs */

/**
* | output |
* | --- |
* | "When this policy changes, we will update this page and revise the effective date; material changes will also be announced through system announcements. Pleas..." |
**/
const privacy_changes_body = /** @type {__ParaglideOptionalMessage<Privacy_Changes_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_changes_body", () => /** @type {LocalizedString} */ (`本政策如有變更，我們會在本頁更新並修改生效日期；重大變更會另以系統公告通知。建議定期查看本頁。`), () => /** @type {LocalizedString} */ (`When this policy changes, we will update this page and revise the effective date; material changes will also be announced through system announcements. Please check this page regularly.`), () => /** @type {LocalizedString} */ (`Si esta política cambia, actualizaremos esta página y revisaremos la fecha de entrada en vigor; los cambios importantes se anunciarán además mediante avisos del sistema. Revisa esta página con regularidad.`), () => /** @type {LocalizedString} */ (`本ポリシーに変更がある場合は、このページを更新し発効日を変更します。重要な変更は別途システムのお知らせで通知します。定期的にこのページをご確認ください。`)));
export { privacy_changes_body as "privacy_changes_body" };

/** @typedef {{}} Privacy_Changes_TitleInputs */

/**
* | output |
* | --- |
* | "Updates to this policy" |
**/
const privacy_changes_title = /** @type {__ParaglideOptionalMessage<Privacy_Changes_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_changes_title", () => /** @type {LocalizedString} */ (`政策的更新`), () => /** @type {LocalizedString} */ (`Updates to this policy`), () => /** @type {LocalizedString} */ (`Actualizaciones de esta política`), () => /** @type {LocalizedString} */ (`ポリシーの更新`)));
export { privacy_changes_title as "privacy_changes_title" };

/** @typedef {{}} Privacy_Collect_AccountInputs */

/**
* | output |
* | --- |
* | "Account data: display name, email, password (stored as a one-way hash only), interface language, and the avatar image you optionally upload." |
**/
const privacy_collect_account = /** @type {__ParaglideOptionalMessage<Privacy_Collect_AccountInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_collect_account", () => /** @type {LocalizedString} */ (`帳號資料：顯示名稱、email、密碼（僅以單向雜湊保存）、介面語言，以及你自行上傳的頭像圖片。`), () => /** @type {LocalizedString} */ (`Account data: display name, email, password (stored as a one-way hash only), interface language, and the avatar image you optionally upload.`), () => /** @type {LocalizedString} */ (`Datos de la cuenta: nombre visible, correo, contraseña (guardada solo como hash unidireccional), idioma de la interfaz y la imagen de avatar que subas opcionalmente.`), () => /** @type {LocalizedString} */ (`アカウントデータ：表示名、email、パスワード（一方向ハッシュのみで保存）、インターフェース言語、およびご自身でアップロードしたアバター画像。`)));
export { privacy_collect_account as "privacy_collect_account" };

/** @typedef {{}} Privacy_Collect_CookiesInputs */

/**
* | output |
* | --- |
* | "Cookies and local storage: session cookie (about 30 days), guest participation cookie (expires about 24 hours after the activity), OAuth state cookie (about ..." |
**/
const privacy_collect_cookies = /** @type {__ParaglideOptionalMessage<Privacy_Collect_CookiesInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_collect_cookies", () => /** @type {LocalizedString} */ (`Cookie 與本機儲存：登入 session cookie（約 30 天）、訪客參與 cookie（活動結束後約 24 小時失效）、OAuth state cookie（約 10 分鐘），以及瀏覽器 localStorage 的偏好（語言、深淺色、查詢紀錄等）。`), () => /** @type {LocalizedString} */ (`Cookies and local storage: session cookie (about 30 days), guest participation cookie (expires about 24 hours after the activity), OAuth state cookie (about 10 minutes), and browser localStorage preferences (language, theme, term lookup history, etc.).`), () => /** @type {LocalizedString} */ (`Cookies y almacenamiento local: cookie de sesión (unos 30 días), cookie de participación de invitado (caduca unas 24 horas tras la actividad), cookie de estado OAuth (unos 10 minutos) y preferencias en el localStorage del navegador (idioma, tema, historial de consultas, etc.).`), () => /** @type {LocalizedString} */ (`Cookie とローカルストレージ：ログインセッション cookie（約 30 日）、ゲスト参加 cookie（アクティビティ終了後約 24 時間で無効）、OAuth state cookie（約 10 分）、およびブラウザ localStorage の設定（言語、テーマ、検索履歴など）。`)));
export { privacy_collect_cookies as "privacy_collect_cookies" };

/** @typedef {{}} Privacy_Collect_DialogueInputs */

/**
* | output |
* | --- |
* | "Conversation records: what you say to the AI Socrates (including voice-transcribed text), the classroom and topic it belongs to, and the reports generated fr..." |
**/
const privacy_collect_dialogue = /** @type {__ParaglideOptionalMessage<Privacy_Collect_DialogueInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_collect_dialogue", () => /** @type {LocalizedString} */ (`對話紀錄：你與 AI 蘇格拉底的對話內容（含語音轉寫文字）、所屬教室與議題，以及據此產生的報告（論點總結、思辨表現、認真度、立場落點與假名對照）。`), () => /** @type {LocalizedString} */ (`Conversation records: what you say to the AI Socrates (including voice-transcribed text), the classroom and topic it belongs to, and the reports generated from it (argument summaries, critical-thinking indicators, engagement, stance positions and pseudonym mapping).`), () => /** @type {LocalizedString} */ (`Registros de conversación: lo que dices al Sócrates de IA (incluido el texto transcrito de la voz), el aula y el tema a los que pertenece, y los informes generados a partir de ello (resumen de argumentos, indicadores de pensamiento, dedicación, posturas y correspondencia de seudónimos).`), () => /** @type {LocalizedString} */ (`会話記録：AI ソクラテスとの会話内容（音声の文字起こしを含む）、所属する教室とトピック、およびそれらから生成されるレポート（論点の要約、思辨パフォーマンス、真剣度、立場の位置、仮名の対応表）。`)));
export { privacy_collect_dialogue as "privacy_collect_dialogue" };

/** @typedef {{}} Privacy_Collect_IntroInputs */

/**
* | output |
* | --- |
* | "Depending on how you use the service, we may process the following categories of personal data:" |
**/
const privacy_collect_intro = /** @type {__ParaglideOptionalMessage<Privacy_Collect_IntroInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_collect_intro", () => /** @type {LocalizedString} */ (`依你使用本服務的方式，我們可能處理以下類別的個人資料：`), () => /** @type {LocalizedString} */ (`Depending on how you use the service, we may process the following categories of personal data:`), () => /** @type {LocalizedString} */ (`Según cómo uses el servicio, podemos tratar las siguientes categorías de datos personales:`), () => /** @type {LocalizedString} */ (`本サービスの利用方法に応じて、以下のカテゴリーの個人データを処理することがあります：`)));
export { privacy_collect_intro as "privacy_collect_intro" };

/** @typedef {{}} Privacy_Collect_IpInputs */

/**
* | output |
* | --- |
* | "IP address: used only as short-lived rate-limit counters for traffic control and abuse prevention." |
**/
const privacy_collect_ip = /** @type {__ParaglideOptionalMessage<Privacy_Collect_IpInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_collect_ip", () => /** @type {LocalizedString} */ (`IP 位址：僅以短期限流計數用於流量限額與濫用防護。`), () => /** @type {LocalizedString} */ (`IP address: used only as short-lived rate-limit counters for traffic control and abuse prevention.`), () => /** @type {LocalizedString} */ (`Dirección IP: se usa solo como contadores de limitación de tráfico de corta duración, para el control de tráfico y la prevención de abusos.`), () => /** @type {LocalizedString} */ (`IP アドレス：短期限のレート制限カウンターとしてのみ、トラフィック制限と不正利用防止に使用します。`)));
export { privacy_collect_ip as "privacy_collect_ip" };

/** @typedef {{}} Privacy_Collect_SsoInputs */

/**
* | output |
* | --- |
* | "Third-party sign-in (Google/Facebook): the user id, name and email returned by that platform; the access token used for sign-in is discarded immediately and ..." |
**/
const privacy_collect_sso = /** @type {__ParaglideOptionalMessage<Privacy_Collect_SsoInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_collect_sso", () => /** @type {LocalizedString} */ (`第三方登入（Google／Facebook）：該平台回傳的使用者編號、名稱與 email；登入用的 access token 用完即棄，不會儲存。`), () => /** @type {LocalizedString} */ (`Third-party sign-in (Google/Facebook): the user id, name and email returned by that platform; the access token used for sign-in is discarded immediately and never stored.`), () => /** @type {LocalizedString} */ (`Inicio de sesión externo (Google/Facebook): el identificador de usuario, el nombre y el correo que devuelve esa plataforma; el access token usado para iniciar sesión se descarta al instante y nunca se guarda.`), () => /** @type {LocalizedString} */ (`第三者ログイン（Google／Facebook）：そのプラットフォームから返されるユーザー番号、名前、email。ログイン用の access token は使用後すぐに破棄され、保存されません。`)));
export { privacy_collect_sso as "privacy_collect_sso" };

/** @typedef {{}} Privacy_Collect_TitleInputs */

/**
* | output |
* | --- |
* | "What data we collect" |
**/
const privacy_collect_title = /** @type {__ParaglideOptionalMessage<Privacy_Collect_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_collect_title", () => /** @type {LocalizedString} */ (`我們蒐集哪些資料`), () => /** @type {LocalizedString} */ (`What data we collect`), () => /** @type {LocalizedString} */ (`Qué datos recopilamos`), () => /** @type {LocalizedString} */ (`収集するデータ`)));
export { privacy_collect_title as "privacy_collect_title" };

/** @typedef {{}} Privacy_Collect_UsageInputs */

/**
* | output |
* | --- |
* | "Usage records: time, provider, model, tokens and cost of model requests (no conversation content), plus violation and off-topic flags." |
**/
const privacy_collect_usage = /** @type {__ParaglideOptionalMessage<Privacy_Collect_UsageInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_collect_usage", () => /** @type {LocalizedString} */ (`使用紀錄：模型請求的時間、供應商、模型、token 與費用（不含對話內容），以及違規與偏題標記。`), () => /** @type {LocalizedString} */ (`Usage records: time, provider, model, tokens and cost of model requests (no conversation content), plus violation and off-topic flags.`), () => /** @type {LocalizedString} */ (`Registros de uso: hora, proveedor, modelo, tokens y coste de las solicitudes al modelo (sin contenido de la conversación), además de las marcas de incumplimiento y desvío de tema.`), () => /** @type {LocalizedString} */ (`利用記録：モデルリクエストの時刻、プロバイダー、モデル、トークン、費用（会話内容は含まない）、および違反・脱線のフラグ。`)));
export { privacy_collect_usage as "privacy_collect_usage" };

/** @typedef {{}} Privacy_Collect_VoiceInputs */

/**
* | output |
* | --- |
* | "Voice: a push-to-talk recording is sent for speech recognition in real time and is not kept after transcription; read-aloud sends the reply text out for spee..." |
**/
const privacy_collect_voice = /** @type {__ParaglideOptionalMessage<Privacy_Collect_VoiceInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_collect_voice", () => /** @type {LocalizedString} */ (`語音：按住說話的錄音會即時送出語音辨識，轉寫後不保留錄音；朗讀功能會把回覆文字送出合成語音。`), () => /** @type {LocalizedString} */ (`Voice: a push-to-talk recording is sent for speech recognition in real time and is not kept after transcription; read-aloud sends the reply text out for speech synthesis.`), () => /** @type {LocalizedString} */ (`Voz: la grabación de hablar pulsando un botón se envía en tiempo real para el reconocimiento de voz y no se conserva tras la transcripción; la lectura en voz alta envía el texto de la respuesta para sintetizar el audio.`), () => /** @type {LocalizedString} */ (`音声：押して話す録音はリアルタイムで音声認識に送信され、文字起こし後に録音は保持されません。読み上げ機能は返信テキストを音声合成に送信します。`)));
export { privacy_collect_voice as "privacy_collect_voice" };

/** @typedef {{ email: NonNullable<unknown> }} Privacy_Delete_BodyInputs */

/**
* | output |
* | --- |
* | "To delete your account and related personal data: sign in and open the Delete account card in the Account section of Settings, complete re-authentication and..." |
**/
const privacy_delete_body = /** @type {__ParaglideMessage<Privacy_Delete_BodyInputs>} */ (/* @__PURE__ */ __paraglideMessage("privacy_delete_body", i => /** @type {LocalizedString} */ (`刪除帳號與相關個人資料：登入後前往「設定」→「帳號」區塊的「刪除帳號」卡片，完成身分再驗證並確認後立即刪除（詳細步驟見 /data-deletion）。若無法登入，請來信 ${i?.email}，我們會於確認身分後在合理期間內刪除。`), i => /** @type {LocalizedString} */ (`To delete your account and related personal data: sign in and open the Delete account card in the Account section of Settings, complete re-authentication and confirm — deletion takes effect immediately (see /data-deletion for step-by-step instructions). If you cannot sign in, email ${i?.email}; we will verify your identity and delete within a reasonable period.`), i => /** @type {LocalizedString} */ (`Para eliminar tu cuenta y los datos personales asociados: inicia sesión y abre la tarjeta Eliminar cuenta en la sección Cuenta de Ajustes, completa la reverificación de identidad y confirma — la eliminación surte efecto de inmediato (consulta /data-deletion para los pasos detallados). Si no puedes iniciar sesión, escribe a ${i?.email}; verificaremos tu identidad y eliminaremos en un plazo razonable.`), i => /** @type {LocalizedString} */ (`アカウントと関連する個人データの削除：ログイン後、「設定」→「アカウント」セクションの「アカウント削除」カードを開き、本人再認証を完了して確認すると即座に削除されます（詳しい手順は /data-deletion を参照）。ログインできない場合は ${i?.email} までご連絡ください。本人確認のうえ、合理的な期間内に削除します。`)));
export { privacy_delete_body as "privacy_delete_body" };

/** @typedef {{}} Privacy_Delete_ClassroomInputs */

/**
* | output |
* | --- |
* | "Conversations and reports inside a classroom: ask the teacher, or request by email." |
**/
const privacy_delete_classroom = /** @type {__ParaglideOptionalMessage<Privacy_Delete_ClassroomInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_delete_classroom", () => /** @type {LocalizedString} */ (`教室內的對話與報告：請向授課老師提出，或來信申請。`), () => /** @type {LocalizedString} */ (`Conversations and reports inside a classroom: ask the teacher, or request by email.`), () => /** @type {LocalizedString} */ (`Conversaciones e informes dentro de un aula: pídelo al docente o solicítalo por correo.`), () => /** @type {LocalizedString} */ (`教室内の会話とレポート：担当教師に申し出るか、メールで申請してください。`)));
export { privacy_delete_classroom as "privacy_delete_classroom" };

/** @typedef {{}} Privacy_Delete_SsoInputs */

/**
* | output |
* | --- |
* | "Google/Facebook users: you can also revoke the authorization on each platform. Afterwards you can no longer sign in that way; deletion of the data we store s..." |
**/
const privacy_delete_sso = /** @type {__ParaglideOptionalMessage<Privacy_Delete_SsoInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_delete_sso", () => /** @type {LocalizedString} */ (`Google／Facebook 使用者：亦可在各該平台撤銷對本服務的授權；撤銷後將無法再以該方式登入，本服務保存的資料刪除仍依上述流程辦理。`), () => /** @type {LocalizedString} */ (`Google/Facebook users: you can also revoke the authorization on each platform. Afterwards you can no longer sign in that way; deletion of the data we store still follows the process above.`), () => /** @type {LocalizedString} */ (`Usuarios de Google/Facebook: también puedes revocar la autorización en cada plataforma. Después no podrás iniciar sesión por esa vía; la eliminación de los datos que guardamos sigue el proceso indicado arriba.`), () => /** @type {LocalizedString} */ (`Google／Facebook ユーザー：各プラットフォームで本サービスへの認可を取り消すこともできます。取り消し後はその方法でログインできなくなりますが、本サービスが保存するデータの削除は上記の手順に従います。`)));
export { privacy_delete_sso as "privacy_delete_sso" };

/** @typedef {{}} Privacy_Delete_TitleInputs */

/**
* | output |
* | --- |
* | "How to request deletion" |
**/
const privacy_delete_title = /** @type {__ParaglideOptionalMessage<Privacy_Delete_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_delete_title", () => /** @type {LocalizedString} */ (`資料刪除的申請方式`), () => /** @type {LocalizedString} */ (`How to request deletion`), () => /** @type {LocalizedString} */ (`Cómo solicitar la eliminación`), () => /** @type {LocalizedString} */ (`データ削除の申請方法`)));
export { privacy_delete_title as "privacy_delete_title" };

/** @typedef {{}} Privacy_IntroInputs */

/**
* | output |
* | --- |
* | "This policy describes what personal data this service collects, how it is used and stored, and your rights." |
**/
const privacy_intro = /** @type {__ParaglideOptionalMessage<Privacy_IntroInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_intro", () => /** @type {LocalizedString} */ (`本政策說明本服務蒐集、利用與儲存哪些個人資料，以及你的權利與行使方式。`), () => /** @type {LocalizedString} */ (`This policy describes what personal data this service collects, how it is used and stored, and your rights.`), () => /** @type {LocalizedString} */ (`Esta política describe qué datos personales recopila este servicio, cómo los utiliza y almacena, y tus derechos.`), () => /** @type {LocalizedString} */ (`本ポリシーは、本サービスがどのような個人データを収集・利用・保存するか、およびあなたの権利と行使方法を説明します。`)));
export { privacy_intro as "privacy_intro" };

/** @typedef {{}} Privacy_Minors_BodyInputs */

/**
* | output |
* | --- |
* | "This service is designed for classroom teaching; minors are encouraged to use it with the knowledge of their teacher and legal guardian. Guardians may reques..." |
**/
const privacy_minors_body = /** @type {__ParaglideOptionalMessage<Privacy_Minors_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_minors_body", () => /** @type {LocalizedString} */ (`本服務為課堂教學場景設計，建議未成年人在老師與法定代理人知悉下使用。監護人如需查詢或刪除未成年人的資料，請依上述聯絡方式辦理。`), () => /** @type {LocalizedString} */ (`This service is designed for classroom teaching; minors are encouraged to use it with the knowledge of their teacher and legal guardian. Guardians may request access to or deletion of a minor's data through the contact above.`), () => /** @type {LocalizedString} */ (`Este servicio está pensado para la enseñanza en el aula; se recomienda que los menores lo usen con conocimiento de su docente y de su representante legal. Los tutores pueden solicitar el acceso a los datos de un menor o su eliminación por el contacto indicado arriba.`), () => /** @type {LocalizedString} */ (`本サービスは教室での授業を想定して設計されています。未成年者は教師と法定代理人の認識のもとで利用することをお勧めします。保護者の方が未成年者のデータの照会や削除を希望する場合は、上記の連絡方法でお手続きください。`)));
export { privacy_minors_body as "privacy_minors_body" };

/** @typedef {{}} Privacy_Minors_TitleInputs */

/**
* | output |
* | --- |
* | "Use by minors" |
**/
const privacy_minors_title = /** @type {__ParaglideOptionalMessage<Privacy_Minors_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_minors_title", () => /** @type {LocalizedString} */ (`未成年人使用`), () => /** @type {LocalizedString} */ (`Use by minors`), () => /** @type {LocalizedString} */ (`Uso por menores`), () => /** @type {LocalizedString} */ (`未成年者の利用`)));
export { privacy_minors_title as "privacy_minors_title" };

/** @typedef {{}} Privacy_Operator_BodyInputs */

/**
* | output |
* | --- |
* | "This service is built and operated by the Enji (Socratic Dialogue Classroom) operations team at socrates.g36maid.dev." |
**/
const privacy_operator_body = /** @type {__ParaglideOptionalMessage<Privacy_Operator_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_operator_body", () => /** @type {LocalizedString} */ (`本服務由 Enji（詰問教室）營運團隊建置與營運，網址為 socrates.g36maid.dev。`), () => /** @type {LocalizedString} */ (`This service is built and operated by the Enji (Socratic Dialogue Classroom) operations team at socrates.g36maid.dev.`), () => /** @type {LocalizedString} */ (`Este servicio lo crea y opera el equipo de Enji (Aula de diálogo socrático) en socrates.g36maid.dev.`), () => /** @type {LocalizedString} */ (`本サービスは Enji（詰問教室）運営チームが構築・運営しており、URL は socrates.g36maid.dev です。`)));
export { privacy_operator_body as "privacy_operator_body" };

/** @typedef {{ email: NonNullable<unknown> }} Privacy_Operator_ContactInputs */

/**
* | output |
* | --- |
* | "For any question about this policy or your personal data, email {email}, or reach out through your teacher." |
**/
const privacy_operator_contact = /** @type {__ParaglideMessage<Privacy_Operator_ContactInputs>} */ (/* @__PURE__ */ __paraglideMessage("privacy_operator_contact", i => /** @type {LocalizedString} */ (`如對本政策或你的個人資料有任何問題，請來信 ${i?.email}，或請任課老師轉達。`), i => /** @type {LocalizedString} */ (`For any question about this policy or your personal data, email ${i?.email}, or reach out through your teacher.`), i => /** @type {LocalizedString} */ (`Si tienes dudas sobre esta política o sobre tus datos personales, escribe a ${i?.email} o comunícate a través de tu docente.`), i => /** @type {LocalizedString} */ (`本ポリシーまたはあなたの個人データについてご質問がある場合は、${i?.email} までご連絡いただくか、担当の教師を通じてお伝えください。`)));
export { privacy_operator_contact as "privacy_operator_contact" };

/** @typedef {{}} Privacy_Operator_TitleInputs */

/**
* | output |
* | --- |
* | "Operator and contact" |
**/
const privacy_operator_title = /** @type {__ParaglideOptionalMessage<Privacy_Operator_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_operator_title", () => /** @type {LocalizedString} */ (`營運者與聯絡方式`), () => /** @type {LocalizedString} */ (`Operator and contact`), () => /** @type {LocalizedString} */ (`Responsable y contacto`), () => /** @type {LocalizedString} */ (`運営者と連絡方法`)));
export { privacy_operator_title as "privacy_operator_title" };

/** @typedef {{}} Privacy_Period_BodyInputs */

/**
* | output |
* | --- |
* | "Account data is kept while the account exists; conversations and reports while their classroom and activity exist; guest participation information expires af..." |
**/
const privacy_period_body = /** @type {__ParaglideOptionalMessage<Privacy_Period_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_period_body", () => /** @type {LocalizedString} */ (`帳號資料於帳號存續期間保留；對話紀錄與報告於所屬教室與活動存續期間保留；訪客參與資訊於活動結束後失效。各 cookie 期限如前述。可隨時依下述方式申請刪除。`), () => /** @type {LocalizedString} */ (`Account data is kept while the account exists; conversations and reports while their classroom and activity exist; guest participation information expires after the activity ends. Cookie lifetimes are listed above. You can request deletion at any time as described below.`), () => /** @type {LocalizedString} */ (`Los datos de la cuenta se conservan mientras la cuenta exista; las conversaciones y los informes, mientras existan su aula y su actividad; la información de participación de invitado caduca cuando termina la actividad. Los plazos de las cookies están indicados más arriba. Puedes solicitar la eliminación en cualquier momento como se describe abajo.`), () => /** @type {LocalizedString} */ (`アカウントデータはアカウントの存続期間中保持されます。会話記録とレポートは所属する教室とアクティビティの存続期間中保持されます。ゲスト参加情報はアクティビティ終了後に無効になります。各 cookie の期限は前述のとおりです。下記の方法でいつでも削除を申請できます。`)));
export { privacy_period_body as "privacy_period_body" };

/** @typedef {{}} Privacy_Period_TitleInputs */

/**
* | output |
* | --- |
* | "Retention period, region, recipients and manner of use" |
**/
const privacy_period_title = /** @type {__ParaglideOptionalMessage<Privacy_Period_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_period_title", () => /** @type {LocalizedString} */ (`利用期間、地區、對象與方式`), () => /** @type {LocalizedString} */ (`Retention period, region, recipients and manner of use`), () => /** @type {LocalizedString} */ (`Plazo, región, destinatarios y forma de utilización`), () => /** @type {LocalizedString} */ (`利用期間・地域・対象・方法`)));
export { privacy_period_title as "privacy_period_title" };

/** @typedef {{}} Privacy_Purpose_OpsInputs */

/**
* | output |
* | --- |
* | "Service operations: usage statistics and quota alerts (sent to teachers and admins), troubleshooting and quality improvement." |
**/
const privacy_purpose_ops = /** @type {__ParaglideOptionalMessage<Privacy_Purpose_OpsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_purpose_ops", () => /** @type {LocalizedString} */ (`服務營運：用量統計與額度警示（寄給老師與管理員）、錯誤排查與品質改善。`), () => /** @type {LocalizedString} */ (`Service operations: usage statistics and quota alerts (sent to teachers and admins), troubleshooting and quality improvement.`), () => /** @type {LocalizedString} */ (`Operación del servicio: estadísticas de uso y avisos de cuota (enviados a docentes y administradores), diagnóstico de errores y mejoras de calidad.`), () => /** @type {LocalizedString} */ (`サービス運営：利用統計と割り当て警告（教師と管理者へ送信）、エラー調査と品質改善。`)));
export { privacy_purpose_ops as "privacy_purpose_ops" };

/** @typedef {{}} Privacy_Purpose_SecurityInputs */

/**
* | output |
* | --- |
* | "Account and service security: sign-in verification, sending verification and password-reset emails, rate limiting and abuse prevention." |
**/
const privacy_purpose_security = /** @type {__ParaglideOptionalMessage<Privacy_Purpose_SecurityInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_purpose_security", () => /** @type {LocalizedString} */ (`帳號與服務安全：登入驗證、寄送驗證信與密碼重設信、流量限額與濫用防護。`), () => /** @type {LocalizedString} */ (`Account and service security: sign-in verification, sending verification and password-reset emails, rate limiting and abuse prevention.`), () => /** @type {LocalizedString} */ (`Seguridad de la cuenta y del servicio: verificación del inicio de sesión, envío de correos de verificación y de restablecimiento, límites de tráfico y prevención de abusos.`), () => /** @type {LocalizedString} */ (`アカウントとサービスの安全：ログイン認証、確認メールとパスワードリセットメールの送信、レート制限と不正利用防止。`)));
export { privacy_purpose_security as "privacy_purpose_security" };

/** @typedef {{}} Privacy_Purpose_ServiceInputs */

/**
* | output |
* | --- |
* | "Providing the dialogue, report and classroom features: processing your messages and voice, generating reports, and running classrooms." |
**/
const privacy_purpose_service = /** @type {__ParaglideOptionalMessage<Privacy_Purpose_ServiceInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_purpose_service", () => /** @type {LocalizedString} */ (`提供對話、報告與教室功能：處理你的訊息與語音、產生報告、維持教室運作。`), () => /** @type {LocalizedString} */ (`Providing the dialogue, report and classroom features: processing your messages and voice, generating reports, and running classrooms.`), () => /** @type {LocalizedString} */ (`Prestar las funciones de diálogo, informes y aulas: procesar tus mensajes y tu voz, generar informes y mantener el aula en funcionamiento.`), () => /** @type {LocalizedString} */ (`対話・レポート・教室機能の提供：メッセージと音声の処理、レポートの生成、教室の運営維持。`)));
export { privacy_purpose_service as "privacy_purpose_service" };

/** @typedef {{}} Privacy_Purpose_TitleInputs */

/**
* | output |
* | --- |
* | "Purposes of processing" |
**/
const privacy_purpose_title = /** @type {__ParaglideOptionalMessage<Privacy_Purpose_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("privacy_purpose_title", () => /** @type {LocalizedString} */ (`蒐集目的與利用方式`), () => /** @type {LocalizedString} */ (`Purposes of processing`), () => /** @type {LocalizedString} */ (`Finalidades del tratamiento`), () => /** @type {LocalizedString} */ (`収集目的と利用方法`)));
export { privacy_purpose_title as "privacy_purpose_title" };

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