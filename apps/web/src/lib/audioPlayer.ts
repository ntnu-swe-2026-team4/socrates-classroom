const AUDIO_RESUME_TIMEOUT_MS = 1500;
const AMPLITUDE_SCALE = 42;

export interface AudioPlayOptions {
  volume?: number;
  signal?: AbortSignal;
  onAmplitude?: (value: number) => void;
  onStart?: () => void;
}

declare global {
  interface Window {
    webkitAudioContext?: new () => AudioContext;
  }
}

let sharedContext: AudioContext | null = null;
let sharedCtor: (new () => AudioContext) | null = null;

function audioContext(): AudioContext {
  const ctor = window.AudioContext ?? window.webkitAudioContext;
  if (!ctor) throw new Error("audio_unsupported");
  if (!sharedContext || sharedCtor !== ctor) {
    sharedContext = new ctor();
    sharedCtor = ctor;
  }
  return sharedContext;
}

function abortRace(signal: AbortSignal | undefined): { promise: Promise<never>; dispose: () => void } {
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

export async function playAudioBytes(bytes: ArrayBuffer, options: AudioPlayOptions = {}): Promise<void> {
  const context = audioContext();
  const source = context.createBufferSource();
  let analyser: AnalyserNode | null = null;
  let gain: GainNode | null = null;
  const aborted = abortRace(options.signal);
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
    const meter = context.createAnalyser();
    meter.fftSize = 256;
    analyser = meter;
    gain = context.createGain();
    gain.gain.value = Math.min(1, Math.max(0, options.volume ?? 1));
    source.connect(meter);
    meter.connect(gain);
    gain.connect(context.destination);
    const data = new Uint8Array(meter.frequencyBinCount);
    const ended = new Promise<void>((resolve) => {
      source.onended = () => resolve();
    });
    const tick = () => {
      meter.getByteTimeDomainData(data);
      let sum = 0;
      for (const sample of data) sum += (sample - 128) ** 2;
      options.onAmplitude?.(Math.min(1, Math.sqrt(sum / data.length) / AMPLITUDE_SCALE));
      raf = requestAnimationFrame(tick);
    };
    source.start();
    started = true;
    options.onStart?.();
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
    source.disconnect();
    analyser?.disconnect();
    gain?.disconnect();
    source.buffer = null;
  }
}
