import { describe, expect, it, vi } from "vitest";
import type { SpeechSource } from "@/lib/companion";
import { must } from "./helpers";
import { SpeechArbiter, type SpeechEnv, type SpeechStream } from "@/lib/speechArbiter";

function fakeEnv(options: { maxChars?: number; hangSynthesis?: boolean } = {}) {
  const synthesizeCalls: { text: string; signal: AbortSignal }[] = [];
  const playCalls: {
    signal: AbortSignal;
    onStart: () => void;
    onAmplitude: (value: number) => void;
  }[] = [];
  const amplitudes: number[] = [];
  let playing = 0;
  const sources: (SpeechSource | null)[] = [];
  let announced = 0;
  let mute = false;
  let listener: (() => void) | null = null;
  const playGates: Array<() => void> = [];

  const env: SpeechEnv = {
    synthesize: (text, signal) => {
      synthesizeCalls.push({ text, signal });
      if (options.hangSynthesis) return new Promise<ArrayBuffer>(() => {});
      return Promise.resolve(new ArrayBuffer(8));
    },
    play: (bytes, { signal, onAmplitude, onStart }) => {
      if (!(bytes instanceof ArrayBuffer)) throw new Error("play needs bytes");
      const record = { signal, onStart, onAmplitude };
      playCalls.push(record);
      onStart();
      onAmplitude(0.5);
      return new Promise<void>((resolve) => {
        if (signal.aborted) return resolve();
        signal.addEventListener("abort", () => resolve(), { once: true });
        playGates.push(resolve);
      });
    },
    muted: () => mute,
    setSpeakingSource: (source) => sources.push(source),
    setPlaying: () => {
      playing += 1;
    },
    setAmplitude: (value) => amplitudes.push(value),
    announce: () => {
      announced += 1;
    },
    onRemoteAnnounce: (next) => {
      listener = next;
      return () => {
        listener = null;
      };
    },
    maxChars: () => options.maxChars ?? 4000,
  };
  return {
    env,
    synthesizeCalls,
    playCalls,
    amplitudes,
    playing: () => playing,
    sources,
    announced: () => announced,
    setMuted: (value: boolean) => {
      mute = value;
    },
    remoteStart: () => listener?.(),
    hasListener: () => listener !== null,
    releasePlay: () => playGates.shift()?.(),
    settleAll: () => {
      while (playGates.length) playGates.shift()?.();
    },
    pendingPlays: () => playGates.length,
  };
}

async function drained(fake: ReturnType<typeof fakeEnv>, stream: SpeechStream): Promise<unknown> {
  const outcome = stream.finish();
  await vi.waitFor(
    async () => {
      fake.settleAll();
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(fake.pendingPlays()).toBe(0);
    },
    { timeout: 2000, interval: 10 },
  );
  return outcome;
}

