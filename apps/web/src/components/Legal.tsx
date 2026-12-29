import { SoundToggleButton } from "@/components/SoundToggleButton";
import { Link } from "@tanstack/react-router";
import { cn } from "@/components/ui";
import { LANGS, useI18n, useT } from "@/i18n";
import { useChooseLocale } from "@/lib/profile";
import { EFFECTIVE_DATE, OPERATOR_EMAIL, type LegalDoc } from "@/lib/legal";

const LEGAL_LINK_FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-comic-paper focus-visible:ring-2 focus-visible:ring-comic-ink";

export function LegalLinks({ className, linkClassName }: { className?: string; linkClassName?: string }) {
  const t = useT();
  return (
    <span className={className}>
      {t("legal_read_before")}
      <Link to="/terms" className={cn(LEGAL_LINK_FOCUS, linkClassName)}>
        {t("legal_terms_link")}
      </Link>
      {t("legal_read_and")}
      <Link to="/privacy" className={cn(LEGAL_LINK_FOCUS, linkClassName)}>
        {t("legal_privacy_link")}
      </Link>
      {t("legal_read_after")}
    </span>
  );
}

function LanguageSwitch() {
  const { t, locale } = useI18n();
  const chooseLocale = useChooseLocale();
  return (
    <fieldset className="m-0 flex min-w-0 flex-wrap border border-line-strong bg-paper p-0">
      <legend className="sr-only">{t("settings_lang")}</legend>
      {LANGS.map((lang) => (
        <button
          key={lang.code}
          type="button"
          lang={lang.code}
          aria-pressed={locale === lang.code}
          aria-label={`${lang.label} · ${lang.short}`}
          title={lang.label}
          onClick={() => chooseLocale(lang.code)}
          className={cn(
            "touch-target h-10 cursor-pointer px-3 text-[12.5px] transition-colors hover:bg-ink/10 [button+&]:border-l [button+&]:border-l-line-strong",
            locale === lang.code ? "bg-ink font-bold text-paper" : "bg-paper text-ink",
          )}
        >
          {lang.short}
        </button>
      ))}
    </fieldset>
  );
}

function DocLink({ to, label, current }: { to: "/terms" | "/privacy"; label: string; current: boolean }) {
  if (current) {
    return (
      <span aria-current="page" className="font-bold text-ink">
        {label}
      </span>
    );
  }
  return (
    <Link
      to={to}
      className="touch-target inline-flex items-center text-ink-soft transition-colors hover:text-ember focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
    >
      {label}
    </Link>
  );
}

export function LegalPage({ doc }: { doc: LegalDoc }) {
  const { t } = useI18n();
  const vars = { email: OPERATOR_EMAIL, date: EFFECTIVE_DATE };
  return (
    <div className="flex min-h-dvh flex-col bg-paper text-ink">
      <header className="border-b border-line bg-paper-deep">
        <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center gap-inline px-gutter py-stack">
          <Link
            to="/"
            className="touch-target flex items-center gap-inline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
          >
            <span className="flex size-9 items-center justify-center bg-ink font-serif text-[18px] font-black text-paper">
              {t("app_mark")}
            </span>
            <span className="text-[14px] font-bold tracking-[0.25em] uppercase max-sm:sr-only">{t("brand_name")}</span>
          </Link>
          <span className="flex-1" />
          <LanguageSwitch />
          <SoundToggleButton className="border-line-strong bg-paper text-ink" />
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-gutter py-section wrap-anywhere">
        <article>
          <h1 className="font-serif text-[30px] leading-tight font-bold">{t(doc.title)}</h1>
          <p className="mt-2 text-[13px] text-ink-faint">{t("legal_effective", vars)}</p>
          {doc.intro.map((key) => (
            <p key={key} className="mt-stack text-[14.5px] leading-7 text-ink-soft">
              {t(key, vars)}
            </p>
          ))}
          {doc.sections.map((section) => (
            <section key={section.title} id={section.anchor} className="scroll-mt-6">
              <h2 className="mt-section font-serif text-[19px] font-semibold">{t(section.title)}</h2>
              {section.blocks.map((block) =>
                block.kind === "p" ? (
                  <p key={block.key} className="mt-stack text-[14.5px] leading-7 text-ink-soft">
                    {t(block.key, vars)}
                  </p>
                ) : (
                  <ul
                    key={block.keys[0]}
                    className="mt-stack list-disc space-y-inline pl-5 text-[14.5px] leading-7 text-ink-soft"
                  >
                    {block.keys.map((key) => (
                      <li key={key}>{t(key, vars)}</li>
                    ))}
                  </ul>
                ),
              )}
            </section>
          ))}
        </article>
      </main>
      <footer className="border-t border-line bg-paper-deep">
        <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-stack px-gutter py-stack text-[13px]">
          <nav aria-label={t("legal_other_docs")} className="flex flex-wrap items-center gap-inline">
            <DocLink to="/terms" label={t("legal_terms_link")} current={doc.title === "legal_terms_link"} />
            <span aria-hidden>·</span>
            <DocLink to="/privacy" label={t("legal_privacy_link")} current={doc.title === "legal_privacy_link"} />
          </nav>
          <Link
            to="/"
            className="touch-target inline-flex items-center text-ink-soft transition-colors hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
          >
            {t("common_back")}
          </Link>
        </div>
      </footer>
    </div>
  );
}
