import type { Message } from "@earendil-works/pi-ai";
import type { EntryRecord } from "@earendil-works/pi-durable";
import {
  DEFAULT_INITIAL_MODE,
  SOCRATES_MODE_KIND,
  SOCRATIC_MODES,
  type Lang,
  type SocraticMode,
} from "@socrates/contract";
import CHALLENGING_EN from "../../prompts/socrates-modes/challenging.en.md?raw";
import CHALLENGING_JA from "../../prompts/socrates-modes/challenging.ja.md?raw";
import CHALLENGING_ES from "../../prompts/socrates-modes/challenging.es.md?raw";
import CHALLENGING from "../../prompts/socrates-modes/challenging.md?raw";
import CONFIRMING_EN from "../../prompts/socrates-modes/confirming.en.md?raw";
import CONFIRMING_JA from "../../prompts/socrates-modes/confirming.ja.md?raw";
import CONFIRMING_ES from "../../prompts/socrates-modes/confirming.es.md?raw";
import CONFIRMING from "../../prompts/socrates-modes/confirming.md?raw";
import LOOKUP_EN from "../../prompts/socrates-modes/lookup.en.md?raw";
import LOOKUP_JA from "../../prompts/socrates-modes/lookup.ja.md?raw";
import LOOKUP_ES from "../../prompts/socrates-modes/lookup.es.md?raw";
import LOOKUP from "../../prompts/socrates-modes/lookup.md?raw";
import PROBING_EN from "../../prompts/socrates-modes/probing.en.md?raw";
import PROBING_JA from "../../prompts/socrates-modes/probing.ja.md?raw";
import PROBING_ES from "../../prompts/socrates-modes/probing.es.md?raw";
import PROBING from "../../prompts/socrates-modes/probing.md?raw";
import ROOT_EN from "../../prompts/socrates-modes/root.en.md?raw";
import ROOT_JA from "../../prompts/socrates-modes/root.ja.md?raw";
import ROOT_ES from "../../prompts/socrates-modes/root.es.md?raw";
import ROOT from "../../prompts/socrates-modes/root.md?raw";
import SUMMARIZING_EN from "../../prompts/socrates-modes/summarizing.en.md?raw";
import SUMMARIZING_JA from "../../prompts/socrates-modes/summarizing.ja.md?raw";
import SUMMARIZING_ES from "../../prompts/socrates-modes/summarizing.es.md?raw";
import SUMMARIZING from "../../prompts/socrates-modes/summarizing.md?raw";
import THINKING_EN from "../../prompts/socrates-modes/thinking.en.md?raw";
import THINKING_JA from "../../prompts/socrates-modes/thinking.ja.md?raw";
import THINKING_ES from "../../prompts/socrates-modes/thinking.es.md?raw";
import THINKING from "../../prompts/socrates-modes/thinking.md?raw";

export { DEFAULT_INITIAL_MODE, SOCRATIC_MODES };
export type { SocraticMode };

export const SET_MODE_TOOL_NAME = "set_mode";

export const MODE_ROOTS: Record<Lang, string> = {
  zh: ROOT.trim(),
  en: ROOT_EN.trim(),
  es: ROOT_ES.trim(),
  ja: ROOT_JA.trim(),
};

export const MODE_TITLES: Record<SocraticMode, Record<Lang, string>> = {
  probing: { zh: "追問（probing）", en: "probing", es: "sondear (probing)", ja: "問い重ね（probing）" },
  challenging: { zh: "懷疑（challenging）", en: "challenging", es: "dudar (challenging)", ja: "反論（challenging）" },
  confirming: { zh: "確認（confirming）", en: "confirming", es: "confirmar (confirming)", ja: "確認（confirming）" },
  thinking: { zh: "陪想（thinking）", en: "thinking", es: "pensar (thinking)", ja: "一緒に考える（thinking）" },
  summarizing: {
    zh: "總結（summarizing）",
    en: "summarizing",
    es: "resumir (summarizing)",
    ja: "まとめ（summarizing）",
  },
  lookup: { zh: "查證（lookup）", en: "lookup", es: "verificar (lookup)", ja: "事実確認（lookup）" },
};