describe("SpeechArbiter single speech (injected environment)", () => {
  it("keeps each instance's bookkeeping to itself", async () => {
    const first = fakeEnv();
    const second = fakeEnv();
    const a = new SpeechArbiter(first.env);
    const b = new SpeechArbiter(second.env);

    const playing = a.speak("dialogue", "第一邊在講話");
    void b.speak("assistant", "第二邊朗讀", { userInitiated: true });

    expect(must(first.synthesizeCalls[0], "first request").signal.aborted).toBe(false);
    expect(first.sources).toEqual(["dialogue"]);
    expect(second.sources).toEqual(["assistant"]);
    expect(first.announced()).toBe(1);
    expect(second.announced()).toBe(1);

    a.stop();
    expect(await playing).toBe("interrupted");
    expect(first.sources).toEqual(["dialogue", null]);
    expect(second.sources).toEqual(["assistant"]);
  });

  it("lets a newer user intent outrank the older automatic reply", async () => {
    const fake = fakeEnv();
    const arbiter = new SpeechArbiter(fake.env);

    const auto = arbiter.speak("dialogue", "自動回覆");
    const replay = arbiter.speak("assistant", "使用者按了朗讀", { userInitiated: true });
    expect(await auto).toBe("interrupted");
    expect(await arbiter.speak("dialogue", "下一句自動回覆")).toBe("skipped");
    expect(fake.sources).toEqual(["dialogue", null, "assistant"]);

    arbiter.stop();
    expect(await replay).toBe("interrupted");
  });

  it("clears the speaking state on stop even when the transport never settles", () => {
    const fake = fakeEnv({ hangSynthesis: true });
    const arbiter = new SpeechArbiter(fake.env);

    void arbiter.speak("dialogue", "播不出來的回覆");
    expect(fake.sources).toEqual(["dialogue"]);
    arbiter.stop();
    expect(fake.sources).toEqual(["dialogue", null]);
    expect(must(fake.synthesizeCalls[0], "request").signal.aborted).toBe(true);
  });

  it("reports playback and amplitude only for the reading that owns the channel", async () => {
    const fake = fakeEnv();
    const arbiter = new SpeechArbiter(fake.env);

    void arbiter.speak("dialogue", "第一句");
    await vi.waitFor(() => expect(fake.playCalls).toHaveLength(1));
    expect(fake.playing()).toBe(1);
    expect(fake.amplitudes).toEqual([0.5]);

    void arbiter.speak("dialogue", "第二句");
    await vi.waitFor(() => expect(fake.playCalls).toHaveLength(2));
    expect(fake.playing()).toBe(2);
    expect(fake.amplitudes).toEqual([0.5, 0.5]);

    must(fake.playCalls[0], "first play").onAmplitude(0.9);
    must(fake.playCalls[0], "first play").onStart();
    expect(fake.amplitudes).toEqual([0.5, 0.5]);
    expect(fake.playing()).toBe(2);

    must(fake.playCalls[1], "second play").onAmplitude(0.9);
    expect(fake.amplitudes).toEqual([0.5, 0.5, 0.9]);

    arbiter.stop();
  });

  it("stays silent while muted and never reaches the transport", async () => {
    const fake = fakeEnv();
    fake.setMuted(true);
    const arbiter = new SpeechArbiter(fake.env);

    expect(await arbiter.speak("dialogue", "不該出聲")).toBe("muted");
    expect(fake.synthesizeCalls).toHaveLength(0);
    expect(fake.sources).toEqual([]);
  });

  it("lets the preview ignore mute and reports the start of playback", async () => {
    const fake = fakeEnv();
    fake.setMuted(true);
    const arbiter = new SpeechArbiter(fake.env);
    let started = 0;

    const playing = arbiter.speak("preview", "試聽句", {
      userInitiated: true,
      ignoreMuted: true,
      onStart: () => {
        started += 1;
      },
    });
    expect(fake.requests).toHaveLength(1);
    expect(fake.sources).toEqual(["preview"]);
    expect(started).toBe(0);
    must(fake.requests[0], "preview request").start();
    expect(fake.playing()).toBe(1);
    expect(started).toBe(1);
    arbiter.stop();
    expect(await playing).toBe("interrupted");
    expect(fake.sources).toEqual(["preview", null]);
  });

  it("caps at the injected budget and cuts at a sentence end", async () => {
    const spaced = fakeEnv({ maxChars: 12 });
    const spacedArbiter = new SpeechArbiter(spaced.env);
    const spacedDone = spacedArbiter.speak("dialogue", "第一句話比較長。 第二句話也很長。");
    expect(must(spaced.synthesizeCalls[0], "spaced request").text).toBe("第一句話比較長。");
    await vi.waitFor(() => expect(spaced.pendingPlays()).toBe(1));
    spaced.releasePlay();
    expect(await spacedDone).toBe("ended");

    const tight = fakeEnv({ maxChars: 12 });
    const tightArbiter = new SpeechArbiter(tight.env);
    const tightDone = tightArbiter.speak("dialogue", "第一句話比較長。第二句話也很長。");
    const tightRequest = must(tight.synthesizeCalls[0], "tight request");
    expect(tightRequest.text).toBe("第一句話比較長。第二句話");
    expect(tightRequest.text.length).toBeLessThanOrEqual(12);
    await vi.waitFor(() => expect(tight.pendingPlays()).toBe(1));
    tight.releasePlay();
    expect(await tightDone).toBe("ended");
  });

  it("stops local playback when another tab starts, and dispose detaches the listener", async () => {
    const fake = fakeEnv();
    const arbiter = new SpeechArbiter(fake.env);
    expect(fake.hasListener()).toBe(true);

    const playing = arbiter.speak("dialogue", "本分頁正在講");
    fake.remoteStart();
    expect(await playing).toBe("interrupted");

    arbiter.dispose();
    expect(fake.hasListener()).toBe(false);
  });
});

