import type React from "react";
import { cloneElement, isValidElement, useId, useCallback, useState } from "react";
import { createPortal } from "react-dom";
import { cva } from "class-variance-authority";
import { clsx } from "clsx";
import { ArrowLeft } from "lucide-react";
import { extendTailwindMerge } from "tailwind-merge";
import { DotMatrixLoader, type DotMatrixPattern } from "@/components/DotMatrixLoader";
import { useDomEvent, useTimeout } from "@/hooks/useSubscription";
import { useI18n } from "@/i18n";
import { type EllipsisKind, observeEllipsis } from "@/lib/ellipsis";
import { playSound } from "@/lib/sound";

const twMerge = extendTailwindMerge({
  extend: { theme: { spacing: ["gutter", "section", "card", "stack", "inline"], container: ["page"] } },
});

export function cn(...inputs: Parameters<typeof clsx>) {
  return twMerge(clsx(inputs));
}

export const buttonStyles = cva(
  "touch-target inline-flex max-w-full cursor-pointer items-center justify-center gap-inline rounded-lg py-1.5 text-center font-medium wrap-anywhere transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ember/50 disabled:pointer-events-none disabled:opacity-50 select-none [&>svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "btn-primary bg-ink font-semibold text-paper hover:bg-ember hover:text-on-ember",
        danger: "bg-flag font-semibold text-paper hover:bg-ember hover:text-on-ember",
        outline:
          "btn-outline border border-line-strong bg-paper-deep text-ink-soft hover:border-ember-deep hover:text-ink",
        ghost: "text-ink-soft hover:bg-paper-deep hover:text-ink",
      },
      size: {
        md: "min-h-9 px-4 text-sm",
        sm: "min-h-8 px-3 text-xs",
        lg: "min-h-11 px-6 text-[15px]",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export function Truncate({ text, kind, className }: { text: string; kind: EllipsisKind; className?: string }) {
  const [fitted, setFitted] = useState<string | null>(null);
  const attach = useCallback(
    (host: HTMLSpanElement | null) => {
      const full = host?.firstElementChild;
      if (!host || !(full instanceof HTMLElement)) return;
      return observeEllipsis(host, full, text, kind, setFitted);
    },
    [text, kind],
  );
  return (
    <span ref={attach} title={fitted === null ? undefined : text} className={cn("relative block truncate", className)}>
      <span className={fitted === null ? undefined : "opacity-0"}>{text}</span>
      {fitted !== null && (
        <span aria-hidden className="pointer-events-none absolute inset-0 truncate select-none">
          {fitted}
        </span>
      )}
    </span>
  );
}

export const POPUP_SURFACE = "ht-theme shadow-[3px_3px_0_var(--color-ht-shade)]";

export function Button({
  variant,
  size,
  className,
  type,
  ...props
}: React.ComponentProps<"button"> & {
  variant?: "primary" | "danger" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
}) {
  return <button type={type ?? "button"} className={cn(buttonStyles({ variant, size }), className)} {...props} />;
}

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "touch-target h-9 w-full min-w-0 rounded-lg border border-line-strong bg-paper px-3 text-sm text-ink outline-none placeholder:text-ink-faint focus:border-ink disabled:opacity-60",
        className,
      )}
      {...props}
    />
  );
}

export function Backdrop({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: pointer-only by design — the keyboard path is the dialog's Escape handling and cancel button
    // biome-ignore lint/a11y/noStaticElementInteractions: pointer-only by design — the keyboard path is the dialog's Escape handling and cancel button
    <div className={className} onClick={onClick} />
  );
}

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  const hintId = useId();
  const errorId = useId();
  const describedBy = [hint !== undefined ? hintId : null, error !== undefined ? errorId : null]
    .filter((id): id is string => id !== null)
    .join(" ");
  const control =
    isValidElement<{ "aria-describedby"?: string; "aria-invalid"?: boolean }>(children) && describedBy.length > 0
      ? cloneElement(children, {
          "aria-describedby": describedBy,
          ...(error !== undefined ? { "aria-invalid": true } : {}),
        })
      : children;
  return (
    <span className="flex min-w-0 max-w-full flex-col gap-1">
      {/* biome-ignore lint/a11y/noLabelWithoutControl: children always contain the form control — the wrapping label is the WCAG-preferred implicit association */}
      <label className="flex min-w-0 flex-col gap-1">
        <span className="text-xs text-ink-soft">{label}</span>
        {control}
      </label>
      {hint !== undefined && (
        <span id={hintId} className="text-[11.5px] leading-snug text-ink-faint">
          {hint}
        </span>
      )}
      {error !== undefined && (
        <span id={errorId} role="alert" className="text-[11.5px] leading-snug text-flag">
          {error}
        </span>
      )}
    </span>
  );
}

