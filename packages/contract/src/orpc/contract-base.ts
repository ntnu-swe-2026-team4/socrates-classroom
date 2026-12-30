import { z } from "zod";

export type HttpAuth = "public" | "session" | "user" | "admin" | "dev";

export type PerIpPolicy = { readonly kind: "perIp"; readonly name: string; readonly limit: number };
export type PerUserPolicy = { readonly kind: "perUser"; readonly name: string; readonly limit: number };
export type PerCallerPolicy = { readonly kind: "perCaller"; readonly name: string; readonly limit: number };
export type NoLimitPolicy = { readonly kind: "none"; readonly reason: string };

export type RateLimitPolicy = PerIpPolicy | PerUserPolicy | PerCallerPolicy | NoLimitPolicy;

export const perIp = (name: string, limit: number): PerIpPolicy => ({ kind: "perIp", name, limit });
export const perUser = (name: string, limit: number): PerUserPolicy => ({ kind: "perUser", name, limit });
export const perCaller = (name: string, limit: number): PerCallerPolicy => ({ kind: "perCaller", name, limit });
export const noLimit = (reason: string): NoLimitPolicy => ({ kind: "none", reason });

export const LANGUAGES = [
  { lang: "zh", locale: "zh-TW", label: "繁體中文", short: "中", promptName: "Traditional Chinese (繁體中文)" },
  { lang: "en", locale: "en", label: "English", short: "EN", promptName: "English" },
  { lang: "es", locale: "es", label: "Español", short: "ES", promptName: "Spanish (Español)" },
  { lang: "ja", locale: "ja", label: "日本語", short: "JA", promptName: "Japanese (日本語)" },
  { lang: "de", locale: "de", label: "Deutsch", short: "DE", promptName: "German (Deutsch)" },
  { lang: "fr", locale: "fr", label: "Français", short: "FR", promptName: "French (Français)" },
  { lang: "pt", locale: "pt", label: "Português", short: "PT", promptName: "Portuguese (Português)" },
  { lang: "ko", locale: "ko", label: "한국어", short: "KO", promptName: "Korean (한국어)" },
  { lang: "th", locale: "th", label: "ภาษาไทย", short: "TH", promptName: "Thai (ภาษาไทย)" },
] as const;

export type Lang = (typeof LANGUAGES)[number]["lang"];
export type Locale = (typeof LANGUAGES)[number]["locale"];
export const LANG_CODES = LANGUAGES.map((language) => language.lang);
export const LangSchema = z.enum(LANG_CODES);
export const LANG_NAMES = Object.fromEntries(LANGUAGES.map(({ lang, promptName }) => [lang, promptName])) as Record<
  Lang,
  string
>;
export function coerceLang(value: unknown): Lang {
  const parsed = LangSchema.safeParse(value);
  return parsed.success ? parsed.data : LANGUAGES[0].lang;
}
export function coerceLangOrNull(value: unknown): Lang | null {
  if (value === null || value === undefined) return null;
  const parsed = LangSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}
export const LOCALES = LANGUAGES.map((language) => language.locale);
export const LANG_OF_LOCALE = Object.fromEntries(LANGUAGES.map(({ lang, locale }) => [locale, lang])) as Record<
  Locale,
  Lang
>;
export const LOCALE_OF_LANG = Object.fromEntries(LANGUAGES.map(({ lang, locale }) => [lang, locale])) as Record<
  Lang,
  Locale
>;

export const UserSchema = z.object({
  id: z.string(),
  name: z.string(),
  isAdmin: z.boolean(),
  emailVerified: z.boolean(),
  isAnonymous: z.boolean().default(false),
});
export type User = z.infer<typeof UserSchema>;

export const ERROR_CODES = [
  "unauthorized",
  "forbidden",
  "not_found",
  "conflict",
  "validation",
  "rate_limited",
  "internal_error",
  "join_code_invalid",
  "invite_invalid",
  "invite_revoked",
  "invite_expired",
  "tos_required",
  "name_taken",
  "account_disabled",
  "activity_finished",
  "activity_running",
  "llm_unavailable",
  "byok_provider_invalid",
  "byok_model_no_tools",
  "oauth_unavailable",
  "oauth_state_invalid",
  "oauth_email_unverified",
  "oauth_failed",
  "email_taken",
  "email_unverified",
  "reset_token_invalid",
  "verify_token_invalid",
  "email_not_set",
  "topic_axes_required",
  "report_axes_not_allowed",
  "reauth_required",
  "invalid_credentials",
  "password_not_set",
  "weak_password",
  "common_password",
  "password_too_short",
  "password_too_long",
  "identity_taken",
  "provider_already_linked",
  "email_already_linked",
  "identity_not_found",
  "last_login_method",
  "last_admin",
  "last_verified_method",
  "reauth_identity_mismatch",
  "cancel_token_invalid",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];