export const MODE_DESCRIPTIONS: Record<SocraticMode, Record<Lang, string>> = {
  probing: {
    zh: "在開始反對之前，取得學生的判斷與理由，釐清關鍵詞的意思。",
    en: "Before challenging starts, get the student's judgment and reasons and clarify what their key words mean.",
    es: "Antes de empezar a cuestionar, consigue el juicio y las razones del estudiante y aclara el significado de sus palabras clave.",
    ja: "反論を始める前に、学生の判断と理由を聞き出し、キーワードの意味を明確にします。",
  },
  challenging: {
    zh: "站在相反的一邊，用論證檢驗學生的立場（本場對話的主體）。",
    en: "Hold the opposite side and examine the student's position with arguments (the main body of this conversation).",
    es: "Mantén el lado contrario y examina la postura del estudiante con argumentos (el cuerpo principal de esta conversación).",
    ja: "反対側に立って、論証でもって学生の立場を検証します（この対話の中心）。",
  },
  confirming: {
    zh: "只重述學生用過的詞，確認你對他已說出的話的理解。",
    en: "Restate only the student's own words to confirm your understanding of what they already said.",
    es: "Reformula solo con las palabras del estudiante para confirmar tu comprensión de lo que ya dijo.",
    ja: "学生が既に言った言葉だけを言い換えて、理解を確認します。",
  },
  thinking: {
    zh: "學生說不出理由時陪他重建想法，提供台階與材料。",
    en: "When the student cannot produce a reason, rebuild the idea together with them, providing steps and material.",
    es: "Cuando el estudiante no pueda dar una razón, reconstruye la idea junto a él, ofreciendo escalones y material.",
    ja: "理由が出せないときは、一緒にアイデアを再構築し、足場と材料を提供します。",
  },
  summarizing: {
    zh: "放下相反立場，中立整理，把未解的問題留給他。",
    en: "Put the opposite side down, organize neutrally, and leave the unresolved question with them.",
    es: "Deja a un lado el lado contrario, organiza con neutralidad y deja con él la pregunta sin resolver.",
    ja: "反対立場をいったん下に置き、中立的に整理して、解けない問題は学生に残します。",
  },
  lookup: {
    zh: "查證學生提出的、會影響論證的現實世界事實。",
    en: "Verify real-world facts the student raises that affect the argument.",
    es: "Verifica hechos del mundo real planteados por el estudiante que afecten al argumento.",
    ja: "学生が挙げた、論証に影響する現実世界の事実を確認します。",
  },
};

export const MODE_SKILLS: Record<SocraticMode, Record<Lang, string>> = {
  probing: { zh: PROBING.trim(), en: PROBING_EN.trim(), es: PROBING_ES.trim(), ja: PROBING_JA.trim() },
  challenging: {
    zh: CHALLENGING.trim(),
    en: CHALLENGING_EN.trim(),
    es: CHALLENGING_ES.trim(),
    ja: CHALLENGING_JA.trim(),
  },
  confirming: { zh: CONFIRMING.trim(), en: CONFIRMING_EN.trim(), es: CONFIRMING_ES.trim(), ja: CONFIRMING_JA.trim() },
  thinking: { zh: THINKING.trim(), en: THINKING_EN.trim(), es: THINKING_ES.trim(), ja: THINKING_JA.trim() },
  summarizing: {
    zh: SUMMARIZING.trim(),
    en: SUMMARIZING_EN.trim(),
    es: SUMMARIZING_ES.trim(),
    ja: SUMMARIZING_JA.trim(),
  },
  lookup: { zh: LOOKUP.trim(), en: LOOKUP_EN.trim(), es: LOOKUP_ES.trim(), ja: LOOKUP_JA.trim() },
};

export const SOCRATES_MODE_NAMES: Record<Lang, string> = { zh: "模式", en: "Modes", es: "Modos", ja: "モード" };

export function isSocraticMode(value: unknown): value is SocraticMode {
  if (typeof value !== "string") return false;
  return SOCRATIC_MODES.some((mode) => mode === value);
}

