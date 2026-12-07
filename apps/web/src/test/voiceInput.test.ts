import { beforeEach, expect, test, vi } from "vitest";
import { speak, stopSpeech } from "@/lib/speech";
import {
  joinSpeech,
  VoiceInputController,
  type MediaStreamLike,
  type SpeechRecognitionLike,
  type VoiceEnv,
} from "@/lib/voiceInput";
import { must, singletonCtor } from "./helpers";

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

class FakeRecognition implements SpeechRecognitionLike {
  lang = "";
  continuous = false;
  interimResults = false;
  started = false;
  starts = 0;
  refuseStart = false;
  stopped = false;
  onresult: SpeechRecognitionLike["onresult"] = null;
  onerror: ((event: { error?: string }) => void) | null = null;
  onend: (() => void) | null = null;
  start() {
    if (this.refuseStart) throw new DOMException("already started", "InvalidStateError");
    this.started = true;
    this.starts += 1;
  }
  stop() {
    this.stopped = true;
  }
}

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
    recognitionCtor: vi.fn(() => null),
    createRecorder: vi.fn(() => new FakeRecorder()),
    raf: vi.fn(() => 1),
    cancelRaf: vi.fn(),
    lang: vi.fn(() => "zh-Hant"),
    stt: vi.fn(async () => "Final transcript"),
    yieldSpeechChannel: vi.fn(),
    ...overrides,
  };
}

function makeRecognitionCtor(): { recognition: FakeRecognition; recognitionCtor: VoiceEnv["recognitionCtor"] } {
  const recognition = new FakeRecognition();
  const recognitionCtor = vi.fn(() => singletonCtor<FakeRecognition, SpeechRecognitionLike>(recognition));
  return { recognition, recognitionCtor };
}
interface Harness {
  controller: VoiceInputController;
  env: VoiceEnv;
  onFinal: ReturnType<typeof vi.fn>;
  onAmplitude: ReturnType<typeof vi.fn>;
  states: string[];
  interims: string[];
  errors: Array<string | null>;
}

function mountController(overrides: Partial<VoiceEnv> = {}): Harness {
  const env = makeEnv(overrides);
  const onFinal = vi.fn();
  const onAmplitude = vi.fn();
  const states: string[] = [];
  const interims: string[] = [];
  const errors: Array<string | null> = [];
  const controller = new VoiceInputController(env, {
    onFinal,
    onAmplitude,
    onState: (state) => states.push(state),
    onInterim: (text) => interims.push(text),
    onError: (error) => errors.push(error),
  });
  return { controller, env, onFinal, onAmplitude, states, interims, errors };
}

function recorderOf(harness: Harness): FakeRecorder {
  const created = vi.mocked(harness.env.createRecorder).mock.results[0]?.value;
  if (!(created instanceof FakeRecorder)) throw new Error("createRecorder did not produce a FakeRecorder");
  return created;
}

