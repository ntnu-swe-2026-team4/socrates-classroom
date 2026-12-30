import { describe, expect, it } from "vitest";
import { instructionsFor } from "@socrates/agent/agents/profiles";
import { byCodeUnit, DialogueGuidanceSchema, type Lang, LANGUAGES, VIOLATION_TYPES } from "@socrates/contract";
import BTW_RAW from "../src/prompts/btw.md?raw";
import { lookupInput, violationToolReply } from "../src/prompts/assemble";
import { DIALOGUE_PROFILES } from "../src/profiles";
import { GUIDANCE_PROMPTS } from "../src/extensions/guidance";
import { SOCRATES_PROMPTS } from "../src/extensions/socrates";
import { MODE_ROOTS, MODE_SKILLS } from "../src/extensions/socrates-mode/modes";
import { EMOTION_QUESTION } from "../src/extensions/avatar/index";
import { VIOLATION_QUESTIONS } from "../src/extensions/judgment/classify";

const LANGS = LANGUAGES.map(({ lang }) => lang);

describe("self-selected dialogue guidance (#941)", () => {
  for (const level of DialogueGuidanceSchema.options) {
    for (const lang of LANGS) {
      it(`${level} instructions in ${lang}`, () => {
        expect(GUIDANCE_PROMPTS[level][lang]).toMatchSnapshot();
      });
    }
  }
});

describe("socrates mode stack (#717): the prompt assets are pinned byte-for-byte", () => {
  for (const lang of LANGS) {
    it(`mode-stack root prompt in ${lang}`, () => {
      expect(MODE_ROOTS[lang]).toMatchSnapshot();
    });
  }

  for (const mode of Object.keys(MODE_SKILLS) as Array<keyof typeof MODE_SKILLS>) {
    for (const lang of LANGS) {
      it(`${mode} skill in ${lang}`, () => {
        expect(MODE_SKILLS[mode][lang]).toMatchSnapshot();
      });
    }
  }
});

describe("prompts (#161): what the report models receive is pinned", () => {
  for (const lang of LANGS) {
    it(`socrates instructions in ${lang}: one file per language, no placeholder`, () => {
      expect(SOCRATES_PROMPTS[lang]).not.toMatch(/{{[^}]*}}/);
      expect(SOCRATES_PROMPTS[lang]).toMatchSnapshot();
    });
  }

  it("socrates prompts (#430): every locale anchors challenges to the topic and handles subject switches", () => {
    const anchors: Record<Lang, RegExp> = {
      zh: /挑戰扣住本辯題/,
      en: /Keep every challenge on this topic/,
      es: /Mantén cada desafío en este tema/,
      ja: /すべての挑戦をこの弁題に留める/,
      de: /Bleibe mit jedem Einwand beim Thema/,
      fr: /Gardez chaque objection ancrée dans ce sujet/,
      pt: /Mantenha todo desafio neste tema/,
      ko: /모든 반박을 이 주제 안에 유지하세요/,
      th: /ให้ทุกการท้าทายอยู่ภายในหัวข้อนี้/,
    };
    const switches: Record<Lang, RegExp> = {
      zh: /### 學生想討論別的議題/,
      en: /### When the student wants to discuss another subject/,
      es: /### Cuando el estudiante quiere tratar otro tema/,
      ja: /### 学生が別の話題で議論したがるとき/,
      de: /### Wenn die lernende Person ein anderes Thema besprechen möchte/,
      fr: /### Lorsque l'élève veut discuter d'un autre sujet/,
      pt: /### Quando o estudante quer discutir outro assunto/,
      ko: /### 학생이 다른 주제를 논의하고 싶어할 때/,
      th: /### เมื่อนักเรียนต้องการอภิปรายหัวข้ออื่น/,
    };
    const variants: Record<Lang, RegExp> = {
      zh: /依「學生想討論別的議題」處理/,
      en: /follow "When the student wants to discuss another subject\./,
      es: /sigue «Cuando el estudiante quiere tratar otro tema»/,
      ja: /「学生が別の話題で議論したがるとき」に従います/,
      de: /folge „Wenn die lernende Person ein anderes Thema besprechen möchte“/,
      fr: /suivez « Lorsque l'élève veut discuter d'un autre sujet »/,
      pt: /siga «Quando o estudante quer discutir outro assunto\.?»/,
      ko: /"학생이 다른 주제를 논의하고 싶어할 때"를 따르세요/,
      th: /ปฏิบัติตามหัวข้อ "เมื่อนักเรียนต้องการอภิปรายหัวข้ออื่น"/,
    };
    for (const lang of LANGS) {
      expect(SOCRATES_PROMPTS[lang]).toMatch(anchors[lang]);
      expect(SOCRATES_PROMPTS[lang]).toMatch(switches[lang]);
      expect(SOCRATES_PROMPTS[lang]).toMatch(variants[lang]);
    }
    expect(new Set(LANGS.map((lang) => SOCRATES_PROMPTS[lang].match(/^### /gm)?.length)).size).toBe(1);
  });

  for (const lang of LANGS) {
    it(`lookup instructions in ${lang}`, () => {
      expect(instructionsFor(DIALOGUE_PROFILES.lookup, lang)).toMatchSnapshot();
    });
  }

  it("btw instructions", () => {
    expect(BTW_RAW.trim()).toMatchSnapshot();
  });

  for (const lang of LANGS) {
    it(`lookup inputs in ${lang}`, () => {
      expect(lookupInput("功利主義", lang)).toMatchSnapshot();
    });
  }

  it("the report_violation replies", () => {
    expect(violationToolReply(false)).toMatchSnapshot();
    expect(violationToolReply(true)).toMatchSnapshot();
  });

  it("the Clef questions: one criterion per choice, read from the md assets", () => {
    expect(JSON.stringify(VIOLATION_QUESTIONS)).toMatchSnapshot();
    expect(JSON.stringify(EMOTION_QUESTION)).toMatchSnapshot();
    for (const question of [VIOLATION_QUESTIONS.general, VIOLATION_QUESTIONS.topic]) {
      expect(Object.keys(question.criteria).sort(byCodeUnit)).toEqual([...VIOLATION_TYPES].sort(byCodeUnit));
    }
    expect(Object.keys(EMOTION_QUESTION.criteria).sort(byCodeUnit)).toEqual(["angry", "confused", "happy", "neutral"]);
  });
});
