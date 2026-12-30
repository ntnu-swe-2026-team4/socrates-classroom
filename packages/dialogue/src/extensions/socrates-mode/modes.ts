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
import CHALLENGING_DE from "../../prompts/socrates-modes/challenging.de.md?raw";
import CHALLENGING_FR from "../../prompts/socrates-modes/challenging.fr.md?raw";
import CHALLENGING_PT from "../../prompts/socrates-modes/challenging.pt.md?raw";
import CHALLENGING_KO from "../../prompts/socrates-modes/challenging.ko.md?raw";
import CHALLENGING_TH from "../../prompts/socrates-modes/challenging.th.md?raw";
import CHALLENGING from "../../prompts/socrates-modes/challenging.md?raw";
import CONFIRMING_EN from "../../prompts/socrates-modes/confirming.en.md?raw";
import CONFIRMING_JA from "../../prompts/socrates-modes/confirming.ja.md?raw";
import CONFIRMING_ES from "../../prompts/socrates-modes/confirming.es.md?raw";
import CONFIRMING_DE from "../../prompts/socrates-modes/confirming.de.md?raw";
import CONFIRMING_FR from "../../prompts/socrates-modes/confirming.fr.md?raw";
import CONFIRMING_PT from "../../prompts/socrates-modes/confirming.pt.md?raw";
import CONFIRMING_KO from "../../prompts/socrates-modes/confirming.ko.md?raw";
import CONFIRMING_TH from "../../prompts/socrates-modes/confirming.th.md?raw";
import CONFIRMING from "../../prompts/socrates-modes/confirming.md?raw";
import LOOKUP_EN from "../../prompts/socrates-modes/lookup.en.md?raw";
import LOOKUP_JA from "../../prompts/socrates-modes/lookup.ja.md?raw";
import LOOKUP_ES from "../../prompts/socrates-modes/lookup.es.md?raw";
import LOOKUP_DE from "../../prompts/socrates-modes/lookup.de.md?raw";
import LOOKUP_FR from "../../prompts/socrates-modes/lookup.fr.md?raw";
import LOOKUP_PT from "../../prompts/socrates-modes/lookup.pt.md?raw";
import LOOKUP_KO from "../../prompts/socrates-modes/lookup.ko.md?raw";
import LOOKUP_TH from "../../prompts/socrates-modes/lookup.th.md?raw";
import LOOKUP from "../../prompts/socrates-modes/lookup.md?raw";
import PROBING_EN from "../../prompts/socrates-modes/probing.en.md?raw";
import PROBING_JA from "../../prompts/socrates-modes/probing.ja.md?raw";
import PROBING_ES from "../../prompts/socrates-modes/probing.es.md?raw";
import PROBING_DE from "../../prompts/socrates-modes/probing.de.md?raw";
import PROBING_FR from "../../prompts/socrates-modes/probing.fr.md?raw";
import PROBING_PT from "../../prompts/socrates-modes/probing.pt.md?raw";
import PROBING_KO from "../../prompts/socrates-modes/probing.ko.md?raw";
import PROBING_TH from "../../prompts/socrates-modes/probing.th.md?raw";
import PROBING from "../../prompts/socrates-modes/probing.md?raw";
import ROOT_EN from "../../prompts/socrates-modes/root.en.md?raw";
import ROOT_JA from "../../prompts/socrates-modes/root.ja.md?raw";
import ROOT_ES from "../../prompts/socrates-modes/root.es.md?raw";
import ROOT_DE from "../../prompts/socrates-modes/root.de.md?raw";
import ROOT_FR from "../../prompts/socrates-modes/root.fr.md?raw";
import ROOT_PT from "../../prompts/socrates-modes/root.pt.md?raw";
import ROOT_KO from "../../prompts/socrates-modes/root.ko.md?raw";
import ROOT_TH from "../../prompts/socrates-modes/root.th.md?raw";
import ROOT from "../../prompts/socrates-modes/root.md?raw";
import SUMMARIZING_EN from "../../prompts/socrates-modes/summarizing.en.md?raw";
import SUMMARIZING_JA from "../../prompts/socrates-modes/summarizing.ja.md?raw";
import SUMMARIZING_ES from "../../prompts/socrates-modes/summarizing.es.md?raw";
import SUMMARIZING_DE from "../../prompts/socrates-modes/summarizing.de.md?raw";
import SUMMARIZING_FR from "../../prompts/socrates-modes/summarizing.fr.md?raw";
import SUMMARIZING_PT from "../../prompts/socrates-modes/summarizing.pt.md?raw";
import SUMMARIZING_KO from "../../prompts/socrates-modes/summarizing.ko.md?raw";
import SUMMARIZING_TH from "../../prompts/socrates-modes/summarizing.th.md?raw";
import SUMMARIZING from "../../prompts/socrates-modes/summarizing.md?raw";
import THINKING_EN from "../../prompts/socrates-modes/thinking.en.md?raw";
import THINKING_JA from "../../prompts/socrates-modes/thinking.ja.md?raw";
import THINKING_ES from "../../prompts/socrates-modes/thinking.es.md?raw";
import THINKING_DE from "../../prompts/socrates-modes/thinking.de.md?raw";
import THINKING_FR from "../../prompts/socrates-modes/thinking.fr.md?raw";
import THINKING_PT from "../../prompts/socrates-modes/thinking.pt.md?raw";
import THINKING_KO from "../../prompts/socrates-modes/thinking.ko.md?raw";
import THINKING_TH from "../../prompts/socrates-modes/thinking.th.md?raw";
import THINKING from "../../prompts/socrates-modes/thinking.md?raw";

