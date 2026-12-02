import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  UX_SOUND_STORAGE_KEY,
  fadeOutBgm,
  isUxSoundEnabled,
  playBgm,
  playNarration,
  playSound,
  startHoldSound,
  stopAllSounds,
} from "../lib/sound";

describe("UX sound engine", () => {
  beforeEach(() => {
    localStorage.clear();
    stopAllSounds();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("defaults to muted when storage key is unset (#128)", () => {
    expect(isUxSoundEnabled()).toBe(false);
  });

  it("reads enabled state from localStorage", () => {
    localStorage.setItem(UX_SOUND_STORAGE_KEY, "1");
    expect(isUxSoundEnabled()).toBe(true);

    localStorage.setItem(UX_SOUND_STORAGE_KEY, "0");
    expect(isUxSoundEnabled()).toBe(false);
  });

  it("queues blocked autoplay narration and unlocks on first pointerdown", async () => {
    localStorage.setItem(UX_SOUND_STORAGE_KEY, "1");

    const playMock = vi.fn().mockRejectedValueOnce(new Error("NotAllowedError")).mockResolvedValue(undefined);

    class MockAudio {
      play = playMock;
      pause = vi.fn();
      loop = false;
      volume = 1;
      currentTime = 0;
      paused = true;
    }

    vi.stubGlobal("Audio", MockAudio);

    playNarration("comic3");
    await Promise.resolve();

    window.dispatchEvent(new Event("pointerdown"));
    expect(playMock).toHaveBeenCalledTimes(2);
  });

  it("queues blocked autoplay hold sound and replays on first pointerdown", async () => {
    localStorage.setItem(UX_SOUND_STORAGE_KEY, "1");

    const playMock = vi.fn().mockRejectedValueOnce(new Error("NotAllowedError")).mockResolvedValue(undefined);

    class MockAudio {
      play = playMock;
      pause = vi.fn();
      loop = false;
      volume = 1;
      currentTime = 0;
      paused = true;
    }

    vi.stubGlobal("Audio", MockAudio);

    startHoldSound("rockMove");
    await Promise.resolve();
    expect(playMock).toHaveBeenCalledTimes(1);

    window.dispatchEvent(new Event("pointerdown"));
    expect(playMock).toHaveBeenCalledTimes(2);
  });

  it("pauses in-flight one-shot clones on stopAllSounds", () => {
    localStorage.setItem(UX_SOUND_STORAGE_KEY, "1");

    const pauseSpy = vi.spyOn(HTMLAudioElement.prototype, "pause");
    try {
      playSound("click");
      stopAllSounds();
      expect(pauseSpy).toHaveBeenCalled();
    } finally {
      pauseSpy.mockRestore();
    }
  });

  it("keeps exempt clones audible across stopAllSounds", () => {
    localStorage.setItem(UX_SOUND_STORAGE_KEY, "1");

    const instances: MockAudio[] = [];
    class MockAudio {
      play = vi.fn().mockResolvedValue(undefined);
      pause = vi.fn();
      addEventListener = vi.fn();
      loop = false;
      volume = 1;
      currentTime = 0;
      paused = true;

      constructor() {
        instances.push(this);
      }

      cloneNode(): MockAudio {
        return new MockAudio();
      }
    }

    vi.stubGlobal("Audio", MockAudio);
    vi.stubGlobal("HTMLAudioElement", MockAudio);

    playSound("swipe");
    playSound("turnPage", 0.5, { survivesStopAll: true });
    stopAllSounds();

    expect(instances.length).toBe(4);
    const swipeClone = instances[1];
    const turnPageClone = instances[3];
    expect(swipeClone).toBeDefined();
    expect(turnPageClone).toBeDefined();
    expect(swipeClone?.pause).toHaveBeenCalled();
    expect(turnPageClone?.pause).not.toHaveBeenCalled();
  });

  it("fades out BGM smoothly and stops at volume 0", () => {
    vi.useFakeTimers();
    try {
      localStorage.setItem(UX_SOUND_STORAGE_KEY, "1");

      const instances: MockAudio[] = [];
      class MockAudio {
        play = vi.fn().mockResolvedValue(undefined);
        pause = vi.fn();
        loop = false;
        volume = 1;
        currentTime = 0;
        paused = false;

        constructor() {
          instances.push(this);
        }
      }

      vi.stubGlobal("Audio", MockAudio);

      playBgm(0.4);
      const bgmInstance = instances.at(0);
      expect(bgmInstance).toBeDefined();
      expect(bgmInstance?.volume).toBe(0.4);

      fadeOutBgm(800);
      vi.advanceTimersByTime(1000);

      expect(bgmInstance?.volume).toBe(0);
      expect(bgmInstance?.pause).toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("cleans up all active tracks via stopAllSounds without throwing", () => {
    vi.useFakeTimers();
    try {
      localStorage.setItem(UX_SOUND_STORAGE_KEY, "1");

      expect(() => {
        playSound("click");
        playBgm(0.25);
        playNarration("comic1");
        startHoldSound("rockMove");
        fadeOutBgm(100);
        stopAllSounds();
        vi.advanceTimersByTime(300);
      }).not.toThrow();
    } finally {
      vi.useRealTimers();
    }
  });
});
