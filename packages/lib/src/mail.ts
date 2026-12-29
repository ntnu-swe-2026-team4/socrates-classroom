import type { Lang, QuotaWindowKind } from "@socrates/contract";
import type { EmailMessageBuilder, SendEmailBinding } from "./mail-types";

export interface MailPath {
  SEND_EMAIL?: SendEmailBinding;
  ALERT_FROM_EMAIL?: string;
}

export interface QuotaAlertEmail {
  to: string;
  lang: Lang;
  teacherName: string;
  provider: string;
  threshold: number;
  spend: string;
  quota: string;
  window: QuotaWindowKind;
}

interface QuotaWindowCopy {
  quotaAdj: Record<Lang, string>;
  usage: Record<Lang, string>;
  once: Record<Lang, string>;
}

const QUOTA_WINDOW_COPY: Record<QuotaWindowKind, QuotaWindowCopy> = {
  monthly: {
    quotaAdj: { zh: "每月", en: "monthly", es: "mensual", ja: "月次" },
    usage: { zh: "本月累計用量", en: "this month", es: "este mes", ja: "今月の累計使用量" },
    once: {
      zh: "同一水位本月只會提醒一次，下個月自動重置。",
      en: "Each threshold is announced once per month and resets next month.",
      es: "Cada nivel se avisa una sola vez al mes y se reinicia el mes que viene.",
      ja: "同じ水位の通知は月に1回だけ送られ、来月自動的にリセットされます。",
    },
  },
  weekly: {
    quotaAdj: { zh: "每週", en: "weekly", es: "semanal", ja: "週次" },
    usage: { zh: "本週累計用量", en: "this week", es: "esta semana", ja: "今週の累計使用量" },
    once: {
      zh: "同一水位每週只會提醒一次，下週自動重置。",
      en: "Each threshold is announced once per week and resets next week.",
      es: "Cada nivel se avisa una sola vez a la semana y se reinicia la semana que viene.",
      ja: "同じ水位の通知は週に1回だけ送られ、来週自動的にリセットされます。",
    },
  },
  rolling7d: {
    quotaAdj: { zh: "7 天滾動", en: "rolling 7-day", es: "móvil de 7 días", ja: "7日間ローリング" },
    usage: {
      zh: "近 7 天累計用量",
      en: "over the rolling 7 days",
      es: "en los últimos 7 días",
      ja: "直近7日間の累計使用量",
    },
    once: {
      zh: "同一水位每天只會提醒一次，隔日自動重置。",
      en: "Each threshold is announced once per day and resets the next day.",
      es: "Cada nivel se avisa una sola vez al día y se reinicia al día siguiente.",
      ja: "同じ水位の通知は1日1回だけ送られ、翌日に自動的にリセットされます。",
    },
  },
};

const money = (value: string) => `$${value}`;

const SUBJECT: Record<Lang, (provider: string, threshold: number, window: QuotaWindowKind) => string> = {
  zh: (provider, threshold) => `【蘇格拉底教室】${provider} 額度已達 ${threshold}%`,
  en: (provider, threshold, window) =>
    `[Socrates Classroom] ${provider} usage at ${threshold}% of the ${QUOTA_WINDOW_COPY[window].quotaAdj.en} quota`,
  es: (provider, threshold, window) =>
    `[Aula de Sócrates] ${provider} al ${threshold}% de la cuota ${QUOTA_WINDOW_COPY[window].quotaAdj.es}`,
  ja: (provider, threshold, window) =>
    `【ソクラテス教室】${provider} の使用量が${QUOTA_WINDOW_COPY[window].quotaAdj.ja}クォータの ${threshold}% に達しました`,
};

