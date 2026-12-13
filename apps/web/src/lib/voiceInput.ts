import { stt } from "@/api";
import { stopSpeech } from "@/lib/speech";

export type VoiceState = "idle" | "listening" | "processing";
export type VoiceError = "denied" | "unsupported" | "failed";

const MAX_RECORDING_MS = 60_000;
export const SEGMENTER_START_TIMEOUT_MS = 3_000;
export const SEGMENTER_LATE_MS = 300;

export const MIC_AUDIO_CONSTRAINTS = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
} as const;

export const RECORDER_MIME_PREFERENCE = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"] as const;

export function preferredRecorderMimeType(isTypeSupported: (mimeType: string) => boolean): string | null {
  for (const mimeType of RECORDER_MIME_PREFERENCE) {
    if (isTypeSupported(mimeType)) return mimeType;
  }
  return null;
}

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
  readonly mimeType: string;
  state: string;
  ondataavailable: ((event: { data: Blob }) => void) | null;
  onstop: (() => void) | null;
  start(timeslice?: number): void;
  stop(): void;
}

export interface SegmenterReport {
  processedAudio: boolean;
  openedInSpeech: boolean;
}

export interface SpeechSegmenter {
  start(stream: MediaStreamLike, onSegment: (audio: Blob) => void): Promise<void>;
  stop(): Promise<SegmenterReport>;
}

export interface VoiceEnv {
  getUserMedia(): Promise<MediaStreamLike> | null;
  createAudioContext(): AudioContextLike;
  createRecorder(stream: MediaStreamLike): MediaRecorderLike | null;
  loadSegmenter(): SpeechSegmenter | null;
  now(): number;
  raf(callback: () => void): number;
  cancelRaf(id: number): void;
  stt(audio: Blob): Promise<string>;
  yieldSpeechChannel(): void;
}

type SegmenterSlot =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; segmenter: SpeechSegmenter }
  | { status: "failed" };

let segmenterSlot: SegmenterSlot = { status: "idle" };

function loadVadSegmenter(): SpeechSegmenter | null {
  if (segmenterSlot.status === "ready") return segmenterSlot.segmenter;
  if (segmenterSlot.status !== "idle") return null;
  segmenterSlot = { status: "loading" };
  void import("@/lib/vadSegmenter")
    .then(({ createVadSegmenter }) => createVadSegmenter())
    .then(
      (vad) => {
        segmenterSlot = {
          status: "ready",
          segmenter: {
            start: (stream, onSegment) => vad.start(stream as unknown as MediaStream, onSegment),
            stop: () => vad.stop(),
          },
        };
      },
      () => {
        segmenterSlot = { status: "failed" };
      },
    );
  return null;
}

export const defaultVoiceEnv: VoiceEnv = {
  getUserMedia: () =>
    navigator.mediaDevices?.getUserMedia
      ? navigator.mediaDevices.getUserMedia({ audio: { ...MIC_AUDIO_CONSTRAINTS } })
      : null,
  createAudioContext: () => new AudioContext() as unknown as AudioContextLike,
  createRecorder: (stream) => {
    if (typeof MediaRecorder === "undefined") return null;
    const mimeType =
      typeof MediaRecorder.isTypeSupported === "function"
        ? preferredRecorderMimeType((type) => MediaRecorder.isTypeSupported(type))
        : null;
    const recorder = new MediaRecorder(stream as unknown as MediaStream, mimeType ? { mimeType } : undefined);
    return recorder as unknown as MediaRecorderLike;
  },
  loadSegmenter: loadVadSegmenter,
  now: () => performance.now(),
  raf: (callback) => requestAnimationFrame(callback),
  cancelRaf: (id) => cancelAnimationFrame(id),
  stt: (audio) => stt(audio),
  yieldSpeechChannel: () => stopSpeech(),
};

export interface VoiceCallbacks {
  onFinal(text: string): void;
  onPreview(text: string): void;
  onAmplitude(value: number): void;
  onState(state: VoiceState): void;
  onError(error: VoiceError | null): void;
}

type SegmentResult = { ok: true; text: string } | { ok: false };

interface SegmentTrack {
  segmenter: SpeechSegmenter;
  late: boolean;
  accepting: boolean;
  abandoned: boolean;
  results: Array<Promise<SegmentResult>>;
  settled: Array<SegmentResult | undefined>;
  halted?: Promise<SegmenterReport>;
}

interface VoiceSession {
  stream: MediaStreamLike;
  recorder: MediaRecorderLike;
  chunks: Blob[];
  segments: SegmentTrack | null;
  startedAt: number;
  raf: number;
  ctx: AudioContextLike;
  stopTimer?: ReturnType<typeof setTimeout>;
}

export function joinTranscripts(texts: readonly string[]): string {
  return texts
    .map((text) => text.trim())
    .filter(Boolean)
    .join(" ");
}

