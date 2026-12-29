import { useId, useState } from "react";
import { createPortal } from "react-dom";
import { Copy, Share2, UserPlus, X } from "lucide-react";
import { absoluteUrl, QrBlock } from "@/components/QrBlock";
import { Button, TrapDialog } from "@/components/ui";
import { useT } from "@/i18n";

type CopyState = "idle" | "code" | "url" | "failed";

export function InviteStudentsButton({
  code,
  url,
  activityTitle,
  onOpen,
}: {
  code: string;
  url: string;
  activityTitle: string;
  onOpen: () => void;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);

  function show() {
    onOpen();
    setOpen(true);
  }

  return (
    <>
      <Button variant="primary" size="sm" onClick={show}>
        <UserPlus className="size-3.5" aria-hidden />
        {t("live_invite")}
      </Button>
      {open && <InviteDialog code={code} url={url} activityTitle={activityTitle} onClose={() => setOpen(false)} />}
    </>
  );
}

function InviteDialog({
  code,
  url: rawUrl,
  activityTitle,
  onClose,
}: {
  code: string;
  url: string;
  activityTitle: string;
  onClose: () => void;
}) {
  const t = useT();
  const titleId = useId();
  const url = absoluteUrl(rawUrl);
  const canShare = typeof navigator.share === "function";
  const [copy, setCopy] = useState<CopyState>("idle");

  async function copyText(value: string, what: "code" | "url") {
    try {
      await navigator.clipboard.writeText(value);
      setCopy(what);
    } catch {
      setCopy("failed");
    }
  }

  async function share() {
    try {
      await navigator.share({ title: activityTitle, url });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      await copyText(url, "url");
    }
  }

  return createPortal(
    <TrapDialog
      ariaLabelledBy={titleId}
      onClose={onClose}
      className="anim-fade absolute inset-x-0 bottom-0 max-h-[90dvh] overflow-y-auto overscroll-contain rounded-t-2xl border border-line bg-card p-card wrap-anywhere max-sm:pb-[calc(env(safe-area-inset-bottom)+--spacing(4))] sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-[min(48rem,calc(100vw-4rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl"
    >
      <div className="flex items-start justify-between gap-stack">
        <div className="min-w-0">
          <h2 id={titleId} className="font-serif text-xl text-ink">
            {t("live_invite")}
          </h2>
          <p className="mt-1 text-sm text-ink-soft">{activityTitle}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("live_invite_close")}
          className="touch-target flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-ink-soft hover:bg-paper-deep hover:text-ink"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>

      <div className="mt-4 flex flex-col items-center gap-stack sm:flex-row sm:justify-between">
        <div className="flex min-w-0 flex-col items-center gap-stack sm:flex-1 sm:items-start">
          <div className="text-center sm:text-left">
            <p className="text-xs text-ink-soft">{t("classroom_code_label")}</p>
            <p translate="no" className="font-mono text-4xl font-semibold tracking-[0.2em] text-ink sm:text-6xl">
              {code}
            </p>
          </div>
          <p translate="no" className="break-all text-center font-mono text-xs text-ink-soft sm:text-left">
            {url}
          </p>
          <div className="flex w-full flex-col gap-inline sm:w-auto sm:flex-row sm:flex-wrap">
            {canShare && (
              <Button variant="primary" onClick={() => void share()}>
                <Share2 className="size-4" aria-hidden />
                {t("live_invite_share")}
              </Button>
            )}
            <Button variant="outline" onClick={() => void copyText(url, "url")}>
              <Copy className="size-4" aria-hidden />
              {copy === "url" ? t("setup_copied") : t("setup_copy")}
            </Button>
            <Button variant="outline" onClick={() => void copyText(code, "code")}>
              <Copy className="size-4" aria-hidden />
              {copy === "code" ? t("setup_copied") : t("classroom_code_copy")}
            </Button>
          </div>
          <span role="status" className="sr-only">
            {copy === "url" || copy === "code" ? t("setup_copied") : ""}
          </span>
          {copy === "failed" && (
            <p role="alert" className="text-sm text-flag">
              {t("room_copy_failed")}
            </p>
          )}
        </div>
        <div className="shrink-0 max-sm:*:size-44!">
          <QrBlock url={url} size={280} />
        </div>
      </div>
    </TrapDialog>,
    document.body,
  );
}
