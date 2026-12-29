import type { ReactNode } from "react";
import { Link, type LinkProps } from "@tanstack/react-router";
import { BookOpen, Clock, Ellipsis, LogIn, X, type LucideIcon } from "lucide-react";
import { NAV_ACTIVE, POPUP_ITEM, RAIL_FOCUS } from "@/components/navStyle";
import { TOUR_MORE_ATTR, TOUR_RAIL_ATTR } from "@/components/OnboardingTour";
import { USER_GUIDE_REL, USER_GUIDE_URL } from "@/components/UserGuideLink";
import { BrandMark, POPUP_SURFACE, TrapDialog, cn } from "@/components/ui";
import { useMediaQuery } from "@/hooks/useSubscription";
import { useT, type MessageKey } from "@/i18n";
import { PAGE_PAN } from "@/lib/pagePan";

const COMPACT_QUERY = "(max-width: 1023px)";
const PHONE_QUERY = "(max-width: 767px)";
const BAR_LIMIT = 3;

export function useCompactNav(): { compact: boolean; phone: boolean } {
  const compact = useMediaQuery(COMPACT_QUERY);
  const phone = useMediaQuery(PHONE_QUERY);
  return { compact, phone };
}

const BAR_ITEM = cn(
  "comic-press flex h-14 min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-1 border-[1.5px] border-transparent px-0.5 text-[11px] leading-tight text-ht-soft hover:border-ht-line hover:bg-ht-hover hover:text-ht-ink md:h-11 md:flex-initial md:flex-row md:gap-1 md:px-2 md:text-[13px]",
  RAIL_FOCUS,
);

const BAR_LABEL = "line-clamp-2 max-w-full text-center md:truncate";

export interface CompactNavItem {
  key: string;
  link: Pick<LinkProps, "to" | "search">;
  label: MessageKey;
  icon: LucideIcon;
  active: boolean;
  tour?: string;
  onSelect?: () => void;
}

export function CompactNav({
  items,
  roleSwitch,
  signedOut,
  taskLabel,
  unread,
  open,
  onOpen,
}: {
  items: readonly CompactNavItem[];
  roleSwitch: ReactNode;
  signedOut: boolean;
  taskLabel: string | null;
  unread: number;
  open: boolean;
  onOpen: () => void;
}) {
  const t = useT();
  const alerts = [taskLabel, unread > 0 ? t("notify_bell_unread", { n: unread }) : null].filter(Boolean);
  const moreActive = overflowItems(items).some((item) => item.active);
  return (
    <nav
      {...{ [TOUR_RAIL_ATTR]: "bar" }}
      aria-label={t("nav_main")}
      className="order-last flex shrink-0 gap-1 border-t-[1.5px] border-ht-line bg-ht-surface px-1 pt-1 pb-[calc(env(safe-area-inset-bottom)+0.25rem)] font-comic-sans max-md:group-has-[[data-phone-back]]/shell:hidden md:order-first md:h-14 md:items-center md:gap-1 md:border-t-0 md:border-b-[1.5px] md:px-gutter md:py-0"
    >
      <Link
        to="/classrooms"
        viewTransition={PAGE_PAN}
        aria-label={t("brand_name")}
        className={cn("mr-2 hidden size-11 shrink-0 overflow-hidden border-[1.5px] border-ht-line md:flex", RAIL_FOCUS)}
      >
        <BrandMark className="size-full" />
      </Link>
      {roleSwitch}
      {items.slice(0, BAR_LIMIT).map((item) => (
        <Link
          key={item.key}
          {...item.link}
          viewTransition={PAGE_PAN}
          onClick={item.onSelect}
          data-tour={item.tour}
          aria-current={item.active ? "page" : undefined}
          className={cn(BAR_ITEM, item.active && NAV_ACTIVE)}
        >
          <item.icon className="size-5 shrink-0 md:size-4" aria-hidden />
          <span className={BAR_LABEL}>{t(item.label)}</span>
        </Link>
      ))}
      {signedOut && (
        <Link to="/login" className={BAR_ITEM}>
          <LogIn className="size-5 shrink-0 md:size-4" aria-hidden />
          <span className={BAR_LABEL}>{t("login_title")}</span>
        </Link>
      )}
      <button
        type="button"
        {...{ [TOUR_MORE_ATTR]: "" }}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={[t("nav_more"), ...alerts].join(" · ")}
        onClick={onOpen}
        className={cn(BAR_ITEM, "md:ml-auto md:shrink-0", moreActive && NAV_ACTIVE)}
      >
        <span className="relative">
          <Ellipsis className="size-5 md:size-4" aria-hidden />
          {alerts.length > 0 && (
            <span
              aria-hidden
              data-notice-dot={unread > 0 ? "" : undefined}
              className={cn(
                "absolute -top-1 -right-1.5 size-2.5 rounded-full border-2 border-ht-surface",
                unread > 0 ? "bg-vermilion" : "bg-moss",
              )}
            />
          )}
        </span>
        <span className={BAR_LABEL}>{t("nav_more")}</span>
      </button>
    </nav>
  );
}

