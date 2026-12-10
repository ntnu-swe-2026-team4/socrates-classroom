import { TtsInputSchema, type SttResult } from "@socrates/contract";
import { fail } from "@socrates/lib";
import { enforceIpLimitByHeader } from "@socrates/lib/http";
import { BindingModelSchema } from "@socrates/gateway/gateway/gateway-schema";
import { sharedEndpoint } from "@socrates/gateway/endpoint";
import type { RestContext } from "@socrates/contract/orpc";
import type { DialoguePorts } from "./ports";
import { requireDialogueCaller } from "./ports";

const MAX_AUDIO_BYTES = 15 * 1024 * 1024;
const SAMPLE_RATE = 22050;

function mockTranscript(): string {
  return "正義是什麼？請說說你的看法。";
}

function wavBytes(samples: Float32Array): Uint8Array {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeText = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
  };
  writeText(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeText(8, "WAVE");
  writeText(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint16(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeText(36, "data");
  view.setUint32(40, samples.length * 2, true);
  let offset = 44;
  for (const sample of samples) {
    const clamped = Math.max(-1, Math.min(1, sample));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }
  return new Uint8Array(buffer);
}

function cleanSpeechText(text: string): string {
  const cleaned = text
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*`>#_~|]+/g, " ")
    .replace(/^\s*(?:-|\d+[.)])\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
  return /[\p{L}\p{N}]/u.test(cleaned) ? cleaned : "";
}

function bindingTtsInput(model: string, text: string, lang: "zh" | "en" | "es"): Record<string, unknown> {
  if (model.startsWith("@cf/")) return { prompt: text, lang };
  return { text, language: lang, voice_id: "rex" };
}

function setAudioHeaders(context: RestContext, contentType: string): void {
  context.resHeaders?.set("Content-Type", contentType);
  context.resHeaders?.set("Cache-Control", "no-store");
}

function ttsBytesOf(result: unknown): Uint8Array | null {
  if (result instanceof ReadableStream) {
    return null;
  }
  if (result instanceof ArrayBuffer) return new Uint8Array(result);
  if (result instanceof Uint8Array) return result;
  if (typeof result === "string" && /^[A-Za-z0-9+/=]+$/.test(result.slice(0, 8))) {
    return Uint8Array.from(atob(result), (ch) => ch.charCodeAt(0));
  }
  if (typeof result === "object" && result !== null) {
    const field: unknown = Reflect.get(result, "audio");
    if (typeof field === "string") return Uint8Array.from(atob(field), (ch) => ch.charCodeAt(0));
    if (field instanceof ArrayBuffer) return new Uint8Array(field);
    if (field instanceof Uint8Array) return field;
  }
  return null;
}

function synthSamples(text: string, lang: string): Float32Array {
  const baseFreq = lang === "en" ? 196 : 220;
  const durationSec = Math.min(20, Math.max(0.9, 0.5 + text.length * 0.045));
  const total = Math.floor(durationSec * SAMPLE_RATE);
  const samples = new Float32Array(total);
  let phase = 0;
  let vibPhase = 0;
  for (let i = 0; i < total; i += 1) {
    const t = i / SAMPLE_RATE;
    vibPhase += (2 * Math.PI * 5.2) / SAMPLE_RATE;
    const vibrato = Math.sin(vibPhase) * 4;
    const syllableGate = 0.55 + 0.45 * Math.sin((2 * Math.PI * 3.1 * t) % (2 * Math.PI));
    const freq = baseFreq + vibrato;
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const envelope = Math.min(1, t / 0.08, (durationSec - t) / 0.25);
    samples[i] = (Math.sin(phase) * 0.62 + Math.sin(phase * 2) * 0.18) * envelope * syllableGate * 0.5;
  }
  return samples;
}

/** Minimal structural surface of the voice implementer this module needs. */
interface VoiceImplementer {
  voice: {
    stt: { handler(h: (options: { input: { audio: File } }) => unknown): unknown };
    tts: { handler(h: (options: { input: unknown }) => unknown): unknown };
  };
}

export function registerDialogueVoice<I extends VoiceImplementer>(
  implementer: I,
  ports: DialoguePorts,
  context: RestContext,
) {
  const stt = implementer.voice.stt.handler(async ({ input }): Promise<SttResult> => {
    await requireDialogueCaller(context, ports);
    await enforceIpLimitByHeader(ports.rateLimiter, ports.connectingIp, "stt", 20);
    const audio = input.audio;
    if (audio.size === 0 || audio.size > MAX_AUDIO_BYTES) fail(422, "validation");
    if (ports.llm.LLM_PROVIDER === "mock") return { text: mockTranscript() };
    if (!ports.llm.AI) fail(502, "llm_unavailable");
    const bytes = new Uint8Array(await audio.arrayBuffer());
    let binary = "";
    for (let offset = 0; offset < bytes.length; offset += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
    }
    const bindingInput = { audio: btoa(binary), language: context.lang };
    try {
      const oneShot = sharedEndpoint(ports.llm).oneShot;
      if (!oneShot) fail(502, "llm_unavailable");
      const result: unknown = await oneShot.run(oneShot.models.voice.stt, bindingInput);
      if (typeof result === "object" && result !== null) {
        const text = Reflect.get(result, "text");
        if (typeof text === "string" && text) return { text };
      }
      fail(502, "llm_unavailable");
    } catch (error) {
      console.error("[stt] binding failed", error instanceof Error ? error.name : typeof error);
      fail(502, "llm_unavailable");
    }
  });

  const tts = implementer.voice.tts.handler(async ({ input }) => {
    await requireDialogueCaller(context, ports);
    await enforceIpLimitByHeader(ports.rateLimiter, ports.connectingIp, "tts", 30);
    const parsed = TtsInputSchema.parse(input);
    const speech = cleanSpeechText(parsed.text);
    if (!speech) fail(502, "llm_unavailable");
    const ttsLang = parsed.lang;
    if (ports.llm.TTS_MODEL && !BindingModelSchema.safeParse(ports.llm.TTS_MODEL).success) {
      fail(500, "internal_error");
    }
    const oneShot = ports.llm.AI ? sharedEndpoint(ports.llm).oneShot : null;
    if (oneShot) {
      const ttsModel = ports.llm.TTS_MODEL ?? oneShot.models.voice.tts;
      if (ttsModel) {
        try {
          const result: unknown = await oneShot.run(ttsModel, bindingTtsInput(ttsModel, speech, ttsLang));
          if (typeof result === "object" && result !== null) {
            const inner: unknown = Reflect.get(result, "result");
            if (typeof inner === "object" && inner !== null) {
              const url: unknown = Reflect.get(inner, "audio");
              if (typeof url === "string" && url.startsWith("https://")) {
                const upstream = await fetch(url);
                if (!upstream.ok || !upstream.body) fail(502, "llm_unavailable");
                setAudioHeaders(context, upstream.headers.get("Content-Type") ?? "audio/mpeg");
                return upstream.body;
              }
            }
          }
          const bytes = ttsBytesOf(result);
          if (bytes && bytes.length > 0) {
            const isWav = bytes[0] === 0x52 && bytes[1] === 0x49;
            const isMp3 = bytes[0] === 0x49 || bytes[0] === 0xff;
            const contentType = isWav ? "audio/wav" : isMp3 ? "audio/mpeg" : "application/octet-stream";
            setAudioHeaders(context, contentType);
            return new ReadableStream<Uint8Array>({
              start(controller) {
                controller.enqueue(bytes);
                controller.close();
              },
            });
          }
          console.error("[tts] unexpected binding result", typeof result);
        } catch (error) {
          console.error("[tts] binding failed", error instanceof Error ? error.name : typeof error);
        }
        fail(502, "llm_unavailable");
      }
    }
    if (ports.llm.LLM_PROVIDER !== "mock") fail(502, "llm_unavailable");
    const wav = wavBytes(synthSamples(speech, ttsLang));
    setAudioHeaders(context, "audio/wav");
    return new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(wav);
        controller.close();
      },
    });
  });

  return {
    stt: stt as ReturnType<I["voice"]["stt"]["handler"]>,
    tts: tts as ReturnType<I["voice"]["tts"]["handler"]>,
  };
}
