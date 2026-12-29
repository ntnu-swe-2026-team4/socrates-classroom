import { BACKGROUND_CONTEXT } from "@earendil-works/chord/context";
import type { Message } from "@earendil-works/pi-ai";
import type { EntryId, GenerationHooks, HookApi, RunSummary } from "@earendil-works/pi-durable";
import { LANGUAGES } from "@socrates/contract";
import { describe, expect, it, vi } from "vitest";
import { SOCRATES_PROMPTS } from "../src/extensions/socrates";
import { modeSkillExtractionHook } from "../src/extensions/socrates-mode";
import {
  MODE_DESCRIPTIONS,
  MODE_ROOTS,
  MODE_SKILLS,
  MODE_TITLES,
  SOCRATES_MODE_NAMES,
  SET_MODE_TOOL_NAME,
  SOCRATIC_MODES,
  currentModeOf,
  extractModeSkillHistory,
  isSocraticMode,
  modeMenu,
  modeSkillReply,
} from "../src/extensions/socrates-mode/modes";
import { createSetModeTool } from "../src/extensions/socrates-mode";

const LANGS = LANGUAGES.map(({ lang }) => lang);

function assistantWithSetMode(mode: unknown, timestamp: number): Message {
  return {
    role: "assistant",
    content: [{ type: "toolCall", id: `call-${timestamp}`, name: SET_MODE_TOOL_NAME, arguments: { mode } }],
    api: "openai-responses",
    provider: "test",
    model: "test-model",
    timestamp,
  } as unknown as Message;
}

function assistantWithOtherTool(timestamp: number): Message {
  return {
    role: "assistant",
    content: [{ type: "toolCall", id: `call-${timestamp}`, name: "report_violation", arguments: { type: "math" } }],
    api: "openai-responses",
    provider: "test",
    model: "test-model",
    timestamp,
  } as unknown as Message;
}

function setModeToolResult(callId: string, text: string, timestamp: number): Message {
  return {
    role: "toolResult",
    toolCallId: callId,
    toolName: SET_MODE_TOOL_NAME,
    content: [{ type: "text", text }],
    isError: false,
    timestamp,
  } as unknown as Message;
}

function student(text: string): Message {
  return { role: "user", content: text, timestamp: 0 } as unknown as Message;
}

describe("socratic mode registry", () => {
  it("six postures: probing, challenging, confirming, thinking, summarizing, lookup", () => {
    expect([...SOCRATIC_MODES]).toEqual(["probing", "challenging", "confirming", "thinking", "summarizing", "lookup"]);
  });

  for (const lang of LANGS) {
    it(`every mode has a title, a description and a non-empty skill in ${lang}`, () => {
      for (const mode of SOCRATIC_MODES) {
        expect(MODE_TITLES[mode][lang]).toBeTruthy();
        expect(MODE_DESCRIPTIONS[mode][lang]).toBeTruthy();
        expect(MODE_SKILLS[mode][lang].startsWith("# ")).toBe(true);
      }
      const opening = { zh: "你", en: "You are", es: "Eres", ja: "あなたは" };
      expect(MODE_ROOTS[lang].startsWith(opening[lang])).toBe(true);
    });
  }

  it("isSocraticMode guards the boundary", () => {
    expect(isSocraticMode("probing")).toBe(true);
    expect(isSocraticMode("vibes")).toBe(false);
    expect(isSocraticMode(42)).toBe(false);
  });
});

