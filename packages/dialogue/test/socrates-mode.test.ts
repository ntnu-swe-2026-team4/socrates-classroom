import { BACKGROUND_CONTEXT } from "@earendil-works/chord/context";
import type { Message } from "@earendil-works/pi-ai";
import { getCurrentSystemPrompt, getCurrentTools } from "@earendil-works/pi-ai/utils/transcript";
import type { EntryRecord, GenerationHooks, HookApi } from "@earendil-works/pi-durable";
import { LANGUAGES } from "@socrates/contract";
import { describe, expect, it } from "vitest";
import { SOCRATES_PROMPTS } from "../src/extensions/socrates";
import { SET_MODE_TOOL, createSetModeTool, modeSkillExtractionHook } from "../src/extensions/socrates-mode";
import {
  DEFAULT_INITIAL_MODE,
  MODE_DESCRIPTIONS,
  MODE_ROOTS,
  MODE_SKILLS,
  MODE_TITLES,
  SOCRATES_MODE_NAMES,
  SET_MODE_TOOL_NAME,
  SOCRATIC_MODES,
  activeModeOf,
  currentModeOf,
  extractModeSkillHistory,
  isSocraticMode,
  modeMenu,
  modeOfEntries,
  modeSkillReply,
  modeSwitchHint,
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

function assistantText(text: string, timestamp: number): Message {
  return {
    role: "assistant",
    content: [{ type: "text", text }],
    api: "openai-responses",
    provider: "test",
    model: "test-model",
    timestamp,
  } as unknown as Message;
}

function systemWithTools(): Message {
  const tools = [
    { name: SET_MODE_TOOL_NAME, description: "switch mode", parameters: { type: "object", properties: {} } },
    { name: "report_violation", description: "report", parameters: { type: "object", properties: {} } },
  ];
  return { role: "system", content: "root", toolsAdded: tools, timestamp: 0 } as unknown as Message;
}

function hookApiOf(entries: readonly EntryRecord[] = []): HookApi {
  return {
    entries: async () => ({ items: entries }),
  } as unknown as HookApi;
}

function modeEntry(id: number, mode: string): EntryRecord {
  return { id, conversationId: 1, kind: "app.socrates_mode", data: { mode } } as unknown as EntryRecord;
}

async function runModeHook(
  messages: readonly Message[],
  lang: (typeof LANGS)[number],
  entries: readonly EntryRecord[] = [],
): Promise<readonly Message[]> {
  const hooks = modeSkillExtractionHook(() => lang).handlers as Partial<GenerationHooks>;
  const result = await hooks.beforeRequest?.({ messages }, hookApiOf(entries), BACKGROUND_CONTEXT);
  return result?.messages ?? [];
}

function allTextOf(messages: readonly Message[]): string {
  return messages
    .map((message) => {
      const content = message.content;
      if (typeof content === "string") return content;
      return content.flatMap((part) => (part.type === "text" ? [part.text] : [])).join("");
    })
    .join("\n");
}

describe("socratic mode registry", () => {
  it("six postures: probing, challenging, confirming, thinking, summarizing, lookup", () => {
    expect([...SOCRATIC_MODES]).toEqual(["probing", "challenging", "confirming", "thinking", "summarizing", "lookup"]);
    expect(DEFAULT_INITIAL_MODE).toBe("probing");
  });

  for (const lang of LANGS) {
    it(`every mode has a title, a description and a non-empty skill in ${lang}`, () => {
      for (const mode of SOCRATIC_MODES) {
        expect(MODE_TITLES[mode][lang]).toBeTruthy();
        expect(MODE_DESCRIPTIONS[mode][lang]).toBeTruthy();
        expect(MODE_SKILLS[mode][lang].startsWith("# ")).toBe(true);
      }
      const opening = {
        zh: "你",
        en: "You are",
        es: "Eres",
        ja: "あなたは",
        de: "Du bist",
        fr: "Vous êtes",
        pt: "Você é",
        ko: "당신은",
        th: "คุณคือ",
      };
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
    de: {
      flow: "Ablauf",
      special: "Besondere Situationen",
      background: /philosophische.*Konzept|Begriff.*thinking.*reale.*lookup|lookup/s,
      anchor: /Nachfrage.*Einwand|Debattenthema|aktuellen Fall|einzige.*Bedingung/s,
      switchTopic: "Die lernende Person möchte ein anderes Thema besprechen",
      redirect: /`report_violation`.*nicht/is,
      variants: "Fallvarianten verwenden",
      reject: /anderes klassisches Gedankenexperiment.*mehr als eine Bedingung.*keine Variante/,
    },
    fr: {
      flow: "Déroulement",
      special: "Situations particulières",
      background: /thinking.*concept|lookup/s,
      anchor: /sujet de débat|cas actuel|une seule condition/s,
      switchTopic: "L'élève veut discuter d'un autre sujet",
      redirect: /`report_violation`/s,
      variants: "Utiliser des variantes de cas",
      reject: /expérience de pensée classique|plus d'une condition|pas une variante/i,
    },
    pt: {
      flow: "Fluxo",
      special: "Situações especiais",
      background: /thinking.*lookup/s,
      anchor: /tema de debate|caso atual|uma única condição|uma condição/s,
      switchTopic: "O estudante quer discutir outro assunto",
      redirect: /`report_violation`/s,
      variants: "Ao usar variantes do caso",
      reject: /outro experimento mental clássico|mais de uma condição|não é uma variante/i,
    },
    ko: {
      flow: "흐름",
      special: "특수 상황",
      background: /thinking.*lookup|lookup.*thinking/s,
      anchor: /토론 주제|현재 사례|조건 하나/s,
      switchTopic: "학생이 다른 주제를 논의하고 싶어할 때",
      redirect: /`report_violation`/s,
      variants: "사례 변형을 사용할 때",
      reject: /고전적 사고실험|조건 하나|변형/s,
    },
    th: {
      flow: "ขั้นตอนการดำเนินงาน",
      special: "สถานการณ์พิเศษ",
      background: /thinking.*lookup|lookup.*thinking/s,
      anchor: /หัวข้อการโต้วาที|กรณีปัจจุบัน|เงื่อนไขเดียว/s,
      switchTopic: "นักเรียนต้องการอภิปรายหัวข้ออื่น",
      redirect: /`report_violation`/s,
      variants: "เมื่อใช้กรณีแปรผัน",
      reject: /การทดลองทางความคิด|เงื่อนไขเดียว/s,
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
    de: {
      affirm: "Bestätige konkret",
      guidance: "Die Gegenposition einnehmen sowie bestätigen und begleiten",
      optional: "Reductio ad absurdum (optional)",
      old: "Reductio ad absurdum (Standard)",
    },
    fr: {
      affirm: "Valorisez",
      guidance: "Adopter la position opposée, tout en valorisant et en guidant",
      optional: "Réduction à l'absurde (facultative)",
      old: "Réduction à l'absurde (par défaut)",
    },
    pt: {
      affirm: "afirma e orienta",
      guidance: "Assuma o lado oposto, mas também afirme e oriente",
      optional: "Redução ao absurdo (opcional)",
      old: "Redução ao absurdo (padrão)",
    },
    ko: {
      affirm: "구체적으로 인정하세요",
      guidance: "반대 입장에 서되, 인정과 안내도 함께하기",
      optional: "귀류법(선택 사항)",
      old: "귀류법(기본)",
    },
    th: {
      affirm: "ให้การยอมรับและชี้แนะ",
      guidance: "ยืนอยู่ฝ่ายตรงข้าม พร้อมให้การยอมรับและชี้แนะ",
      optional: "การพิสูจน์โดยนำไปสู่ข้อขัดแย้ง (ทางเลือก)",
      old: "การพิสูจน์โดยนำไปสู่ข้อขัดแย้ง (ค่าเริ่มต้น)",
    },
  };

  const headings = {
    zh: ["示意圖", "回覆限制", "學生要求非哲學的工作"],
    en: ["Diagrams", "Reply Constraints", "When the student asks for non-philosophical work"],
    es: ["Diagramas", "Límites de las respuestas", "Cuando el estudiante pide trabajo no filosófico"],
    ja: ["図解", "返答の制限", "学生が哲学以外の仕事を求めたとき"],
    de: ["Diagramme", "Vorgaben für Antworten", "Wenn die lernende Person nicht-philosophische Arbeit verlangt"],
    fr: ["Schémas", "Contraintes de réponse", "Lorsque l'élève demande un travail non philosophique"],
    pt: ["Diagramas", "Restrições de resposta", "Quando o estudante pede trabalho não filosófico"],
    ko: ["도표", "답변 제약", "학생이 철학과 무관한 작업을 요청할 때"],
    th: ["แผนภาพ", "ข้อจำกัดในการตอบ", "เมื่อนักเรียนขอให้ทำงานที่ไม่ใช่ปรัชญา"],
  } as const;

  const cannotExplain = {
    zh: "「學生承認說不出理由」",
    en: '"The student admits they cannot give a reason"',
    es: "«El estudiante admite que no puede dar una razón»",
    ja: "「学生が理由を説明できないと認めたとき」",
    de: "„Die lernende Person gibt zu, keinen Grund nennen zu können“",
    fr: "« L'élève admet ne pas pouvoir donner de raison »",
    pt: "«O estudante admite que não consegue dar uma razão»",
    ko: '"학생이 이유를 말할 수 없다고 인정할 때"',
    th: '"นักเรียนยอมรับว่าไม่สามารถให้เหตุผลได้"',
  };

  const proactiveDiagram = {
    zh: "主動使用 SVG 示意圖",
    en: "Use SVG diagrams proactively",
    es: "Usa diagramas SVG de forma proactiva",
    ja: "積極的に SVG の図を使います",
    de: "Nutze SVG-Diagramme proaktiv",
    fr: "Utilisez des schémas SVG de manière proactive",
    pt: "Use diagramas SVG de forma proativa",
    ko: "SVG 도표를 적극적으로 활용하세요",
    th: "ใช้แผนภาพ SVG เชิงรุก",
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
      const heading = `### ${reference.slice(1, -1).trim()}`;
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
      expect(expected).toContain('<rect x="0" y="0" width="640" height="400" fill="#ffffff"/>');
      expect(expected).toContain("#1a1a1a");
      expect(diagram(MODE_ROOTS[lang])).toBe(expected);
    });

    it(`proactively encourages diagrams with a light background in ${lang} (#1025, #1026)`, () => {
      expect(SOCRATES_PROMPTS[lang]).toContain(proactiveDiagram[lang]);
      expect(MODE_ROOTS[lang]).toContain(proactiveDiagram[lang]);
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
  it("recognizes platform markers, uses the sticky current mode and prioritizes student safety", () => {
    expect(MODE_ROOTS.ja).toContain("〔回答言語：…〕");
    expect(MODE_ROOTS.ja).toContain("## Topic:");
    expect(MODE_ROOTS.ja).toMatch(/現在のモード.*`set_mode`/s);
    expect(MODE_ROOTS.ja).not.toMatch(/返答のたびに[^\n]*`set_mode`/);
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

  it("persists across user messages until another set_mode call", () => {
    const messages = [
      student("hi"),
      assistantWithSetMode("probing", 1),
      setModeToolResult("call-1", modeSkillReply("probing", "zh"), 2),
      student("why?"),
      assistantWithOtherTool(3),
    ];
    expect(currentModeOf(messages)).toBe("probing");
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
    const messages = [student("hi"), ...turn("probing", 1), student("next"), ...turn("challenging", 3)];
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

describe("sticky skill + hook lifecycle (#951, #961)", () => {
  it("defaults Turn 1 to probing via the hook and keeps every tool available", async () => {
    for (const lang of LANGS) {
      const messages = [systemWithTools(), student("hi")];
      const result = await runModeHook(messages, lang);
      const prompt = getCurrentSystemPrompt(result);
      expect(prompt).toContain(MODE_SKILLS[DEFAULT_INITIAL_MODE][lang]);
      expect(prompt).toContain(modeSwitchHint(DEFAULT_INITIAL_MODE, lang));
      expect(getCurrentTools(result).map((tool) => tool.name)).toEqual([SET_MODE_TOOL_NAME, "report_violation"]);
    }
  });

  it("localizes the switch hint in every language", () => {
    const patterns = {
      zh: /目前模式為 .*請呼叫 `set_mode` 更換。/,
      en: /current mode is .*call `set_mode` to switch/i,
      es: /modo actual es .*llama a `set_mode` para cambiarlo/i,
      ja: /現在のモードは .*`set_mode` を呼び出して切り替えてください/,
      de: /aktuelle Modus ist .*rufe `set_mode` auf, um zu wechseln/i,
      fr: /mode actuel est .*appelez `set_mode` pour changer/i,
      pt: /modo atual é .*chame `set_mode` para alternar/i,
      ko: /현재 모드는 .*`set_mode`를 호출해 전환하세요/,
      th: /โหมดปัจจุบันคือ .*เรียก `set_mode` เพื่อสลับโหมด/,
    };
    for (const lang of LANGS) {
      for (const mode of SOCRATIC_MODES) {
        const hint = modeSwitchHint(mode, lang);
        expect(hint).toContain(MODE_TITLES[mode][lang]);
        expect(hint).toContain("set_mode");
        expect(hint).toMatch(patterns[lang]);
      }
    }
  });

  it("withdraws Turn 1's result and injects the persisted probing skill on Turn 2", async () => {
    const messages = [
      systemWithTools(),
      student("hi"),
      assistantWithSetMode("probing", 1),
      setModeToolResult("call-1", modeSkillReply("probing", "zh"), 2),
      assistantText("為什麼？", 3),
      student("因為公平"),
    ];
    const result = await runModeHook(messages, "zh");
    const trace = JSON.stringify(
      result.find((message) => (message as { toolCallId?: string }).toolCallId === "call-1"),
    );
    expect(trace).toContain("已抽離");
    expect(trace).toContain("probing");
    expect(trace).not.toContain(MODE_SKILLS.probing.zh.slice(0, 20));
    const prompt = getCurrentSystemPrompt(result);
    expect(prompt).toContain(MODE_SKILLS.probing.zh);
    expect(prompt).toContain(modeSwitchHint("probing", "zh"));
    expect(getCurrentTools(result).map((tool) => tool.name)).toEqual([SET_MODE_TOOL_NAME, "report_violation"]);
  });

  it("loads a mid-turn switch in the same round without duplicating the skill body", async () => {
    const messages = [
      systemWithTools(),
      student("hi"),
      assistantWithSetMode("probing", 1),
      setModeToolResult("call-1", modeSkillReply("probing", "zh"), 2),
      assistantText("為什麼？", 3),
      student("因為公平"),
      assistantWithSetMode("challenging", 4),
      setModeToolResult("call-4", modeSkillReply("challenging", "zh"), 5),
    ];
    const extracted = extractModeSkillHistory(messages, "zh");
    expect(
      extracted.find((message) => (message as { toolCallId?: string }).toolCallId === "call-4")?.content,
    ).toMatchObject([{ type: "text", text: MODE_SKILLS.challenging.zh }]);
    const result = await runModeHook(messages, "zh");
    const prompt = getCurrentSystemPrompt(result);
    expect(prompt).toContain(modeSwitchHint("challenging", "zh"));
    expect(prompt).not.toContain(MODE_SKILLS.challenging.zh);
    expect(
      result.find((message) => (message as { toolCallId?: string }).toolCallId === "call-4")?.content,
    ).toMatchObject([{ type: "text", text: MODE_SKILLS.challenging.zh }]);
    expect(allTextOf(result).split(MODE_SKILLS.challenging.zh)).toHaveLength(2);
  });

  it("withdraws both past results and injects challenging after Turn 2 switched", async () => {
    const messages = [
      systemWithTools(),
      student("one"),
      assistantWithSetMode("probing", 1),
      setModeToolResult("call-1", modeSkillReply("probing", "zh"), 2),
      assistantText("reply one", 3),
      student("two"),
      assistantWithSetMode("challenging", 4),
      setModeToolResult("call-4", modeSkillReply("challenging", "zh"), 5),
      assistantText("reply two", 6),
      student("three"),
    ];
    const extracted = extractModeSkillHistory(messages, "zh");
    const trace1 = JSON.stringify(
      extracted.find((message) => (message as { toolCallId?: string }).toolCallId === "call-1"),
    );
    const trace4 = JSON.stringify(
      extracted.find((message) => (message as { toolCallId?: string }).toolCallId === "call-4"),
    );
    expect(trace1).toContain("已抽離");
    expect(trace1).toContain("probing");
    expect(trace4).toContain("已抽離");
    expect(trace4).toContain("challenging");
    expect(trace1).not.toContain(MODE_SKILLS.probing.zh.slice(0, 20));
    expect(trace4).not.toContain(MODE_SKILLS.challenging.zh.slice(0, 20));
    const result = await runModeHook(messages, "zh");
    const prompt = getCurrentSystemPrompt(result);
    expect(prompt).toContain(MODE_SKILLS.challenging.zh);
    expect(prompt).toContain(modeSwitchHint("challenging", "zh"));
    expect(prompt).not.toContain(MODE_SKILLS.probing.zh);
    expect(allTextOf(result).split(MODE_SKILLS.challenging.zh)).toHaveLength(2);
  });

  it("keeps currentModeOf across user messages and ignores failed switches", () => {
    const messages = [
      student("hi"),
      assistantWithSetMode("probing", 1),
      setModeToolResult("call-1", modeSkillReply("probing", "zh"), 2),
      student("next"),
      assistantWithOtherTool(3),
    ];
    expect(currentModeOf(messages)).toBe("probing");
    expect(activeModeOf(messages)).toBe("probing");
    const failed = { ...setModeToolResult("call-4", "invalid", 5), isError: true };
    const rejected = [...messages, assistantWithSetMode("challenging", 4), failed];
    expect(currentModeOf(rejected)).toBe("probing");
    const succeeded = [
      ...messages,
      assistantWithSetMode("challenging", 4),
      setModeToolResult("call-4", modeSkillReply("challenging", "zh"), 5),
    ];
    expect(currentModeOf(succeeded)).toBe("challenging");
  });

  it("recovers the persisted mode from durable entries after compaction drops the tool call", async () => {
    const messages = [systemWithTools(), student("compact summary"), assistantText("剛才的爭論是關於公平。", 1)];
    const result = await runModeHook(messages, "zh", [modeEntry(2, "probing"), modeEntry(5, "challenging")]);
    const prompt = getCurrentSystemPrompt(result);
    expect(prompt).toContain(MODE_SKILLS.challenging.zh);
    expect(prompt).toContain(modeSwitchHint("challenging", "zh"));
    expect(prompt).not.toContain(MODE_SKILLS.probing.zh);
    expect(modeOfEntries([modeEntry(5, "challenging"), modeEntry(2, "probing")])).toBe("challenging");
    expect(modeOfEntries([modeEntry(2, "vibes")])).toBeNull();
    expect(modeOfEntries([])).toBeNull();
  });

  it("describes sticky skill behavior in the set_mode tool and hooks only beforeRequest", () => {
    expect(SET_MODE_TOOL.description).toContain("current mode");
    expect(SET_MODE_TOOL.description).toContain("switch");
    expect(SET_MODE_TOOL.description).not.toContain("There is no persistent current mode");
    expect(SET_MODE_TOOL.description).not.toContain("fresh declaration");
    expect(Object.keys(modeSkillExtractionHook(() => "en").handlers)).toEqual(["beforeRequest"]);
  });
});

describe("set_mode records a transcript fact", () => {
  type EntryWrite = { kind: string; data: unknown };
  type AdmitSubmission = { type: string; requestId: string; entry: EntryWrite };

  function apiOf(submissions: AdmitSubmission[]) {
    return {
      taskId: submissions.length + 1,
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

  it("identifies each mode switch by its durable task", async () => {
    const submissions: AdmitSubmission[] = [];
    const tool = createSetModeTool(() => "zh");
    await tool.execute({ mode: "probing" }, apiOf(submissions) as never, BACKGROUND_CONTEXT);
    await tool.execute({ mode: "challenging" }, apiOf(submissions) as never, BACKGROUND_CONTEXT);
    expect(submissions).toEqual([
      {
        type: "write",
        requestId: "app.socrates_mode:1",
        entry: { kind: "app.socrates_mode", data: { mode: "probing" } },
      },
      {
        type: "write",
        requestId: "app.socrates_mode:2",
        entry: { kind: "app.socrates_mode", data: { mode: "challenging" } },
      },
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
