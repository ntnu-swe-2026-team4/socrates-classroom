import { beforeEach, expect, test, vi } from "vitest";
import { speak, stopSpeech } from "@/lib/speech";
import {
  MIC_AUDIO_CONSTRAINTS,
  RECORDER_MIME_PREFERENCE,
  SEGMENTER_START_TIMEOUT_MS,
  VoiceInputController,
  defaultVoiceEnv,
  preferredRecorderMimeType,
  type MediaStreamLike,
  type SpeechSegmenter,
  type VoiceEnv,
} from "@/lib/voiceInput";
import { must } from "./helpers";

interface TtsRequest {
  signal: AbortSignal;
}
const ttsRequests = vi.hoisted(() => {
  const list: TtsRequest[] = [];
  return { list };
});

vi.mock("@/api/voice", () => ({
  stt: vi.fn(async () => ({ text: "" })),
  tts: (_text: string, signal?: AbortSignal) => {
    ttsRequests.list.push({ signal: signal ?? new AbortController().signal });
    return Promise.resolve(new ArrayBuffer(8));
  },
}));
vi.mock("@/lib/audioPlayer", () => ({
  playAudioBytes: (_bytes: ArrayBuffer, options: { signal?: AbortSignal }) => {
    const signal = options?.signal;
    return new Promise<void>((resolve) => {
      if (signal?.aborted) return resolve();
      signal?.addEventListener("abort", () => resolve(), { once: true });
    });
  },
}));

class FakeRecorder {
  state = "inactive";
  mimeType = "audio/webm";
  silent = false;
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  start() {
    this.state = "recording";
  }
  stop() {
    if (this.state !== "recording") return;
    this.state = "inactive";
    if (this.silent) return;
    void Promise.resolve().then(() => {
      this.ondataavailable?.({ data: new Blob(["FINAL"], { type: "audio/webm" }) });
      this.onstop?.();
    });
  }
}

class FakeAudioContext {
  close = vi.fn(async () => {});
  createMediaStreamSource() {
    return { connect: vi.fn() };
  }
  createAnalyser() {
    return {
      fftSize: 512,
      frequencyBinCount: 256,
      getByteTimeDomainData(data: Uint8Array) {
        data.fill(128);
      },
    };
  }
}

class FakeSegmenter implements SpeechSegmenter {
  onSegment: ((audio: Blob) => void) | null = null;
  processedAudio = true;
  openedInSpeech = false;
  unfinished: string | null = null;
  start = vi.fn(async (_stream: MediaStreamLike, onSegment: (audio: Blob) => void) => {
    this.onSegment = onSegment;
  });
  stop = vi.fn(async () => {
    if (this.unfinished !== null) this.onSegment?.(segment(this.unfinished));
    this.unfinished = null;
    this.onSegment = null;
    return { processedAudio: this.processedAudio, openedInSpeech: this.openedInSpeech };
  });
  say(label: string) {
    this.onSegment?.(segment(label));
  }
}

function segment(label: string): Blob {
  return new Blob([label], { type: "audio/wav" });
}

function deferredStt() {
  const calls: Array<{ audio: Blob; resolve: (text: string) => void; reject: (error: Error) => void }> = [];
  const stt = vi.fn(
    (audio: Blob) =>
      new Promise<string>((resolve, reject) => {
        calls.push({ audio, resolve, reject });
      }),
  );
  return { stt, calls };
}

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

function makeStream(trackStop: () => void = vi.fn()): MediaStreamLike {
  return { getTracks: () => [{ stop: trackStop }] };
}

function makeEnv(overrides: Partial<VoiceEnv> = {}): VoiceEnv {
  return {
    getUserMedia: vi.fn(async () => makeStream()),
    createAudioContext: vi.fn(() => new FakeAudioContext()),
    createRecorder: vi.fn(() => new FakeRecorder()),
    loadSegmenter: vi.fn(() => null),
    now: vi.fn(() => 0),
    raf: vi.fn(() => 1),
    cancelRaf: vi.fn(),
    stt: vi.fn(async () => "Final transcript"),
    yieldSpeechChannel: vi.fn(),
    ...overrides,
  };
}

