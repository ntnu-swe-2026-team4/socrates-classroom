import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import type { Ai } from "@cloudflare/workers-types";
import { beforeAll, describe, expect, test } from "vitest";
import { inject } from "vitest";
import { seedFixture } from "../src/seed";
import {
  call,
  callWith,
  classroomWithActivity,
  cookieOf,
  fakeAiOf,
  failingAi,
  joinGuest,
  must,
  registerStudent,
  str,
} from "./helpers";

let teacher: string;
let code: string;

const CLASSROOM_IP = "203.0.113.7";
const STT_LIMIT = 20;

beforeAll(async () => {
  await applyD1Migrations(env.DB, inject("d1Migrations"));
  await seedFixture(env.DB);
  const login = await call("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "demo@socrates.tw", password: "demo-demo" }),
  });
  expect(login.status).toBe(200);
  teacher = cookieOf(login);
  const created = await classroomWithActivity(teacher, "語音限流班");
  code = created.code;
});

function pcmWav(seconds: number, sampleRate = 16_000): Uint8Array {
  const samples = Math.floor(seconds * sampleRate);
  const buffer = new ArrayBuffer(44 + samples * 2);
  const view = new DataView(buffer);
  const text = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i += 1) view.setUint8(offset + i, value.charCodeAt(i));
  };
  text(0, "RIFF");
  view.setUint32(4, 36 + samples * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, samples * 2, true);
  return new Uint8Array(buffer);
}

function sttRequest(cookie: string, bytes: Uint8Array, extraHeaders: Record<string, string> = {}): RequestInit {
  const form = new FormData();
  form.append("audio", new File([bytes], "clip.wav", { type: "audio/wav" }));
  return { method: "POST", headers: { Cookie: cookie, "CF-Connecting-IP": CLASSROOM_IP, ...extraHeaders }, body: form };
}

const stt = (cookie: string, bytes: Uint8Array = pcmWav(1), extraHeaders: Record<string, string> = {}) =>
  call("/api/stt", sttRequest(cookie, bytes, extraHeaders));

