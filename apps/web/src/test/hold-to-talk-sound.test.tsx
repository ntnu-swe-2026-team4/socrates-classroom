import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { HoldToTalkButton } from "@/components/DialogueView";
import type { VoiceState } from "@/hooks/useVoiceInput";
import { setLocale } from "@/i18n";
import { playSound } from "@/lib/sound";

vi.mock("@/lib/sound", () => ({ playSound: vi.fn(), playFeedback: vi.fn() }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function fakeVoice(state: VoiceState = "idle") {
  return {
    state,
    error: null,
    preview: "",
    prepare: vi.fn(),
    start: vi.fn(async () => {}),
    stop: vi.fn(),
  };
}

test("pressing the hold-to-talk button plays the transition-up sound and starts listening", () => {
  setLocale("en");
  const voice = fakeVoice();
  render(<HoldToTalkButton voice={voice} />);
  const button = screen.getByRole("button");
  expect(button.hasAttribute("data-no-click-sound")).toBe(true);
  fireEvent.pointerDown(button);
  expect(playSound).toHaveBeenCalledWith("transitionUp", 0.5);
  expect(voice.start).toHaveBeenCalledTimes(1);
});

test("releasing while listening plays the transition-down sound and stops listening", () => {
  setLocale("en");
  const voice = fakeVoice("listening");
  render(<HoldToTalkButton voice={voice} />);
  fireEvent.pointerUp(screen.getByRole("button"));
  expect(playSound).toHaveBeenCalledWith("transitionDown", 0.5);
  expect(voice.stop).toHaveBeenCalledTimes(1);
});

test("releasing while idle stays silent", () => {
  setLocale("en");
  const voice = fakeVoice("idle");
  render(<HoldToTalkButton voice={voice} />);
  fireEvent.pointerUp(screen.getByRole("button"));
  expect(playSound).not.toHaveBeenCalled();
  expect(voice.stop).not.toHaveBeenCalled();
});

test("holding with the keyboard plays the same transition sounds", () => {
  setLocale("en");
  const voice = fakeVoice("listening");
  render(<HoldToTalkButton voice={voice} />);
  const button = screen.getByRole("button");
  fireEvent.keyDown(button, { key: " " });
  expect(playSound).toHaveBeenCalledWith("transitionUp", 0.5);
  fireEvent.keyUp(button);
  expect(playSound).toHaveBeenCalledWith("transitionDown", 0.5);
  expect(voice.stop).toHaveBeenCalledTimes(1);
});

test("keyboard auto-repeat does not replay the transition-up sound", () => {
  setLocale("en");
  const voice = fakeVoice("listening");
  render(<HoldToTalkButton voice={voice} />);
  const button = screen.getByRole("button");
  fireEvent.keyDown(button, { key: " " });
  fireEvent.keyDown(button, { key: " ", repeat: true });
  fireEvent.keyDown(button, { key: " ", repeat: true });
  fireEvent.keyDown(button, { key: " ", repeat: true });
  expect(playSound).toHaveBeenCalledTimes(1);
  expect(playSound).toHaveBeenCalledWith("transitionUp", 0.5);
  expect(voice.start).toHaveBeenCalledTimes(1);
});

test("pointer leaving or losing focus while idle stays silent", () => {
  setLocale("en");
  const voice = fakeVoice("idle");
  render(<HoldToTalkButton voice={voice} />);
  fireEvent.pointerLeave(screen.getByRole("button"));
  fireEvent.blur(screen.getByRole("button"));
  expect(playSound).not.toHaveBeenCalled();
  expect(voice.stop).not.toHaveBeenCalled();
});