export function HalftoneFade({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-0 bg-[radial-gradient(var(--color-ink)_1.2px,transparent_1.6px)] bg-size-[11px_11px] opacity-45 [mask-image:linear-gradient(to_left,black,transparent_62%)]",
        className,
      )}
    />
  );
}

export function Card({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("min-w-0 rounded-xl border border-line bg-paper p-card wrap-anywhere shadow-sm", className)}
      {...props}
    />
  );
}

export function Checkbox({
  label,
  checked,
  onCheckedChange,
}: {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <label className="touch-target flex cursor-pointer items-center gap-inline text-left">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onCheckedChange(event.target.checked)}
        className="peer sr-only"
      />
      <span className="flex size-5 shrink-0 items-center justify-center rounded-md border border-line-strong bg-paper-deep transition-colors peer-checked:border-ink peer-checked:bg-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ember peer-checked:[&>svg]:opacity-100">
        <svg
          aria-hidden
          viewBox="0 0 16 16"
          className="h-3.5 w-3.5 fill-none stroke-paper stroke-[2.5] opacity-0 transition-opacity"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 8.5 6.5 12 13 4.5" />
        </svg>
      </span>
      <span className="text-[13.5px] leading-relaxed text-ink-soft">{label}</span>
    </label>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  items,
  label,
}: {
  value: T;
  onChange: (value: T) => void;
  items: { value: T; label: string }[];
  label: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="inline-flex max-w-full flex-wrap gap-0.5 rounded-lg border border-line-strong bg-card p-0.5"
    >
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          role="tab"
          aria-selected={value === item.value}
          onClick={() => onChange(item.value)}
          className={cn(
            "touch-target max-w-full grow cursor-pointer rounded-md px-3.5 py-1.5 text-[13px] wrap-anywhere transition-colors",
            value === item.value ? "bg-ink font-semibold text-paper" : "text-ink-soft hover:text-ink",
          )}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function Switch({
  checked,
  onCheckedChange,
  label,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      data-no-click-sound
      onClick={() => {
        if (checked) {
          playSound("toggleOff", 0.5, { survivesStopAll: true });
          onCheckedChange(false);
        } else {
          onCheckedChange(true);
          playSound("toggleOn", 0.5, { survivesStopAll: true });
        }
      }}
      className="touch-target inline-flex w-11 shrink-0 cursor-pointer items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
    >
      <span
        aria-hidden
        className={cn(
          "inline-flex h-6 w-full items-center rounded-full transition-colors",
          checked ? "bg-ember" : "bg-paper-shade",
        )}
      >
        <span
          className={cn(
            "size-5 rounded-full bg-paper shadow transition-transform",
            checked ? "translate-x-5.5" : "translate-x-0.5",
          )}
        />
      </span>
    </button>
  );
}

export function BackLink({ onClick, label, className }: { onClick: () => void; label: string; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "-ml-1.5 inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-1.5 py-1 text-[12.5px] text-ink-soft hover:bg-paper-deep hover:text-ink",
        className,
      )}
    >
      <ArrowLeft className="size-3.5" aria-hidden />
      {label}
    </button>
  );
}

export function Wordmark({ sub }: { sub?: boolean }) {
  const { t } = useI18n();
  return (
    <span className="font-serif leading-none">
      <span className="text-lg font-semibold tracking-wide text-ink">{t("brand_name")}</span>
      {sub && <span className="ml-2 hidden text-[12.5px] text-ink-faint sm:inline">{t("app_sub")}</span>}
    </span>
  );
}

