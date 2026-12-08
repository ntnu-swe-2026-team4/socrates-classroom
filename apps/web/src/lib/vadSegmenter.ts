import { MicVAD, utils } from "@ricky0123/vad-web";
import ortMjsUrl from "onnxruntime-web/ort-wasm-simd-threaded.mjs?url";
import ortWasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import { VAD_ASSET_BASE } from "virtual:socrates-vad-assets";

export const SPEECH_END_SILENCE_MS = 1000;
const SPEECH_THRESHOLD = 0.3;
const OPENING_FRAMES = 3;
const WAV_PCM = 1;
const SAMPLE_RATE = 16_000;
const PCM_BITS = 16;

export interface VadReport {
  processedAudio: boolean;
  openedInSpeech: boolean;
}

export interface VadSegmenter {
  start(stream: MediaStream, onSegment: (audio: Blob) => void): Promise<void>;
  stop(): Promise<VadReport>;
}

export async function createVadSegmenter(): Promise<VadSegmenter> {
  const audioContext = new AudioContext();
  let stream = audioContext.createMediaStreamDestination().stream;
  let onSegment: ((audio: Blob) => void) | null = null;
  let processedFrames = 0;
  let openedInSpeech = false;
  let broken = false;
  let queue: Promise<unknown> = Promise.resolve();
  const currentStream = async () => stream;

  const vad = await MicVAD.new({
    model: "v6",
    baseAssetPath: VAD_ASSET_BASE,
    onnxWASMBasePath: VAD_ASSET_BASE,
    ortConfig: (ort) => {
      ort.env.logLevel = "error";
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.wasmPaths = { wasm: ortWasmUrl, mjs: ortMjsUrl };
    },
    audioContext,
    startOnLoad: false,
    submitUserSpeechOnPause: true,
    positiveSpeechThreshold: SPEECH_THRESHOLD,
    redemptionMs: SPEECH_END_SILENCE_MS,
    getStream: currentStream,
    resumeStream: currentStream,
    pauseStream: async () => {},
    onFrameProcessed: (probabilities) => {
      if (processedFrames < OPENING_FRAMES && probabilities.isSpeech >= SPEECH_THRESHOLD) openedInSpeech = true;
      processedFrames += 1;
    },
    onSpeechEnd: (audio) =>
      onSegment?.(
        new Blob([utils.encodeWAV(audio, WAV_PCM, SAMPLE_RATE, 1, PCM_BITS)], {
          type: "audio/wav",
        }),
      ),
  });
  await vad.start();
  await vad.pause();
  await audioContext.suspend();

  const serial = <T>(task: () => Promise<T>): Promise<T> => {
    const result = queue.then(task);
    queue = result.catch(() => undefined);
    return result;
  };

  return {
    start: (next, handler) => {
      if (broken) return Promise.reject(new Error("voice activity detection is unavailable"));
      return serial(async () => {
        stream = next;
        onSegment = handler;
        processedFrames = 0;
        openedInSpeech = false;
        try {
          if (vad.listening) await vad.pause();
          await audioContext.resume();
          await vad.start();
          if (!vad.listening) throw new Error("voice activity detection did not start");
        } catch (error) {
          broken = true;
          onSegment = null;
          throw error;
        }
      });
    },
    stop: () =>
      serial(async () => {
        await vad.pause();
        onSegment = null;
        await audioContext.suspend();
        return { processedAudio: processedFrames > 0, openedInSpeech };
      }),
  };
}