interface Harness {
  controller: VoiceInputController;
  env: VoiceEnv;
  onFinal: ReturnType<typeof vi.fn>;
  onAmplitude: ReturnType<typeof vi.fn>;
  previews: string[];
  states: string[];
  errors: Array<string | null>;
}

function mountController(overrides: Partial<VoiceEnv> = {}): Harness {
  const env = makeEnv(overrides);
  const onFinal = vi.fn();
  const onAmplitude = vi.fn();
  const previews: string[] = [];
  const states: string[] = [];
  const errors: Array<string | null> = [];
  const controller = new VoiceInputController(env, {
    onFinal,
    onPreview: (text) => previews.push(text),
    onAmplitude,
    onState: (state) => states.push(state),
    onError: (error) => errors.push(error),
  });
  return { controller, env, onFinal, onAmplitude, previews, states, errors };
}

function recorderOf(harness: Harness): FakeRecorder {
  const created = vi.mocked(harness.env.createRecorder).mock.results.at(-1)?.value;
  if (!(created instanceof FakeRecorder)) throw new Error("createRecorder did not produce a FakeRecorder");
  return created;
}

function uploadedBlob(harness: Harness): Blob {
  const received: unknown = must(vi.mocked(harness.env.stt).mock.calls[0], "stt call")[0];
  if (!(received instanceof Blob)) throw new Error("stt did not receive a Blob");
  return received;
}

beforeEach(() => {
  vi.useRealTimers();
  ttsRequests.list.length = 0;
  stopSpeech();
});

test("no getUserMedia in the environment reports unsupported and stays idle", async () => {
  const h = mountController({ getUserMedia: vi.fn((): Promise<MediaStreamLike> | null => null) });
  await h.controller.start();
  expect(h.errors).toEqual(["unsupported"]);
  expect(h.states).toEqual(["listening", "idle"]);
  expect(h.env.createAudioContext).not.toHaveBeenCalled();
});

test("no recorder reports unsupported and releases the stream", async () => {
  const trackStop = vi.fn();
  const h = mountController({
    getUserMedia: vi.fn(async () => makeStream(trackStop)),
    createRecorder: vi.fn(() => null),
  });
  await h.controller.start();
  expect(h.errors).toEqual(["unsupported"]);
  expect(h.states.at(-1)).toBe("idle");
  expect(trackStop).toHaveBeenCalled();
  expect(h.env.createAudioContext).not.toHaveBeenCalled();
});

test("a NotAllowedError from getUserMedia maps to denied", async () => {
  const h = mountController({
    getUserMedia: vi.fn(async () => {
      throw new DOMException("denied by user", "NotAllowedError");
    }),
  });
  await h.controller.start();
  expect(h.errors).toEqual(["denied"]);
  expect(h.states.at(-1)).toBe("idle");
});

test("other getUserMedia failures map to failed", async () => {
  const h = mountController({
    getUserMedia: vi.fn(async () => {
      throw new Error("boom");
    }),
  });
  await h.controller.start();
  expect(h.errors).toEqual(["failed"]);
});

test("stopping while the permission prompt is pending releases the stream and stays idle", async () => {
  let releaseStream: (stream: MediaStreamLike) => void = () => {};
  const gate = new Promise<MediaStreamLike>((resolve) => {
    releaseStream = resolve;
  });
  const trackStop = vi.fn();
  const h = mountController({ getUserMedia: vi.fn(() => gate) });
  const starting = h.controller.start();
  await h.controller.stop();
  releaseStream(makeStream(trackStop));
  await starting;
  expect(h.states).toEqual(["listening", "idle"]);
  expect(trackStop).toHaveBeenCalled();
  expect(h.env.createAudioContext).not.toHaveBeenCalled();
});

test("a second start while the first is still pending is ignored", async () => {
  let releaseStream: (stream: MediaStreamLike) => void = () => {};
  const gate = new Promise<MediaStreamLike>((resolve) => {
    releaseStream = resolve;
  });
  const h = mountController({ getUserMedia: vi.fn(() => gate) });
  const first = h.controller.start();
  const second = h.controller.start();
  releaseStream(makeStream());
  await first;
  await second;
  expect(h.env.createAudioContext).toHaveBeenCalledTimes(1);
  expect(h.env.createRecorder).toHaveBeenCalledTimes(1);
});