describe("socratic modes keep the debate on topic (#910)", () => {
  const rules = {
    zh: {
      flow: "對話流程",
      special: "特殊情況",
      background: /哲學概念或名詞.*thinking.*現實世界事實.*lookup/,
      anchor: /追問與挑戰.*本辯題.*當前案例.*一個條件/,
      switchTopic: "學生想討論別的議題",
      redirect: /不跟著換題.*不呼叫 `report_violation`.*回到剛才的/s,
      variants: "使用案例變體時",
      reject: /另一個經典思想實驗.*不只一個條件.*不是變體/,
    },
    en: {
      flow: "Flow",
      special: "Special situations",
      background: /thinking.*philosophical concept or term.*real-world fact.*lookup/,
      anchor: /follow-up question and challenge.*debate topic.*current case.*one condition/,
      switchTopic: "The student wants to discuss another subject",
      redirect: /do not switch subjects.*do not call `report_violation`.*return to the previous/s,
      variants: "When using case variants",
      reject: /another classic thought experiment.*more than one condition.*not a variant/,
    },
    ja: {
      flow: "対話の流れ",
      special: "特殊な状況",
      background: /哲学の概念や用語.*thinking.*現実世界の事実.*lookup/,
      anchor: /追加の問いも反論も.*この論題.*現在の事例.*条件を一つだけ/,
      switchTopic: "学生が別の話題で議論したがるとき",
      redirect: /話題を変えず.*`report_violation` も呼び出しません.*直前の問いか反論に戻ります/s,
      variants: "事例の条件を変えるとき",
      reject: /別の古典的な思考実験.*条件が二つ以上.*元の事例の変形には当たりません/,
    },
    es: {
      flow: "Flujo",
      special: "Situaciones especiales",
      background: /thinking.*concepto o término filosófico.*hecho del mundo real.*lookup/,
      anchor: /repregunta y cada desafío.*tema de debate.*caso actual.*una sola condición/,
      switchTopic: "El estudiante quiere tratar otro tema",
      redirect: /no cambies de tema.*no llames a `report_violation`.*vuelve a la pregunta/s,
      variants: "Cuándo usar variantes del caso",
      reject: /otro experimento mental clásico.*más de una condición.*no es una variante/,
    },
  };

  for (const lang of LANGS) {
    const rule = rules[lang];
    const sections = MODE_ROOTS[lang].split(/^## /m);

    it(`keeps probing and challenging tied to the current case in ${lang}`, () => {
      const flow = sections.find((part) => part.startsWith(rule.flow));
      expect(flow).toBeDefined();
      expect(flow).toMatch(rule.anchor);
    });

    it(`redirects a topic switch without reporting it and preserves background questions in ${lang}`, () => {
      const special = sections.find((part) => part.startsWith(rule.special));
      const redirect = special?.split(/^### /m).find((part) => part.startsWith(rule.switchTopic));
      expect(redirect).toBeDefined();
      expect(redirect).toMatch(rule.redirect);
      expect(redirect).toMatch(rule.background);
    });

    it(`rejects a different thought experiment as a variant in the challenging reply in ${lang}`, () => {
      const reply = MODE_SKILLS.challenging[lang];
      const variants = reply.split(/^### /m).find((part) => part.startsWith(rule.variants));
      expect(variants).toBeDefined();
      expect(variants).toMatch(rule.reject);
      expect(variants).toContain(rule.switchTopic);
    });
  }
});

describe("supportive challenges and safe diagrams (#824, #844)", () => {
  const voice = {
    zh: { affirm: "肯定要具體", guidance: "適時肯定與引導", optional: "歸謬法（選用）", old: "歸謬法（預設）" },
    en: {
      affirm: "Affirm specifically",
      guidance: "Affirm and guide at the right moments",
      optional: "Reductio ad absurdum (optional)",
      old: "Reductio ad absurdum (default)",
    },
    ja: {
      affirm: "肯定は具体的に",
      guidance: "適切な場面で肯定し、考えを導く",
      optional: "帰謬法（任意）",
      old: "帰謬法（既定）",
    },
    es: {
      affirm: "Afirma de forma concreta",
      guidance: "Afirma y guía en el momento adecuado",
      optional: "Reducción al absurdo (opcional)",
      old: "Reducción al absurdo (predeterminada)",
    },
  };

  const headings = {
    zh: ["示意圖", "回覆限制", "學生要求非哲學的工作"],
    en: ["Diagrams", "Reply Constraints", "When the student asks for non-philosophical work"],
    es: ["Diagramas", "Límites de las respuestas", "Cuando el estudiante pide trabajo no filosófico"],
    ja: ["図解", "返答の制限", "学生が哲学以外の仕事を求めたとき"],
  } as const;

  const cannotExplain = {
    zh: "「學生承認說不出理由」",
    en: '"The student admits they cannot give a reason"',
    es: "«El estudiante admite que no puede dar una razón»",
    ja: "「学生が理由を説明できないと認めたとき」",
  };

  for (const lang of LANGS) {
    const rules = voice[lang];
    it(`affirms concrete progress, guides and makes reductio optional in ${lang}`, () => {
      expect(MODE_ROOTS[lang]).toContain(rules.affirm);
      expect(MODE_SKILLS.challenging[lang]).toContain(rules.guidance);
      expect(MODE_SKILLS.challenging[lang]).toContain(rules.optional);
      expect(MODE_SKILLS.challenging[lang]).not.toContain(rules.old);
    });

    it(`directs a student who cannot give a reason to the thinking instructions in ${lang}`, () => {
      const reference = cannotExplain[lang];
      const heading = `### ${reference.slice(1, -1)}`;
      expect(MODE_ROOTS[lang].split("\n")).toContain(heading);
      expect(MODE_SKILLS.thinking[lang].split("\n")).toContain(heading);
      expect(MODE_SKILLS.challenging[lang]).toContain(reference);
    });

    it(`preserves the complete diagram safety contract in ${lang}`, () => {
      const diagram = (prompt: string) =>
        prompt
          .split(/^## /m)
          .find((section) => section.includes("<svg xmlns="))
          ?.trim();
      const expected = diagram(SOCRATES_PROMPTS[lang]);
      expect(expected).toContain("<script>");
      expect(expected).toContain("viewBox");
      expect(diagram(MODE_ROOTS[lang])).toBe(expected);
    });

    it(`links the diagram rules to the reply limits and off-topic instructions in ${lang}`, () => {
      const [diagram, limits, offTopic] = headings[lang];
      const root = MODE_ROOTS[lang];
      const lines = root.split("\n");
      expect(lines).toContain(`## ${limits}`);
      expect(lines).toContain(`### ${offTopic}`);
      expect(lines.some((line) => line.includes("`report_violation`") && line.includes(offTopic))).toBe(true);
      const sections = root.split(/^## /m);
      const constraints = sections.find((section) => section.startsWith(`${limits}\n`));
      const diagrams = sections.find((section) => section.startsWith(`${diagram}\n`));
      expect(constraints).toContain(diagram);
      expect(diagrams).toContain(limits);
      expect(diagrams).toContain(offTopic);
    });
  }
});

describe("Japanese mode instructions", () => {
  it("recognizes platform markers, renews the mode each turn and prioritizes student safety", () => {
    expect(MODE_ROOTS.ja).toContain("〔回答言語：…〕");
    expect(MODE_ROOTS.ja).toContain("## Topic:");
    expect(MODE_ROOTS.ja).toMatch(/返答のたびに.*`set_mode`/);
    expect(MODE_ROOTS.ja).toMatch(/自分を傷つけたい.*反論も問いかけも止めます.*いのちの電話/s);
    expect(MODE_ROOTS.ja).toContain("日本以外");
  });

  const instructions = {
    probing: /自分の言葉で判断と少なくとも一つの理由.*challenging/,
    challenging: /学生が立場を変えたら.*新しい立場に反対/,
    confirming: /学生自身が使った言葉だけ.*新しい概念を加えてはいけません/s,
    thinking: /理由を説明できない.*代わりに答え.*手がかり/s,
    summarizing: /三つ未満.*`propose_conclusion`.*〔議論を終える〕/s,
    lookup: /`web_search` は学生が挙げた事実の確認にだけ.*反論の材料を探す.*しません/,
  };

  for (const mode of SOCRATIC_MODES) {
    it(`delivers the Japanese ${mode} guidance to the model`, () => {
      const messages = [
        student("なぜですか？"),
        assistantWithSetMode(mode, 1),
        setModeToolResult("call-1", modeSkillReply(mode, "ja"), 2),
      ];
      const request = extractModeSkillHistory(messages, "ja");
      expect(request.at(-1)).toMatchObject({ content: [{ text: expect.stringMatching(instructions[mode]) }] });
    });
  }
});

describe("set_mode tool reply: the load mechanism", () => {
  for (const lang of LANGS) {
    it(`stores a compact declaration and injects only the selected instructions in ${lang}`, () => {
      expect(MODE_ROOTS[lang].split("\n")).not.toContain(`## ${SOCRATES_MODE_NAMES[lang]}`);
      for (const mode of SOCRATIC_MODES) {
        const reply = modeSkillReply(mode, lang);
        expect(reply).toBe(MODE_TITLES[mode][lang]);
        const transcript = [student("hi"), assistantWithSetMode(mode, 1), setModeToolResult("call-1", reply, 2)];
        const request = extractModeSkillHistory(transcript, lang);
        expect(request.at(-1)).toMatchObject({ content: [{ type: "text", text: MODE_SKILLS[mode][lang] }] });
        expect(transcript.at(-1)).toMatchObject({ content: [{ type: "text", text: reply }] });
        expect(extractModeSkillHistory(request, lang)).toEqual(request);
      }
    });
  }

  it("rejects an unknown mode at the pure core, not just the schema", () => {
    expect(() => modeSkillReply("vibes" as never, "zh")).toThrow(TypeError);
  });
});

describe("current mode is a fact of the transcript, not a stored machine", () => {
  it("returns null before any set_mode call", () => {
    expect(currentModeOf([])).toBeNull();
    expect(currentModeOf([student("hi"), assistantWithOtherTool(1)])).toBeNull();
  });

  it("never reuses the previous mode if this turn omitted the declaration", () => {
    const messages = [student("hi"), assistantWithSetMode("probing", 1), student("why?"), assistantWithOtherTool(2)];
    expect(currentModeOf(messages)).toBeNull();
  });

  it("derives from the last set_mode call", () => {
    const messages = [student("hi"), assistantWithSetMode("probing", 1), assistantWithSetMode("challenging", 2)];
    expect(currentModeOf(messages)).toBe("challenging");
  });

  it("does not count failed declarations as a selected posture", () => {
    const failed = { ...setModeToolResult("call-1", "invalid mode", 2), isError: true };
    expect(currentModeOf([student("next"), assistantWithSetMode("probing", 1), failed])).toBeNull();
  });

  it("ignores other tool calls and invalid mode arguments", () => {
    const messages = [
      assistantWithSetMode("confirming", 1),
      assistantWithOtherTool(2),
      assistantWithSetMode("vibes", 3),
    ];
    expect(currentModeOf(messages)).toBe("confirming");
  });

  it("rewind: dropping later messages falls back to the earlier mode for free", () => {
    const full = [student("hi"), assistantWithSetMode("probing", 1), assistantWithSetMode("summarizing", 2)];
    expect(currentModeOf(full)).toBe("summarizing");
    expect(currentModeOf(full.slice(0, 2))).toBe("probing");
  });
});

describe("skill extraction: injected before the reply, withdrawn after (#717)", () => {
  const FULL = "# Mode: challenging\n...legacy skill body...";
  const turn = (mode: string, at: number): Message[] => [
    assistantWithSetMode(mode, at),
    setModeToolResult(`call-${at}`, FULL, at + 1),
  ];
  const traceOf = (messages: readonly Message[], callId: string): string =>
    JSON.stringify(messages.find((m) => (m as { toolCallId?: string }).toolCallId === callId));

  it("reloads only the latest skill from legacy transcripts, withdrawing earlier results", () => {
    const messages = [student("hi"), ...turn("probing", 1), student("因為五個人比一個人多"), ...turn("challenging", 3)];
    const extracted = extractModeSkillHistory(messages, "zh");
    expect(traceOf(extracted, "call-1")).toContain("已抽離");
    expect(extracted.at(-1)).toMatchObject({ content: [{ text: MODE_SKILLS.challenging.zh }] });
  });

  it("withdraws every earlier set_mode result into a one-line trace naming the mode", () => {
    const messages = [
      student("hi"),
      ...turn("probing", 1),
      student("answer"),
      ...turn("challenging", 3),
      student("answer again"),
      ...turn("summarizing", 5),
    ];
    const extracted = extractModeSkillHistory(messages, "zh");
    const trace1 = traceOf(extracted, "call-1");
    expect(trace1).toContain("已抽離");
    expect(trace1).toContain("probing");
    expect(trace1).not.toContain("legacy skill body");
    expect(traceOf(extracted, "call-3")).toContain("challenging");
    expect(extracted.at(-1)).toMatchObject({ content: [{ text: MODE_SKILLS.summarizing.zh }] });
  });

  it("withdraws in the reader's language too", () => {
    const messages = [student("hi"), ...turn("probing", 1), ...turn("challenging", 3)];
    expect(traceOf(extractModeSkillHistory(messages, "en"), "call-1")).toContain("have been withdrawn");
    expect(traceOf(extractModeSkillHistory(messages, "es"), "call-1")).toContain("se han retirado");
    expect(traceOf(extractModeSkillHistory(messages, "ja"), "call-1")).toContain("指示は取り下げられました");
  });

  it("withdraws all previous skills before the next declaration even with a long history", () => {
    const previous = Array.from({ length: 250 }, (_, index) => [student("hi"), ...turn("probing", index)]).flat();
    const messages = [...previous, student("next")];
    const request = extractModeSkillHistory(messages, "en");
    expect(request).toHaveLength(messages.length);
    expect(JSON.stringify(request)).not.toContain("legacy skill body");
    expect(
      request.every((message) => message.role !== "toolResult" || JSON.stringify(message.content).length < 100),
    ).toBe(true);
    expect(JSON.stringify(request)).not.toContain(MODE_SKILLS.probing.en.slice(0, 20));
    const reused = extractModeSkillHistory([...messages, ...turn("confirming", 1)], "en");
    expect(reused.at(-1)).toMatchObject({ content: [{ text: MODE_SKILLS.confirming.en }] });
    expect(reused[5]).toEqual(request[5]);
  });

  it("leaves tool failures readable and ignores unpaired results", () => {
    const failed = { ...setModeToolResult("call-4", "invalid tool input", 5), isError: true };
    const messages = [
      student("hi"),
      ...turn("thinking", 1),
      assistantWithSetMode("lookup", 4),
      failed,
      setModeToolResult("unknown", FULL, 6),
    ];
    const request = extractModeSkillHistory(messages, "en");
    expect(request[2]).toMatchObject({ content: [{ text: MODE_SKILLS.thinking.en }] });
    expect(request[4]).toEqual(failed);
    expect(traceOf(request, "unknown")).not.toContain("legacy skill body");
  });

  it("leaves the transcript untouched before any set_mode call", () => {
    const messages = [student("hi"), assistantWithOtherTool(1)];
    expect(extractModeSkillHistory(messages, "zh")).toEqual(messages);
  });

  it("trace still reads as withdrawn when the recorded arguments were invalid", () => {
    const messages = [
      student("hi"),
      assistantWithSetMode("vibes", 1),
      setModeToolResult("call-1", FULL, 2),
      ...turn("challenging", 3),
    ];
    const trace = traceOf(extractModeSkillHistory(messages, "zh"), "call-1");
    expect(trace).toContain("已抽離");
    expect(trace).not.toContain("legacy skill body");
  });
});

describe("advertise menu comes from the registry, not the md assets", () => {
  it("lists all six modes with titles and descriptions", () => {
    const menu = modeMenu("zh");
    expect(menu).toContain(`## ${SOCRATES_MODE_NAMES.zh}`);
    for (const mode of SOCRATIC_MODES) {
      expect(menu).toContain(MODE_TITLES[mode].zh);
      expect(menu).toContain(MODE_DESCRIPTIONS[mode].zh);
    }
  });
});

describe("missing mode telemetry", () => {
  it("warns once without logging student content or marking a previous declaration as current", async () => {
    const hooks = modeSkillExtractionHook(() => "en").handlers as Partial<GenerationHooks>;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const entries = vi.fn().mockResolvedValue({
        items: [{ model: [student("sensitive"), assistantWithSetMode("thinking", 1), student("private")] }],
      });
      const api = { entries } as unknown as HookApi;
      const summary: RunSummary = { reason: "answer", first: 1 as EntryId, last: 3 as EntryId, answer: 3 as EntryId };
      await hooks.afterRun?.(summary, api, BACKGROUND_CONTEXT);
      expect(warn).toHaveBeenCalledExactlyOnceWith("[socrates-mode] answer without set_mode");
      const valid = [student("next"), assistantWithSetMode("lookup", 2), setModeToolResult("call-2", "lookup", 3)];
      entries.mockResolvedValue({ items: [{ model: valid }] });
      await hooks.afterRun?.(summary, api, BACKGROUND_CONTEXT);
      await hooks.afterRun?.({ ...summary, reason: "terminate" }, api, BACKGROUND_CONTEXT);
      expect(entries).toHaveBeenCalledTimes(2);
      expect(warn).toHaveBeenCalledTimes(1);
    } finally {
      warn.mockRestore();
    }
  });
});

describe("set_mode records a transcript fact", () => {
  type EntryWrite = { kind: string; data: unknown };
  type AdmitSubmission = { type: string; entry: EntryWrite };

  function apiOf(submissions: AdmitSubmission[]) {
    return {
      conversationId: 7,
      conversation: async () => ({
        admit: async (_tx: unknown, submission: AdmitSubmission) => {
          submissions.push(submission);
        },
      }),
      commit: async (change: (tx: never) => Promise<void> | unknown) => {
        await change(null as never);
      },
    };
  }

  it("admits an app.socrates_mode entry with the declared mode on every call", async () => {
    const submissions: AdmitSubmission[] = [];
    const tool = createSetModeTool(() => "zh");
    await tool.execute({ mode: "probing" }, apiOf(submissions) as never, BACKGROUND_CONTEXT);
    await tool.execute({ mode: "challenging" }, apiOf(submissions) as never, BACKGROUND_CONTEXT);
    expect(submissions).toEqual([
      { type: "write", entry: { kind: "app.socrates_mode", data: { mode: "probing" } } },
      { type: "write", entry: { kind: "app.socrates_mode", data: { mode: "challenging" } } },
    ]);
  });

  it("still returns the mode skill reply so the conversation flows unchanged", async () => {
    const submissions: AdmitSubmission[] = [];
    const tool = createSetModeTool(() => "zh");
    const result = await tool.execute({ mode: "summarizing" }, apiOf(submissions) as never, BACKGROUND_CONTEXT);
    const text = result?.output?.[0];
    expect(text && text.type === "text" && typeof text.text === "string" && text.text.length > 0).toBe(true);
  });
});
