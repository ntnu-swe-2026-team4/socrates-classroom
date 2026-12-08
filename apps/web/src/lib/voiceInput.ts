import { api } from "@/api";
import { stopSpeech } from "@/lib/speech";

export type VoiceState = "idle" | "listening" | "processing";
export type VoiceError = "denied" | "unsupported" | "failed";

const MAX_RECORDING_MS = 60_000;

export interface MediaStreamLike {
  getTracks(): Array<{ stop(): void }>;
}

export interface AnalyserLike {
  fftSize: number;
  frequencyBinCount: number;
  getByteTimeDomainData(data: Uint8Array): void;
}

export interface AudioContextLike {
  createMediaStreamSource(stream: MediaStreamLike): { connect(node: AnalyserLike): void };
  createAnalyser(): AnalyserLike;
  close(): Promise<void>;
}

export interface MediaRecorderLike {
  state: string;
  ondataavailable: ((event: { data: Blob }) => void) | null;
  onstop: (() => void) | null;
  start(timeslice?: number): void;
  stop(): void;
}

export interface VoiceEnv {
  getUserMedia(): Promise<MediaStreamLike> | null;
  createAudioContext(): AudioContextLike;
  createRecorder(stream: MediaStreamLike): MediaRecorderLike | null;
  raf(callback: () => void): number;
  cancelRaf(id: number): void;
  stt(audio: Blob): Promise<string>;
  yieldSpeechChannel(): void;
}

export const defaultVoiceEnv: VoiceEnv = {
  getUserMedia: () =>
    navigator.mediaDevices?.getUserMedia ? navigator.mediaDevices.getUserMedia({ audio: true }) : null,
  createAudioContext: () => new AudioContext() as unknown as AudioContextLike,
  createRecorder: (stream) =>
    typeof MediaRecorder === "undefined"
      ? null
      : (new MediaRecorder(stream as unknown as MediaStream) as unknown as MediaRecorderLike),
  raf: (callback) => requestAnimationFrame(callback),
  cancelRaf: (id) => cancelAnimationFrame(id),
  stt: (audio) => api.stt(audio),
  yieldSpeechChannel: () => stopSpeech(),
};

export interface VoiceCallbacks {
  onFinal(text: string): void;
  onAmplitude(value: number): void;
  onState(state: VoiceState): void;
  onError(error: VoiceError | null): void;
}

interface VoiceSession {
  stream: MediaStreamLike;
  recorder: MediaRecorderLike;
  chunks: Blob[];
  raf: number;
  ctx: AudioContextLike;
  stopTimer?: ReturnType<typeof setTimeout>;
}

export class VoiceInputController {
  private session: VoiceSession | null = null;
  private starting = false;
  private transcribing = false;
  private stopRequested = false;
  private lastError: VoiceError | null = null;

  constructor(
    private readonly env: VoiceEnv,
    private readonly cb: VoiceCallbacks,
  ) {}

  async start(): Promise<void> {
    if (this.session || this.starting || this.transcribing) return;
    this.starting = true;
    try {
      await this.begin();
    } finally {
      this.starting = false;
    }
  }

  async stop(): Promise<void> {
    this.stopRequested = true;
    const s = this.session;
    if (!s) return;
    this.session = null;

    const { recorder } = s;
    const chunks = await new Promise<Blob[]>((resolve) => {
      const originalOnData = recorder.ondataavailable;
      const collected: Blob[] = [...s.chunks];
      recorder.ondataavailable = (event) => {
        originalOnData?.call(recorder, event);
        if (event.data.size > 0) collected.push(event.data);
      };
      let insurance: ReturnType<typeof setTimeout> | undefined;
      recorder.onstop = () => {
        clearTimeout(insurance);
        resolve(collected);
      };
      if (recorder.state === "recording") {
        recorder.stop();
        insurance = setTimeout(() => resolve(collected), 1000);
      } else {
        resolve(collected);
      }
    });

    this.stopEverything(s);
    if (chunks.length === 0) {
      this.cb.onState("idle");
      return;
    }
    this.transcribing = true;
    this.cb.onState("processing");
    try {
      const text = (await this.env.stt(new Blob(chunks, { type: chunks[0]?.type }))).trim();
      if (text) this.cb.onFinal(text);
    } catch {
      this.emitError("failed");
    } finally {
      this.transcribing = false;
      this.cb.onState("idle");
    }
  }

  dispose(): void {
    this.stopRequested = true;
    this.stopEverything();
  }

  private emitError(error: VoiceError | null): void {
    if (error === this.lastError) return;
    this.lastError = error;
    this.cb.onError(error);
  }

  private stopEverything(target: VoiceSession | null = this.session): void {
    const s = target;
    if (!s) return;
    this.env.cancelRaf(s.raf);
    if (s.recorder.state === "recording") {
      s.recorder.stop();
    }
    for (const track of s.stream.getTracks()) {
      track.stop();
    }
    clearTimeout(s.stopTimer);
    void s.ctx.close().catch(() => {});
    this.session = null;
    this.cb.onAmplitude(0);
  }

  private startMeter(analyser: AnalyserLike): void {
    const data = new Uint8Array(analyser.frequencyBinCount);
    const tick = () => {
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (const v of data) {
        const dev = (v - 128) / 128;
        sum += dev * dev;
      }
      this.cb.onAmplitude(Math.min(1, Math.sqrt(sum / data.length) * 4));
      if (this.session) this.session.raf = this.env.raf(tick);
    };
    tick();
  }

  private async begin(): Promise<void> {
    this.env.yieldSpeechChannel();
    this.emitError(null);
    this.cb.onState("listening");
    this.stopRequested = false;
    let stream: MediaStreamLike | null;
    try {
      stream = await this.env.getUserMedia();
    } catch (cause) {
      this.cb.onState("idle");
      this.emitError(cause instanceof DOMException && cause.name === "NotAllowedError" ? "denied" : "failed");
      return;
    }
    if (!stream) {
      this.cb.onState("idle");
      this.emitError("unsupported");
      return;
    }
    const releaseStream = (captured: MediaStreamLike) => {
      for (const track of captured.getTracks()) {
        track.stop();
      }
    };
    if (this.stopRequested) {
      releaseStream(stream);
      this.cb.onState("idle");
      return;
    }
    let ctx: AudioContextLike | null = null;
    try {
      const recorder = this.env.createRecorder(stream);
      if (!recorder) {
        releaseStream(stream);
        this.cb.onState("idle");
        this.emitError("unsupported");
        return;
      }
      ctx = this.env.createAudioContext();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      const session: VoiceSession = { stream, recorder, chunks: [], raf: 0, ctx };
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) session.chunks.push(event.data);
      };
      recorder.start(250);
      if (this.stopRequested) {
        this.stopEverything(session);
        this.cb.onState("idle");
        return;
      }
      this.session = session;
      this.startMeter(analyser);
      session.stopTimer = setTimeout(() => {
        if (this.session === session) void this.stop();
      }, MAX_RECORDING_MS);
    } catch {
      releaseStream(stream);
      void ctx?.close().catch(() => {});
      this.cb.onState("idle");
      this.emitError("failed");
    }
  }
}