test("a recording is uploaded through stt exactly once and its transcript is delivered", async () => {
  const h = mountController();
  await h.controller.start();
  const recorder = recorderOf(h);
  expect(recorder.state).toBe("recording");
  recorder.ondataavailable?.({ data: new Blob(["A"], { type: "audio/webm" }) });
  await h.controller.stop();
  expect(h.env.stt).toHaveBeenCalledTimes(1);
  expect(uploadedBlob(h).type).toBe("audio/webm");
  expect(h.onFinal).toHaveBeenCalledWith("Final transcript");
  expect(h.states).toEqual(["listening", "processing", "idle"]);
});

test("#688: forty seconds of continuous speech reach stt as one upload, so nothing said is dropped", async () => {
  const h = mountController();
  await h.controller.start();
  const recorder = recorderOf(h);
  for (let slice = 0; slice < 160; slice++) {
    recorder.ondataavailable?.({ data: new Blob(["0123456789"], { type: "audio/webm" }) });
  }
  await h.controller.stop();
  expect(h.env.stt).toHaveBeenCalledTimes(1);
  expect(uploadedBlob(h).size).toBe(160 * 10 + "FINAL".length);
  expect(h.onFinal).toHaveBeenCalledWith("Final transcript");
});

test("#688: a transcript that is only whitespace sends nothing", async () => {
  const h = mountController({ stt: vi.fn(async () => "  \n") });
  await h.controller.start();
  await h.controller.stop();
  expect(h.onFinal).not.toHaveBeenCalled();
  expect(h.errors).toEqual([]);
  expect(h.states).toEqual(["listening", "processing", "idle"]);
});

test("#688: pressing again while the last recording is still being transcribed is ignored", async () => {
  let finish: (text: string) => void = () => {};
  const h = mountController({
    stt: vi.fn(
      () =>
        new Promise<string>((resolve) => {
          finish = resolve;
        }),
    ),
  });
  await h.controller.start();
  const stopping = h.controller.stop();
  await vi.waitFor(() => expect(h.states.at(-1)).toBe("processing"));
  await h.controller.start();
  expect(h.env.getUserMedia).toHaveBeenCalledTimes(1);
  finish("第一句");
  await stopping;
  expect(h.onFinal).toHaveBeenCalledExactlyOnceWith("第一句");
  expect(h.states).toEqual(["listening", "processing", "idle"]);
  await h.controller.start();
  expect(h.env.getUserMedia).toHaveBeenCalledTimes(2);
});

test("releasing before any audio was captured goes straight back to idle without calling stt", async () => {
  vi.useFakeTimers();
  try {
    const h = mountController();
    await h.controller.start();
    recorderOf(h).silent = true;
    const stopping = h.controller.stop();
    await vi.advanceTimersByTimeAsync(1000);
    await stopping;
    expect(h.env.stt).not.toHaveBeenCalled();
    expect(h.states).toEqual(["listening", "idle"]);
  } finally {
    vi.useRealTimers();
  }
});

test("a recorder whose onstop never fires still resolves through the timeout insurance", async () => {
  vi.useFakeTimers();
  try {
    const h = mountController();
    await h.controller.start();
    const recorder = recorderOf(h);
    recorder.silent = true;
    recorder.ondataavailable?.({ data: new Blob(["A"], { type: "audio/webm" }) });
    const stopping = h.controller.stop();
    await vi.advanceTimersByTimeAsync(1000);
    await stopping;
    expect(h.env.stt).toHaveBeenCalledTimes(1);
    expect(h.onFinal).toHaveBeenCalledWith("Final transcript");
  } finally {
    vi.useRealTimers();
  }
});