export function modeMenu(lang: Lang): string {
  const colon = { zh: "：", en: ": ", es: ": ", ja: "：" }[lang];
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

export function activeModeOf(messages: readonly Message[]): SocraticMode {
  return currentModeOf(messages) ?? DEFAULT_INITIAL_MODE;
}

export function modeOfEntries(entries: readonly EntryRecord[]): SocraticMode | null {
  let latest: { id: EntryRecord["id"]; mode: SocraticMode } | null = null;
  for (const entry of entries) {
    if (entry.kind !== SOCRATES_MODE_KIND) continue;
    const data = entry.data;
    const mode = typeof data === "object" && data !== null && !Array.isArray(data) ? Reflect.get(data, "mode") : null;
    if (!isSocraticMode(mode)) continue;
    if (latest === null || entry.id > latest.id) latest = { id: entry.id, mode };
  }
  return latest?.mode ?? null;
}

const SKILL_WITHDRAWN_LINES: Record<Lang, (title: string) => string> = {
  zh: (title) => `〔${title} 的指示已抽離〕`,
  en: (title) => `[Instructions for ${title} have been withdrawn.]`,
  es: (title) => `[Las instrucciones de ${title} se han retirado.]`,
  ja: (title) => `〔${title} の指示は取り下げられました〕`,
};

export const MODE_SWITCH_HINTS: Record<Lang, (title: string) => string> = {
  zh: (title) => `目前模式為 ${title}，若本輪需要轉換教學姿態，請呼叫 \`set_mode\` 更換。`,
  en: (title) =>
    `The current mode is ${title}. If this reply needs a different teaching posture, call \`set_mode\` to switch.`,
  es: (title) =>
    `El modo actual es ${title}. Si esta respuesta necesita otra postura de enseñanza, llama a \`set_mode\` para cambiarlo.`,
  ja: (title) =>
    `現在のモードは ${title} です。この返答で別の教え方に変える必要があるときは、\`set_mode\` を呼び出して切り替えてください。`,
};

export function modeSwitchHint(mode: SocraticMode, lang: Lang): string {
  if (!isSocraticMode(mode)) throw new TypeError(`unknown socratic mode: ${mode}`);
  return MODE_SWITCH_HINTS[lang](MODE_TITLES[mode][lang]);
}

function latestUserIndex(messages: readonly Message[]): number {
  for (let at = messages.length - 1; at >= 0; at -= 1) {
    if (messages[at]?.role === "user") return at;
  }
  return -1;
}

export function extractModeSkillHistory(messages: readonly Message[], lang: Lang): readonly Message[] {
  const latestUser = latestUserIndex(messages);
  const calls = new Map<string, SocraticMode>();
  const request = [...messages];
  for (const [at, message] of messages.entries()) {
    if (message.role === "assistant") {
      for (const part of message.content) {
        if (part.type === "toolCall" && part.name === SET_MODE_TOOL_NAME && isSocraticMode(part.arguments.mode)) {
          calls.set(part.id, part.arguments.mode);
        }
      }
    } else if (message.role === "toolResult" && message.toolName === SET_MODE_TOOL_NAME) {
      if (message.isError) continue;
      const mode = calls.get(message.toolCallId);
      const title = mode ? MODE_TITLES[mode][lang] : "?";
      if (at < latestUser) {
        request[at] = { ...message, content: [{ type: "text", text: SKILL_WITHDRAWN_LINES[lang](title) }] };
      } else if (mode) {
        request[at] = { ...message, content: [{ type: "text", text: MODE_SKILLS[mode][lang] }] };
      } else {
        request[at] = { ...message, content: [{ type: "text", text: SKILL_WITHDRAWN_LINES[lang](title) }] };
      }
    }
  }
  return request;
}

function toolResultText(message: Extract<Message, { role: "toolResult" }>): string {
  if (typeof message.content === "string") return message.content;
  return message.content.flatMap((part) => (part.type === "text" ? [part.text] : [])).join("");
}

function hasCurrentRoundSkill(messages: readonly Message[], mode: SocraticMode, lang: Lang): boolean {
  const latestUser = latestUserIndex(messages);
  const skill = MODE_SKILLS[mode][lang];
  for (let at = messages.length - 1; at > latestUser; at -= 1) {
    const message = messages[at];
    if (message?.role !== "toolResult" || message.toolName !== SET_MODE_TOOL_NAME || message.isError) continue;
    if (toolResultText(message) === skill) return true;
  }
  return false;
}

export function withActiveModeSkill(
  messages: readonly Message[],
  lang: Lang,
  active: SocraticMode = activeModeOf(messages),
): readonly Message[] {
  const hint = modeSwitchHint(active, lang);
  const content = hasCurrentRoundSkill(messages, active, lang) ? hint : [MODE_SKILLS[active][lang], hint].join("\n\n");
  return [
    ...messages,
    {
      role: "system",
      content,
      timestamp: messages.at(-1)?.timestamp ?? 0,
    },
  ];
}

export function modeSkillRequestMessages(
  messages: readonly Message[],
  lang: Lang,
  active: SocraticMode = activeModeOf(messages),
): readonly Message[] {
  return withActiveModeSkill(extractModeSkillHistory(messages, lang), lang, active);
}
