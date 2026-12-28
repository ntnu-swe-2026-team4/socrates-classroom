import { Volume2, VolumeX } from "lucide-react";
import { cn } from "@/components/ui";
import { useSound } from "@/hooks/useSound";
import { useI18n } from "@/i18n";
import { playSound, resumeDesiredBgm, stopAllSounds } from "@/lib/sound";

export function SoundToggleButton({ className }: { className?: string }) {
  const { t } = useI18n();
  const { enabled, setEnabled } = useSound();
  const label = enabled ? t("sound_off") : t("sound_on");

  return (
    <button
      type="button"
      data-sound-toggle="true"
      onClick={() => {
        if (!enabled) {
          setEnabled(true);
          playSound("toggleOn");
          resumeDesiredBgm();
        } else {
          playSound("toggleOff", 0.5, { survivesStopAll: true });
          setEnabled(false);
          stopAllSounds();
        }
      }}
      aria-label={label}
      title={label}
      className={cn(
        "touch-target flex size-11 shrink-0 cursor-pointer items-center justify-center border-[1.5px] border-comic-ink bg-comic-paper text-comic-ink hover:bg-comic-ink hover:text-comic-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember",
        className,
      )}
    >
      {enabled ? <Volume2 className="size-[17px]" /> : <VolumeX className="size-[17px]" />}
    </button>
  );
}
