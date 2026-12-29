import { SoundToggleButton } from "@/components/SoundToggleButton";
import type { ReactNode } from "react";
import { cn } from "@/components/ui";
import { useI18n } from "@/i18n";

export const AUTH_BOX = "border-[1.5px] border-comic-ink";

export const AUTH_FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember";

export const AUTH_PRIMARY = cn(
  AUTH_BOX,
  AUTH_FOCUS,
  "comic-sink cursor-pointer bg-comic-ink px-4.5 py-2.5 text-center text-[14px] font-bold text-comic-paper disabled:cursor-not-allowed disabled:opacity-55",
);

export const AUTH_SECONDARY = cn(
  AUTH_BOX,
  AUTH_FOCUS,
  "comic-sink cursor-pointer bg-comic-paper px-4.5 py-2.5 text-center text-[14px] font-bold hover:bg-comic-ground disabled:cursor-not-allowed disabled:opacity-55",
);

export const AUTH_INPUT = cn(
  AUTH_BOX,
  AUTH_FOCUS,
  "h-11 w-full min-w-0 rounded-none bg-comic-paper px-3 text-[14px] text-comic-ink placeholder:text-comic-graphite/60",
);

export function AuthPage({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="mx-auto flex min-h-dvh w-full flex-col items-center justify-center gap-section bg-comic-ground px-gutter py-section wrap-anywhere font-sans text-comic-ink [color-scheme:light]">
      <div className={cn(AUTH_BOX, "flex h-11 w-full max-w-sm items-center bg-comic-paper")}>
        <span
          aria-hidden
          className="flex h-full w-10 shrink-0 items-center justify-center bg-comic-ink font-serif text-[20px] leading-none text-comic-paper"
        >
          {t("app_mark")}
        </span>
        <span className="min-w-0 truncate px-3 text-[13px] font-bold tracking-[0.3em] uppercase">
          {t("brand_name")}
        </span>
        <SoundToggleButton className="ml-auto h-full border-0 border-l-[1.5px]" />
      </div>
      <div className={cn(AUTH_BOX, "w-full max-w-sm bg-comic-paper p-card")}>{children}</div>
    </div>
  );
}