export { DEFAULT_INITIAL_MODE, SOCRATIC_MODES };
export type { SocraticMode };

export const SET_MODE_TOOL_NAME = "set_mode";

export const MODE_ROOTS: Record<Lang, string> = {
  zh: ROOT.trim(),
  en: ROOT_EN.trim(),
  es: ROOT_ES.trim(),
  ja: ROOT_JA.trim(),
  de: ROOT_DE.trim(),
  fr: ROOT_FR.trim(),
  pt: ROOT_PT.trim(),
  ko: ROOT_KO.trim(),
  th: ROOT_TH.trim(),
};

export const MODE_TITLES: Record<SocraticMode, Record<Lang, string>> = {
  probing: {
    zh: "追問（probing）",
    en: "probing",
    es: "sondear (probing)",
    ja: "問い重ね（probing）",
    de: "nachfragen (probing)",
    fr: "questionner (probing)",
    pt: "sondar (probing)",
    ko: "탐문하기 (probing)",
    th: "ซักถาม (probing)",
  },
  challenging: {
    zh: "懷疑（challenging）",
    en: "challenging",
    es: "dudar (challenging)",
    ja: "反論（challenging）",
    de: "hinterfragen (challenging)",
    fr: "contester (challenging)",
    pt: "questionar (challenging)",
    ko: "반론하기 (challenging)",
    th: "ท้าทาย (challenging)",
  },
  confirming: {
    zh: "確認（confirming）",
    en: "confirming",
    es: "confirmar (confirming)",
    ja: "確認（confirming）",
    de: "bestätigen (confirming)",
    fr: "confirmer (confirming)",
    pt: "confirmar (confirming)",
    ko: "확인하기 (confirming)",
    th: "ยืนยัน (confirming)",
  },
  thinking: {
    zh: "陪想（thinking）",
    en: "thinking",
    es: "pensar (thinking)",
    ja: "一緒に考える（thinking）",
    de: "mitdenken (thinking)",
    fr: "réfléchir ensemble (thinking)",
    pt: "pensar junto (thinking)",
    ko: "함께 생각하기 (thinking)",
    th: "ร่วมคิด (thinking)",
  },
  summarizing: {
    zh: "總結（summarizing）",
    en: "summarizing",
    es: "resumir (summarizing)",
    ja: "まとめ（summarizing）",
    de: "zusammenfassen (summarizing)",
    fr: "résumer (summarizing)",
    pt: "resumir (summarizing)",
    ko: "요약하기 (summarizing)",
    th: "สรุป (summarizing)",
  },
  lookup: {
    zh: "查證（lookup）",
    en: "lookup",
    es: "verificar (lookup)",
    ja: "事実確認（lookup）",
    de: "nachschlagen (lookup)",
    fr: "vérifier (lookup)",
    pt: "verificar (lookup)",
    ko: "사실 확인 (lookup)",
    th: "ตรวจสอบข้อเท็จจริง (lookup)",
  },
};

