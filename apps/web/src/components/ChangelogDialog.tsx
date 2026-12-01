import { useId, useState } from "react";
import { createPortal } from "react-dom";
import { ExternalLink, Sparkles, X } from "lucide-react";
import { Markdown } from "@/components/Markdown";
import { Backdrop, Button, POPUP_SURFACE, cn, trapDialogFocus } from "@/components/ui";
import { useI18n } from "@/i18n";
import {
  CHANGELOG_RELEASES,
  CURRENT_VERSION,
  dismissChangelog,
  releaseTagUrl,
  releasesPageUrl,
  seedChangelogBaseline,
  useChangelogModal,
  type ChangelogRelease,
} from "@/lib/changelog";

export function ChangelogHost({ userId, tourActive }: { userId: string; tourActive: boolean }) {
  const state = useChangelogModal(userId, tourActive);

  return (
    <>
      <span
        aria-hidden
        className="hidden"
        ref={(node) => {
          if (node) seedChangelogBaseline(userId);
        }}
      />
      {state.open && (
        <ChangelogDialog
          key={`${state.mode}-${state.releases.map((release) => release.version).join(",")}`}
          mode={state.mode}
          releases={state.releases}
          hasMoreHistory={state.hasMoreHistory}
          onClose={() => dismissChangelog(userId)}
        />
      )}
    </>
  );
}

export function ChangelogDialog({
  mode,
  releases,
  hasMoreHistory,
  onClose,
}: {
  mode: "update" | "history";
  releases: readonly ChangelogRelease[];
  hasMoreHistory: boolean;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const titleId = useId();
  const [showAll, setShowAll] = useState(mode === "history");
  const visibleReleases = showAll ? CHANGELOG_RELEASES : releases;

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <Backdrop className="anim-fade absolute inset-0 bg-black/45" onClick={onClose} />
      <div
        ref={trapDialogFocus}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            onClose();
          }
        }}
        className={cn(
          POPUP_SURFACE,
          "anim-rise relative flex max-h-[85dvh] w-full max-w-2xl flex-col border border-line bg-paper",
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Sparkles className="size-4 shrink-0 text-ember" aria-hidden />
              <h2 id={titleId} className="font-serif text-[18px] font-semibold text-ink">
                {t(showAll ? "changelog_history_title" : "changelog_whats_new_title")}
              </h2>
              <span className="rounded-full border border-line-strong bg-paper-deep px-2.5 py-0.5 font-mono text-[11.5px] font-medium text-ink-soft">
                v{CURRENT_VERSION}
              </span>
            </div>
            <p className="mt-1 text-[13px] text-ink-soft">
              {t(showAll ? "changelog_history_subtitle" : "changelog_whats_new_subtitle")}
            </p>
          </div>
          <button
            type="button"
            aria-label={t("changelog_close")}
            onClick={onClose}
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-paper-deep hover:text-ink"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {visibleReleases.length === 0 ? (
            <p className="text-[13.5px] text-ink-soft">{t("changelog_empty")}</p>
          ) : (
            <div className="space-y-6">
              {visibleReleases.map((release) => (
                <article key={release.version} className="border-b border-line pb-5 last:border-b-0 last:pb-0">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-ink px-2 py-0.5 font-mono text-[12px] font-semibold text-paper">
                        v{release.version}
                      </span>
                      <time className="text-[12.5px] text-ink-faint tabular-nums">{release.date}</time>
                    </div>
                    <a
                      href={releaseTagUrl(release.version)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[12.5px] text-ember underline decoration-ember/40 underline-offset-2 hover:decoration-ember"
                    >
                      {t("changelog_view_github")}
                      <ExternalLink className="size-3.5" aria-hidden />
                    </a>
                  </div>
                  <Markdown>{release.body}</Markdown>
                </article>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-3">
            {!showAll && hasMoreHistory && (
              <Button variant="ghost" size="sm" onClick={() => setShowAll(true)}>
                {t("changelog_show_all")}
              </Button>
            )}
            <a
              href={releasesPageUrl()}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[12.5px] text-ink-soft underline decoration-line-strong underline-offset-2 hover:text-ink"
            >
              {t("changelog_all_releases")}
              <ExternalLink className="size-3.5" aria-hidden />
            </a>
          </div>
          <Button size="sm" onClick={onClose}>
            {t("changelog_dismiss")}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
