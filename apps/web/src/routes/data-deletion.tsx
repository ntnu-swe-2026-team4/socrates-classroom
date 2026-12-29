import { createFileRoute, Link } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { PageShell } from "@/components/ui";
import { useT } from "@/i18n";
import { OPERATOR_EMAIL } from "@/lib/legal";

export const Route = createFileRoute("/data-deletion")({
  component: DataDeletionPage,
});

function DataDeletionPage() {
  const t = useT();
  return (
    <PageShell className="max-w-2xl">
      <div className="flex items-center gap-2.5">
        <ShieldCheck className="size-5 shrink-0 text-ember" aria-hidden />
        <h1 className="text-[22px] leading-tight font-semibold tracking-tight text-ink">{t("datadeletion_title")}</h1>
      </div>
      <p className="text-[14px] leading-relaxed text-ink-soft">{t("datadeletion_intro")}</p>
      <section aria-labelledby="datadeletion-how" className="flex flex-col gap-stack">
        <h2 id="datadeletion-how" className="font-serif text-[16px] font-semibold text-ink">
          {t("datadeletion_how_title")}
        </h2>
        <p className="text-[13.5px] leading-relaxed text-ink-soft">{t("datadeletion_how_steps")}</p>
        <Link
          to="/settings"
          className="touch-target inline-flex w-fit items-center text-[13px] text-ember underline decoration-ember/40 underline-offset-2 hover:decoration-ember"
        >
          {t("settings_title")}
        </Link>
      </section>
      <section aria-labelledby="datadeletion-removed" className="flex flex-col gap-stack">
        <h2 id="datadeletion-removed" className="font-serif text-[16px] font-semibold text-ink">
          {t("datadeletion_removed_title")}
        </h2>
        <p className="text-[13.5px] leading-relaxed text-ink-soft">{t("datadeletion_removed_body")}</p>
      </section>
      <section aria-labelledby="datadeletion-retained" className="flex flex-col gap-stack">
        <h2 id="datadeletion-retained" className="font-serif text-[16px] font-semibold text-ink">
          {t("datadeletion_retained_title")}
        </h2>
        <p className="text-[13.5px] leading-relaxed text-ink-soft">{t("datadeletion_retained_body")}</p>
      </section>
      <section aria-labelledby="datadeletion-contact" className="flex flex-col gap-stack">
        <h2 id="datadeletion-contact" className="font-serif text-[16px] font-semibold text-ink">
          {t("datadeletion_contact_title")}
        </h2>
        <p className="text-[13.5px] leading-relaxed text-ink-soft">
          {t("datadeletion_contact_body", { email: OPERATOR_EMAIL })}
        </p>
      </section>
    </PageShell>
  );
}