const BODY: Record<Lang, (alert: Omit<QuotaAlertEmail, "to" | "lang">) => string> = {
  zh: (alert) => {
    const copy = QUOTA_WINDOW_COPY[alert.window];
    return (
      `${alert.teacherName} 老師您好：\n\n` +
      `您在蘇格拉底教室的 ${alert.provider} 帳號，${copy.usage.zh}約 ${money(alert.spend)}／額度 ${money(alert.quota)}（${alert.threshold}%）。\n` +
      `${copy.once.zh}\n` +
      `調整額度請到設定頁的 Teacher keys。\n`
    );
  },
  en: (alert) => {
    const copy = QUOTA_WINDOW_COPY[alert.window];
    return (
      `Hello ${alert.teacherName},\n\n` +
      `Your ${alert.provider} account in Socrates Classroom has used about ${money(alert.spend)} of its ${money(alert.quota)} ${copy.quotaAdj.en} quota (${alert.threshold}%).\n` +
      `${copy.once.en}\n` +
      `Adjust the quota on the Teacher keys card in Settings.\n`
    );
  },
  es: (alert) => {
    const copy = QUOTA_WINDOW_COPY[alert.window];
    return (
      `Hola, ${alert.teacherName}:\n\n` +
      `Tu cuenta de ${alert.provider} en el Aula de Sócrates ha usado unos ${money(alert.spend)} de su cuota ${copy.quotaAdj.es} de ${money(alert.quota)} (${alert.threshold}%).\n` +
      `${copy.once.es}\n` +
      `Ajusta la cuota en la tarjeta Teacher keys de Ajustes.\n`
    );
  },
  ja: (alert) => {
    const copy = QUOTA_WINDOW_COPY[alert.window];
    return (
      `${alert.teacherName} 先生\n\n` +
      `ソクラテス教室の ${alert.provider} アカウントの${copy.usage.ja}は約 ${money(alert.spend)}／クォータ ${money(alert.quota)}（${alert.threshold}%）です。\n` +
      `${copy.once.ja}\n` +
      `クォータの変更は設定ページの Teacher keys カードから行えます。\n`
    );
  },
};

export interface PasswordResetEmail {
  to: string;
  lang: Lang;
  link: string;
  minutes: number;
}

const RESET_SUBJECT: Record<Lang, string> = {
  zh: "【蘇格拉底教室】重設密碼",
  en: "[Socrates Classroom] Reset your password",
  es: "[Aula de Sócrates] Restablece tu contraseña",
  ja: "【ソクラテス教室】パスワードの再設定",
};

const RESET_BODY: Record<Lang, (mail: Omit<PasswordResetEmail, "to" | "lang">) => string> = {
  zh: (mail) =>
    `您好：\n\n` +
    `我們收到重設蘇格拉底教室密碼的申請。請在 ${mail.minutes} 分鐘內開啟以下連結設定新密碼：\n` +
    `${mail.link}\n\n` +
    `如果不是您本人申請，可以忽略這封信，您的密碼不會改變。\n`,
  en: (mail) =>
    `Hello,\n\n` +
    `We received a request to reset your Socrates Classroom password. Open this link within ${mail.minutes} minutes to choose a new one:\n` +
    `${mail.link}\n\n` +
    `If you did not ask for this, you can ignore this email; your password will not change.\n`,
  es: (mail) =>
    `Hola:\n\n` +
    `Recibimos una solicitud para restablecer tu contraseña del Aula de Sócrates. Abre este enlace en los próximos ${mail.minutes} minutos para elegir una nueva:\n` +
    `${mail.link}\n\n` +
    `Si no la solicitaste, puedes ignorar este correo; tu contraseña no cambiará.\n`,
  ja: (mail) =>
    `こんにちは\n\n` +
    `ソクラテス教室のパスワード再設定の申請を受け付けました。${mail.minutes} 分以内に以下のリンクを開いて新しいパスワードを設定してください：\n` +
    `${mail.link}\n\n` +
    `心当たりがない場合は、このメールを無視してください。パスワードは変更されません。\n`,
};

export interface EmailVerificationEmail {
  to: string;
  lang: Lang;
  link: string;
  hours: number;
}

const VERIFY_SUBJECT: Record<Lang, string> = {
  zh: "【蘇格拉底教室】請驗證你的信箱",
  en: "[Socrates Classroom] Verify your email address",
  es: "[Aula de Sócrates] Verifica tu correo electrónico",
  ja: "【ソクラテス教室】メールアドレスの検証をお願いします",
};

