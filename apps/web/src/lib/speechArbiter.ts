import { tts } from "@/api/voice";
import { playAudioBytes } from "@/lib/audioPlayer";
import { companion, getCompanion, type SpeechSource } from "@/lib/companion";
import { SENTENCE_END } from "@/lib/sentenceSplitter";
import { TTS_MAX_CHARS } from "@socrates/contract";

export type { SpeechSource } from "@/lib/companion";
export type SpeechOutcome = "ended" | "interrupted" | "skipped" | "muted";

export interface SpeakOptions {
  userInitiated?: boolean;
  ignoreMuted?: boolean;
  onStart?: () => void;
}

export interface SpeechPlayOptions {
  signal: AbortSignal;
  onAmplitude: (value: number) => void;
  onStart: () => void;
}

export interface SpeechEnv {
  synthesize(text: string, signal: AbortSignal): Promise<ArrayBuffer>;
  play(bytes: ArrayBuffer, options: SpeechPlayOptions): Promise<void>;
  muted(): boolean;
  setSpeakingSource(source: SpeechSource | null): void;
  setPlaying(): void;
  setAmplitude(value: number): void;
  announce(): void;
  onRemoteAnnounce(listener: () => void): () => void;
  maxChars(): number;
}

interface ActiveSingle {
  kind: "single";
  id: number;
  source: SpeechSource;
  controller: AbortController;
}

interface ActiveStream {
  kind: "stream";
  id: number;
  source: SpeechSource;
  controller: AbortController;
  stream: SentenceQueue;
}

type ActiveSpeech = ActiveSingle | ActiveStream;

const SPEAKABLE = /[\p{L}\p{N}]/u;

function boundedSpeech(text: string, maxChars: number): string {
  const capped = text.slice(0, maxChars);
  if (capped.length === text.length) return capped;
  let cut = -1;
  for (let index = 0; index < capped.length; index += 1) {
    const ch = capped[index];
    if (ch === undefined) continue;
    const at = SENTENCE_END.indexOf(ch);
    const next = capped[index + 1];
    if (at >= 0 && (SENTENCE_END[at] === "\n" || next === undefined || next === " ")) {
      cut = index;
    }
  }
  return cut > maxChars * 0.5 ? capped.slice(0, cut + 1) : capped;
}

function newTabId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Math.random());
}

interface QueueHooks {
  amplitude(value: number): void;
  playing(): void;
  release(): void;
}

class SentenceQueue {
  #queue: string[] = [];
  #prepared: { text: string; bytes: Promise<ArrayBuffer> } | null = null;
  #wake: (() => void) | null = null;
  #closed = false;
  #requested = 0;
  #failure: { error: unknown } | null = null;
  #runner: Promise<void>;
  readonly controller = new AbortController();

  constructor(
    private readonly env: SpeechEnv,
    private readonly hooks: QueueHooks,
  ) {
    this.#runner = this.#run();
  }

  push(sentence: string): void {
    if (this.#closed || this.controller.signal.aborted) return;
    const text = boundedSpeech(sentence.trim(), this.env.maxChars());
    if (!text || !SPEAKABLE.test(text)) return;
    this.#queue.push(text);
    this.#keepPreparing();
    this.#wake?.();
  }

  stop(): void {
    this.controller.abort();
    this.#wake?.();
  }

  finish(): Promise<SpeechOutcome> {
    this.#closed = true;
    this.#wake?.();
    return this.#runner.then((): SpeechOutcome => {
      if (this.#failure) throw this.#failure.error;
      if (this.controller.signal.aborted) return "interrupted";
      return this.#requested === 0 ? "muted" : "ended";
    });
  }

  #keepPreparing(): void {
    const next = this.#queue[0];
    if (this.#prepared || next === undefined || this.env.muted() || this.controller.signal.aborted) return;
    const bytes = this.env.synthesize(next, this.controller.signal);
    bytes.catch(() => {});
    this.#prepared = { text: next, bytes };
  }

  #dropPrepared(): void {
    this.#prepared?.bytes.catch(() => {});
    this.#prepared = null;
  }

  #waitForPush(): Promise<void> {
    return new Promise<void>((resolve) => {
      this.#wake = resolve;
    }).then(() => {
      this.#wake = null;
    });
  }

  async #run(): Promise<void> {
    try {
      while (!this.controller.signal.aborted) {
        const text = this.#queue.shift();
        if (text === undefined) {
          if (this.#closed) break;
          await this.#waitForPush();
          continue;
        }
        if (this.env.muted()) {
          if (this.#prepared?.text === text) this.#dropPrepared();
          continue;
        }
        this.#requested += 1;
        const prepared = this.#prepared?.text === text ? this.#prepared : null;
        this.#prepared = null;
        this.#keepPreparing();
        const bytes = await (prepared ? prepared.bytes : this.env.synthesize(text, this.controller.signal));
        await this.env.play(bytes, {
          signal: this.controller.signal,
          onAmplitude: (value) => this.hooks.amplitude(value),
          onStart: () => this.hooks.playing(),
        });
      }
    } catch (error) {
      if (!this.controller.signal.aborted) {
        this.#failure = { error };
        this.controller.abort();
      }
    } finally {
      this.#dropPrepared();
      this.hooks.release();
    }
  }
}

