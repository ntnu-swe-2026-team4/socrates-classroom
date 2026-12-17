import { SttResultSchema, type VoiceStyle } from "@socrates/contract";
import { documentLang, client } from "./client";

export interface TtsPlayback {
  volume?: number;
  voiceStyle?: VoiceStyle;
  onStart?: () => void;
}

const AUDIO_RESUME_TIMEOUT_MS = 1500;

function abortRace(signal?: AbortSignal): { promise: Promise<never>; dispose: () => void } {
  let onAbort = () => {};
  const promise = new Promise<never>((_, reject) => {
    if (!signal) return;
    onAbort = () => reject(new DOMException("aborted", "AbortError"));
    if (signal.aborted) onAbort();
    else signal.addEventListener("abort", onAbort, { once: true });
  });
  promise.catch(() => {});
  return { promise, dispose: () => signal?.removeEventListener("abort", onAbort) };
}

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}

export async function tts(
  text: string,
  onAmplitude: (value: number) => void,
  signal?: AbortSignal,
  playback: TtsPlayback = {},
): Promise<void> {
  const stream = await client.voice.tts({ text, lang: documentLang(), voiceStyle: playback.voiceStyle }, { signal });
  const bytes = await new Response(stream).arrayBuffer();
  const AudioContextCtor = window.AudioContext ?? window.webkitAudioContext;
  if (!AudioContextCtor) throw new Error("audio_unavailable");
  const context = new AudioContextCtor();
  const source = context.createBufferSource();
  const aborted = abortRace(signal);
  let raf = 0;
  let resumeTimer: ReturnType<typeof setTimeout> | undefined;
  let started = false;
  try {
    if (context.state === "suspended") {
      await Promise.race([
        context.resume().catch(() => {}),
        new Promise<void>((resolve) => {
          resumeTimer = setTimeout(resolve, AUDIO_RESUME_TIMEOUT_MS);
        }),
        aborted.promise,
      ]);
    }
    if (context.state === "suspended") throw new Error("audio_blocked");
    source.buffer = await Promise.race([context.decodeAudioData(bytes), aborted.promise]);
    const analyser = context.createAnalyser();
    analyser.fftSize = 256;
    const gain = context.createGain();
    gain.gain.value = Math.min(1, Math.max(0, playback.volume ?? 1));
    source.connect(analyser);
    analyser.connect(gain);
    gain.connect(context.destination);
    const data = new Uint8Array(analyser.frequencyBinCount);
    const ended = new Promise<void>((resolve) => {
      source.onended = () => resolve();
    });
    const tick = () => {
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (const sample of data) sum += (sample - 128) ** 2;
      onAmplitude(Math.min(1, Math.sqrt(sum / data.length) / 42));
      raf = requestAnimationFrame(tick);
    };
    source.start();
    started = true;
    playback.onStart?.();
    raf = requestAnimationFrame(tick);
    await Promise.race([ended, aborted.promise]);
  } finally {
    clearTimeout(resumeTimer);
    cancelAnimationFrame(raf);
    aborted.dispose();
    source.onended = null;
    if (started) {
      try {
        source.stop();
      } catch {}
    }
    void context.close().catch(() => {});
  }
}

export async function stt(audio: Blob): Promise<string> {
  const file = audio instanceof File ? audio : new File([audio], "speech.webm", { type: audio.type });
  const result = await client.voice.stt({ audio: file });
  return SttResultSchema.parse(result).text;
}