export const MODE_DESCRIPTIONS: Record<SocraticMode, Record<Lang, string>> = {
  probing: {
    zh: "在開始反對之前，取得學生的判斷與理由，釐清關鍵詞的意思。",
    en: "Before challenging starts, get the student's judgment and reasons and clarify what their key words mean.",
    es: "Antes de empezar a cuestionar, consigue el juicio y las razones del estudiante y aclara el significado de sus palabras clave.",
    ja: "反論を始める前に、学生の判断と理由を聞き出し、キーワードの意味を明確にします。",
    de: "Hole vor Beginn der Gegenargumente das Urteil und die Gründe des Schülers ein und kläre, was seine Schlüsselbegriffe bedeuten.",
    fr: "Avant de commencer à contester, recueille le jugement et les raisons de l'élève et clarifie le sens de ses mots-clés.",
    pt: "Antes de começar a contestar, obtenha o julgamento e as razões do estudante e esclareça o significado de suas palavras-chave.",
    ko: "반론을 시작하기 전에 학생의 판단과 이유를 듣고 핵심 단어의 뜻을 명확히 합니다.",
    th: "ก่อนเริ่มโต้แย้ง ให้สอบถามข้อสรุปและเหตุผลของนักเรียน และทำให้ความหมายของคำสำคัญชัดเจนขึ้น",
  },
  challenging: {
    zh: "站在相反的一邊，用論證檢驗學生的立場（本場對話的主體）。",
    en: "Hold the opposite side and examine the student's position with arguments (the main body of this conversation).",
    es: "Mantén el lado contrario y examina la postura del estudiante con argumentos (el cuerpo principal de esta conversación).",
    ja: "反対側に立って、論証でもって学生の立場を検証します（この対話の中心）。",
    de: "Vertritt die Gegenseite und prüfe die Position des Schülers mit Argumenten (Hauptteil dieses Gesprächs).",
    fr: "Tiens le point de vue opposé et examine la position de l'élève par des arguments (cœur de cet échange).",
    pt: "Assuma o lado oposto e examine a posição do estudante com argumentos (parte principal desta conversa).",
    ko: "반대 입장에 서서 논증으로 학생의 입장을 검증합니다(이 대화의 중심).",
    th: "ยืนอยู่ฝ่ายตรงข้ามและตรวจสอบจุดยืนของนักเรียนด้วยข้อโต้แย้ง (แกนหลักของบทสนทนานี้)",
  },
  confirming: {
    zh: "只重述學生用過的詞，確認你對他已說出的話的理解。",
    en: "Restate only the student's own words to confirm your understanding of what they already said.",
    es: "Reformula solo con las palabras del estudiante para confirmar tu comprensión de lo que ya dijo.",
    ja: "学生が既に言った言葉だけを言い換えて、理解を確認します。",
    de: "Wiederhole nur die eigenen Worte des Schülers, um dein Verständnis des bereits Gesagten zu bestätigen.",
    fr: "Reformule uniquement avec les mots de l'élève pour confirmer ta compréhension de ce qu'il a déjà dit.",
    pt: "Reformule apenas com as próprias palavras do estudante para confirmar sua compreensão do que ele já disse.",
    ko: "학생이 이미 말한 단어만으로 다시 진술해 이해한 바를 확인합니다.",
    th: "กล่าวซ้ำด้วยคำที่นักเรียนใช้เท่านั้น เพื่อยืนยันความเข้าใจในสิ่งที่นักเรียนพูดไปแล้ว",
  },
  thinking: {
    zh: "學生說不出理由時陪他重建想法，提供台階與材料。",
    en: "When the student cannot produce a reason, rebuild the idea together with them, providing steps and material.",
    es: "Cuando el estudiante no pueda dar una razón, reconstruye la idea junto a él, ofreciendo escalones y material.",
    ja: "理由が出せないときは、一緒にアイデアを再構築し、足場と材料を提供します。",
    de: "Wenn der Schüler keinen Grund nennen kann, baut den Gedanken gemeinsam auf und gib Hilfestellungen und Material.",
    fr: "Lorsque l'élève ne parvient pas à donner une raison, reconstruis l'idée avec lui en offrant des appuis et des pistes.",
    pt: "Quando o estudante não conseguir apresentar uma razão, reconstrua a ideia com ele, oferecendo degraus e material.",
    ko: "학생이 이유를 말하지 못할 때 함께 생각을 재구성하며 디딤돌과 재료를 제공합니다.",
    th: "เมื่อนักเรียนคิดเหตุผลไม่ออก ให้ช่วยสร้างความคิดขึ้นใหม่ด้วยกัน พร้อมให้ขั้นตอนและข้อมูลประกอบ",
  },
  summarizing: {
    zh: "放下相反立場，中立整理，把未解的問題留給他。",
    en: "Put the opposite side down, organize neutrally, and leave the unresolved question with them.",
    es: "Deja a un lado el lado contrario, organiza con neutralidad y deja con él la pregunta sin resolver.",
    ja: "反対立場をいったん下に置き、中立的に整理して、解けない問題は学生に残します。",
    de: "Lege die Gegenposition beiseite, ordne neutral und überlasse dem Schüler die offene Frage.",
    fr: "Mets de côté la position opposée, organise de manière neutre et laisse la question ouverte à l'élève.",
    pt: "Deixe de lado o ponto de vista oposto, organize de forma neutra e deixe a questão em aberto com o estudante.",
    ko: "반대 입장을 내려놓고 중립적으로 정리하며 해결되지 않은 질문은 학생에게 남깁니다.",
    th: "วางจุดยืนตรงข้ามลง จัดระเบียบอย่างเป็นกลาง และทิ้งคำถามที่ยังไม่ได้ข้อสรุปไว้ให้นักเรียน",
  },
  lookup: {
    zh: "查證學生提出的、會影響論證的現實世界事實。",
    en: "Verify real-world facts the student raises that affect the argument.",
    es: "Verifica hechos del mundo real planteados por el estudiante que afecten al argumento.",
    ja: "学生が挙げた、論証に影響する現実世界の事実を確認します。",
    de: "Prüfe reale Fakten, die der Schüler anführt und die das Argument beeinflussen.",
    fr: "Vérifie des faits du monde réel avancés par l'élève qui influencent l'argument.",
    pt: "Verifique fatos do mundo real levantados pelo estudante que afetem o argumento.",
    ko: "학생이 제기한, 논증에 영향을 미치는 현실 세계의 사실을 확인합니다.",
    th: "ตรวจสอบข้อเท็จจริงในโลกจริงที่นักเรียนยกขึ้นซึ่งส่งผลต่อข้อโต้แย้ง",
  },
};