test("an stt failure maps to failed and delivers nothing", async () => {
  const h = mountController({
    stt: vi.fn(async () => {
      throw new Error("boom");
    }),
  });
  await h.controller.start();
  recorderOf(h).ondataavailable?.({ data: new Blob(["A"], { type: "audio/webm" }) });
  await h.controller.stop();
  expect(h.errors).toEqual(["failed"]);
  expect(h.onFinal).not.toHaveBeenCalled();
  expect(h.states.at(-1)).toBe("idle");
});

test("the 60-second timer stops a running session automatically", async () => {
  vi.useFakeTimers();
  try {
    const h = mountController();
    await h.controller.start();
    await vi.advanceTimersByTimeAsync(61_000);
    expect(h.onFinal).toHaveBeenCalledWith("Final transcript");
    expect(h.states.at(-1)).toBe("idle");
  } finally {
    vi.useRealTimers();
  }
});

test("dispose stops the recording, releases the mic, and zeroes the amplitude", async () => {
  const trackStop = vi.fn();
  const h = mountController({ getUserMedia: vi.fn(async () => makeStream(trackStop)) });
  await h.controller.start();
  h.controller.dispose();
  expect(recorderOf(h).state).toBe("inactive");
  expect(trackStop).toHaveBeenCalled();
  expect(h.env.cancelRaf).toHaveBeenCalled();
  expect(h.onAmplitude).toHaveBeenLastCalledWith(0);
});

test("a normal stop leaves no pending timer behind", async () => {
  vi.useFakeTimers();
  try {
    const h = mountController();
    await h.controller.start();
    recorderOf(h).ondataavailable?.({ data: new Blob(["A"], { type: "audio/webm" }) });
    await h.controller.stop();
    expect(h.onFinal).toHaveBeenCalledWith("Final transcript");
    expect(vi.getTimerCount()).toBe(0);
  } finally {
    vi.useRealTimers();
  }
});

test("#315: opening the mic yields the audio channel before capture begins", async () => {
  const reading = speak("dialogue", "蘇格拉底正在朗讀這段回覆");
  const events: string[] = [];
  const h = mountController({
    yieldSpeechChannel: vi.fn(() => {
      events.push("yield");
      stopSpeech();
    }),
    getUserMedia: vi.fn(() => {
      events.push("capture");
      const request = must(ttsRequests.list[0], "the reading should be playing when the mic opens");
      expect(request.signal.aborted).toBe(true);
      return Promise.resolve(makeStream());
    }),
  });

  await h.controller.start();

  expect(events).toEqual(["yield", "capture"]);
  await expect(reading).resolves.toBe("interrupted");
  await h.controller.stop();
  expect(h.onFinal).toHaveBeenCalledWith("Final transcript");
});

test("#315: the yield stops a reading from any speech source", async () => {
  const reading = speak("assistant", "小助手正在朗讀");
  const h = mountController({
    yieldSpeechChannel: vi.fn(() => stopSpeech()),
  });

  await h.controller.start();

  expect(must(ttsRequests.list[0], "assistant reading").signal.aborted).toBe(true);
  await expect(reading).resolves.toBe("interrupted");
});

test("#315: capture with nothing playing still yields the channel exactly once", async () => {
  const h = mountController();

  await h.controller.start();

  expect(h.env.yieldSpeechChannel).toHaveBeenCalledTimes(1);
  expect(ttsRequests.list).toHaveLength(0);
  await h.controller.stop();
  expect(h.onFinal).toHaveBeenCalledWith("Final transcript");
});

test("#758: prepare starts loading voice activity detection without opening the mic", () => {
  const h = mountController();
  h.controller.prepare();
  expect(h.env.loadSegmenter).toHaveBeenCalledTimes(1);
  expect(h.env.getUserMedia).not.toHaveBeenCalled();
});