describe("SpeechArbiter sentence stream", () => {
  it("synthesizes queued sentences in order and plays them one at a time", async () => {
    const fake = fakeEnv();
    const arbiter = new SpeechArbiter(fake.env);
    const stream = arbiter.stream("dialogue");
    stream.push("第一句。");
    stream.push("第二句。");
    await vi.waitFor(() => expect(fake.playCalls).toHaveLength(1));

    expect(fake.synthesizeCalls.map((call) => call.text)).toEqual(["第一句。", "第二句。"]);
    expect(fake.sources).toEqual(["dialogue"]);
    expect(fake.announced()).toBe(1);
    expect(fake.pendingPlays()).toBe(1);

    fake.releasePlay();
    await vi.waitFor(() => expect(fake.playCalls).toHaveLength(2));
    expect(fake.pendingPlays()).toBe(1);

    fake.settleAll();
    expect(await stream.finish()).toBe("ended");
    expect(fake.sources).toEqual(["dialogue", null]);
  });

  it("drains sentences pushed before finish and ignores pushes after it", async () => {
    const fake = fakeEnv();
    const arbiter = new SpeechArbiter(fake.env);
    const stream = arbiter.stream("dialogue");
    stream.push("開場白。");
    await vi.waitFor(() => expect(fake.playCalls).toHaveLength(1));

    stream.push("收尾句。");
    expect(await drained(fake, stream)).toBe("ended");
    expect(fake.synthesizeCalls.map((call) => call.text)).toEqual(["開場白。", "收尾句。"]);
    expect(fake.sources).toEqual(["dialogue", null]);

    stream.push("太遲了。");
    expect(fake.synthesizeCalls).toHaveLength(2);
  });

  it("starts synthesizing the next sentence while the current one is still playing", async () => {
    const fake = fakeEnv();
    const arbiter = new SpeechArbiter(fake.env);
    const stream = arbiter.stream("dialogue");
    stream.push("第一句。");
    await vi.waitFor(() => expect(fake.playCalls).toHaveLength(1));

    stream.push("第二句。");
    await vi.waitFor(() => expect(fake.synthesizeCalls).toHaveLength(2));
    expect(fake.playCalls).toHaveLength(1);
    expect(fake.pendingPlays()).toBe(1);

    expect(await drained(fake, stream)).toBe("ended");
    expect(fake.synthesizeCalls).toHaveLength(2);
    expect(fake.playCalls).toHaveLength(2);
    expect(fake.pendingPlays()).toBe(0);
  });

  it("cancels unplayed sentences on stop and resolves interrupted", async () => {
    const fake = fakeEnv();
    const arbiter = new SpeechArbiter(fake.env);
    const stream = arbiter.stream("dialogue");
    stream.push("正在播的句子。");
    stream.push("還沒播的下一句。");
    stream.push("排隊中的最後一句。");
    await vi.waitFor(() => expect(fake.playCalls).toHaveLength(1));
    expect(fake.synthesizeCalls).toHaveLength(2);

    arbiter.stop("dialogue");
    expect(await stream.finish()).toBe("interrupted");
    expect(must(fake.synthesizeCalls[0], "in-flight request").signal.aborted).toBe(true);
    expect(must(fake.synthesizeCalls[1], "prepared request").signal.aborted).toBe(true);
    expect(fake.sources).toEqual(["dialogue", null]);

    stream.push("太遲了。");
    expect(fake.synthesizeCalls).toHaveLength(2);
  });

  it("a newer speak takes the channel from a running stream", async () => {
    const fake = fakeEnv();
    const arbiter = new SpeechArbiter(fake.env);
    const stream = arbiter.stream("dialogue");
    stream.push("第一句。");
    stream.push("第二句。");
    await vi.waitFor(() => expect(fake.playCalls).toHaveLength(1));

    const next = arbiter.speak("dialogue", "整段重播", { userInitiated: true });
    expect(await stream.finish()).toBe("interrupted");
    expect(fake.sources).toEqual(["dialogue", null, "dialogue"]);

    fake.settleAll();
    expect(await next).toBe("ended");
    expect(fake.synthesizeCalls.at(-1)?.text).toBe("整段重播");

    stream.push("太遲了。");
    expect(fake.synthesizeCalls).toHaveLength(3);
  });

  it("a running stream is interrupted when another tab starts speaking", async () => {
    const fake = fakeEnv();
    const arbiter = new SpeechArbiter(fake.env);
    const stream = arbiter.stream("dialogue");
    stream.push("第一句。");
    await vi.waitFor(() => expect(fake.playCalls).toHaveLength(1));

    fake.remoteStart();
    expect(await stream.finish()).toBe("interrupted");
    expect(must(fake.synthesizeCalls[0], "request").signal.aborted).toBe(true);
    expect(fake.sources).toEqual(["dialogue", null]);
  });

  it("a dead stream is returned while muted; unmuting opens a live channel again", async () => {
    const fake = fakeEnv();
    const arbiter = new SpeechArbiter(fake.env);
    fake.setMuted(true);

    const mutedStream = arbiter.stream("dialogue");
    mutedStream.push("不該出聲。");
    expect(fake.synthesizeCalls).toHaveLength(0);
    expect(fake.sources).toEqual([]);
    expect(await mutedStream.finish()).toBe("muted");

    fake.setMuted(false);
    const stream = arbiter.stream("dialogue");
    stream.push("出聲的句子。");
    expect(await drained(fake, stream)).toBe("ended");
    expect(fake.synthesizeCalls).toHaveLength(1);
    expect(fake.announced()).toBe(1);
  });

  it("muted mid-stream drops the prepared audio and skips the remaining sentences", async () => {
    const fake = fakeEnv();
    const arbiter = new SpeechArbiter(fake.env);
    const stream = arbiter.stream("dialogue");
    stream.push("播得到的句子。");
    await vi.waitFor(() => expect(fake.playCalls).toHaveLength(1));

    stream.push("播不到的句子。");
    await vi.waitFor(() => expect(fake.synthesizeCalls).toHaveLength(2));

    fake.setMuted(true);
    const outcome = stream.finish();
    fake.releasePlay();
    expect(await outcome).toBe("ended");
    expect(fake.synthesizeCalls).toHaveLength(2);
    expect(fake.sources).toEqual(["dialogue", null]);
  });

  it("a stream that never receives a speakable sentence resolves muted", async () => {
    const fake = fakeEnv();
    const arbiter = new SpeechArbiter(fake.env);
    const stream = arbiter.stream("dialogue");
    stream.push("---");
    stream.push("…");
    expect(await stream.finish()).toBe("muted");
    expect(fake.synthesizeCalls).toHaveLength(0);
  });

  it("caps each pushed sentence at the injected budget", async () => {
    const fake = fakeEnv({ maxChars: 12 });
    const arbiter = new SpeechArbiter(fake.env);
    const stream = arbiter.stream("dialogue");
    stream.push("第一句話比較長。 這一句超過預算限制。");
    expect(await drained(fake, stream)).toBe("ended");
    expect(fake.synthesizeCalls).toHaveLength(1);
    expect(must(fake.synthesizeCalls[0], "capped request").text.length).toBeLessThanOrEqual(12);
    expect(must(fake.synthesizeCalls[0], "capped request").text.endsWith("。")).toBe(true);
  });

  it("rejects finish when synthesis fails and stops requesting further sentences", async () => {
    const fake = fakeEnv();
    const arbiter = new SpeechArbiter(fake.env);
    const synthesize = vi.spyOn(fake.env, "synthesize").mockRejectedValueOnce(new Error("502"));
    const stream = arbiter.stream("dialogue");
    stream.push("會失敗的句子。");
    stream.push("已備料的句子。");

    await expect(stream.finish()).rejects.toThrow("502");
    stream.push("太遲了。");
    expect(synthesize.mock.calls.map((call) => call[0])).toEqual(["會失敗的句子。", "已備料的句子。"]);
    expect(fake.sources).toEqual(["dialogue", null]);
  });

  it("a stream loses the channel to a newer-intent other source and resolves skipped", async () => {
    const fake = fakeEnv();
    const arbiter = new SpeechArbiter(fake.env);
    const assistant = arbiter.speak("assistant", "使用者按了朗讀", { userInitiated: true });

    const stream = arbiter.stream("dialogue");
    stream.push("不該出聲。");
    expect(await stream.finish()).toBe("skipped");
    expect(fake.synthesizeCalls.map((call) => call.text)).toEqual(["使用者按了朗讀"]);

    fake.settleAll();
    expect(await assistant).toBe("ended");
  });

  it("a stream displaces an older-intent single speech", async () => {
    const fake = fakeEnv();
    const arbiter = new SpeechArbiter(fake.env);
    const older = arbiter.speak("dialogue", "舊的朗讀");

    const stream = arbiter.stream("assistant");
    expect(await older).toBe("interrupted");
    stream.push("新的朗讀。");
    expect(await drained(fake, stream)).toBe("ended");
    expect(fake.sources).toEqual(["dialogue", null, "assistant", null]);
  });

  it("a repeated finish resolves the same outcome without double playback", async () => {
    const fake = fakeEnv();
    const arbiter = new SpeechArbiter(fake.env);
    const stream = arbiter.stream("dialogue");
    stream.push("只此一句。");
    await vi.waitFor(() => expect(fake.playCalls).toHaveLength(1));
    const first = stream.finish();
    fake.settleAll();
    expect(await first).toBe("ended");
    expect(await stream.finish()).toBe("ended");
    expect(fake.playCalls).toHaveLength(1);
  });
});
