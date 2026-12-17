import { SttResultSchema, type VoiceStyle } from "@socrates/contract";
import { documentLang, client } from "./client";

export async function tts(text: string, signal?: AbortSignal, voiceStyle?: VoiceStyle): Promise<ArrayBuffer> {
  const audio: Blob | ReadableStream<Uint8Array> = await client.voice.tts(
    { text, lang: documentLang(), voiceStyle },
    { signal },
  );
  if (audio instanceof Blob) return audio.arrayBuffer();
  return new Response(audio).arrayBuffer();
}

export async function stt(audio: Blob): Promise<string> {
  const file = audio instanceof File ? audio : new File([audio], "speech.webm", { type: audio.type });
  const result = await client.voice.stt({ audio: file });
  return SttResultSchema.parse(result).text;
}
