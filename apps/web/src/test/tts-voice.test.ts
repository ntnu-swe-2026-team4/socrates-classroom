import { TtsInputSchema } from "@socrates/contract";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { contractFetch } from "./helpers";

const VOICE_STYLE_KEY = "socrates_voice_style";

interface CapturedRequest {
  path: string;
  body: { text: string; lang: string; voiceStyle: string };
}

const captured: CapturedRequest[] = [];

interface FakeSourceNode {
  buffer: null;
  connect(): void;
  disconnect(): void;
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
  createBufferSource(): FakeSourceNode {
    const node: FakeSourceNode = {
      buffer: null,
      connect() {},
      disconnect() {},
      start() {
        setTimeout(() => node.onended?.(), 0);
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
      disconnect() {},
      getByteTimeDomainData(data: Uint8Array) {
        data.fill(128);
      },
    };
  }
  createGain() {
    return { gain: { value: 1 }, connect() {}, disconnect() {} };
  }
}

async function loadModules() {
  vi.resetModules();
  const speech = await import("@/lib/speech");
  const companion = await import("@/lib/companion");
  const api = await import("@/api");
  return { ...speech, ...companion, ...api };
}

beforeEach(() => {
  localStorage.clear();
  captured.length = 0;
  vi.stubGlobal("AudioContext", AudioContextDouble);
  vi.stubGlobal(
    "requestAnimationFrame",
    vi.fn(() => 1),
  );
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = input instanceof Request ? input.url : String(input);
        const path = new URL(url, "http://localhost").pathname;
        if (path === "/api/tts") {
          const bodyText = input instanceof Request ? await input.clone().text() : String(init?.body);
          captured.push({ path, body: TtsInputSchema.parse(JSON.parse(bodyText)) });
          return new Response(new ArrayBuffer(64), {
            status: 200,
            headers: { "Content-Type": "application/octet-stream" },
          });
        }
        throw new Error(`Unexpected request: ${path}`);
      }),
    ),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

test("the selected voice style flows into the TTS request", async () => {
  const { speak, companion } = await loadModules();
  companion.setVoiceStyle("natural");
  await expect(speak("dialogue", "正義是什麼？")).resolves.toBe("ended");
  expect(captured).toHaveLength(1);
  expect(captured[0]?.body).toEqual({ text: "正義是什麼？", lang: "zh", voiceStyle: "natural" });
});

test("the default companion state speaks with the elder voice", async () => {
  const { speak } = await loadModules();
  await expect(speak("dialogue", "hello")).resolves.toBe("ended");
  expect(captured[0]?.body).toEqual({ text: "hello", lang: "zh", voiceStyle: "elder" });
});

test("switching the voice style changes the next TTS request", async () => {
  const { speak, companion } = await loadModules();
  companion.setVoiceStyle("natural");
  await speak("dialogue", "first");
  companion.setVoiceStyle("elder");
  await speak("dialogue", "second");
  expect(captured.map((request) => request.body.voiceStyle)).toEqual(["natural", "elder"]);
});

test("a persisted voice style survives a module reload", async () => {
  localStorage.setItem(VOICE_STYLE_KEY, "natural");
  const { speak, getCompanion } = await loadModules();
  expect(getCompanion().voiceStyle).toBe("natural");
  await speak("dialogue", "reload");
  expect(captured[0]?.body).toEqual({ text: "reload", lang: "zh", voiceStyle: "natural" });
});

test("an invalid persisted voice style falls back to the elder voice", async () => {
  localStorage.setItem(VOICE_STYLE_KEY, "robot");
  const { speak, getCompanion } = await loadModules();
  expect(getCompanion().voiceStyle).toBe("elder");
  await speak("dialogue", "fallback");
  expect(captured[0]?.body).toEqual({ text: "fallback", lang: "zh", voiceStyle: "elder" });
});

test("api.tts applies the schema default when no voice style is given", async () => {
  const { tts } = await loadModules();
  await tts("plain");
  expect(captured[0]?.body).toEqual({ text: "plain", lang: "zh", voiceStyle: "elder" });
});

test("api.tts honors an explicit voice style", async () => {
  const { tts } = await loadModules();
  await tts("override", undefined, "natural");
  expect(captured[0]?.body).toEqual({ text: "override", lang: "zh", voiceStyle: "natural" });
});

test("api.tts returns the audio bytes for the caller to play", async () => {
  const { tts } = await loadModules();
  const bytes = await tts("plain");
  expect(bytes).toBeInstanceOf(ArrayBuffer);
  expect(bytes.byteLength).toBe(64);
});