const VERIFY_BODY: Record<Lang, (mail: Omit<EmailVerificationEmail, "to" | "lang">) => string> = {
  zh: (mail) =>
    `你好：\n\n` +
    `這個信箱剛被用來註冊蘇格拉底教室。請在 ${mail.hours} 小時內開啟以下連結，證明這個信箱是你的：\n` +
    `${mail.link}\n\n` +
    `在你開啟連結之前，這個信箱都不算完成驗證。如果註冊的人不是你，忽略這封信就好，這個信箱會維持未驗證。\n`,
  en: (mail) =>
    `Hello,\n\n` +
    `This address was just used to sign up for Socrates Classroom. Open this link within ${mail.hours} hours to show that the address is yours:\n` +
    `${mail.link}\n\n` +
    `Until you open it, the address counts as unverified. If you did not sign up, you can ignore this email; the address stays unverified.\n`,
  es: (mail) =>
    `Hola:\n\n` +
    `Esta dirección se acaba de usar para crear una cuenta en el Aula de Sócrates. Abre este enlace en las próximas ${mail.hours} horas para demostrar que la dirección es tuya:\n` +
    `${mail.link}\n\n` +
    `Hasta que lo abras, la dirección cuenta como no verificada. Si no te registraste tú, puedes ignorar este correo; la dirección seguirá sin verificar.\n`,
  ja: (mail) =>
    `こんにちは\n\n` +
    `このメールアドレスがソクラテス教室への登録に使われました。${mail.hours} 時間以内に以下のリンクを開いて、このアドレスがあなたのものであることを確認してください：\n` +
    `${mail.link}\n\n` +
    `リンクを開くまで、このアドレスは未検証のままです。登録に心当たりがない場合は、このメールを無視してください。アドレスは未検証のままになります。\n`,
};

export async function sendEmailVerificationEmail(path: MailPath, mail: EmailVerificationEmail): Promise<void> {
  if (!path.SEND_EMAIL || !path.ALERT_FROM_EMAIL) throw new Error("email_path_missing");
  await path.SEND_EMAIL.send({
    to: mail.to,
    from: path.ALERT_FROM_EMAIL,
    subject: VERIFY_SUBJECT[mail.lang],
    text: VERIFY_BODY[mail.lang](mail),
  });
}

export async function sendPasswordResetEmail(path: MailPath, mail: PasswordResetEmail): Promise<void> {
  if (!path.SEND_EMAIL || !path.ALERT_FROM_EMAIL) throw new Error("email_path_missing");
  await path.SEND_EMAIL.send({
    to: mail.to,
    from: path.ALERT_FROM_EMAIL,
    subject: RESET_SUBJECT[mail.lang],
    text: RESET_BODY[mail.lang](mail),
  });
}

export interface EmailChangeVerifyEmail {
  to: string;
  lang: Lang;
  name: string;
  link: string;
  minutes: number;
}

const CHANGE_VERIFY_SUBJECT: Record<Lang, string> = {
  zh: "【蘇格拉底教室】確認信箱變更",
  en: "[Socrates Classroom] Confirm your email change",
  es: "[Aula de Sócrates] Confirma el cambio de correo",
  ja: "【ソクラテス教室】メールアドレス変更の確認",
};