function recordingType(recorder: MediaRecorderLike, chunks: readonly Blob[]): string {
  return recorder.mimeType || chunks[0]?.type || "";
}

function previewOf(settled: ReadonlyArray<SegmentResult | undefined>): string {
  const texts: string[] = [];
  for (const result of settled) {
    if (!result) break;
    if (result.ok) texts.push(result.text);
  }
  return joinTranscripts(texts);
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

  prepare(): void {
    this.env.loadSegmenter();
  }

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

    const [chunks, segments] = await Promise.all([this.drainRecorder(s), this.drainSegments(s.segments)]);
    this.stopEverything(s);
    const hasAudio = segments ? segments.results.length > 0 : chunks.length > 0;
    if (!hasAudio) {
      this.cb.onPreview("");
      this.cb.onState("idle");
      return;
    }
    this.transcribing = true;
    this.cb.onState("processing");
    try {
      const text = (await this.transcribe(segments, chunks, recordingType(s.recorder, chunks))).trim();
      if (text) this.cb.onFinal(text);
    } catch {
      this.emitError("failed");
    } finally {
      this.transcribing = false;
      this.cb.onPreview("");
      this.cb.onState("idle");
    }
  }

  dispose(): void {
    this.stopRequested = true;
    if (this.session?.segments) this.session.segments.abandoned = true;
    this.stopEverything();
  }

  private emitError(error: VoiceError | null): void {
    if (error === this.lastError) return;
    this.lastError = error;
    this.cb.onError(error);
  }

  private drainRecorder(s: VoiceSession): Promise<Blob[]> {
    const { recorder } = s;
    return new Promise<Blob[]>((resolve) => {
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
  }

  private async drainSegments(track: SegmentTrack | null): Promise<SegmentTrack | null> {
    if (!track) return null;
    const { processedAudio, openedInSpeech } = await this.haltSegments(track);
    track.accepting = false;
    if (processedAudio && !(track.late && openedInSpeech)) return track;
    track.abandoned = true;
    return null;
  }

  private haltSegments(track: SegmentTrack): Promise<SegmenterReport> {
    track.halted ??= track.segmenter.stop().catch(() => ({ processedAudio: false, openedInSpeech: false }));
    return track.halted;
  }

  private async transcribe(segments: SegmentTrack | null, chunks: Blob[], type: string): Promise<string> {
    if (segments) {
      const results = await Promise.all(segments.results);
      const texts = results.flatMap((result) => (result.ok ? [result.text] : []));
      if (texts.length === results.length) return joinTranscripts(texts);
    }
    return this.env.stt(new Blob(chunks, { type }));
  }

  private addSegment(track: SegmentTrack, audio: Blob): void {
    if (!track.accepting) return;
    const index = track.results.length;
    track.results.push(
      this.env
        .stt(audio)
        .then(
          (text): SegmentResult => ({ ok: true, text: text.trim() }),
          (): SegmentResult => ({ ok: false }),
        )
        .then((result) => {
          track.settled[index] = result;
          if (!track.abandoned) this.cb.onPreview(previewOf(track.settled));
          return result;
        }),
    );
  }

  private async attachSegments(session: VoiceSession): Promise<void> {
    const segmenter = this.env.loadSegmenter();
    if (!segmenter) return;
    const track: SegmentTrack = {
      segmenter,
      late: false,
      accepting: true,
      abandoned: false,
      results: [],
      settled: [],
    };
    const started = await new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => resolve(false), SEGMENTER_START_TIMEOUT_MS);
      segmenter
        .start(session.stream, (audio) => this.addSegment(track, audio))
        .then(
          () => {
            clearTimeout(timer);
            resolve(true);
          },
          () => {
            clearTimeout(timer);
            resolve(false);
          },
        );
    });
    if (started && this.session === session) {
      track.late = this.env.now() - session.startedAt > SEGMENTER_LATE_MS;
      session.segments = track;
      return;
    }
    track.accepting = false;
    track.abandoned = true;
    void this.haltSegments(track);
  }

  private stopEverything(target: VoiceSession | null = this.session): void {
    const s = target;
    if (!s) return;
    this.env.cancelRaf(s.raf);
    if (s.recorder.state === "recording") {
      s.recorder.stop();
    }
    if (s.segments) {
      s.segments.accepting = false;
      void this.haltSegments(s.segments);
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
    this.cb.onPreview("");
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
      const session: VoiceSession = {
        stream,
        recorder,
        chunks: [],
        segments: null,
        startedAt: this.env.now(),
        raf: 0,
        ctx,
      };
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
      void this.attachSegments(session);
    } catch {
      releaseStream(stream);
      void ctx?.close().catch(() => {});
      this.cb.onState("idle");
      this.emitError("failed");
    }
  }
}
