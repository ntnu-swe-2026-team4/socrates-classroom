import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installViewportRecovery } from "@/lib/viewportRecovery";

const setViewportBox = (width: number, height: number) => {
  Object.defineProperty(window, "innerWidth", { value: width, configurable: true });
  Object.defineProperty(window, "innerHeight", { value: height, configurable: true });
};

const setOrientation = (angle: number) => {
  Object.defineProperty(window, "orientation", { value: angle, configurable: true });
};

const clearOrientation = () => {
  Reflect.deleteProperty(window, "orientation");
};

const fire = (type: string) => {
  window.dispatchEvent(new Event(type));
};

const landViewportDuringReflow = (width: number, height: number) => {
  Object.defineProperty(document.documentElement, "offsetHeight", {
    configurable: true,
    get() {
      setViewportBox(width, height);
      return height;
    },
  });
};

const trackDisplayChanges = () => {
  const root = document.documentElement;
  const log: string[] = [];
  let current = root.style.display;
  Object.defineProperty(root.style, "display", {
    get: () => current,
    set: (value: string) => {
      if (value !== current) log.push(value);
      current = value;
    },
    configurable: true,
  });
  return { log, restore: () => Reflect.deleteProperty(root.style, "display") };
};

describe("installViewportRecovery", () => {
  let display: ReturnType<typeof trackDisplayChanges>;

  beforeEach(() => {
    vi.useFakeTimers();
    setViewportBox(1024, 768);
    setOrientation(90);
    display = trackDisplayChanges();
  });

  afterEach(() => {
    vi.useRealTimers();
    display.restore();
    Reflect.deleteProperty(document.documentElement, "offsetHeight");
    clearOrientation();
    setViewportBox(1024, 768);
  });

  it("nudges Safari when the device rotates but the viewport box never follows", () => {
    const stop = installViewportRecovery();
    setOrientation(0);
    fire("orientationchange");
    expect(display.log).toEqual([]);

    vi.advanceTimersByTime(1200);
    expect(display.log).toEqual(["none", ""]);
    vi.advanceTimersByTime(1200);
    expect(display.log).toEqual(["none", "", "none", ""]);

    stop();
    vi.advanceTimersByTime(6000);
    expect(display.log).toEqual(["none", "", "none", ""]);
  });

  it("stays quiet when the viewport follows the rotation on its own", () => {
    const stop = installViewportRecovery();
    setOrientation(0);
    setViewportBox(768, 1024);
    fire("orientationchange");

    vi.advanceTimersByTime(6000);
    expect(display.log).toEqual([]);

    stop();
  });

  it("absorbs a late resize inside the settle window instead of nudging", () => {
    const stop = installViewportRecovery();
    setOrientation(0);
    fire("orientationchange");

    vi.advanceTimersByTime(600);
    setViewportBox(768, 1024);
    fire("resize");

    vi.advanceTimersByTime(6000);
    expect(display.log).toEqual([]);

    stop();
  });

  it("absorbs a stale resize that later corrects itself inside the settle window", () => {
    const stop = installViewportRecovery();
    setOrientation(0);
    fire("orientationchange");

    vi.advanceTimersByTime(300);
    setViewportBox(500, 900);
    vi.advanceTimersByTime(300);
    setViewportBox(768, 1024);

    vi.advanceTimersByTime(6000);
    expect(display.log).toEqual([]);

    stop();
  });

  it("ignores orientationchange events without an actual angle change", () => {
    const stop = installViewportRecovery();
    fire("orientationchange");

    vi.advanceTimersByTime(6000);
    expect(display.log).toEqual([]);

    stop();
  });

  it("tracks resizes outside rotations so a later stuck rotation is still detected", () => {
    const stop = installViewportRecovery();
    setViewportBox(800, 1000);
    fire("resize");

    setOrientation(0);
    fire("orientationchange");
    vi.advanceTimersByTime(1200);
    expect(display.log).toEqual(["none", ""]);

    stop();
  });

  it("stops nudging once the retry budget is exhausted", () => {
    const stop = installViewportRecovery();
    setOrientation(0);
    fire("orientationchange");

    vi.advanceTimersByTime(3600);
    expect(display.log).toEqual(["none", "", "none", "", "none", ""]);
    vi.advanceTimersByTime(6000);
    expect(display.log).toEqual(["none", "", "none", "", "none", ""]);

    stop();
  });

  it("re-arms after a recovered rotation and detects a later stuck one", () => {
    const stop = installViewportRecovery();

    setOrientation(0);
    setViewportBox(768, 1024);
    fire("orientationchange");
    fire("resize");
    vi.advanceTimersByTime(3000);
    expect(display.log).toEqual([]);

    setOrientation(90);
    fire("orientationchange");
    vi.advanceTimersByTime(1200);
    expect(display.log).toEqual(["none", ""]);

    stop();
  });

  it("stops watching quietly once a nudge makes the viewport land", () => {
    const stop = installViewportRecovery();
    setOrientation(0);
    fire("orientationchange");

    vi.advanceTimersByTime(1200);
    expect(display.log).toEqual(["none", ""]);
    setViewportBox(768, 1024);

    vi.advanceTimersByTime(6000);
    expect(display.log).toEqual(["none", ""]);

    stop();
  });

  it("treats a 180-degree same-axis flip as a legitimate rotation and never nudges", () => {
    const interval = vi.spyOn(globalThis, "setInterval");
    setViewportBox(768, 1024);
    setOrientation(0);
    const stop = installViewportRecovery();
    setOrientation(180);
    fire("orientationchange");

    vi.advanceTimersByTime(6000);
    expect(display.log).toEqual([]);
    expect(interval).not.toHaveBeenCalled();
    interval.mockRestore();

    stop();
  });

  it("treats a 270-degree same-axis flip as a legitimate rotation and never nudges", () => {
    const interval = vi.spyOn(globalThis, "setInterval");
    const stop = installViewportRecovery();
    setOrientation(270);
    fire("orientationchange");

    vi.advanceTimersByTime(6000);
    expect(display.log).toEqual([]);
    expect(interval).not.toHaveBeenCalled();
    interval.mockRestore();

    stop();
  });

  it("still nudges across every cross-axis rotation while the box stays stale", () => {
    const axes = [
      { angle: 0, width: 768, height: 1024 },
      { angle: 90, width: 1024, height: 768 },
      { angle: 180, width: 768, height: 1024 },
      { angle: 270, width: 1024, height: 768 },
    ];
    for (const { angle, width, height } of axes) {
      setViewportBox(width, height);
      setOrientation(angle);
      const stop = installViewportRecovery();
      setOrientation((angle + 90) % 360);
      fire("orientationchange");

      vi.advanceTimersByTime(1200);
      expect(display.log).toEqual(["none", ""]);
      stop();
      display.log.length = 0;
    }
  });

  it("stops after a single nudge when the reflow itself lands the new viewport synchronously", () => {
    const stop = installViewportRecovery();
    setOrientation(0);
    fire("orientationchange");
    landViewportDuringReflow(768, 1024);

    vi.advanceTimersByTime(1200);
    expect(display.log).toEqual(["none", ""]);
    vi.advanceTimersByTime(6000);
    expect(display.log).toEqual(["none", ""]);

    stop();
  });

  it("detaches every listener on cleanup", () => {
    const stop = installViewportRecovery();
    stop();

    setOrientation(0);
    fire("orientationchange");
    vi.advanceTimersByTime(6000);
    expect(display.log).toEqual([]);
  });
});
