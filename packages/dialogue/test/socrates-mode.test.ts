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
  isSocraticMode,
  modeAnnotation,
  modeMenu,
  modeSkillReply,
  withModeNoteOnLastStudentMessage,
} from "../src/extensions/socrates-mode/modes";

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

describe("per-turn annotation: a simple narration of the current mode", () => {
  it("narrates the mode and the reload path", () => {
    expect(modeAnnotation("probing", "zh")).toContain("當前模式");
    expect(modeAnnotation("probing", "zh")).toContain("set_mode");
    expect(modeAnnotation("challenging", "en")).toContain("Current mode: challenging");
    expect(modeAnnotation("lookup", "es")).toContain("Modo actual");
  });

  it("appends the note to the last student message once a mode is set", () => {
    const messages = [student("五個人比一個人多"), assistantWithSetMode("challenging", 1), student("可是公平很重要")];
    const [last] = [...withModeNoteOnLastStudentMessage(messages, "zh")].reverse();
    const note = last?.role === "user" && typeof last.content === "string" ? last.content : "";
    expect(note).toContain("〔當前模式：");
    expect(note.endsWith("〕")).toBe(true);
  });

  it("adds nothing before any set_mode call", () => {
    const messages = [student("hi")];
    expect(withModeNoteOnLastStudentMessage(messages, "zh")).toEqual(messages);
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
