import { describe, expect, it } from "vitest";
import { LANGUAGES } from "@socrates/contract";
import { STT_MAX_AUDIO_BYTES, sttAudioAccepted, sttBindingInput, transcriptOf } from "../src/orpc/voice";

const SIMPLIFIED_ONLY_CHARS =
  "湾体录学习电见语网师议论记识请输单钟润砚饭饱驱验龄键镜锚铁银钱组红线绵练终经绝维缩织纵纷纯纳级";

function assertTraditional(text: string): void {
  for (const char of SIMPLIFIED_ONLY_CHARS) {
    expect(text.includes(char), `simplified-only character ${char} leaked into ${text}`).toBe(false);
  }
}

function sortedKeys(input: Record<string, unknown>): string[] {
  return Object.keys(input).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

describe("sttBindingInput (#757)", () => {
  it("always preprocesses audio with voice activity detection and a silence guard", () => {
    for (const { lang } of LANGUAGES) {
      const input = sttBindingInput("YXVkaW8=", lang);
      expect(input.vad_filter).toBe(true);
      expect(input.hallucination_silence_threshold).toBeGreaterThan(0);
      expect(typeof input.hallucination_silence_threshold).toBe("number");
      expect(input.language).toBe(lang);
      expect(input.audio).toBe("YXVkaW8=");
    }
  });

  it("steers zh transcripts toward Traditional Chinese with an initial_prompt", () => {
    const input = sttBindingInput("YXVkaW8=", "zh");
    const prompt = input.initial_prompt;
    expect(typeof prompt).toBe("string");
    expect(prompt as string).toContain("繁體中文");
    assertTraditional(prompt as string);
  });

  it("leaves initial_prompt unset for non-zh languages", () => {
    for (const { lang } of LANGUAGES) {
      if (lang === "zh") continue;
      expect(sttBindingInput("YXVkaW8=", lang).initial_prompt).toBeUndefined();
    }
  });

  it("passes only known whisper parameters so the binding schema stays satisfied", () => {
    expect(sortedKeys(sttBindingInput("YXVkaW8=", "zh"))).toEqual([
      "audio",
      "hallucination_silence_threshold",
      "initial_prompt",
      "language",
      "vad_filter",
    ]);
    expect(sortedKeys(sttBindingInput("YXVkaW8=", "en"))).toEqual([
      "audio",
      "hallucination_silence_threshold",
      "language",
      "vad_filter",
    ]);
  });
});

describe("transcriptOf (#757)", () => {
  it("returns the transcript text, including the empty string for silence-only audio", () => {
    expect(transcriptOf({ text: "正義是什麼？" })).toBe("正義是什麼？");
    expect(transcriptOf({ text: "", segments: [] })).toBe("");
  });

  it("reports unusable binding results as null instead of inventing a transcript", () => {
    expect(transcriptOf(null)).toBeNull();
    expect(transcriptOf(undefined)).toBeNull();
    expect(transcriptOf("plain string")).toBeNull();
    expect(transcriptOf(42)).toBeNull();
    expect(transcriptOf({})).toBeNull();
    expect(transcriptOf({ text: 42 })).toBeNull();
    expect(transcriptOf({ text: null })).toBeNull();
    expect(transcriptOf({ result: { text: "nested" } })).toBeNull();
  });
});

describe("sttAudioAccepted (#757 15 MiB upload cap)", () => {
  it("pins the cap at 15 MiB", () => {
    expect(STT_MAX_AUDIO_BYTES).toBe(15 * 1024 * 1024);
  });

  it("rejects an empty upload", () => {
    expect(sttAudioAccepted(0)).toBe(false);
  });

  it("accepts an upload of exactly 15 MiB", () => {
    expect(sttAudioAccepted(STT_MAX_AUDIO_BYTES)).toBe(true);
  });

  it("rejects a single byte past 15 MiB", () => {
    expect(sttAudioAccepted(STT_MAX_AUDIO_BYTES + 1)).toBe(false);
  });

  it("rejects a 40 MiB upload", () => {
    expect(sttAudioAccepted(40 * 1024 * 1024)).toBe(false);
  });
});
