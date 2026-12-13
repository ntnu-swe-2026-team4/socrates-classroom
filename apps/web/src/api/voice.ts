import { SttResultSchema, type VoiceStyle } from "@socrates/contract";
import { documentLang, client } from "./client";

export async function tts(text: string, signal?: AbortSignal, voiceStyle?: VoiceStyle): Promise<ArrayBuffer> {
  const stream = await client.voice.tts({ text, lang: documentLang(), voiceStyle }, { signal });
  return new Response(stream).arrayBuffer();
}

export async function stt(audio: Blob): Promise<string> {
  const file = audio instanceof File ? audio : new File([audio], "speech.webm", { type: audio.type });
  const result = await client.voice.stt({ audio: file });
  return SttResultSchema.parse(result).text;
}