const CHANGE_VERIFY_BODY: Record<Lang, (mail: Omit<EmailChangeVerifyEmail, "to" | "lang">) => string> = {
  zh: (mail) =>
    `你好：\n\n` +
    `帳號「${mail.name}」要求把蘇格拉底教室的登入信箱改成這個地址。請在 ${mail.minutes} 分鐘內開啟以下連結完成變更：\n` +
    `${mail.link}\n\n` +
    `驗證之後，這個地址就可以用來登入該帳號，也會收到該帳號的密碼重設信。在你開啟連結之前，帳號不會有任何變動。\n` +
    `如果這不是你申請的，忽略這封信即可。\n`,
  en: (mail) =>
    `Hello,\n\n` +
    `The Socrates Classroom account "${mail.name}" asked to change its sign-in email to this address. Open this link within ${mail.minutes} minutes to confirm:\n` +
    `${mail.link}\n\n` +
    `After you confirm, this address can sign in to that account and receives its password reset emails. Until you open the link, the account stays unchanged.\n` +
    `If you did not request this, just ignore this email.\n`,
  es: (mail) =>
    `Hola:\n\n` +
    `La cuenta «${mail.name}» del Aula de Sócrates pidió cambiar su correo de acceso a esta dirección. Abre este enlace en los próximos ${mail.minutes} minutos para confirmar:\n` +
    `${mail.link}\n\n` +
    `Después de confirmar, esta dirección podrá iniciar sesión en esa cuenta y recibirá sus correos de restablecimiento. Hasta que abras el enlace, la cuenta no cambia.\n` +
    `Si no lo solicitaste, ignora este correo.\n`,
  ja: (mail) =>
    `こんにちは\n\n` +
    `ソクラテス教室のアカウント「${mail.name}」が、サインイン用メールアドレスをこのアドレスに変更するよう申請しました。${mail.minutes} 分以内に以下のリンクを開いて変更を完了してください：\n` +
    `${mail.link}\n\n` +
    `確認後、このアドレスでそのアカウントにサインインできるようになり、パスワード再設定のメールもこちらに届きます。リンクを開くまで、アカウントは変更されません。\n` +
    `心当たりがない場合は、このメールを無視してください。\n`,
};

const BIND_VERIFY_SUBJECT: Record<Lang, string> = {
  zh: "【蘇格拉底教室】確認把這個信箱加為登入方式",
  en: "[Socrates Classroom] Confirm adding this email as a sign-in method",
  es: "[Aula de Sócrates] Confirma añadir este correo como método de acceso",
  ja: "【ソクラテス教室】サインイン方法へのメールアドレス追加の確認",
};

const BIND_VERIFY_BODY: Record<Lang, (mail: Omit<EmailChangeVerifyEmail, "to" | "lang">) => string> = {
  zh: (mail) =>
    `你好：\n\n` +
    `帳號「${mail.name}」要求把這個地址加為蘇格拉底教室的登入信箱。請在 ${mail.minutes} 分鐘內開啟以下連結完成綁定：\n` +
    `${mail.link}\n\n` +
    `驗證之後，這個地址就可以用來登入該帳號，也會收到該帳號的密碼重設信。在你開啟連結之前，這個地址不屬於任何帳號，你仍然可以用它自行註冊。\n` +
    `如果這不是你申請的，請不要開啟連結，忽略這封信即可。\n`,
  en: (mail) =>
    `Hello,\n\n` +
    `The Socrates Classroom account "${mail.name}" asked to add this address as its sign-in email. Open this link within ${mail.minutes} minutes to confirm:\n` +
    `${mail.link}\n\n` +
    `After you confirm, this address can sign in to that account and receives its password reset emails. Until you open the link, the address belongs to no account and you can still sign up with it yourself.\n` +
    `If you did not request this, do not open the link; just ignore this email.\n`,
  es: (mail) =>
    `Hola:\n\n` +
    `La cuenta «${mail.name}» del Aula de Sócrates pidió añadir esta dirección como su correo de acceso. Abre este enlace en los próximos ${mail.minutes} minutos para confirmar:\n` +
    `${mail.link}\n\n` +
    `Después de confirmar, esta dirección podrá iniciar sesión en esa cuenta y recibirá sus correos de restablecimiento. Hasta que abras el enlace, la dirección no pertenece a ninguna cuenta y puedes registrarte con ella tú mismo.\n` +
    `Si no lo solicitaste, no abras el enlace; ignora este correo.\n`,
  ja: (mail) =>
    `こんにちは\n\n` +
    `ソクラテス教室のアカウント「${mail.name}」が、このアドレスをサインイン用メールアドレスとして追加するよう申請しました。${mail.minutes} 分以内に以下のリンクを開いて紐付けを完了してください：\n` +
    `${mail.link}\n\n` +
    `確認後、このアドレスでそのアカウントにサインインできるようになり、パスワード再設定のメールもこちらに届きます。リンクを開くまで、このアドレスはどのアカウントにも属さず、ご自身で登録することもできます。\n` +
    `心当たりがない場合は、リンクを開かずこのメールを無視してください。\n`,
};

