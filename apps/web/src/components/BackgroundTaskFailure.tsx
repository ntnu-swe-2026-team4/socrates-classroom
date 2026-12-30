import type { BackgroundTaskErrorCode } from "@socrates/contract";
import { useT } from "@/i18n";
import { BACKGROUND_TASK_ERROR_ACTION_KEYS, BACKGROUND_TASK_ERROR_REASON_KEYS } from "@/lib/backgroundTaskDisplay";

export function BackgroundTaskFailure({ code }: { code: BackgroundTaskErrorCode }) {
  const t = useT();
  return (
    <div role="alert" className="flex flex-col gap-1 rounded-xl border border-flag bg-flag-wash px-3 py-2 text-[13px]">
      <p className="font-medium text-flag">{t(BACKGROUND_TASK_ERROR_REASON_KEYS[code])}</p>
      <p className="text-ink-soft">{t(BACKGROUND_TASK_ERROR_ACTION_KEYS[code])}</p>
    </div>
  );
}
