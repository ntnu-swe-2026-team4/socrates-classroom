import { beforeEach, expect, test, vi } from "vitest";
import { speak, stopSpeech } from "@/lib/speech";
import { VoiceInputController, type MediaStreamLike, type VoiceEnv } from "@/lib/voiceInput";
import { must } from "./helpers";

interface TtsRequest {
  signal: AbortSignal;
}
const ttsRequests = vi.hoisted(() => {
  const list: TtsRequest[] = [];
  return { list };
});

vi.mock("@/api", () => ({
  api: {
    stt: vi.fn(async () => ""),
    tts: (_text: string, _onAmplitude: unknown, signal?: AbortSignal) => {
      const request = { signal: signal ?? new AbortController().signal };
      ttsRequests.list.push(request);
      return new Promise<void>((resolve) => request.signal.addEventListener("abort", () => resolve()));
    },
  },
}));

class FakeRecorder {
  state = "inactive";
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

function makeStream(trackStop: () => void = vi.fn()): MediaStreamLike {
  return { getTracks: () => [{ stop: trackStop }] };
}

function makeEnv(overrides: Partial<VoiceEnv> = {}): VoiceEnv {
  return {
    getUserMedia: vi.fn(async () => makeStream()),
    createAudioContext: vi.fn(() => new FakeAudioContext()),
    createRecorder: vi.fn(() => new FakeRecorder()),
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
  states: string[];
  errors: Array<string | null>;
}

function mountController(overrides: Partial<VoiceEnv> = {}): Harness {
  const env = makeEnv(overrides);
  const onFinal = vi.fn();
  const onAmplitude = vi.fn();
  const states: string[] = [];
  const errors: Array<string | null> = [];
  const controller = new VoiceInputController(env, {
    onFinal,
    onAmplitude,
    onState: (state) => states.push(state),
    onError: (error) => errors.push(error),
  });
  return { controller, env, onFinal, onAmplitude, states, errors };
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