export async function sendEmailBindVerifyEmail(path: MailPath, mail: EmailChangeVerifyEmail): Promise<void> {
  if (!path.SEND_EMAIL || !path.ALERT_FROM_EMAIL) throw new Error("email_path_missing");
  await path.SEND_EMAIL.send({
    to: mail.to,
    from: path.ALERT_FROM_EMAIL,
    subject: BIND_VERIFY_SUBJECT[mail.lang],
    text: BIND_VERIFY_BODY[mail.lang](mail),
  });
}

export interface EmailChangeNoticeEmail {
  to: string;
  lang: Lang;
  newEmail: string;
  cancelLink: string;
}

const CHANGE_NOTICE_SUBJECT: Record<Lang, string> = {
  zh: "【蘇格拉底教室】你的信箱被要求變更",
  en: "[Socrates Classroom] An email change was requested",
  es: "[Aula de Sócrates] Se solicitó un cambio de correo",
  ja: "【ソクラテス教室】メールアドレスの変更が申請されました",
};

const CHANGE_NOTICE_BODY: Record<Lang, (mail: Omit<EmailChangeNoticeEmail, "to" | "lang">) => string> = {
  zh: (mail) =>
    `你好：\n\n` +
    `有登入你這個信箱的蘇格拉底教室帳號，要求把登入信箱改成「${mail.newEmail}」。\n` +
    `在新信箱完成驗證之前，你這個信箱的登入與密碼找回功能都不受影響。\n\n` +
    `如果這不是你本人申請的，開啟以下連結即可取消這次變更：\n` +
    `${mail.cancelLink}\n`,
  en: (mail) =>
    `Hello,\n\n` +
    `An account that signs in with this address asked to move its sign-in email to "${mail.newEmail}".\n` +
    `Until the new address is confirmed, sign-in and password recovery for this address keep working.\n\n` +
    `If that was not you, open this link to cancel the change:\n` +
    `${mail.cancelLink}\n`,
  es: (mail) =>
    `Hola:\n\n` +
    `Una cuenta que inicia sesión con esta dirección pidió cambiar su correo de acceso a «${mail.newEmail}".\n` +
    `Hasta que la nueva dirección se confirme, el acceso y la recuperación de contraseña de esta dirección siguen funcionando.\n\n` +
    `Si no fuiste tú, abre este enlace para cancelar el cambio:\n` +
    `${mail.cancelLink}\n`,
  ja: (mail) =>
    `こんにちは\n\n` +
    `このメールアドレスでサインインしているソクラテス教室のアカウントが、サインイン用メールアドレスを「${mail.newEmail}」に変更するよう申請しました。\n` +
    `新しいアドレスの検証が完了するまで、このアドレスでのサインインとパスワード復旧は影響を受けません。\n\n` +
    `心当たりがない場合は、以下のリンクを開くとこの変更を取り消せます：\n` +
    `${mail.cancelLink}\n`,
};

export async function sendEmailChangeVerifyEmail(path: MailPath, mail: EmailChangeVerifyEmail): Promise<void> {
  if (!path.SEND_EMAIL || !path.ALERT_FROM_EMAIL) throw new Error("email_path_missing");
  await path.SEND_EMAIL.send({
    to: mail.to,
    from: path.ALERT_FROM_EMAIL,
    subject: CHANGE_VERIFY_SUBJECT[mail.lang],
    text: CHANGE_VERIFY_BODY[mail.lang](mail),
  });
}

export async function sendEmailChangeNoticeEmail(path: MailPath, mail: EmailChangeNoticeEmail): Promise<void> {
  if (!path.SEND_EMAIL || !path.ALERT_FROM_EMAIL) throw new Error("email_path_missing");
  await path.SEND_EMAIL.send({
    to: mail.to,
    from: path.ALERT_FROM_EMAIL,
    subject: CHANGE_NOTICE_SUBJECT[mail.lang],
    text: CHANGE_NOTICE_BODY[mail.lang](mail),
  });
}

