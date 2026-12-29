import { Copy, X } from "lucide-react";
import { useId, useState } from "react";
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

  return (
    <TrapDialog
      ariaLabelledBy={titleId}
      className="absolute inset-x-0 top-1/2 mx-auto max-h-[90vh] w-[min(64rem,92vw)] -translate-y-1/2 overflow-y-auto rounded-2xl border border-line bg-card p-card shadow-2xl md:p-section"
      onClose={onClose}
    >
      <div className="flex items-start justify-between gap-stack">
        <div className="min-w-0">
          <p className="text-xs font-medium tracking-wider text-ember">{label}</p>
          <h2 id={titleId} className="mt-1 break-words font-serif text-2xl leading-snug text-ink sm:text-3xl">
            {title}
          </h2>
          {subtitle && <p className="mt-1 break-words text-base text-ink-soft">{subtitle}</p>}
        </div>
        <Button variant="ghost" size="sm" aria-label={t("common_close")} onClick={onClose}>
          <X className="size-4" aria-hidden />
        </Button>
      </div>
      <div className="mt-section grid grid-cols-1 gap-section md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
        <div className="min-w-0 space-y-stack">
          <p className="break-all font-mono text-5xl leading-tight font-semibold tracking-[0.2em] text-ink sm:text-6xl">
            {code}
          </p>
          <p className="break-all font-mono text-sm text-ink-soft">{link}</p>
          <div className="flex flex-wrap gap-inline">
            <Button variant="outline" size="sm" onClick={() => void copy("code", code)}>
              <Copy className="size-4" aria-hidden />
              {copied === "code" ? t("setup_copied") : t("classroom_code_copy")}
            </Button>
            <Button variant="outline" size="sm" onClick={() => void copy("link", link)}>
              <Copy className="size-4" aria-hidden />
              {copied === "link" ? t("setup_copied") : t("join_link_copy")}
            </Button>
          </div>
          {copyFailed && (
            <p role="alert" className="text-sm text-flag">
              {t(copyFailed === "code" ? "classroom_code_copy_failed" : "room_copy_failed")}
            </p>
          )}
          {hint && <p className="text-sm leading-relaxed text-ink-soft">{hint}</p>}
        </div>
        <div className="flex justify-center md:justify-end">
          <QrBlock url={url} size={240} />
        </div>
      </div>
      {children && <div className="mt-section flex flex-wrap gap-inline border-t border-line pt-card">{children}</div>}
    </TrapDialog>
  );
}
