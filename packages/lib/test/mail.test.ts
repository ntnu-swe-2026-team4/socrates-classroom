import { describe, expect, it } from "vitest";
import type { Lang, QuotaWindowKind } from "@socrates/contract";
import { LANG_CODES, QUOTA_WINDOW_KINDS } from "@socrates/contract";
import { sendAdminQuotaAlertEmail, sendQuotaAlertEmail, type QuotaAlertEmail } from "../src/mail";
import type { EmailMessageBuilder } from "../src/mail-types";

function mailbox() {
  const sent: EmailMessageBuilder[] = [];
  const path = {
    SEND_EMAIL: {
      send: async (message: EmailMessageBuilder) => {
        sent.push(message);
        return { messageId: "m1" };
      },
    },
    ALERT_FROM_EMAIL: "from@example.com",
  };
  return { sent, path };
}

const alertOf = (lang: Lang, window: QuotaWindowKind): QuotaAlertEmail => ({
  to: "teacher@example.com",
  lang,
  teacherName: "Teacher",
  provider: "openrouter",
  threshold: 60,
  spend: "6.00",
  quota: "10.00",
  window,
});

const LANGS: readonly Lang[] = LANG_CODES;

const WINDOW_WORDS: Record<QuotaWindowKind, Record<Lang, readonly string[]>> = {
  monthly: {
    zh: ["每月", "本月"],
    en: ["monthly", "this month"],
    es: ["mensual", "este mes"],
    ja: ["月次", "今月の累計使用量", "来月"],
    de: ["monatlich", "in diesem Monat", "nächsten Monat"],
    fr: ["mensuel", "ce mois-ci", "mois suivant"],
    pt: ["mensal", "neste mês", "próximo mês"],
    ko: ["월간", "이번 달", "다음 달"],
    th: ["รายเดือน", "เดือนนี้", "เดือนถัดไป"],
  },
  weekly: {
    zh: ["每週", "本週"],
    en: ["weekly", "this week"],
    es: ["semanal", "esta semana"],
    ja: ["週次", "今週の累計使用量", "来週"],
    de: ["wöchentlich", "in dieser Woche", "nächsten Woche"],
    fr: ["hebdomadaire", "cette semaine", "semaine suivante"],
    pt: ["semanal", "nesta semana", "próxima semana"],
    ko: ["주간", "이번 주", "다음 주"],
    th: ["รายสัปดาห์", "สัปดาห์นี้", "สัปดาห์ถัดไป"],
  },
  rolling7d: {
    zh: ["7 天滾動", "近 7 天"],
    en: ["rolling 7-day", "rolling 7 days", "over the rolling 7 days"],
    es: ["móvil de 7 días", "en los últimos 7 días"],
    ja: ["7日間ローリング", "直近7日間", "翌日"],
    de: ["gleitend (7 Tage)", "in den letzten 7 Tagen", "am nächsten Tag"],
    fr: ["glissant sur 7 jours", "7 derniers jours", "le lendemain"],
    pt: ["móvel de 7 dias", "últimos 7 dias", "dia seguinte"],
    ko: ["최근 7일 롤링", "최근 7일 누적", "다음 날"],
    th: ["หมุนเวียน 7 วัน", "7 วันที่ผ่านมา", "วันถัดไป"],
  },
};

function assertWindowWording(message: EmailMessageBuilder, window: QuotaWindowKind, lang: Lang): void {
  const copy = `${message.subject}\n${message.text}`;
  const ownWords = WINDOW_WORDS[window][lang];
  expect(
    ownWords.some((word) => copy.includes(word)),
    `expected ${window}/${lang} copy to name its own window (${ownWords.join(", ")}):\n${copy}`,
  ).toBe(true);
  for (const other of QUOTA_WINDOW_KINDS) {
    if (other === window) continue;
    for (const word of WINDOW_WORDS[other][lang]) {
      expect(copy.includes(word), `${window}/${lang} copy leaked ${other} wording (${word}):\n${copy}`).toBe(false);
    }
  }
}

describe("quota alert email copy follows the configured window", () => {
  it("teacher quota alerts cover every window kind in every locale with exclusive wording", async () => {
    const { sent, path } = mailbox();
    for (const window of QUOTA_WINDOW_KINDS) {
      for (const lang of LANGS) {
        await sendQuotaAlertEmail(path, alertOf(lang, window));
        const message = sent.at(-1);
        if (!message) throw new Error("quota alert email not sent");
        assertWindowWording(message, window, lang);
      }
    }
    expect(sent).toHaveLength(QUOTA_WINDOW_KINDS.length * LANGS.length);
  });

  it("admin quota alerts cover every window kind with exclusive wording", async () => {
    const { sent, path } = mailbox();
    for (const window of QUOTA_WINDOW_KINDS) {
      await sendAdminQuotaAlertEmail(path, { ...alertOf("zh", window), to: "admin@example.com" });
      const message = sent.at(-1);
      if (!message) throw new Error("admin quota alert email not sent");
      assertWindowWording(message, window, "zh");
    }
    expect(sent).toHaveLength(QUOTA_WINDOW_KINDS.length);
  });
});
