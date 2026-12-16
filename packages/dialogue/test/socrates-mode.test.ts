import type { Message } from "@earendil-works/pi-ai";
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
import { createSetModeTool } from "../src/extensions/socrates-mode";

const LANGS = ["zh", "en", "es"] as const;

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

describe("set_mode records a transcript fact", () => {
  interface AdmitSink {
    admit: (entry: { kind: string; data: unknown }) => Promise<void>;
  }

  function sinkOf(admits: Array<{ kind: string; data: unknown }>): AdmitSink {
    return {
      admit: async (entry) => {
        admits.push(entry);
      },
    };
  }

  it("admits an app.socrates_mode entry with the declared mode on every call", async () => {
    const admits: Array<{ kind: string; data: unknown }> = [];
    const tool = createSetModeTool(() => "zh", sinkOf(admits));
    await tool.execute({ mode: "probing" }, undefined as never, undefined as never);
    await tool.execute({ mode: "challenging" }, undefined as never, undefined as never);
    expect(admits).toEqual([
      { kind: "app.socrates_mode", data: { mode: "probing" } },
      { kind: "app.socrates_mode", data: { mode: "challenging" } },
    ]);
  });

  it("still returns the mode skill reply so the conversation flows unchanged", async () => {
    const tool = createSetModeTool(() => "zh", sinkOf([]));
    const result = await tool.execute({ mode: "summarizing" }, undefined as never, undefined as never);
    const text = result?.output?.[0];
    expect(text && text.type === "text" && typeof text.text === "string" && text.text.length > 0).toBe(true);
  });
});
