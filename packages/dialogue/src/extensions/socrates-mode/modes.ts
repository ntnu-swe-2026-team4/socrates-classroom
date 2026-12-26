import type { Message } from "@earendil-works/pi-ai";
import type { Lang } from "@socrates/contract";
import CHALLENGING_EN from "../../prompts/socrates-modes/challenging.en.md?raw";
import CHALLENGING_ES from "../../prompts/socrates-modes/challenging.es.md?raw";
import CHALLENGING from "../../prompts/socrates-modes/challenging.md?raw";
import CONFIRMING_EN from "../../prompts/socrates-modes/confirming.en.md?raw";
import CONFIRMING_ES from "../../prompts/socrates-modes/confirming.es.md?raw";
import CONFIRMING from "../../prompts/socrates-modes/confirming.md?raw";
import LOOKUP_EN from "../../prompts/socrates-modes/lookup.en.md?raw";
import LOOKUP_ES from "../../prompts/socrates-modes/lookup.es.md?raw";
import LOOKUP from "../../prompts/socrates-modes/lookup.md?raw";
import PROBING_EN from "../../prompts/socrates-modes/probing.en.md?raw";
import PROBING_ES from "../../prompts/socrates-modes/probing.es.md?raw";
import PROBING from "../../prompts/socrates-modes/probing.md?raw";
import ROOT_EN from "../../prompts/socrates-modes/root.en.md?raw";
import ROOT_ES from "../../prompts/socrates-modes/root.es.md?raw";
import ROOT from "../../prompts/socrates-modes/root.md?raw";
import SUMMARIZING_EN from "../../prompts/socrates-modes/summarizing.en.md?raw";
import SUMMARIZING_ES from "../../prompts/socrates-modes/summarizing.es.md?raw";
import SUMMARIZING from "../../prompts/socrates-modes/summarizing.md?raw";
import THINKING_EN from "../../prompts/socrates-modes/thinking.en.md?raw";
import THINKING_ES from "../../prompts/socrates-modes/thinking.es.md?raw";
import THINKING from "../../prompts/socrates-modes/thinking.md?raw";

export const SOCRATIC_MODES = ["probing", "challenging", "confirming", "thinking", "summarizing", "lookup"] as const;
export type SocraticMode = (typeof SOCRATIC_MODES)[number];

export const SET_MODE_TOOL_NAME = "set_mode";

export const MODE_ROOTS: Record<Lang, string> = { zh: ROOT.trim(), en: ROOT_EN.trim(), es: ROOT_ES.trim() };

export const MODE_TITLES: Record<SocraticMode, Record<Lang, string>> = {
  probing: { zh: "追問（probing）", en: "probing", es: "sondear (probing)" },
  challenging: { zh: "懷疑（challenging）", en: "challenging", es: "dudar (challenging)" },
  confirming: { zh: "確認（confirming）", en: "confirming", es: "confirmar (confirming)" },
  thinking: { zh: "陪想（thinking）", en: "thinking", es: "pensar (thinking)" },
  summarizing: { zh: "總結（summarizing）", en: "summarizing", es: "resumir (summarizing)" },
  lookup: { zh: "查證（lookup）", en: "lookup", es: "verificar (lookup)" },
};

export const MODE_DESCRIPTIONS: Record<SocraticMode, Record<Lang, string>> = {
  probing: {
    zh: "在開始反對之前，取得學生的判斷與理由，釐清關鍵詞的意思。",
    en: "Before challenging starts, get the student's judgment and reasons and clarify what their key words mean.",
    es: "Antes de empezar a cuestionar, consigue el juicio y las razones del estudiante y aclara el significado de sus palabras clave.",
  },
  challenging: {
    zh: "站在相反的一邊，用論證檢驗學生的立場（本場對話的主體）。",
    en: "Hold the opposite side and examine the student's position with arguments (the main body of this conversation).",
    es: "Mantén el lado contrario y examina la postura del estudiante con argumentos (el cuerpo principal de esta conversación).",
  },
  confirming: {
    zh: "只重述學生用過的詞，確認你對他已說出的話的理解。",
    en: "Restate only the student's own words to confirm your understanding of what they already said.",
    es: "Reformula solo con las palabras del estudiante para confirmar tu comprensión de lo que ya dijo.",
  },
  thinking: {
    zh: "學生說不出理由時陪他重建想法，提供台階與材料。",
    en: "When the student cannot produce a reason, rebuild the idea together with them, providing steps and material.",
    es: "Cuando el estudiante no pueda dar una razón, reconstruye la idea junto a él, ofreciendo escalones y material.",
  },
  summarizing: {
    zh: "放下相反立場，中立整理，把未解的問題留給他。",
    en: "Put the opposite side down, organize neutrally, and leave the unresolved question with them.",
    es: "Deja a un lado el lado contrario, organiza con neutralidad y deja con él la pregunta sin resolver.",
  },
  lookup: {
    zh: "查證學生提出的、會影響論證的現實世界事實。",
    en: "Verify real-world facts the student raises that affect the argument.",
    es: "Verifica hechos del mundo real planteados por el estudiante que afecten al argumento.",
  },
};

