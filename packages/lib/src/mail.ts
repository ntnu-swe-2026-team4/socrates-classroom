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
    quotaAdj: {
      zh: "每月",
      en: "monthly",
      es: "mensual",
      ja: "月次",
      de: "monatlich",
      fr: "mensuel",
      pt: "mensal",
      ko: "월간",
      th: "รายเดือน",
    },
    usage: {
      zh: "本月累計用量",
      en: "this month",
      es: "este mes",
      ja: "今月の累計使用量",
      de: "in diesem Monat",
      fr: "ce mois-ci",
      pt: "neste mês",
      ko: "이번 달 누적 사용량",
      th: "ยอดใช้งานสะสมเดือนนี้",
    },
    once: {
      zh: "同一水位本月只會提醒一次，下個月自動重置。",
      en: "Each threshold is announced once per month and resets next month.",
      es: "Cada nivel se avisa una sola vez al mes y se reinicia el mes que viene.",
      ja: "同じ水位の通知は月に1回だけ送られ、来月自動的にリセットされます。",
      de: "Jede Schwelle wird einmal pro Monat gemeldet und im nächsten Monat automatisch zurückgesetzt.",
      fr: "Chaque seuil est signalé une fois par mois et réinitialisé le mois suivant.",
      pt: "Cada limite é avisado uma vez por mês e reiniciado no próximo mês.",
      ko: "같은 기준치는 한 달에 한 번만 안내되며 다음 달에 자동으로 초기화됩니다.",
      th: "แต่ละระดับจะแจ้งเตือนเพียงเดือนละหนึ่งครั้ง และรีเซ็ตอัตโนมัติในเดือนถัดไป",
    },
  },
  weekly: {
    quotaAdj: {
      zh: "每週",
      en: "weekly",
      es: "semanal",
      ja: "週次",
      de: "wöchentlich",
      fr: "hebdomadaire",
      pt: "semanal",
      ko: "주간",
      th: "รายสัปดาห์",
    },
    usage: {
      zh: "本週累計用量",
      en: "this week",
      es: "esta semana",
      ja: "今週の累計使用量",
      de: "in dieser Woche",
      fr: "cette semaine",
      pt: "nesta semana",
      ko: "이번 주 누적 사용량",
      th: "ยอดใช้งานสะสมสัปดาห์นี้",
    },
    once: {
      zh: "同一水位每週只會提醒一次，下週自動重置。",
      en: "Each threshold is announced once per week and resets next week.",
      es: "Cada nivel se avisa una sola vez a la semana y se reinicia la semana que viene.",
      ja: "同じ水位の通知は週に1回だけ送られ、来週自動的にリセットされます。",
      de: "Jede Schwelle wird einmal pro Woche gemeldet und in der nächsten Woche automatisch zurückgesetzt.",
      fr: "Chaque seuil est signalé une fois par semaine et réinitialisé la semaine suivante.",
      pt: "Cada limite é avisado uma vez por semana e reiniciado na próxima semana.",
      ko: "같은 기준치는 일주일에 한 번만 안내되며 다음 주에 자동으로 초기화됩니다.",
      th: "แต่ละระดับจะแจ้งเตือนเพียงสัปดาห์ละหนึ่งครั้ง และรีเซ็ตอัตโนมัติในสัปดาห์ถัดไป",
    },
  },
  rolling7d: {
    quotaAdj: {
      zh: "7 天滾動",
      en: "rolling 7-day",
      es: "móvil de 7 días",
      ja: "7日間ローリング",
      de: "gleitend (7 Tage)",
      fr: "glissant sur 7 jours",
      pt: "móvel de 7 dias",
      ko: "최근 7일 롤링",
      th: "หมุนเวียน 7 วัน",
    },
    usage: {
      zh: "近 7 天累計用量",
      en: "over the rolling 7 days",
      es: "en los últimos 7 días",
      ja: "直近7日間の累計使用量",
      de: "in den letzten 7 Tagen",
      fr: "au cours des 7 derniers jours",
      pt: "nos últimos 7 dias",
      ko: "최근 7일 누적 사용량",
      th: "ยอดใช้งานสะสมใน 7 วันที่ผ่านมา",
    },
    once: {
      zh: "同一水位每天只會提醒一次，隔日自動重置。",
      en: "Each threshold is announced once per day and resets the next day.",
      es: "Cada nivel se avisa una sola vez al día y se reinicia al día siguiente.",
      ja: "同じ水位の通知は1日1回だけ送られ、翌日に自動的にリセットされます。",
      de: "Jede Schwelle wird einmal pro Tag gemeldet und am nächsten Tag automatisch zurückgesetzt.",
      fr: "Chaque seuil est signalé une fois par jour et réinitialisé le lendemain.",
      pt: "Cada limite é avisado uma vez por dia e reiniciado no dia seguinte.",
      ko: "같은 기준치는 하루에 한 번만 안내되며 다음 날 자동으로 초기화됩니다.",
      th: "แต่ละระดับจะแจ้งเตือนเพียงวันละหนึ่งครั้ง และรีเซ็ตอัตโนมัติในวันถัดไป",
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
  de: (provider, threshold, window) =>
    `[Sokrates-Klassenzimmer] ${provider}-Nutzung bei ${threshold}% des Kontingents (${QUOTA_WINDOW_COPY[window].quotaAdj.de})`,
  fr: (provider, threshold, window) =>
    `[Classe de Socrate] Utilisation ${provider} à ${threshold} % du quota ${QUOTA_WINDOW_COPY[window].quotaAdj.fr}`,
  pt: (provider, threshold, window) =>
    `[Sala de Sócrates] Uso de ${provider} em ${threshold}% da cota ${QUOTA_WINDOW_COPY[window].quotaAdj.pt}`,
  ko: (provider, threshold, window) =>
    `[소크라테스 교실] ${provider} 사용량이 ${QUOTA_WINDOW_COPY[window].quotaAdj.ko} 한도의 ${threshold}%에 도달했습니다`,
  th: (provider, threshold, window) =>
    `[ห้องเรียนโสกราตีส] การใช้งาน ${provider} ถึง ${threshold}% ของโควตา${QUOTA_WINDOW_COPY[window].quotaAdj.th}แล้ว`,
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
  de: (alert) => {
    const copy = QUOTA_WINDOW_COPY[alert.window];
    return (
      `Hallo ${alert.teacherName},\n\n` +
      `Ihr ${alert.provider}-Konto im Sokrates-Klassenzimmer hat ${copy.usage.de} etwa ${money(alert.spend)} von seinem Kontingent von ${money(alert.quota)} (${alert.threshold}%) verbraucht.\n` +
      `${copy.once.de}\n` +
      `Passen Sie das Kontingent in den Einstellungen unter Teacher keys an.\n`
    );
  },
  fr: (alert) => {
    const copy = QUOTA_WINDOW_COPY[alert.window];
    return (
      `Bonjour ${alert.teacherName},\n\n` +
      `Votre compte ${alert.provider} dans la Classe de Socrate a utilisé environ ${money(alert.spend)} sur son quota ${copy.quotaAdj.fr} de ${money(alert.quota)} (${alert.threshold} %).\n` +
      `${copy.once.fr}\n` +
      `Modifiez le quota dans la carte Teacher keys des Paramètres.\n`
    );
  },
  pt: (alert) => {
    const copy = QUOTA_WINDOW_COPY[alert.window];
    return (
      `Olá, ${alert.teacherName},\n\n` +
      `Sua conta ${alert.provider} na Sala de Sócrates usou cerca de ${money(alert.spend)} da cota ${copy.quotaAdj.pt} de ${money(alert.quota)} (${alert.threshold}%).\n` +
      `${copy.once.pt}\n` +
      `Ajuste a cota no cartão Teacher keys em Configurações.\n`
    );
  },
  ko: (alert) => {
    const copy = QUOTA_WINDOW_COPY[alert.window];
    return (
      `${alert.teacherName} 선생님 안녕하세요,\n\n` +
      `소크라테스 교실의 ${alert.provider} 계정 ${copy.usage.ko}은 약 ${money(alert.spend)} / 한도 ${money(alert.quota)}(${alert.threshold}%)입니다.\n` +
      `${copy.once.ko}\n` +
      `한도는 설정 페이지의 Teacher keys 카드에서 조정할 수 있습니다.\n`
    );
  },
  th: (alert) => {
    const copy = QUOTA_WINDOW_COPY[alert.window];
    return (
      `สวัสดีคุณครู ${alert.teacherName}\n\n` +
      `บัญชี ${alert.provider} ของคุณในห้องเรียนโสกราตีสใช้ไปประมาณ ${money(alert.spend)} จากโควตา${copy.quotaAdj.th} ${money(alert.quota)} (${alert.threshold}%)\n` +
      `${copy.once.th}\n` +
      `ปรับโควตาได้ที่การ์ด Teacher keys ในหน้าการตั้งค่า\n`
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
  de: "[Sokrates-Klassenzimmer] Passwort zurücksetzen",
  fr: "[Classe de Socrate] Réinitialisez votre mot de passe",
  pt: "[Sala de Sócrates] Redefina sua senha",
  ko: "[소크라테스 교실] 비밀번호 재설정",
  th: "[ห้องเรียนโสกราตีส] รีเซ็ตรหัสผ่านของคุณ",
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
  de: (mail) =>
    `Hallo,\n\n` +
    `wir haben eine Anfrage zum Zurücksetzen Ihres Passworts für das Sokrates-Klassenzimmer erhalten. Öffnen Sie diesen Link innerhalb von ${mail.minutes} Minuten, um ein neues Passwort festzulegen:\n` +
    `${mail.link}\n\n` +
    `Falls Sie dies nicht angefordert haben, können Sie diese E-Mail ignorieren; Ihr Passwort bleibt unverändert.\n`,
  fr: (mail) =>
    `Bonjour,\n\n` +
    `Nous avons reçu une demande de réinitialisation de votre mot de passe pour la Classe de Socrate. Ouvrez ce lien dans les ${mail.minutes} prochaines minutes pour en choisir un nouveau :\n` +
    `${mail.link}\n\n` +
    `Si vous n'êtes pas à l'origine de cette demande, vous pouvez ignorer cet e-mail ; votre mot de passe ne sera pas modifié.\n`,
  pt: (mail) =>
    `Olá,\n\n` +
    `Recebemos uma solicitação para redefinir sua senha da Sala de Sócrates. Abra este link em até ${mail.minutes} minutos para escolher uma nova:\n` +
    `${mail.link}\n\n` +
    `Se você não solicitou isso, pode ignorar este e-mail; sua senha não será alterada.\n`,
  ko: (mail) =>
    `안녕하세요,\n\n` +
    `소크라테스 교실 비밀번호 재설정 요청을 받았습니다. ${mail.minutes}분 이내에 아래 링크를 열어 새 비밀번호를 설정하세요:\n` +
    `${mail.link}\n\n` +
    `본인이 요청하지 않았다면 이 이메일을 무시하셔도 됩니다. 비밀번호는 변경되지 않습니다.\n`,
  th: (mail) =>
    `สวัสดี\n\n` +
    `เราได้รับคำขอรีเซ็ตรหัสผ่านห้องเรียนโสกราตีสของคุณ กรุณาเปิดลิงก์นี้ภายใน ${mail.minutes} นาทีเพื่อตั้งรหัสผ่านใหม่:\n` +
    `${mail.link}\n\n` +
    `หากคุณไม่ได้เป็นคนส่งคำขอนี้ สามารถเพิกเฉยต่ออีเมลนี้ได้ รหัสผ่านของคุณจะไม่เปลี่ยนแปลง\n`,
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
  de: "[Sokrates-Klassenzimmer] E-Mail-Adresse bestätigen",
  fr: "[Classe de Socrate] Vérifiez votre adresse e-mail",
  pt: "[Sala de Sócrates] Verifique seu endereço de e-mail",
  ko: "[소크라테스 교실] 이메일 주소를 인증해 주세요",
  th: "[ห้องเรียนโสกราตีส] ยืนยันที่อยู่อีเมลของคุณ",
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
  de: (mail) =>
    `Hallo,\n\n` +
    `diese Adresse wurde gerade verwendet, um sich beim Sokrates-Klassenzimmer anzumelden. Öffnen Sie diesen Link innerhalb von ${mail.hours} Stunden, um zu bestätigen, dass diese Adresse Ihnen gehört:\n` +
    `${mail.link}\n\n` +
    `Bis Sie den Link öffnen, gilt die Adresse als unbestätigt. Falls Sie sich nicht registriert haben, ignorieren Sie diese E-Mail einfach; die Adresse bleibt unbestätigt.\n`,
  fr: (mail) =>
    `Bonjour,\n\n` +
    `Cette adresse vient d'être utilisée pour créer un compte sur la Classe de Socrate. Ouvrez ce lien dans les ${mail.hours} prochaines heures pour confirmer qu'elle vous appartient :\n` +
    `${mail.link}\n\n` +
    `Tant que vous n'ouvrez pas ce lien, l'adresse reste non vérifiée. Si vous n'êtes pas à l'origine de cette inscription, ignorez cet e-mail ; l'adresse restera non vérifiée.\n`,
  pt: (mail) =>
    `Olá,\n\n` +
    `Este endereço acabou de ser usado para criar uma conta na Sala de Sócrates. Abra este link em até ${mail.hours} horas para confirmar que o endereço é seu:\n` +
    `${mail.link}\n\n` +
    `Até você abrir o link, o endereço permanece não verificado. Se não foi você quem se cadastrou, ignore este e-mail; o endereço continuará não verificado.\n`,
  ko: (mail) =>
    `안녕하세요,\n\n` +
    `이 주소가 방금 소크라테스 교실 가입에 사용되었습니다. ${mail.hours}시간 이내에 아래 링크를 열어 본인 소유임을 확인해 주세요:\n` +
    `${mail.link}\n\n` +
    `링크를 열기 전까지 이 주소는 미인증 상태로 유지됩니다. 직접 가입하지 않았다면 이 이메일을 무시하셔도 됩니다.\n`,
  th: (mail) =>
    `สวัสดี\n\n` +
    `ที่อยู่อีเมลนี้เพิ่งถูกใช้สมัครบัญชีห้องเรียนโสกราตีส กรุณาเปิดลิงก์นี้ภายใน ${mail.hours} ชั่วโมงเพื่อยืนยันว่าเป็นอีเมลของคุณ:\n` +
    `${mail.link}\n\n` +
    `จนกว่าคุณจะเปิดลิงก์ อีเมลนี้จะยังไม่ได้รับการยืนยัน หากคุณไม่ได้สมัคร สามารถเพิกเฉยต่ออีเมลนี้ได้\n`,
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
  de: "[Sokrates-Klassenzimmer] E-Mail-Änderung bestätigen",
  fr: "[Classe de Socrate] Confirmez le changement d'adresse e-mail",
  pt: "[Sala de Sócrates] Confirme a alteração de e-mail",
  ko: "[소크라테스 교실] 이메일 변경 확인",
  th: "[ห้องเรียนโสกราตีส] ยืนยันการเปลี่ยนอีเมล",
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
  de: (mail) =>
    `Hallo,\n\n` +
    `das Sokrates-Klassenzimmer-Konto „${mail.name}“ hat beantragt, seine Anmelde-E-Mail-Adresse auf diese Adresse zu ändern. Öffnen Sie diesen Link innerhalb von ${mail.minutes} Minuten, um zu bestätigen:\n` +
    `${mail.link}\n\n` +
    `Nach der Bestätigung können Sie sich mit dieser Adresse an diesem Konto anmelden und erhalten dessen E-Mails zum Zurücksetzen des Passworts. Bis Sie den Link öffnen, bleibt das Konto unverändert.\n` +
    `Falls Sie dies nicht angefordert haben, ignorieren Sie diese E-Mail einfach.\n`,
  fr: (mail) =>
    `Bonjour,\n\n` +
    `Le compte Classe de Socrate « ${mail.name} » a demandé à changer son adresse e-mail de connexion vers cette adresse. Ouvrez ce lien dans les ${mail.minutes} prochaines minutes pour confirmer :\n` +
    `${mail.link}\n\n` +
    `Après confirmation, cette adresse pourra se connecter à ce compte et recevra ses e-mails de réinitialisation de mot de passe. Tant que vous n'ouvrez pas le lien, le compte reste inchangé.\n` +
    `Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.\n`,
  pt: (mail) =>
    `Olá,\n\n` +
    `A conta "${mail.name}" da Sala de Sócrates solicitou alterar seu e-mail de acesso para este endereço. Abra este link em até ${mail.minutes} minutos para confirmar:\n` +
    `${mail.link}\n\n` +
    `Após confirmar, este endereço poderá entrar nessa conta e receberá os e-mails de redefinição de senha dela. Até você abrir o link, a conta permanece inalterada.\n` +
    `Se você não solicitou isso, ignore este e-mail.\n`,
  ko: (mail) =>
    `안녕하세요,\n\n` +
    `소크라테스 교실 계정 "${mail.name}"이 로그인 이메일을 이 주소로 변경하도록 요청했습니다. ${mail.minutes}분 이내에 아래 링크를 열어 확인해 주세요:\n` +
    `${mail.link}\n\n` +
    `확인 후에는 이 주소로 해당 계정에 로그인할 수 있으며 비밀번호 재설정 이메일도 받게 됩니다. 링크를 열기 전까지 계정은 변경되지 않습니다.\n` +
    `본인이 요청하지 않았다면 이 이메일을 무시하세요.\n`,
  th: (mail) =>
    `สวัสดี\n\n` +
    `บัญชี "${mail.name}" ในห้องเรียนโสกราตีสได้ขอเปลี่ยนอีเมลสำหรับเข้าสู่ระบบเป็นที่อยู่นี้ กรุณาเปิดลิงก์นี้ภายใน ${mail.minutes} นาทีเพื่อยืนยัน:\n` +
    `${mail.link}\n\n` +
    `หลังจากยืนยันแล้ว อีเมลนี้จะสามารถเข้าสู่ระบบบัญชีดังกล่าวและรับอีเมลรีเซ็ตรหัสผ่านได้ จนกว่าคุณจะเปิดลิงก์ บัญชีจะไม่มีการเปลี่ยนแปลง\n` +
    `หากคุณไม่ได้ส่งคำขอนี้ กรุณาเพิกเฉยต่ออีเมลนี้\n`,
};

const BIND_VERIFY_SUBJECT: Record<Lang, string> = {
  zh: "【蘇格拉底教室】確認把這個信箱加為登入方式",
  en: "[Socrates Classroom] Confirm adding this email as a sign-in method",
  es: "[Aula de Sócrates] Confirma añadir este correo como método de acceso",
  ja: "【ソクラテス教室】サインイン方法へのメールアドレス追加の確認",
  de: "[Sokrates-Klassenzimmer] E-Mail-Adresse als Anmeldemethode hinzufügen",
  fr: "[Classe de Socrate] Confirmer l'ajout de cet e-mail comme méthode de connexion",
  pt: "[Sala de Sócrates] Confirme a adição deste e-mail como método de acesso",
  ko: "[소크라테스 교실] 이 이메일을 로그인 방법으로 추가 확인",
  th: "[ห้องเรียนโสกราตีส] ยืนยันการเพิ่มอีเมลนี้เป็นวิธีเข้าสู่ระบบ",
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
  de: (mail) =>
    `Hallo,\n\n` +
    `das Sokrates-Klassenzimmer-Konto „${mail.name}“ hat beantragt, diese Adresse als Anmelde-E-Mail hinzuzufügen. Öffne diesen Link innerhalb von ${mail.minutes} Minuten zur Bestätigung:\n` +
    `${mail.link}\n\n` +
    `Nach der Bestätigung kann diese Adresse zur Anmeldung an diesem Konto verwendet werden und erhält dessen E-Mails zum Zurücksetzen des Passworts. Bis du den Link öffnest, gehört die Adresse zu keinem Konto und du kannst dich weiterhin selbst damit registrieren.\n` +
    `Wenn du dies nicht angefordert hast, öffne den Link nicht und ignoriere diese E-Mail einfach.\n`,
  fr: (mail) =>
    `Bonjour,\n\n` +
    `Le compte Classe de Socrate « ${mail.name} » a demandé à ajouter cette adresse comme e-mail de connexion. Ouvrez ce lien dans les ${mail.minutes} prochaines minutes pour confirmer :\n` +
    `${mail.link}\n\n` +
    `Après confirmation, cette adresse pourra se connecter à ce compte et recevra ses e-mails de réinitialisation de mot de passe. Tant que vous n'ouvrez pas le lien, l'adresse n'appartient à aucun compte et vous pouvez toujours vous inscrire vous-même avec celle-ci.\n` +
    `Si vous n'êtes pas à l'origine de cette demande, n'ouvrez pas le lien et ignorez cet e-mail.\n`,
  pt: (mail) =>
    `Olá,\n\n` +
    `A conta "${mail.name}" da Sala de Sócrates solicitou adicionar este endereço como e-mail de acesso. Abra este link em até ${mail.minutes} minutos para confirmar:\n` +
    `${mail.link}\n\n` +
    `Após confirmar, este endereço poderá entrar nessa conta e receberá os e-mails de redefinição de senha dela. Até você abrir o link, o endereço não pertence a nenhuma conta e você ainda pode se cadastrar com ele.\n` +
    `Se você não solicitou isso, não abra o link e ignore este e-mail.\n`,
  ko: (mail) =>
    `안녕하세요,\n\n` +
    `소크라테스 교실 계정 "${mail.name}"이 이 주소를 로그인 이메일로 추가하도록 요청했습니다. ${mail.minutes}분 이내에 아래 링크를 열어 확인해 주세요:\n` +
    `${mail.link}\n\n` +
    `확인 후에는 이 주소로 해당 계정에 로그인할 수 있으며 비밀번호 재설정 이메일도 받게 됩니다. 링크를 열기 전까지 이 주소는 어떤 계정에도 속하지 않으며 직접 가입에 사용할 수 있습니다.\n` +
    `본인이 요청하지 않았다면 링크를 열지 말고 이 이메일을 무시하세요.\n`,
  th: (mail) =>
    `สวัสดี\n\n` +
    `บัญชี "${mail.name}" ในห้องเรียนโสกราตีสได้ขอเพิ่มที่อยู่นี้เป็นอีเมลสำหรับเข้าสู่ระบบ กรุณาเปิดลิงก์นี้ภายใน ${mail.minutes} นาทีเพื่อยืนยัน:\n` +
    `${mail.link}\n\n` +
    `หลังจากยืนยันแล้ว อีเมลนี้จะสามารถเข้าสู่ระบบบัญชีดังกล่าวและรับอีเมลรีเซ็ตรหัสผ่านได้ จนกว่าคุณจะเปิดลิงก์ อีเมลนี้จะยังไม่ได้ผูกกับบัญชีใด และคุณยังสามารถใช้สมัครบัญชีด้วยตนเองได้\n` +
    `หากคุณไม่ได้ส่งคำขอนี้ อย่าเปิดลิงก์และเพิกเฉยต่ออีเมลนี้ได้เลย\n`,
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
  de: "[Sokrates-Klassenzimmer] Eine E-Mail-Änderung wurde angefordert",
  fr: "[Classe de Socrate] Un changement d'adresse e-mail a été demandé",
  pt: "[Sala de Sócrates] Foi solicitada uma alteração de e-mail",
  ko: "[소크라테스 교실] 이메일 변경이 요청되었습니다",
  th: "[ห้องเรียนโสกราตีส] มีคำขอเปลี่ยนอีเมลของคุณ",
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
  de: (mail) =>
    `Hallo,\n\n` +
    `ein Konto, das sich mit dieser Adresse anmeldet, hat beantragt, seine Anmelde-E-Mail-Adresse auf „${mail.newEmail}“ zu ändern.\n` +
    `Bis die neue Adresse bestätigt ist, funktionieren Anmeldung und Passwortwiederherstellung für diese Adresse weiterhin.\n\n` +
    `Falls Sie das nicht waren, öffnen Sie diesen Link, um die Änderung abzubrechen:\n` +
    `${mail.cancelLink}\n`,
  fr: (mail) =>
    `Bonjour,\n\n` +
    `Un compte qui se connecte avec cette adresse a demandé à déplacer son e-mail de connexion vers « ${mail.newEmail} ».\n` +
    `Tant que la nouvelle adresse n'est pas confirmée, la connexion et la récupération de mot de passe pour cette adresse continuent de fonctionner.\n\n` +
    `Si ce n'était pas vous, ouvrez ce lien pour annuler le changement :\n` +
    `${mail.cancelLink}\n`,
  pt: (mail) =>
    `Olá,\n\n` +
    `Uma conta que entra com este endereço solicitou mudar seu e-mail de acesso para "${mail.newEmail}".\n` +
    `Até que o novo endereço seja confirmado, o acesso e a recuperação de senha deste endereço continuam funcionando.\n\n` +
    `Se não foi você, abra este link para cancelar a alteração:\n` +
    `${mail.cancelLink}\n`,
  ko: (mail) =>
    `안녕하세요,\n\n` +
    `이 주소로 로그인하는 계정이 로그인 이메일을 "${mail.newEmail}"(으)로 변경해 달라고 요청했습니다.\n` +
    `새 주소가 확인될 때까지 이 주소의 로그인과 비밀번호 찾기는 그대로 작동합니다.\n\n` +
    `본인이 요청하지 않았다면 아래 링크를 열어 변경을 취소하세요:\n` +
    `${mail.cancelLink}\n`,
  th: (mail) =>
    `สวัสดี\n\n` +
    `บัญชีที่เข้าสู่ระบบด้วยอีเมลนี้ได้ขอเปลี่ยนอีเมลสำหรับเข้าสู่ระบบเป็น "${mail.newEmail}"\n` +
    `จนกว่าอีเมลใหม่จะได้รับการยืนยัน การเข้าสู่ระบบและการกู้คืนรหัสผ่านสำหรับอีเมลนี้ยังคงใช้งานได้ตามปกติ\n\n` +
    `หากไม่ใช่คุณ กรุณาเปิดลิงก์นี้เพื่อยกเลิกการเปลี่ยนแปลง:\n` +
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
  de: (provider, threshold, window) =>
    `[Sokrates-Klassenzimmer] Plattform-Pool ${provider} bei ${threshold}% des Kontingents (${QUOTA_WINDOW_COPY[window].quotaAdj.de})`,
  fr: (provider, threshold, window) =>
    `[Classe de Socrate] Pool plateforme ${provider} à ${threshold} % du quota ${QUOTA_WINDOW_COPY[window].quotaAdj.fr}`,
  pt: (provider, threshold, window) =>
    `[Sala de Sócrates] Pool da plataforma ${provider} em ${threshold}% da cota ${QUOTA_WINDOW_COPY[window].quotaAdj.pt}`,
  ko: (provider, threshold, window) =>
    `[소크라테스 교실] 플랫폼 풀 ${provider} 사용량이 ${QUOTA_WINDOW_COPY[window].quotaAdj.ko} 한도의 ${threshold}%에 도달했습니다`,
  th: (provider, threshold, window) =>
    `[ห้องเรียนโสกราตีส] พูลแพลตฟอร์ม ${provider} ใช้งานถึง ${threshold}% ของโควตา${QUOTA_WINDOW_COPY[window].quotaAdj.th}แล้ว`,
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
  de: (alert) => {
    const copy = QUOTA_WINDOW_COPY[alert.window];
    return (
      `Hallo Admin,\n\n` +
      `der ${alert.provider}-Admin-Key des Plattform-Pools hat ${copy.usage.de} etwa ${money(alert.spend)} von seinem Kontingent von ${money(alert.quota)} (${alert.threshold}%) verbraucht.\n` +
      `${copy.once.de}\n` +
      `Passen Sie das Kontingent in der Provider-Verwaltung der Admin-Konsole an.\n`
    );
  },
  fr: (alert) => {
    const copy = QUOTA_WINDOW_COPY[alert.window];
    return (
      `Bonjour,\n\n` +
      `La clé admin ${alert.provider} du pool plateforme a utilisé environ ${money(alert.spend)} sur son quota ${copy.quotaAdj.fr} de ${money(alert.quota)} (${alert.threshold} %).\n` +
      `${copy.once.fr}\n` +
      `Modifiez le quota dans la gestion des fournisseurs de la console d'administration.\n`
    );
  },
  pt: (alert) => {
    const copy = QUOTA_WINDOW_COPY[alert.window];
    return (
      `Olá, admin,\n\n` +
      `A chave admin de ${alert.provider} do pool da plataforma usou cerca de ${money(alert.spend)} da cota ${copy.quotaAdj.pt} de ${money(alert.quota)} (${alert.threshold}%).\n` +
      `${copy.once.pt}\n` +
      `Ajuste a cota no gerenciamento de provedores do console administrativo.\n`
    );
  },
  ko: (alert) => {
    const copy = QUOTA_WINDOW_COPY[alert.window];
    return (
      `관리자님 안녕하세요,\n\n` +
      `플랫폼 풀의 ${alert.provider} 관리자 키 ${copy.usage.ko}은 약 ${money(alert.spend)} / 한도 ${money(alert.quota)}(${alert.threshold}%)입니다.\n` +
      `${copy.once.ko}\n` +
      `한도는 관리자 콘솔의 프로바이더 관리에서 조정할 수 있습니다.\n`
    );
  },
  th: (alert) => {
    const copy = QUOTA_WINDOW_COPY[alert.window];
    return (
      `สวัสดีผู้ดูแลระบบ\n\n` +
      `คีย์ผู้ดูแลระบบ ${alert.provider} ของพูลแพลตฟอร์มใช้ไปประมาณ ${money(alert.spend)} จากโควตา${copy.quotaAdj.th} ${money(alert.quota)} (${alert.threshold}%)\n` +
      `${copy.once.th}\n` +
      `ปรับโควตาได้ที่หน้าจัดการผู้ให้บริการในคอนโซลผู้ดูแลระบบ\n`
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