function overflowItems(items: readonly CompactNavItem[]): readonly CompactNavItem[] {
  return items.slice(BAR_LIMIT);
}

export function CompactMenu({
  items,
  signedIn,
  tasksActive,
  taskLabel,
  account,
  onClose,
}: {
  items: readonly CompactNavItem[];
  signedIn: boolean;
  tasksActive: boolean;
  taskLabel: string | null;
  account: ReactNode;
  onClose: () => void;
}) {
  const t = useT();
  const overflow = overflowItems(items);
  return (
    <TrapDialog
      ariaLabelledBy="compact-menu-title"
      onClose={onClose}
      className={cn(
        POPUP_SURFACE,
        "absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto overscroll-contain border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] text-ink md:inset-x-auto md:top-16 md:right-gutter md:bottom-auto md:w-80 md:border",
      )}
    >
      <div className="sticky top-0 z-10 flex min-h-14 items-center justify-between border-b border-line bg-paper pr-1.5 pl-4">
        <h2 id="compact-menu-title" className="font-serif text-[15px]">
          {t("nav_more")}
        </h2>
        <button
          type="button"
          aria-label={t("common_close")}
          onClick={onClose}
          className={cn(
            "flex size-11 cursor-pointer items-center justify-center text-ink-soft hover:bg-paper-deep",
            RAIL_FOCUS,
          )}
        >
          <X className="size-5" aria-hidden />
        </button>
      </div>
      {overflow.length > 0 && (
        <div className="border-b border-line p-1.5">
          {overflow.map((item) => (
            <Link
              key={item.key}
              {...item.link}
              viewTransition={PAGE_PAN}
              onClick={() => {
                item.onSelect?.();
                onClose();
              }}
              aria-current={item.active ? "page" : undefined}
              className={cn(POPUP_ITEM, item.active && NAV_ACTIVE)}
            >
              <item.icon className="size-4 shrink-0" aria-hidden />
              <span className="min-w-0 flex-1">{t(item.label)}</span>
            </Link>
          ))}
        </div>
      )}
      <div className="p-1.5">
        {signedIn && (
          <Link
            to="/background-tasks"
            onClick={onClose}
            aria-current={tasksActive ? "page" : undefined}
            className={cn(POPUP_ITEM, tasksActive && NAV_ACTIVE)}
          >
            <Clock className="size-4 shrink-0" aria-hidden />
            <span className="min-w-0 flex-1">{t("bg_tasks_title")}</span>
            {taskLabel && <span className="max-w-1/2 text-right text-[12px] text-moss">{taskLabel}</span>}
          </Link>
        )}
        <a href={USER_GUIDE_URL} target="_blank" rel={USER_GUIDE_REL} className={POPUP_ITEM}>
          <BookOpen className="size-4 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1">{t("nav_user_guide")}</span>
        </a>
      </div>
      <div className="border-t border-line p-1.5">{account}</div>
    </TrapDialog>
  );
}
