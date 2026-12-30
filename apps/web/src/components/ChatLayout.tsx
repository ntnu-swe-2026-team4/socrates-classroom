import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { DotField } from "@/components/DotField";
import { cn, trapDialogFocus, Truncate } from "@/components/ui";
import { usePreferenceFlag } from "@/lib/preferences";
import { useMediaQuery } from "@/hooks/useSubscription";
import { useT } from "@/i18n";

const MOBILE_QUERY = "(max-width: 767px)";

const SidebarContext = createContext<{
  open: boolean;
  toggle: () => void;
  overlay: boolean;
} | null>(null);

function useIsMobile(): boolean {
  return useMediaQuery(MOBILE_QUERY);
}

function trapSidebarFocus(node: HTMLElement | null) {
  if (!node) return;
  const trigger = document.activeElement;
  const release = trapDialogFocus(node);
  return () => {
    release?.();
    if (trigger instanceof HTMLElement) queueMicrotask(() => trigger.focus());
  };
}

export function ChatLayout({ sidebar, children }: { sidebar?: ReactNode; children: ReactNode }) {
  const t = useT();
  const mobile = useIsMobile();
  const [desktopOpen, setDesktopOpen] = usePreferenceFlag("chatSidebarOpen", true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [prevMobile, setPrevMobile] = useState(mobile);
  if (mobile !== prevMobile) {
    setPrevMobile(mobile);
    setMobileOpen(false);
  }
  const open = mobile ? mobileOpen : desktopOpen;
  const root = useRef<HTMLDivElement>(null);
  const setOpen = (next: boolean) => {
    flushSync(() => (mobile ? setMobileOpen(next) : setDesktopOpen(next)));
    root.current?.querySelector<HTMLElement>("[data-sidebar-toggle]")?.focus();
  };
  const toggle = () => setOpen(!open);
  const SidebarPanel = mobile ? "div" : "aside";

  if (!sidebar)
    return (
      <div className="relative isolate flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
        <DotField className="-z-10 opacity-50" />
        {children}
      </div>
    );

  return (
    <SidebarContext.Provider value={{ open, toggle, overlay: mobile && open }}>
      <div ref={root} className="flex h-full min-h-0 min-w-0 overflow-hidden">
        {open && mobile && (
          <button
            type="button"
            aria-label={t("panel_collapse")}
            onClick={toggle}
            className="anim-fade fixed inset-0 z-40 cursor-default bg-black/40"
          />
        )}
        <SidebarPanel
          ref={mobile && open ? trapSidebarFocus : undefined}
          role={mobile && open ? "dialog" : undefined}
          aria-modal={mobile && open ? true : undefined}
          aria-label={t("chat_sidebar")}
          inert={!open}
          className={cn(
            "flex shrink-0 flex-col border-line bg-card",
            mobile
              ? cn("fixed inset-y-0 left-0 z-40 w-[82%] max-w-[300px] border-r", !open && "hidden")
              : open
                ? "w-[264px] border-r"
                : "hidden",
          )}
          onClickCapture={(event) => {
            if (mobile && event.target instanceof HTMLElement && event.target.closest("a")) setMobileOpen(false);
          }}
          onKeyDown={(event) => {
            if (mobile && open && event.key === "Escape") setOpen(false);
          }}
        >
          {sidebar}
        </SidebarPanel>
        <div inert={mobile && open} className="relative isolate flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <DotField className="-z-10 opacity-50" />
          {children}
        </div>
      </div>
    </SidebarContext.Provider>
  );
}

export function DialoguePanel({ open, label, children }: { open: boolean; label: string; children: ReactNode }) {
  return (
    <aside
      inert={!open}
      aria-hidden={!open}
      aria-label={label}
      className={cn(
        "flex min-w-0 shrink-0 flex-col overflow-hidden border-line bg-paper wrap-anywhere @3xl/dialogue:box-content @3xl/dialogue:motion-safe:transition-[width]",
        open ? "w-full @3xl/dialogue:w-88 @3xl/dialogue:border-l" : "w-0",
      )}
    >
      <div className="flex h-full w-full flex-col @3xl/dialogue:w-88">{children}</div>
    </aside>
  );
}

export function useSidebarOverlay(): boolean {
  return useContext(SidebarContext)?.overlay ?? false;
}

export type PhoneBackTarget = "/" | "/chat" | "/classrooms";

export function PhoneBack({ to }: { to: PhoneBackTarget }) {
  const t = useT();
  return (
    <Link
      to={to}
      data-phone-back
      aria-label={t("common_back")}
      className="flex size-11 shrink-0 items-center justify-center text-ink-soft hover:bg-paper-deep hover:text-ink md:hidden"
    >
      <ArrowLeft className="size-5" aria-hidden />
    </Link>
  );
}

export function SidebarToggle({
  placement = "content",
  className,
}: {
  placement?: "sidebar" | "content";
  className?: string;
}) {
  const t = useT();
  const context = useContext(SidebarContext);
  if (!context || (placement === "content" && context.open)) return null;
  const label = context.open ? t("panel_collapse") : t("panel_expand");
  const Icon = context.open ? PanelLeftClose : PanelLeftOpen;
  return (
    <button
      data-sidebar-toggle
      type="button"
      onClick={context.toggle}
      aria-label={label}
      aria-expanded={context.open}
      title={label}
      className={cn(
        "touch-target flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-paper-deep hover:text-ink",
        className,
      )}
    >
      <Icon className="size-[17px]" />
    </button>
  );
}

export function SidebarHeader({
  title,
  actions,
  className,
}: {
  title: string;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex h-14 shrink-0 items-center gap-1 border-b border-line pr-2 pl-3", className)}>
      <h2 className="min-w-0 flex-1 truncate text-[14px] font-medium text-ink">
        <Truncate text={title} kind="title" />
      </h2>
      {actions}
      <SidebarToggle placement="sidebar" />
    </div>
  );
}

export function SidebarItem({
  active,
  title,
  meta,
  children,
}: {
  active?: boolean;
  title: string;
  meta?: string;
  children?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "group flex items-center gap-1 border-l-2 pr-1 transition-colors",
        active ? "border-ember bg-ember-wash text-ink" : "border-transparent text-ink-soft hover:bg-paper-deep",
      )}
    >
      <div className="min-w-0 flex-1 py-2 pl-2.5">
        <div className="truncate text-[13.5px]">
          <Truncate text={title} kind="title" />
        </div>
        {meta && (
          <div className="truncate text-[11.5px] text-ink-faint">
            <Truncate text={meta} kind="body" />
          </div>
        )}
      </div>
      {children}
    </div>
  );
}
