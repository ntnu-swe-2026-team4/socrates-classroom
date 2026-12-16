import type { Message } from "@earendil-works/pi-ai";
import { LANGUAGES } from "@socrates/contract";
import { describe, expect, it } from "vitest";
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
      expect(
        MODE_ROOTS[lang].startsWith("You are") ||
          MODE_ROOTS[lang].startsWith("你") ||
          MODE_ROOTS[lang].startsWith("Eres"),
      ).toBe(true);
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
      flow: "Flow",
      special: "Special situations",
      background: /thinking.*philosophical concept or term.*real-world fact.*lookup/,
      anchor: /follow-up question and challenge.*debate topic.*current case.*one condition/,
      switchTopic: "The student wants to discuss another subject",
      redirect: /do not switch subjects.*do not call `report_violation`.*return to the previous/s,
      variants: "When using case variants",
      reject: /another classic thought experiment.*more than one condition.*not a variant/,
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
      const reply = modeSkillReply("challenging", lang);
      const variants = reply.split(/^### /m).find((part) => part.startsWith(rule.variants));
      expect(variants).toBeDefined();
      expect(variants).toMatch(rule.reject);
      expect(variants).toContain(rule.switchTopic);
    });
  }
});

describe("set_mode tool reply: the load mechanism", () => {
  for (const lang of LANGS) {
    it(`loads the declared mode's full skill plus the menu of the others in ${lang}`, () => {
      for (const mode of SOCRATIC_MODES) {
        const reply = modeSkillReply(mode, lang);
        expect(reply).toContain(MODE_SKILLS[mode][lang]);
        const menu = reply.slice(reply.indexOf(`## ${SOCRATES_MODE_NAMES[lang]}`));
        expect(menu).not.toContain(MODE_DESCRIPTIONS[mode][lang]);
        for (const other of SOCRATIC_MODES) {
          if (other === mode) continue;
          expect(menu).toContain(MODE_TITLES[other][lang]);
          expect(menu).toContain(MODE_DESCRIPTIONS[other][lang]);
        }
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

  it("derives from the last set_mode call", () => {
    const messages = [student("hi"), assistantWithSetMode("probing", 1), assistantWithSetMode("challenging", 2)];
    expect(currentModeOf(messages)).toBe("challenging");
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
  const FULL = "# Mode: challenging\n...full instructions...";
  const turn = (mode: string, at: number): Message[] => [
    assistantWithSetMode(mode, at),
    setModeToolResult(`call-${at}`, FULL, at + 1),
  ];
  const traceOf = (messages: readonly Message[], callId: string): string =>
    JSON.stringify(messages.find((m) => (m as { toolCallId?: string }).toolCallId === callId));

  it("keeps the latest set_mode result intact and withdraws the earlier one", () => {
    const messages = [student("hi"), ...turn("probing", 1), student("因為五個人比一個人多"), ...turn("challenging", 3)];
    const extracted = extractModeSkillHistory(messages, "zh");
    expect(traceOf(extracted, "call-1")).toContain("已抽離");
    expect(traceOf(extracted, "call-3")).toContain("full instructions");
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
    expect(trace1).not.toContain("full instructions");
    expect(traceOf(extracted, "call-3")).toContain("challenging");
    expect(traceOf(extracted, "call-5")).toContain("full instructions");
  });

  it("withdraws in the reader's language too", () => {
    const messages = [student("hi"), ...turn("probing", 1), ...turn("challenging", 3)];
    expect(traceOf(extractModeSkillHistory(messages, "en"), "call-1")).toContain("have been withdrawn");
    expect(traceOf(extractModeSkillHistory(messages, "es"), "call-1")).toContain("se han retirado");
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
    expect(trace).not.toContain("full instructions");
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

  it("the wrap-up menu excludes the mode being left", () => {
    const menu = modeMenu("en", "challenging");
    expect(menu).not.toContain(MODE_DESCRIPTIONS.challenging.en);
    expect(menu).toContain(MODE_TITLES.summarizing.en);
  });
});