export const MODE_SKILLS: Record<SocraticMode, Record<Lang, string>> = {
  probing: { zh: PROBING.trim(), en: PROBING_EN.trim(), es: PROBING_ES.trim() },
  challenging: { zh: CHALLENGING.trim(), en: CHALLENGING_EN.trim(), es: CHALLENGING_ES.trim() },
  confirming: { zh: CONFIRMING.trim(), en: CONFIRMING_EN.trim(), es: CONFIRMING_ES.trim() },
  thinking: { zh: THINKING.trim(), en: THINKING_EN.trim(), es: THINKING_ES.trim() },
  summarizing: { zh: SUMMARIZING.trim(), en: SUMMARIZING_EN.trim(), es: SUMMARIZING_ES.trim() },
  lookup: { zh: LOOKUP.trim(), en: LOOKUP_EN.trim(), es: LOOKUP_ES.trim() },
};

export const SOCRATES_MODE_NAMES: Record<Lang, string> = { zh: "模式", en: "Modes", es: "Modos" };

export function isSocraticMode(value: unknown): value is SocraticMode {
  if (typeof value !== "string") return false;
  return SOCRATIC_MODES.some((mode) => mode === value);
}

export function modeMenu(lang: Lang): string {
  const colon = { zh: "：", en: ": ", es: ": " }[lang];
  const lines = SOCRATIC_MODES.map((mode) => `- ${MODE_TITLES[mode][lang]}${colon}${MODE_DESCRIPTIONS[mode][lang]}`);
  return [`## ${SOCRATES_MODE_NAMES[lang]}`, ...lines].join("\n");
}

export function modeSkillReply(mode: SocraticMode, lang: Lang): string {
  if (!isSocraticMode(mode)) throw new TypeError(`unknown socratic mode: ${mode}`);
  return MODE_TITLES[mode][lang];
}

export function currentModeOf(messages: readonly Message[]): SocraticMode | null {
  const failed = new Set<string>();
  for (let at = messages.length - 1; at >= 0; at -= 1) {
    const message = messages[at];
    if (message?.role === "user") break;
    if (message?.role === "toolResult" && message.toolName === SET_MODE_TOOL_NAME && message.isError) {
      failed.add(message.toolCallId);
    }
    if (message?.role !== "assistant") continue;
    for (let index = message.content.length - 1; index >= 0; index -= 1) {
      const part = message.content[index];
      if (part?.type !== "toolCall" || part.name !== SET_MODE_TOOL_NAME || failed.has(part.id)) continue;
      if (isSocraticMode(part.arguments.mode)) return part.arguments.mode;
    }
  }
  return null;
}

const SKILL_WITHDRAWN_LINES: Record<Lang, (title: string) => string> = {
  zh: (title) => `〔${title} 的指示已抽離〕`,
  en: (title) => `[Instructions for ${title} have been withdrawn.]`,
  es: (title) => `[Las instrucciones de ${title} se han retirado.]`,
};

export function extractModeSkillHistory(messages: readonly Message[], lang: Lang): readonly Message[] {
  const calls = new Map<string, SocraticMode>();
  const request = [...messages];
  let active: { at: number; mode: SocraticMode } | undefined;
  for (const [at, message] of messages.entries()) {
    if (message.role === "user") {
      calls.clear();
      active = undefined;
    } else if (message.role === "assistant") {
      for (const part of message.content) {
        if (part.type === "toolCall" && part.name === SET_MODE_TOOL_NAME && isSocraticMode(part.arguments.mode)) {
          calls.set(part.id, part.arguments.mode);
        }
      }
    } else if (message.role === "toolResult" && message.toolName === SET_MODE_TOOL_NAME) {
      const mode = calls.get(message.toolCallId);
      calls.delete(message.toolCallId);
      if (message.isError) continue;
      if (mode) active = { at, mode };
      const title = mode ? MODE_TITLES[mode][lang] : "?";
      request[at] = { ...message, content: [{ type: "text", text: SKILL_WITHDRAWN_LINES[lang](title) }] };
    }
  }
  if (active) {
    const result = messages[active.at];
    if (result?.role === "toolResult") {
      request[active.at] = { ...result, content: [{ type: "text", text: MODE_SKILLS[active.mode][lang] }] };
    }
  }
  return request;
}