test("#758: each pause sends that sentence to stt and the preview keeps the speaking order", async () => {
  const vad = new FakeSegmenter();
  const { stt, calls } = deferredStt();
  const h = mountController({ loadSegmenter: vi.fn(() => vad), stt });
  await h.controller.start();
  await tick();
  vad.say("one");
  vad.say("two");
  expect(stt).toHaveBeenCalledTimes(2);
  expect(must(calls[0], "first segment").audio.type).toBe("audio/wav");
  must(calls[1], "second segment").resolve("第二句");
  await tick();
  expect(h.previews.filter(Boolean)).toEqual([]);
  must(calls[0], "first segment").resolve("第一句");
  await tick();
  expect(h.previews.at(-1)).toBe("第一句 第二句");
  await h.controller.stop();
  expect(stt).toHaveBeenCalledTimes(2);
  expect(h.onFinal).toHaveBeenCalledExactlyOnceWith("第一句 第二句");
  expect(h.previews.at(-1)).toBe("");
  expect(h.states).toEqual(["listening", "processing", "idle"]);
});

test("#758: releasing mid-sentence sends the unfinished sentence last", async () => {
  const vad = new FakeSegmenter();
  const h = mountController({
    loadSegmenter: vi.fn(() => vad),
    stt: vi.fn(async (audio: Blob) => (await audio.text()).toUpperCase()),
  });
  await h.controller.start();
  await tick();
  vad.say("first");
  vad.unfinished = "tail";
  await h.controller.stop();
  expect(h.onFinal).toHaveBeenCalledExactlyOnceWith("FIRST TAIL");
});

test("#758: silence is never sent when the detector heard no speech", async () => {
  const vad = new FakeSegmenter();
  const h = mountController({ loadSegmenter: vi.fn(() => vad) });
  await h.controller.start();
  await tick();
  recorderOf(h).ondataavailable?.({ data: new Blob(["A"], { type: "audio/webm" }) });
  await h.controller.stop();
  expect(h.env.stt).not.toHaveBeenCalled();
  expect(h.onFinal).not.toHaveBeenCalled();
  expect(h.states).toEqual(["listening", "idle"]);
});

test("#758: a sentence that fails to transcribe falls back to the whole recording", async () => {
  const vad = new FakeSegmenter();
  const stt = vi.fn(async (audio: Blob) => {
    if (audio.type === "audio/wav") throw new Error("rate limited");
    return "整段的內容";
  });
  const h = mountController({ loadSegmenter: vi.fn(() => vad), stt });
  await h.controller.start();
  await tick();
  vad.say("one");
  await h.controller.stop();
  expect(stt).toHaveBeenCalledTimes(2);
  expect(must(stt.mock.calls[1], "whole recording upload")[0].type).toBe("audio/webm");
  expect(h.onFinal).toHaveBeenCalledExactlyOnceWith("整段的內容");
  expect(h.errors).toEqual([]);
});

test("#758: a detector that never processed audio is ignored and the whole recording is transcribed", async () => {
  const vad = new FakeSegmenter();
  vad.processedAudio = false;
  const h = mountController({ loadSegmenter: vi.fn(() => vad) });
  await h.controller.start();
  await tick();
  await h.controller.stop();
  expect(h.env.stt).toHaveBeenCalledTimes(1);
  expect(uploadedBlob(h).type).toBe("audio/webm");
  expect(h.onFinal).toHaveBeenCalledWith("Final transcript");
});

test("#758: a detector that attached late in the middle of speech only drives the preview", async () => {
  const vad = new FakeSegmenter();
  vad.openedInSpeech = true;
  const times = [0, 1000];
  const stt = vi.fn(async (audio: Blob) => (audio.type === "audio/wav" ? "後半句" : "完整的一句話"));
  const h = mountController({ loadSegmenter: vi.fn(() => vad), now: vi.fn(() => times.shift() ?? 1000), stt });
  await h.controller.start();
  await tick();
  vad.say("late");
  await tick();
  expect(h.previews.at(-1)).toBe("後半句");
  await h.controller.stop();
  expect(h.onFinal).toHaveBeenCalledExactlyOnceWith("完整的一句話");
  expect(h.previews.at(-1)).toBe("");
});

test("#758: a detector that attached late into silence missed nothing and is still used", async () => {
  const vad = new FakeSegmenter();
  const times = [0, 1000];
  const stt = vi.fn(async (audio: Blob) => (audio.type === "audio/wav" ? "完整的一句話" : "整段錄音"));
  const h = mountController({ loadSegmenter: vi.fn(() => vad), now: vi.fn(() => times.shift() ?? 1000), stt });
  await h.controller.start();
  await tick();
  vad.say("whole sentence");
  await h.controller.stop();
  expect(stt).toHaveBeenCalledTimes(1);
  expect(h.onFinal).toHaveBeenCalledExactlyOnceWith("完整的一句話");
});

