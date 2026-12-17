import { beforeEach, describe, expect, it, vi } from "vitest";

const tts = vi.hoisted(() =>
  vi.fn<(text: string, signal?: AbortSignal, voiceStyle?: string) => Promise<ArrayBuffer>>(),
);
const play = vi.hoisted(() => vi.fn<(bytes: ArrayBuffer, options: { signal?: AbortSignal }) => Promise<void>>());
vi.mock("@/api/voice", () => ({
  tts: (text: string, signal?: AbortSignal, voiceStyle?: string) => tts(text, signal, voiceStyle),
  stt: vi.fn(async () => ({ text: "" })),
}));
vi.mock("@/lib/audioPlayer", () => ({
  playAudioBytes: (bytes: ArrayBuffer, options: { signal?: AbortSignal }) => play(bytes, options),
}));

import { TTS_MAX_CHARS } from "@socrates/contract";
import { companion, getCompanion } from "@/lib/companion";
import { speak, speakStream, speakableText, stopSpeech } from "@/lib/speech";

function pendingTts() {
  tts.mockImplementation(
    (_text: string, signal?: AbortSignal) =>
      new Promise<ArrayBuffer>((resolve) => signal?.addEventListener("abort", () => resolve(new ArrayBuffer(8)))),
  );
  play.mockImplementation((_bytes: ArrayBuffer, options: { signal?: AbortSignal }) => {
    const signal = options?.signal;
    return new Promise<void>((resolve) => {
      if (signal?.aborted) return resolve();
      signal?.addEventListener("abort", () => resolve(), { once: true });
    });
  });
}

beforeEach(() => {
  tts.mockReset();
  play.mockReset();
  stopSpeech();
  companion.setMuted(false);
});

describe("speech channel (one mouth, latest user intent wins)", () => {
  it("plays through tts and reports the speaking source while it lasts", async () => {
    pendingTts();
    const done = speak("dialogue", "你好");
    expect(getCompanion().speakingSource).toBe("dialogue");
    stopSpeech();
    expect(await done).toBe("interrupted");
    expect(getCompanion().speakingSource).toBeNull();
    expect(tts).toHaveBeenCalledWith("你好", expect.any(AbortSignal), "elder");
  });

  it("a user-initiated read-aloud interrupts the dialogue; the dialogue's next auto reply is skipped", async () => {
    pendingTts();
    const dialogue = speak("dialogue", "對話回覆");
    const assistant = speak("assistant", "朗讀內容", { userInitiated: true });
    expect(await dialogue).toBe("interrupted");
    expect(getCompanion().speakingSource).toBe("assistant");
    expect(await speak("dialogue", "背景回覆")).toBe("skipped");
    expect(getCompanion().speakingSource).toBe("assistant");
    stopSpeech();
    expect(await assistant).toBe("interrupted");
    expect(getCompanion().speakingSource).toBeNull();
  });

  it("a newer dialogue send outranks an older assistant read-aloud", async () => {
    pendingTts();
    const assistant = speak("assistant", "舊的朗讀", { userInitiated: true });
    const dialogue = speak("dialogue", "新的回答", { userInitiated: true });
    expect(await assistant).toBe("interrupted");
    expect(getCompanion().speakingSource).toBe("dialogue");
    stopSpeech();
    expect(await dialogue).toBe("interrupted");
  });

  it("stays silent when muted and rethrows real playback failures", async () => {
    companion.setMuted(true);
    expect(await speak("dialogue", "不該出聲")).toBe("muted");
    expect(tts).not.toHaveBeenCalled();
    companion.setMuted(false);
    tts.mockRejectedValue(new Error("decode failed"));
    await expect(speak("dialogue", "壞掉")).rejects.toThrow("decode failed");
    expect(getCompanion().speakingSource).toBeNull();
  });

  it("turns markdown into speakable text", () => {
    expect(speakableText("**光速**約每秒 [30 萬公里](https://x.y)\n- 真空中\n`code`")).toBe(
      "光速約每秒 30 萬公里 真空中 code",
    );
  });
});

describe("speech stream channel", () => {
  it("synthesizes and plays each pushed sentence through the same channel", async () => {
    tts.mockResolvedValue(new ArrayBuffer(8));
    const release: Array<() => void> = [];
    play.mockImplementation((_bytes: ArrayBuffer, options: { signal?: AbortSignal }) => {
      const signal = options?.signal;
      return new Promise<void>((resolve) => {
        if (signal?.aborted) return resolve();
        release.push(resolve);
      });
    });
    const stream = speakStream("dialogue");
    stream.push("第一句。");
    await vi.waitFor(() => expect(play).toHaveBeenCalledTimes(1));
    expect(tts).toHaveBeenCalledWith("第一句。", expect.any(AbortSignal), "elder");
    expect(getCompanion().speakingSource).toBe("dialogue");

    stream.push("第二句。");
    await vi.waitFor(() => expect(tts).toHaveBeenCalledTimes(2));
    expect(play).toHaveBeenCalledTimes(1);

    const outcome = stream.finish();
    await vi.waitFor(() => {
      while (release.length) release.shift()?.();
      expect(getCompanion().speakingSource).toBeNull();
    });
    expect(await outcome).toBe("ended");
    expect(play).toHaveBeenCalledTimes(2);
  });

  it("never reaches the transport while muted", async () => {
    companion.setMuted(true);
    const stream = speakStream("dialogue");
    stream.push("不該出聲。");
    expect(await stream.finish()).toBe("muted");
    expect(tts).not.toHaveBeenCalled();
    expect(play).not.toHaveBeenCalled();
  });

  it("pushes after finish are ignored and the stream reports cancelled sentences", async () => {
    tts.mockResolvedValue(new ArrayBuffer(8));
    play.mockResolvedValue(undefined);
    const stream = speakStream("dialogue");
    stream.push("先說的句子。");
    await vi.waitFor(() => expect(tts).toHaveBeenCalledTimes(1));
    stopSpeech();
    stream.push("來不及的句子。");
    expect(await stream.finish()).toBe("interrupted");
    expect(tts).toHaveBeenCalledTimes(1);
    expect(getCompanion().speakingSource).toBeNull();
  });
});

describe("bounded read-aloud (unified char budget)", () => {
  it("caps read-aloud at the unified budget and cuts at a sentence end", async () => {
    tts.mockResolvedValue(new ArrayBuffer(8));
    play.mockResolvedValue(undefined);
    await speak("dialogue", "答。".repeat(2100));
    const sent = tts.mock.calls[0]?.[0] ?? "";
    expect(sent.length).toBeLessThanOrEqual(TTS_MAX_CHARS);
    expect(sent.length).toBeGreaterThan(2000);
    expect(sent.endsWith("。")).toBe(true);
  });
});
