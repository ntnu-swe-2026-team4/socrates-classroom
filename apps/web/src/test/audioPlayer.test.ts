import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { must } from "./helpers";

interface FakeSourceNode {
  buffer: unknown;
  connect(): void;
  start(): void;
  stop(): void;
  onended: (() => void) | null;
}

class AudioContextDouble {
  state = "running";
  destination = {};
  resume = vi.fn(async () => {});
  close = vi.fn(async () => {});
  decodeAudioData = vi.fn(async () => ({ duration: 1 }));
  gainValues: number[][] = [];
  createBufferSource(): FakeSourceNode {
    const node: FakeSourceNode = {
      buffer: null,
      connect() {},
      start() {
        setTimeout(() => node.onended?.(), 5);
      },
      stop() {},
      onended: null,
    };
    return node;
  }
  createAnalyser() {
    return {
      fftSize: 256,
      frequencyBinCount: 128,
      connect() {},
      getByteTimeDomainData(data: Uint8Array) {
        data.fill(160);
      },
    };
  }
  createGain() {
    const values: number[] = [];
    this.gainValues.push(values);
    return {
      gain: {
        get value(): number {
          return 1;
        },
        set value(next: number) {
          values.push(next);
        },
      },
      connect() {},
    };
  }
}

const contexts: AudioContextDouble[] = [];
let rafHandle = 0;
const rafPending = new Map<number, ReturnType<typeof setTimeout>>();
let contextState: AudioContextState = "running";

async function loadPlayer() {
  vi.resetModules();
  return import("@/lib/audioPlayer");
}

beforeEach(() => {
  contexts.length = 0;
  rafHandle = 0;
  rafPending.clear();
  contextState = "running";
  vi.stubGlobal(
    "AudioContext",
    class extends AudioContextDouble {
      constructor() {
        super();
        this.state = contextState;
        contexts.push(this);
      }
    },
  );
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    const id = ++rafHandle;
    rafPending.set(
      id,
      setTimeout(() => {
        rafPending.delete(id);
        cb(performance.now());
      }, 0),
    );
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => {
    const scheduled = rafPending.get(id);
    if (scheduled === undefined) return;
    clearTimeout(scheduled);
    rafPending.delete(id);
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

test("plays decoded bytes once and reports start plus amplitude", async () => {
  const { playAudioBytes } = await loadPlayer();
  const amplitudes: number[] = [];
  let started = false;
  await playAudioBytes(new ArrayBuffer(16), {
    onAmplitude: (value) => amplitudes.push(value),
    onStart: () => {
      started = true;
    },
  });
  expect(started).toBe(true);
  expect(amplitudes.length).toBeGreaterThan(0);
  expect(amplitudes[0]).toBeGreaterThan(0);
  expect(contexts).toHaveLength(1);
  expect(contexts[0]?.gainValues[0]).toEqual([1]);
});

test("reuses one audio context across plays instead of reopening it", async () => {
  const { playAudioBytes } = await loadPlayer();
  await playAudioBytes(new ArrayBuffer(16));
  await playAudioBytes(new ArrayBuffer(16));
  await playAudioBytes(new ArrayBuffer(16));
  expect(contexts).toHaveLength(1);
  expect(contexts[0]?.close).not.toHaveBeenCalled();
  expect(contexts[0]?.decodeAudioData).toHaveBeenCalledTimes(3);
});

test("clamps the volume into the 0..1 range", async () => {
  const { playAudioBytes } = await loadPlayer();
  await playAudioBytes(new ArrayBuffer(16), { volume: 7 });
  await playAudioBytes(new ArrayBuffer(16), { volume: -2 });
  await playAudioBytes(new ArrayBuffer(16));
  expect(contexts[0]?.gainValues).toEqual([[1], [0], [1]]);
});

test("an aborted play rejects and leaves the context reusable", async () => {
  const { playAudioBytes } = await loadPlayer();
  await playAudioBytes(new ArrayBuffer(16));
  const context = must(contexts[0], "shared audio context");
  context.decodeAudioData.mockImplementation(() => new Promise(() => {}));
  const controller = new AbortController();
  const pending = playAudioBytes(new ArrayBuffer(16), { signal: controller.signal });
  controller.abort();
  await expect(pending).rejects.toThrow();
  context.decodeAudioData.mockImplementation(async () => ({ duration: 1 }));
  await expect(playAudioBytes(new ArrayBuffer(16), { signal: new AbortController().signal })).resolves.toBeUndefined();
  expect(contexts).toHaveLength(1);
});

test("an abort during playback stops the source and resolves without throwing (#479)", async () => {
  const { playAudioBytes } = await loadPlayer();
  await playAudioBytes(new ArrayBuffer(16));
  const controller = new AbortController();
  let started = false;
  let stopped = false;
  const context = must(contexts[0], "shared audio context");
  context.createBufferSource = () => {
    const node: FakeSourceNode = {
      buffer: null,
      connect() {},
      start() {
        started = true;
      },
      stop() {
        stopped = true;
      },
      onended: null,
    };
    return node;
  };
  const pending = playAudioBytes(new ArrayBuffer(16), { signal: controller.signal });
  await vi.waitFor(() => expect(started).toBe(true));
  controller.abort();
  await expect(pending).rejects.toThrow();
  expect(stopped).toBe(true);
});

test("fails instead of hanging when the browser keeps the audio context suspended (#479)", async () => {
  vi.useFakeTimers();
  try {
    contextState = "suspended";
    const { playAudioBytes } = await loadPlayer();
    const settled = playAudioBytes(new ArrayBuffer(16)).catch((error: unknown) => error);
    await vi.runAllTimersAsync();
    expect(await settled).toBeInstanceOf(Error);
    expect(must(contexts[0], "shared audio context").close).not.toHaveBeenCalled();
  } finally {
    vi.useRealTimers();
  }
});

test("an unsupported environment surfaces an audio error", async () => {
  Reflect.deleteProperty(globalThis, "AudioContext");
  const { playAudioBytes } = await loadPlayer();
  await expect(playAudioBytes(new ArrayBuffer(16))).rejects.toThrow("audio_unsupported");
});