export function Spinner({ className, pattern = "spiral" }: { className?: string; pattern?: DotMatrixPattern }) {
  return <DotMatrixLoader pattern={pattern} size="sm" className={className} />;
}

export function Pending({ label, page, className }: { label: string; page?: boolean; className?: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      className={cn(
        "anim-fade flex items-center justify-center gap-2.5 text-ink-soft",
        page ? "min-h-dvh" : "py-8",
        className,
      )}
    >
      <Spinner className="text-ember" />
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  return (
    <div className="min-w-0">
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        aria-label={label}
        className="h-1.5 overflow-hidden rounded-full bg-paper-deep"
      >
        <div className="h-full rounded-full bg-ember" style={{ width: `${value}%` }} />
      </div>
      <p className="mt-1.5 text-[12.5px] tabular-nums text-ink-faint">{label}</p>
    </div>
  );
}

export function PageShell({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-page-shell
      className={cn(
        "mx-auto flex min-h-full w-full min-w-0 max-w-page flex-col gap-section px-gutter py-section wrap-anywhere",
        className,
      )}
      {...props}
    />
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <header>
      {eyebrow && <div className="mb-1 text-[12.5px] text-ink-faint">{eyebrow}</div>}
      <div className="flex flex-wrap items-end justify-between gap-stack">
        <div className="min-w-0 flex-[1_1_18rem]">
          <h1 className="text-[22px] leading-tight font-semibold tracking-tight text-ink md:text-[26px]">{title}</h1>
          {description && <p className="mt-1 max-w-[62ch] text-sm leading-relaxed text-ink-soft">{description}</p>}
        </div>
        {actions && <div className="flex max-w-full flex-wrap items-center gap-inline max-sm:w-full">{actions}</div>}
      </div>
    </header>
  );
}

export function TopBar({
  eyebrow,
  title,
  actions,
}: {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line pr-3 pl-16 md:pl-4">
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[15px] font-medium text-ink">{title}</h1>
        {eyebrow && <p className="truncate text-[11.5px] text-ink-faint">{eyebrow}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
    </header>
  );
}

export function SectionTitle({ step, children }: { step?: number; children: React.ReactNode }) {
  return (
    <h2 className="mb-stack flex items-center gap-inline font-serif text-[15px] text-ink">
      {step !== undefined && (
        <span className="flex size-6 items-center justify-center rounded-full bg-ember-wash font-sans text-[11.5px] font-semibold text-ember">
          {step}
        </span>
      )}
      {children}
    </h2>
  );
}

const BRAND_MARK_PATHS = [
  "M-24.44 44.44C0 33.33 15.56 62.22 32.18 69.83C44.71 74.38 59.2 70.67 69.57 63.99",
  "M88.37 42.94C91.66 38.87 95.04 36.11 100 36.11C107.78 36.11 112.02 41.58 118.52 49.9C123.1 55.76 126.28 62.57 127.82 69.83C130.89 84.27 127.28 99.3 117.99 110.77C108.71 122.23 94.74 128.89 80 128.89C65.26 128.89 51.29 122.23 42.01 110.77C35.74 103.03 32.07 93.68 31.28 83.98",
  "M37.1 56.54C38.38 54.22 39.83 52 41.48 49.9C47.98 41.58 52.22 36.11 60 36.11C68.89 36.11 72.78 45 80 54.44C86.22 63.16 99.9 71.03 113.83 71.78",
  "M139.47 61.76C152.23 50.87 165.73 35.94 184.44 44.44",
  "M89.44 83.56C82.44 78.67 70.56 80.67 70.56 88.44C70.56 94.22 75.78 96 84.67 96",
  "M84.67 96C75.33 96 69.78 98.44 69.78 104.44C69.78 112 82.44 114.22 90 108.89",
] as const;

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 160 160"
      preserveAspectRatio="xMidYMid slice"
      className={cn("block size-9 shrink-0", className)}
    >
      <rect width="160" height="160" className="fill-brand-paper" />
      <g fill="none" strokeWidth="8.89" strokeLinecap="round" strokeLinejoin="round" className="stroke-brand-ink">
        {BRAND_MARK_PATHS.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </svg>
  );
}

export function Initial({ name, className }: { name?: string | null; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-ink font-serif text-sm text-paper",
        className,
      )}
    >
      {Array.from(name ?? "")[0]}
    </span>
  );
}

