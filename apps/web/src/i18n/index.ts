import { useCallback, useSyncExternalStore } from "react";
import { LANG_OF_LOCALE, LANGUAGES, type Lang, type Locale, LOCALE_OF_LANG } from "@socrates/contract";
import { extractLocaleFromCookie, setLocale as paraglideSetLocale } from "@/paraglide/runtime";
import { m } from "@/paraglide/messages";

type RuntimeLocale = typeof import("@/paraglide/runtime").locales[number];
type AssertEqual<A, B> = [A] extends [B] ? ([B] extends [A] ? true : never) : never;
export const LOCALES_PARITY: AssertEqual<Locale, RuntimeLocale> = true;

export const locales: readonly Locale[] = LANGUAGES.map((language) => language.locale);
export const LANGS = LANGUAGES.map(({ locale: code, label, short }) => ({ code, label, short }));
export const LANG_SHORT = Object.fromEntries(LANGS.map(({ code, short }) => [code, short])) as Record<Locale, string>;
export type { Locale };

export function apiLangOf(locale: Locale): Lang {
  return LANG_OF_LOCALE[locale];
}

export function localeOfLang(lang: Lang): Locale {
  return LOCALE_OF_LANG[lang];
}

export type MessageKey = keyof typeof m;
type InputsOf<K extends MessageKey> = Parameters<(typeof m)[K]>[0];
type LocalizedMessage<K extends MessageKey> = (vars: InputsOf<K>, options: { locale: Locale }) => string;

export function translate<K extends MessageKey>(locale: Locale, key: K, vars?: InputsOf<K>): string {
  const message = m[key] as LocalizedMessage<K>;
  return message(vars ?? ({} as InputsOf<K>), { locale });
}

export type Translate = <K extends MessageKey>(key: K, vars?: InputsOf<K>) => string;

export function documentTitle(locale: Locale): string {
  return `${translate(locale, "brand_name")} · ${translate(locale, "app_sub")}`;
}

function syncDocument(locale: Locale) {
  if (typeof document === "undefined") return;
  document.documentElement.lang = locale;
  document.title = documentTitle(locale);
}

function localeOfTag(tag: string): Locale | undefined {
  let normalized: string;
  try {
    normalized = new Intl.Locale(tag.trim()).baseName.toLowerCase();
  } catch {
    return undefined;
  }
  const byLocale = [...LANGUAGES].sort((a, b) => b.locale.length - a.locale.length);
  for (const { locale } of byLocale) {
    const prefix = locale.toLowerCase();
    if (normalized === prefix || normalized.startsWith(`${prefix}-`)) return locale;
  }
  const byLang = LANGUAGES.find(({ lang }) => normalized === lang || normalized.startsWith(`${lang}-`));
  return byLang?.locale;
}

function clearLegacyLocale(): void {
  try {
    localStorage.removeItem("locale");
  } catch {}
}

function legacyStoredLocale(): Locale | undefined {
  try {
    const saved = localStorage.getItem("locale");
    if (!saved) return undefined;
    return localeOfTag(saved === "zh" ? "zh-TW" : saved);
  } catch {
    return undefined;
  }
}

export function navigatorLocale(): Locale | undefined {
  try {
    for (const tag of navigator.languages) {
      const match = localeOfTag(tag);
      if (match !== undefined) return match;
    }
  } catch {}
  return undefined;
}

const listeners = new Set<() => void>();

function readInitial(): Locale {
  if (typeof document === "undefined") return "zh-TW";
  const fromCookie = extractLocaleFromCookie();
  if (fromCookie !== undefined) {
    clearLegacyLocale();
    return fromCookie;
  }
  const fromLegacy = legacyStoredLocale();
  if (fromLegacy !== undefined) {
    paraglideSetLocale(fromLegacy, { reload: false });
    if (extractLocaleFromCookie() === fromLegacy) clearLegacyLocale();
    return fromLegacy;
  }
  return navigatorLocale() ?? "zh-TW";
}

let current: Locale = readInitial();
syncDocument(current);

export function setLocale(locale: Locale) {
  paraglideSetLocale(locale, { reload: false });
  if (extractLocaleFromCookie() === locale) clearLegacyLocale();
  current = locale;
  syncDocument(locale);
  for (const notify of listeners) notify();
}

export function subscribeLocale(notify: () => void) {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

export function localeSnapshot(): Locale {
  return current;
}

export function useI18n(): { t: Translate; locale: Locale } {
  const locale = useSyncExternalStore(subscribeLocale, localeSnapshot);
  const t = useCallback<Translate>((key, vars) => translate(locale, key, vars), [locale]);
  return { t, locale };
}

export function useT(): Translate {
  return useI18n().t;
}

export function useFormatDate(): (iso: string) => string {
  const { locale } = useI18n();
  return (iso) => new Date(iso).toLocaleDateString(locale);
}