function deadStream(outcome: SpeechOutcome): SpeechStream {
  return {
    push: () => {},
    finish: () => Promise.resolve(outcome),
  };
}

export interface SpeechStream {
  push(sentence: string): void;
  finish(): Promise<SpeechOutcome>;
}

export const defaultSpeechEnv: SpeechEnv = (() => {
  const tabId = newTabId();
  const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("socrates-speech");
  return {
    synthesize: (text, signal) => tts(text, signal, getCompanion().voiceStyle),
    play: (bytes, options) =>
      playAudioBytes(bytes, {
        volume: getCompanion().volume,
        signal: options.signal,
        onAmplitude: options.onAmplitude,
        onStart: options.onStart,
      }),
    muted: () => getCompanion().muted,
    setSpeakingSource: (source) => companion.setSpeakingSource(source),
    setPlaying: () => companion.setSpeechPlaying(),
    setAmplitude: (value) => companion.setAmplitude(value),
    announce: () => channel?.postMessage({ type: "start", tab: tabId }),
    onRemoteAnnounce: (listener) => {
      if (!channel) return () => {};
      const handler = (event: MessageEvent<{ type?: string; tab?: string }>) => {
        if (event.data?.type === "start" && event.data.tab !== tabId) listener();
      };
      channel.addEventListener("message", handler);
      return () => channel.removeEventListener("message", handler);
    },
    maxChars: () => TTS_MAX_CHARS,
  };
})();

export class SpeechArbiter {
  #intentAt: Record<SpeechSource, number> = { dialogue: 0, assistant: 0, preview: 0 };
  #active: ActiveSpeech | null = null;
  #sequence = 0;
  #detach: () => void;

  constructor(private readonly env: SpeechEnv) {
    this.#detach = env.onRemoteAnnounce(() => this.stop());
  }

  markIntent(source: SpeechSource): void {
    this.#sequence += 1;
    this.#intentAt[source] = this.#sequence;
  }

  stop(source?: SpeechSource): void {
    const active = this.#active;
    if (!active || (source && active.source !== source)) return;
    this.#active = null;
    this.env.setSpeakingSource(null);
    if (active.kind === "stream") active.stream.stop();
    else active.controller.abort();
  }

  speak(source: SpeechSource, text: string, options: SpeakOptions = {}): Promise<SpeechOutcome> {
    if (options.userInitiated) this.markIntent(source);
    if (!options.ignoreMuted && this.env.muted()) return Promise.resolve("muted");
    if (
      this.#active &&
      this.#active.source !== source &&
      this.#intentAt[this.#active.source] > this.#intentAt[source]
    ) {
      return Promise.resolve("skipped");
    }
    this.#replaceActive();
    this.#sequence += 1;
    const current: ActiveSingle = { kind: "single", id: this.#sequence, source, controller: new AbortController() };
    this.#active = current;
    this.env.setSpeakingSource(source);
    this.env.announce();
    return this.env
      .synthesize(boundedSpeech(text, this.env.maxChars()), current.controller.signal)
      .then((bytes) =>
        this.env.play(bytes, {
          signal: current.controller.signal,
          onAmplitude: (value) => {
            if (this.#active?.id === current.id) this.env.setAmplitude(value);
          },
          onStart: () => {
            if (this.#active?.id === current.id) {
              this.env.setPlaying();
              options.onStart?.();
            }
          },
        }),
      )
      .then((): SpeechOutcome => (current.controller.signal.aborted ? "interrupted" : "ended"))
      .catch((error: unknown): SpeechOutcome => {
        if (current.controller.signal.aborted) return "interrupted";
        throw error;
      })
      .finally(() => {
        if (this.#active?.id === current.id) {
          this.#active = null;
          this.env.setSpeakingSource(null);
        }
      });
  }

  stream(source: SpeechSource): SpeechStream {
    if (this.env.muted()) return deadStream("muted");
    const active = this.#active;
    if (active && active.source !== source && this.#intentAt[active.source] > this.#intentAt[source]) {
      return deadStream("skipped");
    }
    this.#replaceActive();
    this.#sequence += 1;
    const id = this.#sequence;
    const queue = new SentenceQueue(this.env, {
      amplitude: (value) => {
        if (this.#active?.id === id) this.env.setAmplitude(value);
      },
      playing: () => {
        if (this.#active?.id === id) this.env.setPlaying();
      },
      release: () => {
        if (this.#active?.id === id) {
          this.#active = null;
          this.env.setSpeakingSource(null);
        }
      },
    });
    this.#active = { kind: "stream", id, source, controller: queue.controller, stream: queue };
    this.env.setSpeakingSource(source);
    this.env.announce();
    return queue;
  }

  #replaceActive(): void {
    const active = this.#active;
    if (!active) return;
    this.#active = null;
    this.env.setSpeakingSource(null);
    if (active.kind === "stream") active.stream.stop();
    else active.controller.abort();
  }

  dispose(): void {
    this.#detach();
    this.stop();
  }
}