test("#758: the press keeps recording when the detector is still loading", async () => {
  const h = mountController({ loadSegmenter: vi.fn(() => null) });
  await h.controller.start();
  await tick();
  await h.controller.stop();
  expect(h.env.loadSegmenter).toHaveBeenCalledTimes(1);
  expect(uploadedBlob(h).type).toBe("audio/webm");
  expect(h.onFinal).toHaveBeenCalledWith("Final transcript");
});

test("#758: a detector that fails to start leaves the recording in charge", async () => {
  const vad = new FakeSegmenter();
  vad.start.mockRejectedValueOnce(new Error("worklet failed"));
  const h = mountController({ loadSegmenter: vi.fn(() => vad) });
  await h.controller.start();
  await tick();
  await h.controller.stop();
  expect(uploadedBlob(h).type).toBe("audio/webm");
  expect(h.onFinal).toHaveBeenCalledWith("Final transcript");
});

test("#758: a detector that hangs while starting is abandoned after the timeout", async () => {
  vi.useFakeTimers();
  try {
    const vad = new FakeSegmenter();
    vad.start.mockImplementationOnce(() => new Promise<void>(() => {}));
    const h = mountController({ loadSegmenter: vi.fn(() => vad) });
    await h.controller.start();
    await vi.advanceTimersByTimeAsync(SEGMENTER_START_TIMEOUT_MS);
    expect(vad.stop).toHaveBeenCalledTimes(1);
    await h.controller.stop();
    expect(uploadedBlob(h).type).toBe("audio/webm");
    expect(h.onFinal).toHaveBeenCalledWith("Final transcript");
  } finally {
    vi.useRealTimers();
  }
});

test("#758: releasing before the detector attaches stops it and uses the recording", async () => {
  let attach: () => void = () => {};
  const vad = new FakeSegmenter();
  vad.start.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        attach = resolve;
      }),
  );
  const h = mountController({ loadSegmenter: vi.fn(() => vad) });
  await h.controller.start();
  await h.controller.stop();
  attach();
  await tick();
  expect(vad.stop).toHaveBeenCalledTimes(1);
  expect(uploadedBlob(h).type).toBe("audio/webm");
});

test("#758: dispose stops the detector and drops the sentence it flushes", async () => {
  const vad = new FakeSegmenter();
  const h = mountController({ loadSegmenter: vi.fn(() => vad) });
  await h.controller.start();
  await tick();
  vad.unfinished = "cut off";
  h.controller.dispose();
  await tick();
  expect(vad.stop).toHaveBeenCalledTimes(1);
  expect(h.env.stt).not.toHaveBeenCalled();
});

function withMediaDevices(run: (getUserMedia: ReturnType<typeof vi.fn>) => Promise<void>): Promise<void> {
  const descriptor = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
  const getUserMedia = vi.fn(async () => makeStream());
  Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia }, configurable: true });
  return run(getUserMedia).finally(() => {
    if (descriptor) Object.defineProperty(navigator, "mediaDevices", descriptor);
    else Reflect.deleteProperty(navigator, "mediaDevices");
  });
}

class RecorderConstructorSpy {
  static created: Array<{ stream: unknown; options: unknown }> = [];
  static isTypeSupported = vi.fn(() => true);
  mimeType = "audio/webm;codecs=opus";
  state = "inactive";
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  constructor(stream: unknown, options: unknown) {
    RecorderConstructorSpy.created.push({ stream, options });
  }
  start() {
    this.state = "recording";
  }
  stop() {}
}

