import { readFileSync } from "node:fs";
import { byCodeUnit, LANGUAGES } from "@socrates/contract";
import { m } from "@/paraglide/messages";
import { locales as paraglideLocales } from "@/paraglide/runtime";
import { describe, expect, it } from "vitest";
import {
  documentTitle,
  localeOfLang,
  navigatorLocale,
  setLocale,
  translate,
  locales,
  apiLangOf,
  type Locale,
  type MessageKey,
} from "@/i18n";

const catalogOf = (locale: Locale): Record<string, string> =>
  JSON.parse(readFileSync(`messages/${locale}.json`, "utf8")) satisfies Record<string, string>;

const placeholdersOf = (text: string): string[] =>
  [
    ...new Set(
      [...text.matchAll(/\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g)]
        .map((match) => match[1])
        .filter((name): name is string => !!name),
    ),
  ].sort(byCodeUnit);

describe("i18n", () => {
  it("keeps the contract language list, the inlang project, and the compiled runtime in parity", async () => {
    const settings = JSON.parse(readFileSync("project.inlang/settings.json", "utf8")) satisfies { locales: string[] };
    expect([...paraglideLocales].sort(byCodeUnit)).toEqual([...locales].sort(byCodeUnit));
    expect([...settings.locales].sort(byCodeUnit)).toEqual([...locales].sort(byCodeUnit));
    for (const language of LANGUAGES) {
      const catalog = catalogOf(language.locale);
      expect(Object.keys(catalog).length).toBeGreaterThan(1000);
    }
  });

  it.each(locales)("includes the visible landing actions in their accessible names for %s", (locale) => {
    const normalize = (value: string) => value.toLocaleLowerCase(locale).replace(/\s+/g, "");
    for (const action of ["comic_hold", "comic_spin"] as const) {
      const visible = normalize(translate(locale, action));
      const name = normalize(translate(locale, `${action}_label`));
      expect(visible.length).toBeGreaterThan(0);
      expect(name).toContain(visible);
    }
  });

  it("every locale exposes the identical key set", () => {
    const keys = Object.keys(catalogOf("zh-TW")).sort(byCodeUnit);
    expect(keys.length).toBeGreaterThan(1000);
    for (const locale of locales) {
      if (locale === "zh-TW") continue;
      expect(Object.keys(catalogOf(locale)).sort(byCodeUnit)).toEqual(keys);
    }
  });

  it.each(locales)("renders each compiled message from its %s catalog with intact placeholders", (locale) => {
    const catalog = catalogOf(locale);
    for (const [key, source] of Object.entries(catalog)) {
      if (key === "$schema") continue;
      const format: unknown = Reflect.get(m, key);
      if (typeof source !== "string" || typeof format !== "function")
        throw new Error(`Invalid ${locale} message ${key}`);
      const vars = Object.fromEntries([...source.matchAll(/\{(\w+)\}/g)].map(([token]) => [token.slice(1, -1), token]));
      expect(format(vars, { locale }), key).toBe(source);
    }
  });

  it("maps locales and API langs in both directions", () => {
    for (const language of LANGUAGES) {
      expect(apiLangOf(language.locale)).toBe(language.lang);
      expect(localeOfLang(language.lang)).toBe(language.locale);
    }
  });

  it("every locale keeps the identical placeholder set for each key", () => {
    const reference = Object.entries(catalogOf("zh-TW")).map(([key, text]) => [key, placeholdersOf(text)] as const);
    for (const locale of locales) {
      if (locale === "zh-TW") continue;
      const localized = new Map<string, string[]>(
        Object.entries(catalogOf(locale)).map(([key, text]) => [key, placeholdersOf(text)]),
      );
      for (const [key, placeholders] of reference) {
        expect(localized.get(key), `${locale} ${key}`).toEqual(placeholders);
      }
    }
  });

  it("translates the user guide link label in every locale", () => {
    expect(translate("zh-TW", "nav_user_guide")).toBe("操作指南");
    expect(translate("en", "nav_user_guide")).toBe("User guide");
    expect(translate("es", "nav_user_guide")).toBe("Guía de uso");
    expect(translate("ja", "nav_user_guide")).toBe("利用ガイド");
  });

  it("keeps activity join codes activity-named and class join codes class-scoped in every locale (#1023)", () => {
    expect(translate("zh-TW", "activity_code_title")).toBe("活動邀請碼");
    expect(translate("en", "activity_code_title")).toBe("Activity join code");
    expect(translate("zh-TW", "classroom_code_title")).toBe("班級邀請碼");
    const classTerms: Record<Locale, string[]> = {
      "zh-TW": ["教室", "班級"],
      en: ["class", "classroom"],
      es: ["clase", "aula"],
      ja: ["クラス", "教室"],
      de: ["klassenraum", "klasse"],
      fr: ["classe"],
      pt: ["turma"],
      ko: ["강의실"],
      th: ["ห้องเรียน"],
    };
    const activityTerms: Record<Locale, string[]> = {
      "zh-TW": ["活動"],
      en: ["activity"],
      es: ["actividad"],
      ja: ["活動"],
      de: ["aktivität"],
      fr: ["activité"],
      pt: ["atividade"],
      ko: ["활동"],
      th: ["กิจกรรม"],
    };
    for (const locale of locales) {
      const text = (key: MessageKey) => translate(locale, key).toLocaleLowerCase(locale);
      for (const term of classTerms[locale]) {
        expect(text("activity_code_title"), `${locale} activity_code_title`).not.toContain(term);
        expect(text("activity_code_hint"), `${locale} activity_code_hint`).not.toContain(term);
        expect(text("qr_alt"), `${locale} qr_alt`).not.toContain(term);
      }
      for (const term of activityTerms[locale]) {
        expect(text("landing_code_label"), `${locale} landing_code_label`).toContain(term);
      }
      expect(
        classTerms[locale].some((term) => text("classroom_code_hint").includes(term)),
        `${locale} classroom_code_hint`,
      ).toBe(true);
    }
  });

  it("substitutes {n} style placeholders", () => {
    expect(translate("zh-TW", "report_turn_ref", { turns: 3 })).toContain("3");
    expect(translate("ja", "live_page", { page: 2, total: 5 })).toBe("5 ページ中 2 ページ");
  });

  it("renders an explicit locale without touching the active one", () => {
    setLocale("zh-TW");
    expect(translate("en", "common_send")).toBe("Send");
    expect(translate("es", "common_send")).toBe("Enviar");
    expect(translate("ja", "common_send")).toBe("送信");
    expect(translate("zh-TW", "common_send")).toBe("送出");
  });

  it("syncs the document title and lang with the locale", () => {
    expect(locales.map(documentTitle)).toEqual([
      "Enji · 蘇格拉底式對話教室",
      "Enji · Socratic Dialogue Classroom",
      "Enji · Aula de diálogo socrático",
      "Enji · ソクラテス式問答教室",
      "Enji · Sokratisches Dialog-Klassenzimmer",
      "Enji · Classe de dialogue socratique",
      "Enji · Sala de Diálogo Socrático",
      "Enji · 소크라테스식 대화 강의실",
      "Enji · ห้องเรียนสนทนาแบบโสเครติส",
    ]);
    for (const locale of locales) {
      setLocale(locale);
      expect(document.documentElement.lang).toBe(locale);
      expect(document.title).toBe(documentTitle(locale));
    }
  });

  it("privacy and data-deletion copy points to the in-app deletion flow in every locale", () => {
    for (const locale of locales) {
      const privacy = translate(locale, "privacy_delete_body", { email: "privacy@g36maid.dev" });
      expect(privacy).toContain("/data-deletion");
      expect(privacy).not.toMatch(/開發中|in development|en desarrollo/);
      const contact = translate(locale, "datadeletion_contact_body", { email: "privacy@g36maid.dev" });
      expect(contact).toContain("privacy@g36maid.dev");
      expect(contact).not.toMatch(/管理管道|administration channels|canales de administración/);
    }
  });

  it("resolves browser language tags to the contract locale, preferring a full region tag over its base language", () => {
    const descriptor = Object.getOwnPropertyDescriptor(navigator, "languages");
    Object.defineProperty(navigator, "languages", { value: ["zh-TW", "zh", "en-US", "en"], configurable: true });
    try {
      expect(navigatorLocale()).toBe("zh-TW");
      Object.defineProperty(navigator, "languages", { value: ["zh-Hant", "en-US"], configurable: true });
      expect(navigatorLocale()).toBe("zh-TW");
      Object.defineProperty(navigator, "languages", { value: ["ja-JP", "en-US"], configurable: true });
      expect(navigatorLocale()).toBe("ja");
      Object.defineProperty(navigator, "languages", { value: ["ja-", "es-AR"], configurable: true });
      expect(navigatorLocale()).toBe("es");
    } finally {
      if (descriptor) Object.defineProperty(navigator, "languages", descriptor);
      else Reflect.deleteProperty(navigator, "languages");
    }
  });

  it("keeps the static HTML title equal to the zh-TW title", () => {
    const html = readFileSync("index.html", "utf8");
    expect(html).toContain(`<title>${documentTitle("zh-TW")}</title>`);
  });
});