function recognitionResult(
  final: string,
  interim: string,
): Parameters<NonNullable<SpeechRecognitionLike["onresult"]>>[0] {
  const item = (transcript: string, isFinal: boolean): ArrayLike<{ transcript: string }> & { isFinal: boolean } => ({
    0: { transcript },
    isFinal,
    length: 1,
  });
  return { resultIndex: 0, results: [item(final, true), item(interim, false)] };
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

test("no recognition ctor and no recorder reports unsupported and releases the stream", async () => {
  const trackStop = vi.fn();
  const h = mountController({
    getUserMedia: vi.fn(async () => makeStream(trackStop)),
    createRecorder: vi.fn(() => null),
  });
  await h.controller.start();
  expect(h.errors).toEqual(["unsupported"]);
  expect(h.states.at(-1)).toBe("idle");
  expect(trackStop).toHaveBeenCalled();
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

test("native recognition accumulates final and interim text and delivers it on stop without stt", async () => {
  const { recognition, recognitionCtor } = makeRecognitionCtor();
  const h = mountController({ recognitionCtor });
  await h.controller.start();
  expect(recognition.started).toBe(true);
  expect(recognition.lang).toBe("zh-Hant");
  expect(recognition.continuous).toBe(true);
  expect(recognition.interimResults).toBe(true);

  recognition.onresult?.(recognitionResult("你好", "世界"));
  expect(h.interims.at(-1)).toBe("你好世界");

  await h.controller.stop();
  expect(h.onFinal).toHaveBeenCalledWith("你好世界");
  expect(h.env.stt).not.toHaveBeenCalled();
  expect(recognition.stopped).toBe(true);
  expect(h.states).toEqual(["listening", "processing", "idle"]);
});

test("aborted and no-speech recognition errors are ignored and the session continues", async () => {
  const { recognition, recognitionCtor } = makeRecognitionCtor();
  const h = mountController({ recognitionCtor });
  await h.controller.start();
  recognition.onerror?.({ error: "aborted" });
  recognition.onerror?.({ error: "no-speech" });
  expect(h.errors).toEqual([]);
  expect(h.states.at(-1)).toBe("listening");
  expect(recognition.stopped).toBe(false);
});

test("not-allowed recognition errors map to denied and tear the session down", async () => {
  const trackStop = vi.fn();
  const { recognition, recognitionCtor } = makeRecognitionCtor();
  const h = mountController({
    getUserMedia: vi.fn(async () => makeStream(trackStop)),
    recognitionCtor,
  });
  await h.controller.start();
  recognition.onerror?.({ error: "not-allowed" });
  expect(h.errors).toEqual(["denied"]);
  expect(h.states.at(-1)).toBe("idle");
  expect(recognition.stopped).toBe(true);
  expect(trackStop).toHaveBeenCalled();
});

test("other recognition errors map to failed", async () => {
  const { recognition, recognitionCtor } = makeRecognitionCtor();
  const h = mountController({ recognitionCtor });
  await h.controller.start();
  recognition.onerror?.({ error: "network" });
  expect(h.errors).toEqual(["failed"]);
  expect(h.states.at(-1)).toBe("idle");
});

test("#688: Chrome cutting recognition mid-speech restarts it and keeps every word", async () => {
  const { recognition, recognitionCtor } = makeRecognitionCtor();
  const h = mountController({ recognitionCtor });
  await h.controller.start();
  recognition.onresult?.(recognitionResult("我覺得救五個人", "比較重要"));
  recognition.onend?.();
  expect(recognition.starts).toBe(2);
  expect(h.states.at(-1)).toBe("listening");
  expect(h.onFinal).not.toHaveBeenCalled();

  recognition.onresult?.(recognitionResult("因為人數比較多", ""));
  expect(h.interims.at(-1)).toBe("我覺得救五個人比較重要因為人數比較多");

  await h.controller.stop();
  expect(h.onFinal).toHaveBeenCalledWith("我覺得救五個人比較重要因為人數比較多");
  expect(h.env.stt).not.toHaveBeenCalled();
});

test("#688: a converging final that shrinks the preview before a cut keeps the lost tail", async () => {
  const { recognition, recognitionCtor } = makeRecognitionCtor();
  const h = mountController({ recognitionCtor });
  await h.controller.start();
  recognition.onresult?.(recognitionResult("", "我覺得救五個人比較重要"));
  recognition.onresult?.(recognitionResult("我覺得救五個人", ""));
  expect(h.interims.at(-1)).toBe("我覺得救五個人比較重要");
  recognition.onend?.();
  recognition.onresult?.(recognitionResult("因為人數比較多", ""));
  await h.controller.stop();
  expect(h.onFinal).toHaveBeenCalledWith("我覺得救五個人比較重要因為人數比較多");
});

test("#688: an empty interim batch does not reset the restart budget", async () => {
  const { recognition, recognitionCtor } = makeRecognitionCtor();
  const h = mountController({ recognitionCtor });
  await h.controller.start();
  recognition.onresult?.(recognitionResult("答完", ""));
  recognition.onend?.();
  recognition.onresult?.(recognitionResult("", ""));
  recognition.onend?.();
  recognition.onend?.();
  expect(h.states.at(-1)).toBe("listening");
  recognition.onend?.();
  await vi.waitFor(() => expect(h.states.at(-1)).toBe("idle"));
  expect(recognition.starts).toBe(4);
  expect(h.onFinal).toHaveBeenCalledWith("答完");
});

test("#688: segments of a spaced language are joined with a space across restarts", async () => {
  const { recognition, recognitionCtor } = makeRecognitionCtor();
  const h = mountController({ recognitionCtor, lang: vi.fn(() => "en") });
  await h.controller.start();
  recognition.onresult?.(recognitionResult("I would pull", " the lever"));
  recognition.onend?.();
  recognition.onresult?.(recognitionResult("because five is more than one", ""));
  await h.controller.stop();
  expect(h.onFinal).toHaveBeenCalledWith("I would pull the lever because five is more than one");
});

test("#688: a user stop never restarts recognition", async () => {
  const { recognition, recognitionCtor } = makeRecognitionCtor();
  const h = mountController({ recognitionCtor });
  await h.controller.start();
  recognition.onresult?.(recognitionResult("答完", ""));
  await h.controller.stop();
  recognition.onend?.();
  expect(recognition.starts).toBe(1);
  expect(h.onFinal).toHaveBeenCalledTimes(1);
  expect(h.onFinal).toHaveBeenCalledWith("答完");
});

test("#688: repeated cuts with no speech in between end the session and deliver what was said", async () => {
  const { recognition, recognitionCtor } = makeRecognitionCtor();
  const h = mountController({ recognitionCtor });
  await h.controller.start();
  recognition.onresult?.(recognitionResult("答完", ""));
  recognition.onend?.();
  recognition.onend?.();
  recognition.onend?.();
  expect(h.states.at(-1)).toBe("listening");
  recognition.onend?.();
  await vi.waitFor(() => expect(h.states.at(-1)).toBe("idle"));
  expect(recognition.starts).toBe(4);
  expect(h.onFinal).toHaveBeenCalledWith("答完");
});

test("#688: hearing speech again resets the restart budget", async () => {
  const { recognition, recognitionCtor } = makeRecognitionCtor();
  const h = mountController({ recognitionCtor });
  await h.controller.start();
  for (const word of ["一", "二", "三", "四", "五"]) {
    recognition.onresult?.(recognitionResult(word, ""));
    recognition.onend?.();
  }
  expect(h.states.at(-1)).toBe("listening");
  expect(recognition.starts).toBe(6);
  await h.controller.stop();
  expect(h.onFinal).toHaveBeenCalledWith("一二三四五");
});

test("#688: a restart the browser refuses ends the session with the text so far", async () => {
  const { recognition, recognitionCtor } = makeRecognitionCtor();
  const h = mountController({ recognitionCtor });
  await h.controller.start();
  recognition.onresult?.(recognitionResult("先講到這裡", ""));
  recognition.refuseStart = true;
  recognition.onend?.();
  await vi.waitFor(() => expect(h.states.at(-1)).toBe("idle"));
  expect(h.onFinal).toHaveBeenCalledWith("先講到這裡");
  expect(h.errors).toEqual([]);
});

test("#688: joinSpeech adds a space only between spaced-script words", () => {
  expect(joinSpeech("", "你好")).toBe("你好");
  expect(joinSpeech("你好", "")).toBe("你好");
  expect(joinSpeech("你好", "世界")).toBe("你好世界");
  expect(joinSpeech("hello", "world")).toBe("hello world");
  expect(joinSpeech("hola,", "qué tal")).toBe("hola, qué tal");
  expect(joinSpeech("你好，", "世界")).toBe("你好，世界");
  expect(joinSpeech("está", "bien")).toBe("está bien");
  expect(joinSpeech("hello ", " world")).toBe("hello world");
});

test("the fallback path collects recorder chunks and uploads them through stt exactly once", async () => {
  const h = mountController();
  await h.controller.start();
  const recorder = recorderOf(h);
  expect(recorder.state).toBe("recording");
  recorder.ondataavailable?.({ data: new Blob(["A"], { type: "audio/webm" }) });
  await h.controller.stop();
  expect(h.env.stt).toHaveBeenCalledTimes(1);
  const received: unknown = must(vi.mocked(h.env.stt).mock.calls[0], "stt call")[0];
  if (!(received instanceof Blob)) throw new Error("stt did not receive a Blob");
  expect(received.type).toBe("audio/webm");
  expect(h.onFinal).toHaveBeenCalledWith("Final transcript");
  expect(h.states).toEqual(["listening", "processing", "idle"]);
});

test("a recorder whose onstop never fires still resolves through the timeout insurance", async () => {
  vi.useFakeTimers();
  try {
    const h = mountController({ createRecorder: vi.fn(() => new FakeRecorder()) });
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

test("dispose stops the session, releases the mic, and zeroes the amplitude", async () => {
  const trackStop = vi.fn();
  const { recognition, recognitionCtor } = makeRecognitionCtor();
  const h = mountController({
    getUserMedia: vi.fn(async () => makeStream(trackStop)),
    recognitionCtor,
  });
  await h.controller.start();
  h.controller.dispose();
  expect(recognition.stopped).toBe(true);
  expect(trackStop).toHaveBeenCalled();
  expect(h.env.cancelRaf).toHaveBeenCalled();
  expect(h.onAmplitude).toHaveBeenLastCalledWith(0);
});

test("a normal fallback stop leaves no pending timer behind", async () => {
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
    // bridge the injected env to the real arbiter and record the hand-off order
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
