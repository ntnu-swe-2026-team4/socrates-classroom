import { describe, expect, it } from "vitest";
import { LANGUAGES } from "@socrates/contract";
import { bindingTtsInput, mockWavBytes } from "../src/orpc/voice";

function pcmSamples(wav: Uint8Array): Int16Array {
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  const channels = view.getUint16(22, true);
  const total = view.getUint32(40, true) / 2 / channels;
  const samples = new Int16Array(total);
  let offset = 44;
  for (let i = 0; i < total; i += 1) {
    samples[i] = view.getInt16(offset, true);
    offset += 2 * channels;
  }
  return samples;
}

function zeroCrossingsPerSecond(wav: Uint8Array, sampleRate: number): number {
  const samples = pcmSamples(wav);
  let crossings = 0;
  for (let i = 1; i < samples.length; i += 1) {
    if ((samples[i - 1] ?? 0) < 0 && (samples[i] ?? 0) >= 0) crossings += 1;
  }
  return (crossings * sampleRate) / samples.length;
}

describe("bindingTtsInput", () => {
  it("maps the selected voice style onto the partner TTS voice ids", () => {
    expect(bindingTtsInput("xai/grok-tts", "你好", "zh", "elder")).toEqual({
      text: "你好",
      language: "zh",
      voice_id: "rex",
    });
    expect(bindingTtsInput("xai/grok-tts", "hi", "en", "natural")).toEqual({
      text: "hi",
      language: "en",
      voice_id: "eve",
    });
  });

  it("keeps the binding-model input voice-free regardless of the selected style", () => {
    expect(bindingTtsInput("@cf/myshell-ai/melotts", "你好", "zh", "elder")).toEqual({ prompt: "你好", lang: "zh" });
    expect(bindingTtsInput("@cf/myshell-ai/melotts", "hi", "en", "natural")).toEqual({ prompt: "hi", lang: "en" });
  });
});

describe("synthWav", () => {
  it("emits a valid 16-bit mono WAV with the documented header", () => {
    const wav = mockWavBytes("正義是什麼", "zh", "natural");
    expect(wav[0]).toBe(0x52);
    expect(wav[1]).toBe(0x49);
    expect(wav.subarray(8, 12)).toEqual(new TextEncoder().encode("WAVE"));
    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
    expect(view.getUint16(20, true)).toBe(1);
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint32(24, true)).toBe(22050);
    expect(wav.length).toBe(44 + view.getUint32(40, true));
  });

  it("renders the elder voice deeper than the natural voice in every language", () => {
    for (const { lang } of LANGUAGES) {
      const elder = zeroCrossingsPerSecond(mockWavBytes("正義是什麼？請說說你的看法。", lang, "elder"), 22050);
      const natural = zeroCrossingsPerSecond(mockWavBytes("正義是什麼？請說說你的看法。", lang, "natural"), 22050);
      expect(elder).toBeGreaterThan(100);
      expect(natural).toBeGreaterThan(180);
      expect(elder).toBeLessThan(natural * 0.85);
    }
  });

  it("keeps each style deterministic and the styles distinct", () => {
    expect(mockWavBytes("hello", "en", "natural")).toEqual(mockWavBytes("hello", "en", "natural"));
    expect(mockWavBytes("hello", "en", "elder")).not.toEqual(mockWavBytes("hello", "en", "natural"));
  });
});
