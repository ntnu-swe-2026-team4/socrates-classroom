import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import type { Ai } from "@cloudflare/workers-types";
import { beforeAll, describe, expect, inject, test } from "vitest";
import { LANGUAGES } from "@socrates/contract";
import { seedFixture } from "../src/seed";
import { call, callWith, cookieOf, fakeAiOf, str } from "./helpers";

let teacher: string;

const migrations = inject("d1Migrations");

interface BindingCall {
  model: unknown;
  input: unknown;
}

function recordingAi(calls: BindingCall[]): Ai {
  return fakeAiOf({
    run: async (model: unknown, input: unknown) => {
      calls.push({ model, input });
      return new Uint8Array([1, 2, 3, 4]);
    },
  });
}

async function tts(body: Record<string, unknown>, ai?: Ai, ttsModel?: string): Promise<Response> {
  const overrides: Record<string, unknown> = {};
  if (ai) overrides.AI = ai;
  if (ttsModel) overrides.TTS_MODEL = ttsModel;
  return callWith(overrides, "/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: teacher },
    body: JSON.stringify(body),
  });
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
  const login = await call("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "demo@socrates.tw", password: "demo-demo" }),
  });
  expect(login.status).toBe(200);
  teacher = cookieOf(login);
});

describe("R6 TTS voice selection", () => {
  test("carries the selected voice style into the partner TTS binding input", async () => {
    for (const [voiceStyle, voiceId] of [
      ["elder", "rex"],
      ["natural", "eve"],
    ] as const) {
      const calls: BindingCall[] = [];
      const res = await tts({ text: "正義是什麼？", lang: "zh", voiceStyle }, recordingAi(calls), "xai/grok-tts");
      expect(res.status).toBe(200);
      const recorded = calls[0];
      expect(recorded).toBeDefined();
      expect(recorded?.model).toBe("xai/grok-tts");
      expect(recorded?.input).toEqual({ text: "正義是什麼？", language: "zh", voice_id: voiceId });
    }
  });

  test("falls back to the default voice when the request omits voiceStyle", async () => {
    const calls: BindingCall[] = [];
    const res = await tts({ text: "hello", lang: "en" }, recordingAi(calls), "xai/grok-tts");
    expect(res.status).toBe(200);
    expect(calls[0]?.input).toEqual({ text: "hello", language: "en", voice_id: "rex" });
  });

  test("keeps the selected voice across languages", async () => {
    for (const { lang } of LANGUAGES) {
      const calls: BindingCall[] = [];
      const res = await tts({ text: "hola", lang, voiceStyle: "natural" }, recordingAi(calls), "xai/grok-tts");
      expect(res.status).toBe(200);
      expect(calls[0]?.input).toEqual({ text: "hola", language: lang, voice_id: "eve" });
    }
  });

  test("rejects unknown voice styles before reaching the TTS binding", async () => {
    const calls: BindingCall[] = [];
    const res = await tts({ text: "hello", lang: "en", voiceStyle: "robot" }, recordingAi(calls), "xai/grok-tts");
    expect(res.status).toBe(422);
    expect(str(await res.json(), "code")).toBe("validation");
    expect(calls).toEqual([]);
  });

  test("keeps the binding-model input voice-free even with a selected voice", async () => {
    const calls: BindingCall[] = [];
    const res = await tts(
      { text: "hello", lang: "en", voiceStyle: "natural" },
      recordingAi(calls),
      "@cf/myshell-ai/melotts",
    );
    expect(res.status).toBe(200);
    expect(calls[0]?.input).toEqual({ prompt: "hello", lang: "en" });
  });

  test("renders distinct mock audio per voice style and identical audio for a repeated style", async () => {
    const elder = await tts({ text: "正義是什麼？", lang: "zh", voiceStyle: "elder" });
    const natural = await tts({ text: "正義是什麼？", lang: "zh", voiceStyle: "natural" });
    const elderAgain = await tts({ text: "正義是什麼？", lang: "zh", voiceStyle: "elder" });
    expect(elder.status).toBe(200);
    expect(natural.status).toBe(200);
    expect(elder.headers.get("Content-Type")).toBe("audio/wav");
    const elderBytes = new Uint8Array(await elder.arrayBuffer());
    const naturalBytes = new Uint8Array(await natural.arrayBuffer());
    const elderAgainBytes = new Uint8Array(await elderAgain.arrayBuffer());
    expect(elderBytes.subarray(0, 2)).toEqual(new Uint8Array([0x52, 0x49]));
    expect(naturalBytes.subarray(0, 2)).toEqual(new Uint8Array([0x52, 0x49]));
    expect(elderBytes).not.toEqual(naturalBytes);
    expect(elderBytes).toEqual(elderAgainBytes);
  });
});
