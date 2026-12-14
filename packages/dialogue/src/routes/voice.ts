import { Hono } from "hono";
import type { Lang } from "@socrates/contract";
import { TtsInputSchema } from "@socrates/contract";
import { enforceIpLimit, fail, langOf, rateLimit, validateJson } from "@socrates/lib";
import type { AppEnv } from "../env";
import { sharedEndpoint } from "@socrates/gateway/endpoint";
import { BindingModelSchema } from "@socrates/gateway/gateway/gateway-schema";
import { guardDialogueCaller, requireDialogueCaller } from "./guest-guard";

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
  view.setUint32(24, SAMPLE_RATE, true);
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

function synthWav(text: string, lang: string): Uint8Array {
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
  return wavBytes(samples);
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

function bindingTtsInput(model: string, text: string, lang: Lang): Record<string, unknown> {
  if (model.startsWith("@cf/")) return { prompt: text, lang };
  return { text, language: lang, voice_id: "rex" };
}

export function voiceRoutes() {
  return new Hono<AppEnv>()
    .post("/stt", async (c) => {
      await requireDialogueCaller(c);
      await enforceIpLimit(c, "stt", 20);
      const form = await c.req.formData().catch(() => null);
      const audio = form?.get("audio");
      if (!(audio instanceof File) || audio.size === 0) fail(422, "validation");
      if (audio.size > MAX_AUDIO_BYTES) fail(422, "validation");
      if (c.env.LLM_PROVIDER === "mock") {
        return c.json({ text: mockTranscript() });
      }
      if (!c.env.AI) fail(502, "llm_unavailable");
      const bytes = new Uint8Array(await audio.arrayBuffer());
      let binary = "";
      for (let offset = 0; offset < bytes.length; offset += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
      }
      const input = { audio: btoa(binary), language: langOf(c) };
      try {
        const oneShot = sharedEndpoint(c.env).oneShot;
        if (!oneShot) fail(502, "llm_unavailable");
        const result: unknown = await oneShot.run(oneShot.models.voice.stt, input);
        if (typeof result === "object" && result !== null) {
          const text = Reflect.get(result, "text");
          if (typeof text === "string" && text) return c.json({ text });
        }
        fail(502, "llm_unavailable");
      } catch (error) {
        console.error("[stt] binding failed", error instanceof Error ? error.name : typeof error);
        fail(502, "llm_unavailable");
      }
    })
    .post("/tts", guardDialogueCaller(), rateLimit("tts", 30), validateJson(TtsInputSchema), async (c) => {
      const parsed = c.req.valid("json");
      const speech = cleanSpeechText(parsed.text);
      if (!speech) fail(502, "llm_unavailable");
      const input = { text: speech, lang: parsed.lang };
      if (c.env.TTS_MODEL && !BindingModelSchema.safeParse(c.env.TTS_MODEL).success) {
        fail(500, "internal_error");
      }
      const oneShot = c.env.AI ? sharedEndpoint(c.env).oneShot : null;
      if (oneShot) {
        const ttsModel = c.env.TTS_MODEL ?? oneShot.models.voice.tts;
        if (ttsModel) {
          try {
            const result: unknown = await oneShot.run(ttsModel, bindingTtsInput(ttsModel, input.text, input.lang));
            if (typeof result === "object" && result !== null) {
              const inner: unknown = Reflect.get(result, "result");
              if (typeof inner === "object" && inner !== null) {
                const url: unknown = Reflect.get(inner, "audio");
                if (typeof url === "string" && url.startsWith("https://")) {
                  const upstream = await fetch(url);
                  if (!upstream.ok || !upstream.body) fail(502, "llm_unavailable");
                  return new Response(upstream.body, {
                    headers: {
                      "Content-Type": upstream.headers.get("Content-Type") ?? "audio/mpeg",
                      "Cache-Control": "no-store",
                    },
                  });
                }
              }
            }
            let bytes: Uint8Array | null = null;
            if (result instanceof ReadableStream) {
              bytes = new Uint8Array(await new Response(result).arrayBuffer());
            } else if (result instanceof ArrayBuffer) {
              bytes = new Uint8Array(result);
            } else if (result instanceof Uint8Array) {
              bytes = result;
            } else if (typeof result === "string" && /^[A-Za-z0-9+/=]+$/.test(result.slice(0, 8))) {
              bytes = Uint8Array.from(atob(result), (ch) => ch.charCodeAt(0));
            } else if (typeof result === "object" && result !== null) {
              const field: unknown = Reflect.get(result, "audio");
              if (typeof field === "string") bytes = Uint8Array.from(atob(field), (ch) => ch.charCodeAt(0));
              else if (field instanceof ArrayBuffer) bytes = new Uint8Array(field);
              else if (field instanceof Uint8Array) bytes = field;
            }
            if (bytes && bytes.length > 0) {
              const isWav = bytes[0] === 0x52 && bytes[1] === 0x49;
              const isMp3 = bytes[0] === 0x49 || bytes[0] === 0xff;
              const contentType = isWav ? "audio/wav" : isMp3 ? "audio/mpeg" : "application/octet-stream";
              return new Response(bytes, {
                headers: { "Content-Type": contentType, "Cache-Control": "no-store" },
              });
            }
            console.error("[tts] unexpected binding result", typeof result);
          } catch (error) {
            console.error("[tts] binding failed", error instanceof Error ? error.name : typeof error);
          }
          fail(502, "llm_unavailable");
        }
      }
      if (c.env.LLM_PROVIDER !== "mock") fail(502, "llm_unavailable");
      const wav = synthWav(input.text, input.lang);
      return new Response(wav, {
        headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store" },
      });
    });
}
