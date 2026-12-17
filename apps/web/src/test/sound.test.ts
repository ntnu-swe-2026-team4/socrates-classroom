import { beforeEach, describe, expect, it, vi } from "vitest";

type SoundEngine = typeof import("../lib/sound");
type MotionListener = (event: { matches: boolean }) => void;

class MockAudio {
  play = vi.fn().mockResolvedValue(undefined);
  pause = vi.fn();
  loop = false;
  volume = 1;
  currentTime = 0;
  paused = true;

  constructor() {
    MockAudio.instances.push(this);
  }

  static instances: MockAudio[] = [];
}

function stubAudio(): MockAudio[] {
  const instances: MockAudio[] = [];
  class TrackedAudio {
    play = vi.fn().mockResolvedValue(undefined);
    pause = vi.fn();
    loop = false;
    volume = 1;
    currentTime = 0;
    paused = true;

    constructor() {
      instances.push(this);
    }
  }
  vi.stubGlobal("Audio", TrackedAudio);
  return instances;
}

function stubMatchMedia(matches: boolean, register?: (type: string, listener: MotionListener) => void): void {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches,
      media: query,
      onchange: null,
      addEventListener: register ?? vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
}

function stubVisibility(state: string): void {
  Object.defineProperty(document, "visibilityState", { configurable: true, value: state });
}

async function loadEngine(
  options: { reducedMotion?: boolean; onMotionQuery?: (type: string, listener: MotionListener) => void } = {},
): Promise<SoundEngine> {
  vi.resetModules();
  if (options.reducedMotion !== undefined || options.onMotionQuery) {
    stubMatchMedia(options.reducedMotion ?? false, options.onMotionQuery);
  }
  return import("../lib/sound");
}