export const MODE_SKILLS: Record<SocraticMode, Record<Lang, string>> = {
  probing: {
    zh: PROBING.trim(),
    en: PROBING_EN.trim(),
    es: PROBING_ES.trim(),
    ja: PROBING_JA.trim(),
    de: PROBING_DE.trim(),
    fr: PROBING_FR.trim(),
    pt: PROBING_PT.trim(),
    ko: PROBING_KO.trim(),
    th: PROBING_TH.trim(),
  },
  challenging: {
    zh: CHALLENGING.trim(),
    en: CHALLENGING_EN.trim(),
    es: CHALLENGING_ES.trim(),
    ja: CHALLENGING_JA.trim(),
    de: CHALLENGING_DE.trim(),
    fr: CHALLENGING_FR.trim(),
    pt: CHALLENGING_PT.trim(),
    ko: CHALLENGING_KO.trim(),
    th: CHALLENGING_TH.trim(),
  },
  confirming: {
    zh: CONFIRMING.trim(),
    en: CONFIRMING_EN.trim(),
    es: CONFIRMING_ES.trim(),
    ja: CONFIRMING_JA.trim(),
    de: CONFIRMING_DE.trim(),
    fr: CONFIRMING_FR.trim(),
    pt: CONFIRMING_PT.trim(),
    ko: CONFIRMING_KO.trim(),
    th: CONFIRMING_TH.trim(),
  },
  thinking: {
    zh: THINKING.trim(),
    en: THINKING_EN.trim(),
    es: THINKING_ES.trim(),
    ja: THINKING_JA.trim(),
    de: THINKING_DE.trim(),
    fr: THINKING_FR.trim(),
    pt: THINKING_PT.trim(),
    ko: THINKING_KO.trim(),
    th: THINKING_TH.trim(),
  },
  summarizing: {
    zh: SUMMARIZING.trim(),
    en: SUMMARIZING_EN.trim(),
    es: SUMMARIZING_ES.trim(),
    ja: SUMMARIZING_JA.trim(),
    de: SUMMARIZING_DE.trim(),
    fr: SUMMARIZING_FR.trim(),
    pt: SUMMARIZING_PT.trim(),
    ko: SUMMARIZING_KO.trim(),
    th: SUMMARIZING_TH.trim(),
  },
  lookup: {
    zh: LOOKUP.trim(),
    en: LOOKUP_EN.trim(),
    es: LOOKUP_ES.trim(),
    ja: LOOKUP_JA.trim(),
    de: LOOKUP_DE.trim(),
    fr: LOOKUP_FR.trim(),
    pt: LOOKUP_PT.trim(),
    ko: LOOKUP_KO.trim(),
    th: LOOKUP_TH.trim(),
  },
};