const FOCUSABLE_SELECTOR =
  "a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex='-1'])";

const inertCounts = new Map<Element, number>();

export function trapDialogFocus(node: HTMLElement | null): (() => void) | undefined {
  if (!node) return;
  const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const focusables = () =>
    Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
      (element) => element.getClientRects().length > 0 || element === document.activeElement,
    );
  focusables()[0]?.focus();
  const inerted: Element[] = [];
  for (const child of document.body.children) {
    if (child.contains(node)) continue;
    const held = inertCounts.get(child) ?? 0;
    inertCounts.set(child, held + 1);
    child.setAttribute("inert", "");
    inerted.push(child);
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Tab") return;
    const items = focusables();
    if (items.length === 0) return;
    event.preventDefault();
    const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const index = active === null ? -1 : items.indexOf(active);
    const next = event.shiftKey ? items[(index <= 0 ? items.length : index) - 1] : items[(index + 1) % items.length];
    next?.focus();
  };
  node.addEventListener("keydown", onKeyDown);
  return () => {
    node.removeEventListener("keydown", onKeyDown);
    for (const child of inerted) {
      const held = (inertCounts.get(child) ?? 0) - 1;
      if (held > 0) inertCounts.set(child, held);
      else {
        inertCounts.delete(child);
        child.removeAttribute("inert");
      }
    }
    previous?.focus();
  };
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  cancelLabel,
  danger = false,
  busy = false,
  extra,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  body?: React.ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
  busy?: boolean;
  extra?: React.ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const confirmTitleId = useId();
  const confirmBodyId = useId();
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-gutter">
      <Backdrop className="anim-fade absolute inset-0 bg-black/40" onClick={onCancel} />
      <div
        ref={trapDialogFocus}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={confirmTitleId}
        aria-describedby={body ? confirmBodyId : undefined}
        aria-busy={busy}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            onCancel();
          }
        }}
        className={cn(
          POPUP_SURFACE,
          "anim-rise relative max-h-full w-full max-w-sm overflow-y-auto overscroll-contain border border-line bg-paper p-card wrap-anywhere",
        )}
      >
        <h2 id={confirmTitleId} className="font-serif text-[17px] text-ink">
          {title}
        </h2>
        {body && (
          <div id={confirmBodyId} className="mt-1.5 text-[13.5px] leading-relaxed text-ink-soft">
            {body}
          </div>
        )}
        <div className="mt-stack flex flex-wrap justify-end gap-inline">
          <Button variant="ghost" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </Button>
          {extra}
          <Button
            variant={danger ? "outline" : "primary"}
            className={
              danger ? "border-flag text-flag hover:border-flag hover:bg-flag-wash hover:text-flag" : undefined
            }
            onClick={onConfirm}
            disabled={busy}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function FormDialog({
  open,
  title,
  description,
  submitLabel,
  cancelLabel,
  canSubmit,
  submitting,
  onSubmit,
  onCancel,
  children,
}: {
  open: boolean;
  title: string;
  description?: React.ReactNode;
  submitLabel: string;
  cancelLabel: string;
  canSubmit: boolean;
  submitting?: boolean;
  onSubmit: () => void;
  onCancel: () => void;
  children: React.ReactNode;
}) {
  const formTitleId = useId();
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-gutter">
      <Backdrop className="anim-fade absolute inset-0 bg-black/40" onClick={onCancel} />
      <form
        ref={trapDialogFocus}
        role="dialog"
        aria-modal="true"
        aria-labelledby={formTitleId}
        onSubmit={(event) => {
          event.preventDefault();
          if (canSubmit && !submitting) onSubmit();
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            onCancel();
          }
        }}
        className={cn(
          POPUP_SURFACE,
          "anim-rise relative grid max-h-full w-full max-w-md grid-cols-1 gap-stack overflow-y-auto overscroll-contain border border-line bg-paper p-card wrap-anywhere",
        )}
      >
        <div>
          <h2 id={formTitleId} className="font-serif text-[17px] text-ink">
            {title}
          </h2>
          {description && <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">{description}</p>}
        </div>
        {children}
        <div className="flex flex-wrap justify-end gap-inline">
          <Button variant="ghost" onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button type="submit" disabled={!canSubmit || submitting} aria-label={submitting ? submitLabel : undefined}>
            {submitting ? <Spinner /> : submitLabel}
          </Button>
        </div>
      </form>
    </div>,
    document.body,
  );
}