describe("UX sound engine", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    MockAudio.instances = [];
    Reflect.deleteProperty(window, "matchMedia");
    Reflect.deleteProperty(document, "visibilityState");
  });

  it("defaults to muted when storage key is unset (#128)", async () => {
    const sound = await loadEngine();
    expect(sound.isUxSoundEnabled()).toBe(false);
  });

  it("creates no audio while muted, keeping the first screen free of sound downloads", async () => {
    const sound = await loadEngine();
    const instances = stubAudio();

    sound.playNarration("comic1");
    sound.startHoldSound("tornado");
    sound.playSound("click");

    expect(instances.length).toBe(0);
  });

  it("reads enabled state from localStorage", async () => {
    const sound = await loadEngine();
    localStorage.setItem(sound.UX_SOUND_STORAGE_KEY, "1");
    expect(sound.isUxSoundEnabled()).toBe(true);

    localStorage.setItem(sound.UX_SOUND_STORAGE_KEY, "0");
    expect(sound.isUxSoundEnabled()).toBe(false);
  });

  it("queues blocked autoplay narration and unlocks on first pointerdown", async () => {
    const sound = await loadEngine();
    localStorage.setItem(sound.UX_SOUND_STORAGE_KEY, "1");

    const playMock = vi.fn().mockRejectedValueOnce(new Error("NotAllowedError")).mockResolvedValue(undefined);

    class BlockedAudio {
      play = playMock;
      pause = vi.fn();
      loop = false;
      volume = 1;
      currentTime = 0;
      paused = true;
    }

    vi.stubGlobal("Audio", BlockedAudio);

    sound.playNarration("comic3");
    await Promise.resolve();

    window.dispatchEvent(new Event("pointerdown"));
    expect(playMock).toHaveBeenCalledTimes(2);
  });

  it("queues blocked autoplay hold sound and replays on first pointerdown", async () => {
    const sound = await loadEngine();
    localStorage.setItem(sound.UX_SOUND_STORAGE_KEY, "1");

    const playMock = vi.fn().mockRejectedValueOnce(new Error("NotAllowedError")).mockResolvedValue(undefined);

    class BlockedAudio {
      play = playMock;
      pause = vi.fn();
      loop = false;
      volume = 1;
      currentTime = 0;
      paused = true;
    }

    vi.stubGlobal("Audio", BlockedAudio);

    sound.startHoldSound("rockMove");
    await Promise.resolve();
    expect(playMock).toHaveBeenCalledTimes(1);

    window.dispatchEvent(new Event("pointerdown"));
    expect(playMock).toHaveBeenCalledTimes(2);
  });

  it("pauses in-flight one-shot clones on stopAllSounds", async () => {
    const sound = await loadEngine();
    localStorage.setItem(sound.UX_SOUND_STORAGE_KEY, "1");

    const pauseSpy = vi.spyOn(HTMLAudioElement.prototype, "pause");
    try {
      sound.playSound("click");
      sound.stopAllSounds();
      expect(pauseSpy).toHaveBeenCalled();
    } finally {
      pauseSpy.mockRestore();
    }
  });

  it("keeps exempt clones audible across stopAllSounds", async () => {
    const sound = await loadEngine();
    localStorage.setItem(sound.UX_SOUND_STORAGE_KEY, "1");

    const instances: MockAudio[] = [];
    class CloningAudio {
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

      cloneNode(): CloningAudio {
        return new CloningAudio();
      }
    }

    vi.stubGlobal("Audio", CloningAudio);
    vi.stubGlobal("HTMLAudioElement", CloningAudio);

    sound.playSound("swipe");
    sound.playSound("turnPage", 0.5, { survivesStopAll: true });
    sound.stopAllSounds();

    expect(instances.length).toBe(4);
    const swipeClone = instances[1];
    const turnPageClone = instances[3];
    expect(swipeClone).toBeDefined();
    expect(turnPageClone).toBeDefined();
    expect(swipeClone?.pause).toHaveBeenCalled();
    expect(turnPageClone?.pause).not.toHaveBeenCalled();
  });

  it("fades BGM in on start and out smoothly on exit", async () => {
    vi.useFakeTimers();
    try {
      const sound = await loadEngine();
      localStorage.setItem(sound.UX_SOUND_STORAGE_KEY, "1");

      const instances = stubAudio();

      sound.playBgm(0.4);
      const bgmInstance = instances.at(0);
      expect(bgmInstance).toBeDefined();
      expect(bgmInstance?.volume).toBe(0);

      await vi.advanceTimersByTimeAsync(1000);
      expect(bgmInstance?.volume).toBe(0.4);

      sound.fadeOutBgm(800);
      vi.advanceTimersByTime(1000);

      expect(bgmInstance?.volume).toBe(0);
      expect(bgmInstance?.pause).toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("starts scene ambience with the narration and crossfades between scenes", async () => {
    vi.useFakeTimers();
    try {
      const sound = await loadEngine();
      localStorage.setItem(sound.UX_SOUND_STORAGE_KEY, "1");

      const instances = stubAudio();

      sound.playNarration("comic1");
      await vi.advanceTimersByTimeAsync(1200);

      const [bgm, walk, narration] = instances;
      expect(bgm?.loop).toBe(true);
      expect(walk?.loop).toBe(true);
      expect(narration?.loop).toBe(false);
      expect(walk?.volume).toBeCloseTo(0.9, 5);
      expect(walk?.pause).not.toHaveBeenCalled();

      sound.playNarration("comic4");
      await vi.advanceTimersByTimeAsync(1200);

      const tornado = instances[3];
      const nextNarration = instances[4];
      expect(tornado).toBeDefined();
      expect(nextNarration).toBeDefined();
      expect(walk?.volume).toBe(0);
      expect(walk?.pause).toHaveBeenCalled();
      expect(tornado?.volume).toBeCloseTo(0.35, 5);
      expect(nextNarration?.play).toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("fades scene ambience out when the next scene has no ambience", async () => {
    vi.useFakeTimers();
    try {
      const sound = await loadEngine();
      localStorage.setItem(sound.UX_SOUND_STORAGE_KEY, "1");

      const instances = stubAudio();

      sound.playNarration("comic1");
      await vi.advanceTimersByTimeAsync(1200);
      expect(instances.length).toBe(3);

      sound.playNarration("comic3");
      await vi.advanceTimersByTimeAsync(1200);

      expect(instances.length).toBe(4);
      const walk = instances[1];
      expect(walk?.volume).toBe(0);
      expect(walk?.pause).toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("suppresses scene ambience under prefers-reduced-motion but keeps narration", async () => {
    const sound = await loadEngine({ reducedMotion: true });
    localStorage.setItem(sound.UX_SOUND_STORAGE_KEY, "1");

    const instances = stubAudio();

    sound.playNarration("comic1");

    const [bgm, narration] = instances;
    expect(bgm).toBeDefined();
    expect(narration).toBeDefined();
    expect(narration?.play).toHaveBeenCalled();
    expect(instances.length).toBe(2);
  });

  it("retires playing scene ambience when reduced motion turns on mid-session", async () => {
    vi.useFakeTimers();
    try {
      const motionListeners: MotionListener[] = [];
      const sound = await loadEngine({
        onMotionQuery: (_type: string, listener: MotionListener) => motionListeners.push(listener),
      });
      localStorage.setItem(sound.UX_SOUND_STORAGE_KEY, "1");

      const instances = stubAudio();

      sound.playNarration("comic5");
      await vi.advanceTimersByTimeAsync(1200);

      const whispering = instances[0];
      expect(whispering).toBeDefined();
      expect(whispering?.volume).toBeCloseTo(0.6, 5);

      for (const listener of motionListeners) listener({ matches: true });
      await vi.advanceTimersByTimeAsync(1200);

      expect(whispering?.volume).toBe(0);
      expect(whispering?.pause).toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("suspends loops in background tabs and resumes them on return", async () => {
    vi.useFakeTimers();
    try {
      const sound = await loadEngine();
      localStorage.setItem(sound.UX_SOUND_STORAGE_KEY, "1");

      const instances = stubAudio();

      sound.playNarration("comic1");
      await vi.advanceTimersByTimeAsync(1200);

      const [bgm, walk, narration] = instances;
      expect(bgm?.play).toHaveBeenCalledTimes(1);
      expect(walk?.play).toHaveBeenCalledTimes(1);

      stubVisibility("hidden");
      document.dispatchEvent(new Event("visibilitychange"));

      expect(bgm?.pause).toHaveBeenCalled();
      expect(walk?.pause).toHaveBeenCalled();
      expect(narration?.pause).toHaveBeenCalled();

      stubVisibility("visible");
      document.dispatchEvent(new Event("visibilitychange"));
      await vi.advanceTimersByTimeAsync(1200);

      expect(bgm?.play).toHaveBeenCalledTimes(2);
      expect(walk?.play).toHaveBeenCalledTimes(2);
      expect(narration?.play).toHaveBeenCalledTimes(1);
      expect(bgm?.volume).toBeCloseTo(0.25, 5);
      expect(walk?.volume).toBeCloseTo(0.9, 5);
    } finally {
      vi.useRealTimers();
    }
  });

  it("still queues ambience for the unlock handler when autoplay blocks the play", async () => {
    const sound = await loadEngine();
    localStorage.setItem(sound.UX_SOUND_STORAGE_KEY, "1");

    const blocked = new DOMException("The play() request was not allowed", "NotAllowedError");
    const playMock = vi
      .fn<() => Promise<void>>()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(blocked)
      .mockResolvedValue(undefined);

    class BlockedAudio {
      play = playMock;
      pause = vi.fn();
      loop = false;
      volume = 1;
      currentTime = 0;
      paused = true;
    }

    vi.stubGlobal("Audio", BlockedAudio);

    sound.playNarration("comic1");
    await Promise.resolve();
    await Promise.resolve();

    window.dispatchEvent(new Event("pointerdown"));
    expect(playMock).toHaveBeenCalledTimes(4);
  });

  it("drops the ambience queue when retirement aborts a pending play instead of replaying after unmount", async () => {
    const sound = await loadEngine();
    localStorage.setItem(sound.UX_SOUND_STORAGE_KEY, "1");

    const abortError = new DOMException("The play() request was interrupted by a call to pause()", "AbortError");
    const playMock = vi
      .fn<() => Promise<void>>()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(abortError)
      .mockResolvedValue(undefined);

    const instances: Array<{ play: () => Promise<void> }> = [];
    class InterruptedAudio {
      play = playMock;
      pause = vi.fn();
      loop = false;
      volume = 1;
      currentTime = 0;
      paused = true;

      constructor() {
        instances.push(this);
      }
    }

    vi.stubGlobal("Audio", InterruptedAudio);

    sound.playNarration("comic1");
    sound.stopAllSounds();
    await Promise.resolve();
    await Promise.resolve();

    window.dispatchEvent(new Event("pointerdown"));

    expect(playMock).toHaveBeenCalledTimes(3);
    expect(instances.length).toBe(3);
  });

  it("lets the landing unmount path clear the BGM desire so tab switches stay silent off landing", async () => {
    vi.useFakeTimers();
    try {
      const sound = await loadEngine();
      localStorage.setItem(sound.UX_SOUND_STORAGE_KEY, "1");

      const instances = stubAudio();

      sound.playBgm(0.25);
      const bgm = instances.at(0);
      expect(bgm).toBeDefined();

      sound.stopAllSounds();
      sound.fadeOutBgm(150);

      stubVisibility("hidden");
      document.dispatchEvent(new Event("visibilitychange"));
      stubVisibility("visible");
      document.dispatchEvent(new Event("visibilitychange"));
      await vi.advanceTimersByTimeAsync(300);

      expect(bgm?.play).toHaveBeenCalledTimes(1);
      sound.resumeDesiredBgm();
      expect(bgm?.play).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps the mute-toggle resume path working when stopAllSounds preserves the BGM desire", async () => {
    const sound = await loadEngine();
    localStorage.setItem(sound.UX_SOUND_STORAGE_KEY, "1");

    const instances = stubAudio();

    sound.playBgm(0.25);
    const bgm = instances.at(0);
    expect(bgm).toBeDefined();

    sound.stopAllSounds();
    sound.resumeDesiredBgm();

    expect(bgm?.play).toHaveBeenCalledTimes(2);
  });

  it("does not double-layer a hold loop over the same scene ambience track", async () => {
    const sound = await loadEngine();
    localStorage.setItem(sound.UX_SOUND_STORAGE_KEY, "1");

    const instances = stubAudio();

    sound.playNarration("comic4");
    const tornado = instances.at(0);
    expect(tornado).toBeDefined();

    sound.startHoldSound("tornado", 0.5);
    expect(instances.length).toBe(2);
    expect(tornado?.play).toHaveBeenCalledTimes(1);

    stubVisibility("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    expect(tornado?.pause).toHaveBeenCalled();

    sound.startHoldSound("tornado", 0.5);
    expect(instances.length).toBe(3);

    stubVisibility("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    expect(tornado?.play).toHaveBeenCalledTimes(1);
  });

  it("restores the scene ambience volume after a hold press over the same track ends", async () => {
    vi.useFakeTimers();
    try {
      const sound = await loadEngine();
      localStorage.setItem(sound.UX_SOUND_STORAGE_KEY, "1");

      const instances = stubAudio();

      sound.playNarration("comic4");
      const tornado = instances.at(0);
      expect(tornado).toBeDefined();
      await vi.advanceTimersByTimeAsync(1000);
      expect(tornado?.volume).toBeCloseTo(0.35, 5);

      sound.startHoldSound("tornado", 0.6);
      expect(instances.length).toBe(2);
      await vi.advanceTimersByTimeAsync(300);
      expect(tornado?.volume).toBeCloseTo(0.6, 5);
      expect(tornado?.pause).not.toHaveBeenCalled();

      sound.stopHoldSound();
      await vi.advanceTimersByTimeAsync(300);
      expect(tornado?.volume).toBeCloseTo(0.35, 5);
      expect(tornado?.pause).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("fades the hold loop out instead of cutting it", async () => {
    vi.useFakeTimers();
    try {
      const sound = await loadEngine();
      localStorage.setItem(sound.UX_SOUND_STORAGE_KEY, "1");

      const instances = stubAudio();

      sound.startHoldSound("rockMove", 0.65);
      const hold = instances[0];
      expect(hold?.volume).toBe(0.65);

      sound.stopHoldSound();
      expect(hold?.pause).not.toHaveBeenCalled();

      vi.advanceTimersByTime(300);
      expect(hold?.volume).toBe(0);
      expect(hold?.pause).toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("cleans up all active tracks via stopAllSounds without throwing", async () => {
    vi.useFakeTimers();
    try {
      const sound = await loadEngine();
      localStorage.setItem(sound.UX_SOUND_STORAGE_KEY, "1");

      expect(() => {
        sound.playSound("click");
        sound.playBgm(0.25);
        sound.playNarration("comic1");
        sound.startHoldSound("rockMove");
        sound.fadeOutBgm(100);
        sound.stopAllSounds();
        vi.advanceTimersByTime(300);
      }).not.toThrow();
    } finally {
      vi.useRealTimers();
    }
  });
});