test("#428: the preferred recording format is the first one the browser can encode", () => {
  expect(preferredRecorderMimeType(() => true)).toBe(RECORDER_MIME_PREFERENCE[0]);
  expect(preferredRecorderMimeType((type) => type.startsWith("audio/mp4"))).toBe("audio/mp4");
  expect(preferredRecorderMimeType((type) => type.startsWith("audio/ogg"))).toBe("audio/ogg;codecs=opus");
  expect(preferredRecorderMimeType(() => false)).toBeNull();
});

test("#428: the default environment opens the mic with explicit, uniform audio processing", async () => {
  await withMediaDevices(async (getUserMedia) => {
    await defaultVoiceEnv.getUserMedia();
    expect(getUserMedia).toHaveBeenCalledWith({ audio: { ...MIC_AUDIO_CONSTRAINTS } });
    expect(MIC_AUDIO_CONSTRAINTS).toEqual({
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    });
  });
});

test("#428: the default environment still reports unsupported without mediaDevices", async () => {
  const descriptor = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
  if (descriptor) Object.defineProperty(navigator, "mediaDevices", { value: undefined, configurable: true });
  try {
    expect(await defaultVoiceEnv.getUserMedia()).toBeNull();
  } finally {
    if (descriptor) Object.defineProperty(navigator, "mediaDevices", descriptor);
    else Reflect.deleteProperty(navigator, "mediaDevices");
  }
});

test("#428: the default environment records with a capability-selected codec", () => {
  vi.stubGlobal("MediaRecorder", RecorderConstructorSpy);
  try {
    RecorderConstructorSpy.created.length = 0;
    RecorderConstructorSpy.isTypeSupported.mockReturnValue(true);
    const stream = makeStream();
    expect(defaultVoiceEnv.createRecorder(stream)).not.toBeNull();
    expect(RecorderConstructorSpy.created.at(-1)).toEqual({
      stream,
      options: { mimeType: RECORDER_MIME_PREFERENCE[0] },
    });
  } finally {
    vi.unstubAllGlobals();
  }
});

test("#428: a browser that supports none of the preferred codecs keeps its own default", () => {
  vi.stubGlobal("MediaRecorder", RecorderConstructorSpy);
  try {
    RecorderConstructorSpy.created.length = 0;
    RecorderConstructorSpy.isTypeSupported.mockReturnValue(false);
    const stream = makeStream();
    expect(defaultVoiceEnv.createRecorder(stream)).not.toBeNull();
    expect(RecorderConstructorSpy.created.at(-1)).toEqual({ stream, options: undefined });
  } finally {
    vi.unstubAllGlobals();
  }
});

test("#428: a browser without MediaRecorder still reports unsupported", () => {
  vi.stubGlobal("MediaRecorder", undefined);
  try {
    expect(defaultVoiceEnv.createRecorder(makeStream())).toBeNull();
  } finally {
    vi.unstubAllGlobals();
  }
});

test("#428: a recorder without capability probing keeps its own default", () => {
  const created: Array<{ stream: unknown; options: unknown }> = [];
  function BareRecorder(this: { state: string }, stream: unknown, options: unknown) {
    created.push({ stream, options });
    this.state = "inactive";
  }
  vi.stubGlobal("MediaRecorder", BareRecorder);
  try {
    const stream = makeStream();
    expect(defaultVoiceEnv.createRecorder(stream)).not.toBeNull();
    expect(created.at(-1)).toEqual({ stream, options: undefined });
  } finally {
    vi.unstubAllGlobals();
  }
});

test("#428: the whole-recording upload carries the format the recorder reports", async () => {
  const h = mountController();
  await h.controller.start();
  const recorder = recorderOf(h);
  recorder.mimeType = "audio/mp4";
  recorder.ondataavailable?.({ data: new Blob(["A"], { type: "audio/ogg" }) });
  await h.controller.stop();
  expect(uploadedBlob(h).type).toBe("audio/mp4");
});

test("#428: an unlabelled recorder falls back to the chunk's own format", async () => {
  const h = mountController();
  await h.controller.start();
  const recorder = recorderOf(h);
  recorder.mimeType = "";
  recorder.ondataavailable?.({ data: new Blob(["A"], { type: "audio/ogg" }) });
  await h.controller.stop();
  expect(uploadedBlob(h).type).toBe("audio/ogg");
});