export async function sendQuotaAlertEmail(path: MailPath, alert: QuotaAlertEmail): Promise<void> {
  if (!path.SEND_EMAIL || !path.ALERT_FROM_EMAIL) throw new Error("email_path_missing");
  const message: EmailMessageBuilder = {
    to: alert.to,
    from: path.ALERT_FROM_EMAIL,
    subject: SUBJECT[alert.lang](alert.provider, alert.threshold, alert.window),
    text: BODY[alert.lang](alert),
  };
  await path.SEND_EMAIL.send(message);
}

export interface AdminQuotaAlertEmail {
  to: string;
  provider: string;
  threshold: number;
  spend: string;
  quota: string;
  window: QuotaWindowKind;
}

const ADMIN_SUBJECT: Record<Lang, (provider: string, threshold: number, window: QuotaWindowKind) => string> = {
  zh: (provider, threshold) => `【蘇格拉底教室】平台池 ${provider} 額度已達 ${threshold}%`,
  en: (provider, threshold, window) =>
    `[Socrates Classroom] platform pool ${provider} usage at ${threshold}% of the ${QUOTA_WINDOW_COPY[window].quotaAdj.en} quota`,
  es: (provider, threshold, window) =>
    `[Aula de Sócrates] ${provider} (pool de plataforma) al ${threshold}% de la cuota ${QUOTA_WINDOW_COPY[window].quotaAdj.es}`,
  ja: (provider, threshold, window) =>
    `【ソクラテス教室】プラットフォームプール ${provider} の使用量が${QUOTA_WINDOW_COPY[window].quotaAdj.ja}クォータの ${threshold}% に達しました`,
};

const ADMIN_BODY: Record<Lang, (alert: Omit<AdminQuotaAlertEmail, "to">) => string> = {
  zh: (alert) => {
    const copy = QUOTA_WINDOW_COPY[alert.window];
    return (
      `管理員您好：\n\n` +
      `平台池的 ${alert.provider} admin key ${copy.usage.zh}約 ${money(alert.spend)}／額度 ${money(alert.quota)}（${alert.threshold}%）。\n` +
      `${copy.once.zh}\n` +
      `調整額度請到 admin console 的 provider 管理。\n`
    );
  },
  en: (alert) => {
    const copy = QUOTA_WINDOW_COPY[alert.window];
    return (
      `Hello admin,\n\n` +
      `The ${alert.provider} admin key of the platform pool has used about ${money(alert.spend)} of its ${money(alert.quota)} ${copy.quotaAdj.en} quota (${alert.threshold}%).\n` +
      `${copy.once.en}\n` +
      `Adjust the quota in the admin console provider management.\n`
    );
  },
  es: (alert) => {
    const copy = QUOTA_WINDOW_COPY[alert.window];
    return (
      `Hola:\n\n` +
      `La admin key de ${alert.provider} del pool de plataforma ha usado unos ${money(alert.spend)} de su cuota ${copy.quotaAdj.es} de ${money(alert.quota)} (${alert.threshold}%).\n` +
      `${copy.once.es}\n` +
      `Ajusta la cuota en la gestión de proveedores de la consola de administración.\n`
    );
  },
  ja: (alert) => {
    const copy = QUOTA_WINDOW_COPY[alert.window];
    return (
      `管理者様\n\n` +
      `プラットフォームプールの ${alert.provider} 管理者キーの${copy.usage.ja}は約 ${money(alert.spend)}／クォータ ${money(alert.quota)}（${alert.threshold}%）です。\n` +
      `${copy.once.ja}\n` +
      `クォータの変更は管理コンソールのプロバイダー管理から行えます。\n`
    );
  },
};

export async function sendAdminQuotaAlertEmail(path: MailPath, alert: AdminQuotaAlertEmail): Promise<void> {
  if (!path.SEND_EMAIL || !path.ALERT_FROM_EMAIL) throw new Error("email_path_missing");
  await path.SEND_EMAIL.send({
    to: alert.to,
    from: path.ALERT_FROM_EMAIL,
    subject: ADMIN_SUBJECT.zh(alert.provider, alert.threshold, alert.window),
    text: ADMIN_BODY.zh(alert),
  });
}