export function TrapDialog({
  className,
  onClose,
  ariaLabelledBy,
  plain,
  children,
}: {
  className: string;
  onClose: () => void;
  ariaLabelledBy?: string;
  plain?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50">
      <Backdrop className={cn("absolute inset-0", !plain && "anim-fade bg-black/40")} onClick={onClose} />
      <div
        ref={trapDialogFocus}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        {...(ariaLabelledBy ? { "aria-labelledby": ariaLabelledBy } : {})}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            onClose();
          }
        }}
        className={className}
      >
        {children}
      </div>
    </div>
  );
}

const HOVER_OPEN_DELAY_MS = 150;
const HOVER_CLOSE_DELAY_MS = 250;
const HOVER_EXIT_MS = 107;

type HoverPopoverPhase = "closed" | "hover" | "leaving" | "pinned";
type HoverPopoverIntent = "open" | "close" | null;

export type HoverPopover = ReturnType<typeof useHoverPopover>;

export function useHoverPopover(onOpen?: () => void) {
  const [{ phase, intent }, setStatus] = useState<{ phase: HoverPopoverPhase; intent: HoverPopoverIntent }>({
    phase: "closed",
    intent: null,
  });
  const close = () => setStatus({ phase: "closed", intent: null });
  const pin = () => {
    if (phase === "closed") onOpen?.();
    setStatus({ phase: "pinned", intent: null });
  };
  const leave = () => setStatus({ phase: "leaving", intent: null });
  useTimeout(intent === "open" ? HOVER_OPEN_DELAY_MS : intent === "close" ? HOVER_CLOSE_DELAY_MS : null, () => {
    if (intent === "open") {
      onOpen?.();
      setStatus({ phase: "hover", intent: null });
    } else leave();
  });
  useTimeout(phase === "leaving" ? HOVER_EXIT_MS : null, close);
  const hoverProps = {
    onPointerEnter: (event: React.PointerEvent) => {
      if (event.pointerType !== "mouse" || phase === "pinned") return;
      if (phase === "leaving") setStatus({ phase: "hover", intent: null });
      else setStatus({ phase, intent: phase === "closed" ? "open" : null });
    },
    onPointerLeave: (event: React.PointerEvent) => {
      if (event.pointerType !== "mouse" || phase === "pinned") return;
      setStatus({ phase, intent: phase === "hover" ? "close" : null });
    },
  };
  useDomEvent(document, "keydown", (event: KeyboardEvent) => {
    if (event.key === "Escape" && phase === "hover") leave();
  });
  return { phase, open: phase !== "closed", pin, close, hoverProps };
}

export function HoverPopoverPanel({
  popover,
  className,
  ariaLabelledBy,
  children,
}: {
  popover: HoverPopover;
  className: string;
  ariaLabelledBy: string;
  children: React.ReactNode;
}) {
  if (popover.phase === "closed") return null;
  if (popover.phase === "pinned") {
    return createPortal(
      <TrapDialog ariaLabelledBy={ariaLabelledBy} plain className={className} onClose={popover.close}>
        {children}
      </TrapDialog>,
      document.body,
    );
  }
  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-50">
      <div
        role="dialog"
        aria-labelledby={ariaLabelledBy}
        className={cn("pointer-events-auto", className, popover.phase === "leaving" && "anim-rise-out")}
        {...popover.hoverProps}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