function base64Of(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function recordingAi(transcripts: string[]): { ai: Ai; inputs: Array<Record<string, unknown>> } {
  const inputs: Array<Record<string, unknown>> = [];
  const ai = fakeAiOf({
    run: async (model: string, input: Record<string, unknown>) => {
      inputs.push(input);
      const text = transcripts.shift();
      if (text === undefined) throw new Error(`unexpected extra whisper call for ${model}`);
      return { text };
    },
  });
  return { ai, inputs };
}

describe("/api/stt (#757 per-caller rate limit)", () => {
  test("requires a dialogue caller", async () => {
    expect((await stt("")).status).toBe(401);
  });

  test("validates the multipart audio field", async () => {
    const student = await registerStudent(code, "語音驗證生");
    const emptyForm = new FormData();
    emptyForm.append("audio", new File([new Uint8Array(0)], "empty.wav", { type: "audio/wav" }));
    const empty = await call("/api/stt", {
      method: "POST",
      headers: { Cookie: student.cookie, "CF-Connecting-IP": CLASSROOM_IP },
      body: emptyForm,
    });
    expect(empty.status).toBe(422);
    const missing = await call("/api/stt", {
      method: "POST",
      headers: { Cookie: student.cookie, "CF-Connecting-IP": CLASSROOM_IP },
      body: new FormData(),
    });
    expect(missing.status).toBe(422);
  });

  test("rejects audio past the 15 MiB cap and accepts a file exactly at the cap", async () => {
    const student = await registerStudent(code, "容量上限生");
    const oversized = await stt(student.cookie, new Uint8Array(15 * 1024 * 1024 + 1));
    expect(oversized.status).toBe(422);
    expect(str(await oversized.json(), "code")).toBe("validation");
    expect((await stt(student.cookie, new Uint8Array(15 * 1024 * 1024))).status).toBe(200);
  });

  test("mock provider returns a transcript for a one-second 16 kHz wav", async () => {
    const student = await registerStudent(code, "語音片段生");
    const res = await stt(student.cookie);
    expect(res.status).toBe(200);
    expect(str(await res.json(), "text").length).toBeGreaterThan(0);
  });

  test("a whole classroom sharing one IP never trips the limiter: 30 students × 5 uploads each", async () => {
    const students = await Promise.all(Array.from({ length: 30 }, (_, i) => registerStudent(code, `全班生${i + 1}`)));
    let limited = 0;
    for (const student of students) {
      for (let i = 0; i < 5; i += 1) {
        const res = await stt(student.cookie);
        if (res.status === 429) limited += 1;
        else expect(res.status).toBe(200);
      }
    }
    expect(limited).toBe(0);
  });

  test("the per-caller budget caps one student without touching classmates on the same IP", async () => {
    const capped = await registerStudent(code, "額度用盡生");
    const classmate = await registerStudent(code, "同 IP 同學");
    for (let i = 0; i < STT_LIMIT; i += 1) {
      expect((await stt(capped.cookie)).status).toBe(200);
    }
    const blocked = await stt(capped.cookie);
    expect(blocked.status).toBe(429);
    expect(str(await blocked.json(), "code")).toBe("rate_limited");
    expect((await stt(classmate.cookie)).status).toBe(200);
  });

  test("guest participants get their own budget keyed by identity, not IP", async () => {
    const first = await joinGuest(code, "限流訪客一");
    for (let i = 0; i < STT_LIMIT; i += 1) {
      expect((await stt(first.cookie)).status).toBe(200);
    }
    expect((await stt(first.cookie)).status).toBe(429);
    const second = await joinGuest(code, "限流訪客二");
    expect((await stt(second.cookie)).status).toBe(200);
  });
});

describe("/api/stt whisper binding (#757 vad_filter + Traditional Chinese)", () => {
  test("forwards vad_filter, silence threshold and a Traditional Chinese initial_prompt to whisper", async () => {
    const student = await registerStudent(code, "轉寫參數生");
    const bytes = pcmWav(1);
    const { ai, inputs } = recordingAi(["這是轉寫結果"]);
    const res = await callWith({ LLM_PROVIDER: "", AI: ai }, "/api/stt", sttRequest(student.cookie, bytes));
    expect(res.status).toBe(200);
    expect(str(await res.json(), "text")).toBe("這是轉寫結果");
    expect(inputs.length).toBe(1);
    const input = must(inputs[0], "whisper call input");
    expect(input.vad_filter).toBe(true);
    expect(input.hallucination_silence_threshold).toBeGreaterThan(0);
    expect(input.audio).toBe(base64Of(bytes));
    expect(input.language).toBe("zh");
    const prompt = input.initial_prompt;
    expect(typeof prompt).toBe("string");
    const promptText = typeof prompt === "string" ? prompt : "";
    expect(promptText).toContain("繁體中文");
    for (const char of "湾体录学习电见语网师议论记识请输") {
      expect(promptText.includes(char)).toBe(false);
    }
  });

  test("non-zh audio skips the initial_prompt and carries its own language", async () => {
    const student = await registerStudent(code, "西語轉寫生");
    const { ai, inputs } = recordingAi(["hola"]);
    const res = await callWith(
      { LLM_PROVIDER: "", AI: ai },
      "/api/stt",
      sttRequest(student.cookie, pcmWav(1), {
        "Accept-Language": "es",
      }),
    );
    expect(res.status).toBe(200);
    expect(str(await res.json(), "text")).toBe("hola");
    expect(must(inputs[0], "es whisper call input").language).toBe("es");
    expect(must(inputs[0], "es whisper call input").initial_prompt).toBeUndefined();
  });

  test("silence-only audio transcribes to an empty string instead of a 502 or invented words", async () => {
    const student = await registerStudent(code, "靜音轉寫生");
    const { ai, inputs } = recordingAi([""]);
    const res = await callWith({ LLM_PROVIDER: "", AI: ai }, "/api/stt", sttRequest(student.cookie, pcmWav(2)));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ text: "" });
    expect(inputs.length).toBe(1);
  });

  test("a binding failure stays a 502 llm_unavailable", async () => {
    const student = await registerStudent(code, "轉寫失敗生");
    const res = await callWith(
      { LLM_PROVIDER: "", AI: failingAi() },
      "/api/stt",
      sttRequest(student.cookie, pcmWav(1)),
    );
    expect(res.status).toBe(502);
    expect(str(await res.json(), "code")).toBe("llm_unavailable");
  });
});
