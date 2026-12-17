import { useCallback, useLayoutEffect, useRef } from "react";
import type { DialoguePhase } from "@/hooks/useDialogue";
import { usePreferenceFlag } from "@/lib/preferences";
import { playFeedback, playSound, type SoundName } from "@/lib/sound";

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

const REPLY_PHASES: ReadonlySet<DialoguePhase> = new Set(["streaming", "speaking"]);

export type DialogueSoundError = { kind: "dialogue"; error: unknown } | { kind: "tts" } | { kind: "voice" };

export function useDialogueSound(phase: DialoguePhase, error: DialogueSoundError | null): void {
  const prevPhase = useRef<DialoguePhase>(phase);
  const prevError = useRef<DialogueSoundError | null>(error);
  useLayoutEffect(() => {
    const previous = prevPhase.current;
    prevPhase.current = phase;
    if (previous === "thinking" && REPLY_PHASES.has(phase)) playSound("reply");
  }, [phase]);
  useLayoutEffect(() => {
    if (error && error.kind !== prevError.current?.kind) playFeedback("error");
    prevError.current = error;
  }, [error]);
}
