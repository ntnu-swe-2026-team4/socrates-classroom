import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import type { DialoguePhase } from "@/hooks/useDialogue";
import { type DialogueSoundError, useDialogueSound } from "@/hooks/useSound";
import { playFeedback, playSound } from "@/lib/sound";

vi.mock("@/lib/sound", () => ({ playSound: vi.fn(), playFeedback: vi.fn() }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const firstError = new Error("connection lost");
const secondError = new Error("protocol mismatch");

function renderSound(phase: DialoguePhase, error: DialogueSoundError | null) {
  return renderHook(
    ({ phase, error }: { phase: DialoguePhase; error: DialogueSoundError | null }) => useDialogueSound(phase, error),
    { initialProps: { phase, error } },
  );
}

test("plays the reply sound once when a reply starts arriving", () => {
  const hook = renderSound("idle", null);
  hook.rerender({ phase: "thinking", error: null });
  expect(playSound).not.toHaveBeenCalled();

  hook.rerender({ phase: "streaming", error: null });
  expect(playSound).toHaveBeenCalledWith("reply");
  expect(playSound).toHaveBeenCalledTimes(1);

  hook.rerender({ phase: "speaking", error: null });
  hook.rerender({ phase: "idle", error: null });
  hook.rerender({ phase: "thinking", error: null });
  expect(playSound).toHaveBeenCalledTimes(1);

  hook.rerender({ phase: "speaking", error: null });
  expect(playSound).toHaveBeenCalledWith("reply");
  expect(playSound).toHaveBeenCalledTimes(2);
});

test("plays the error feedback when an error appears and again for a different error kind", () => {
  const hook = renderSound("idle", null);
  expect(playFeedback).not.toHaveBeenCalled();

  hook.rerender({ phase: "thinking", error: { kind: "dialogue", error: firstError } });
  expect(playFeedback).toHaveBeenCalledWith("error");
  expect(playFeedback).toHaveBeenCalledTimes(1);

  hook.rerender({ phase: "idle", error: { kind: "dialogue", error: firstError } });
  expect(playFeedback).toHaveBeenCalledTimes(1);

  hook.rerender({ phase: "idle", error: { kind: "dialogue", error: secondError } });
  expect(playFeedback).toHaveBeenCalledTimes(1);

  hook.rerender({ phase: "idle", error: { kind: "tts" } });
  expect(playFeedback).toHaveBeenCalledTimes(2);

  hook.rerender({ phase: "streaming", error: null });
  expect(playFeedback).toHaveBeenCalledTimes(2);
});
