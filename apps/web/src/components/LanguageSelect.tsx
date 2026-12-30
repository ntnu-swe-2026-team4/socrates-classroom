import { ChevronDown, Globe } from "lucide-react";
import { LANGS, type Locale, useI18n } from "@/i18n";
import { useChooseLocale } from "@/lib/profile";
import { cn } from "@/components/ui";

const VARIANTS = {
  default:
    "rounded-lg border border-line-strong bg-paper text-ink hover:border-ember-deep focus-visible:ring-2 focus-visible:ring-ember/50",
  legal: "border border-line-strong bg-paper text-ink hover:bg-ink/5 focus-visible:ring-2 focus-visible:ring-ember/50",
  comic:
    "border-[1.5px] border-comic-ink bg-comic-paper text-comic-ink hover:bg-comic-ground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-comic-ochre",
} as const;

export function LanguageSelect({
  variant = "default",
  compact = false,
  className,
}: {
  variant?: keyof typeof VARIANTS;
  compact?: boolean;
  className?: string;
}) {
  const { t, locale } = useI18n();
  const chooseLocale = useChooseLocale();
  const onChange = (value: string) => {
    const next = LANGS.find((lang) => lang.code === value)?.code;
    if (next && next !== locale) chooseLocale(next satisfies Locale);
  };
  return (
    <div className={cn("relative inline-flex shrink-0 items-center", className)}>
      <Globe
        aria-hidden
        className={cn(
          "pointer-events-none absolute left-2.5 size-4",
          variant === "comic" ? "text-comic-ink" : "text-ink-soft",
        )}
      />
      <select
        aria-label={t("settings_lang")}
        value={locale}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          "touch-target h-10 cursor-pointer appearance-none py-1.5 pr-8 pl-8 text-[13px] font-medium outline-none transition-colors",
          compact ? "max-w-[9.5rem] sm:max-w-none" : "min-w-[11rem]",
          VARIANTS[variant],
        )}
      >
        {LANGS.map(({ code, label }) => (
          <option key={code} value={code} lang={code} className="bg-paper text-ink">
            {label}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden
        className={cn(
          "pointer-events-none absolute right-2.5 size-3.5",
          variant === "comic" ? "text-comic-ink" : "text-ink-soft",
        )}
      />
    </div>
  );
}
