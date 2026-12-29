import { Copy, Share2, X } from "lucide-react";
import { useId, useState } from "react";
import { createPortal } from "react-dom";
import { QrBlock, absoluteUrl } from "@/components/QrBlock";
import { Button, TrapDialog } from "@/components/ui";
import { useI18n } from "@/i18n";

export function JoinCodeModal({
  onClose,
  label,
  title,
  subtitle,
  code,
  url,
  hint,
  children,
}: {
  onClose: () => void;
  label: string;
  title: string;
  subtitle?: string;
  code: string;
  url: string;
  hint?: string;
  children?: React.ReactNode;
}) {
  const { t } = useI18n();
  const titleId = useId();
  const [copied, setCopied] = useState<"code" | "link" | null>(null);
  const [copyFailed, setCopyFailed] = useState<"code" | "link" | null>(null);
  const link = absoluteUrl(url);
  const canShare = typeof navigator.share === "function";

  async function copy(kind: "code" | "link", text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      setCopyFailed(null);
    } catch {
      setCopied(null);
      setCopyFailed(kind);
    }
  }

  async function share() {
    if (typeof navigator.share !== "function") return;
    try {
      await navigator.share({ title: subtitle || title, url: link });
    } catch (error) {
      if (typeof error === "object" && error !== null && "name" in error && error.name === "AbortError") return;
      await copy("link", link);
    }
  }

  return createPortal(
    <TrapDialog
      ariaLabelledBy={titleId}
      className="anim-fade absolute inset-x-0 bottom-0 max-h-[90dvh] overflow-y-auto overscroll-contain rounded-t-2xl border border-line bg-card p-card wrap-anywhere max-sm:pb-[calc(env(safe-area-inset-bottom)+--spacing(4))] sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-[min(64rem,calc(100vw-4rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl md:p-section"
      onClose={onClose}
    >
      <div className="flex items-start justify-between gap-stack">
        <div className="min-w-0">
          {label !== title && <p className="text-xs font-medium tracking-wider text-ember">{label}</p>}
          <h2 id={titleId} className="break-words font-serif text-2xl leading-snug text-ink sm:text-3xl">
            {title}
          </h2>
          {subtitle && <p className="mt-1 break-words text-base text-ink-soft">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("common_close")}
          className="touch-target flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-ink-soft hover:bg-paper-deep hover:text-ink"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <div className="mt-section flex flex-col items-center gap-section sm:flex-row sm:justify-between sm:gap-stack">
        <div className="flex w-full min-w-0 flex-col items-center gap-stack sm:w-auto sm:flex-1 sm:items-start">
          <div className="text-center sm:text-left">
            <p className="text-xs text-ink-soft">{t("classroom_code_label")}</p>
            <p
              translate="no"
              className="break-all font-mono text-5xl leading-tight font-semibold tracking-[0.2em] text-ink sm:text-6xl"
            >
              {code}
            </p>
          </div>
          <p translate="no" className="break-all text-center font-mono text-sm text-ink-soft sm:text-left">
            {link}
          </p>
          <div className="flex w-full flex-col gap-inline sm:w-auto sm:flex-row sm:flex-wrap">
            {canShare && (
              <Button variant="primary" onClick={() => void share()}>
                <Share2 className="size-4" aria-hidden />
                {t("join_link_share")}
              </Button>
            )}
            <Button variant="outline" onClick={() => void copy("link", link)}>
              <Copy className="size-4" aria-hidden />
              {copied === "link" ? t("setup_copied") : t("join_link_copy")}
            </Button>
            <Button variant="outline" onClick={() => void copy("code", code)}>
              <Copy className="size-4" aria-hidden />
              {copied === "code" ? t("setup_copied") : t("classroom_code_copy")}
            </Button>
          </div>
          <span role="status" className="sr-only">
            {copied ? t("setup_copied") : ""}
          </span>
          {copyFailed && (
            <p role="alert" className="text-sm text-flag">
              {t(copyFailed === "code" ? "classroom_code_copy_failed" : "room_copy_failed")}
            </p>
          )}
          {hint && <p className="text-sm leading-relaxed text-ink-soft">{hint}</p>}
        </div>
        <div className="shrink-0 max-sm:*:size-44!">
          <QrBlock url={url} size={280} />
        </div>
      </div>
      {children && <div className="mt-section flex flex-wrap gap-inline border-t border-line pt-card">{children}</div>}
    </TrapDialog>,
    document.body,
  );
}