export const SOCRATES_MODE_NAMES: Record<Lang, string> = {
  zh: "模式",
  en: "Modes",
  es: "Modos",
  ja: "モード",
  de: "Modi",
  fr: "Modes",
  pt: "Modos",
  ko: "모드",
  th: "โหมด",
};

export function isSocraticMode(value: unknown): value is SocraticMode {
  if (typeof value !== "string") return false;
  return SOCRATIC_MODES.some((mode) => mode === value);
}

export function modeMenu(lang: Lang): string {
  const colon: Record<Lang, string> = {
    zh: "：",
    en: ": ",
    es: ": ",
    ja: "：",
    de: ": ",
    fr: " : ",
    pt: ": ",
    ko: ": ",
    th: ": ",
  };
  const lines = SOCRATIC_MODES.map(
    (mode) => `- ${MODE_TITLES[mode][lang]}${colon[lang]}${MODE_DESCRIPTIONS[mode][lang]}`,
  );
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
  de: (title) => `[Anweisungen für ${title} wurden zurückgezogen.]`,
  fr: (title) => `[Les instructions pour ${title} ont été retirées.]`,
  pt: (title) => `[As instruções de ${title} foram retiradas.]`,
  ko: (title) => `[${title}의 지침이 철회되었습니다.]`,
  th: (title) => `[คำแนะนำสำหรับ ${title} ถูกถอนออกแล้ว]`,
};

export const MODE_SWITCH_HINTS: Record<Lang, (title: string) => string> = {
  zh: (title) => `目前模式為 ${title}，若本輪需要轉換教學姿態，請呼叫 \`set_mode\` 更換。`,
  en: (title) =>
    `The current mode is ${title}. If this reply needs a different teaching posture, call \`set_mode\` to switch.`,
  es: (title) =>
    `El modo actual es ${title}. Si esta respuesta necesita otra postura de enseñanza, llama a \`set_mode\` para cambiarlo.`,
  ja: (title) =>
    `現在のモードは ${title} です。この返答で別の教え方に変える必要があるときは、\`set_mode\` を呼び出して切り替えてください。`,
  de: (title) =>
    `Der aktuelle Modus ist ${title}. Wenn diese Antwort eine andere Lehrposition erfordert, rufe \`set_mode\` auf, um zu wechseln.`,
  fr: (title) =>
    `Le mode actuel est ${title}. Si cette réponse nécessite une autre posture pédagogique, appelez \`set_mode\` pour changer.`,
  pt: (title) =>
    `O modo atual é ${title}. Se esta resposta precisar de outra postura de ensino, chame \`set_mode\` para alternar.`,
  ko: (title) =>
    `현재 모드는 ${title}입니다. 이번 답변에서 다른 교수 자세가 필요하다면 \`set_mode\`를 호출해 전환하세요.`,
  th: (title) => `โหมดปัจจุบันคือ ${title} หากคำตอบนี้ต้องการท่าทีการสอนแบบอื่น ให้เรียก \`set_mode\` เพื่อสลับโหมด`,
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
