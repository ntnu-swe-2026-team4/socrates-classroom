import { useCallback } from "react";
import { usePreferenceFlag } from "@/lib/preferences";
import { playSound, type SoundName } from "@/lib/sound";

export function useSound() {
  const [enabled, setEnabled] = usePreferenceFlag("uxSound", false);

  const play = useCallback(
    (name: SoundName, volume?: number) => {
      if (!enabled) return;
      playSound(name, volume);
    },
    [enabled],
  );

  return { enabled, setEnabled, play };
}
