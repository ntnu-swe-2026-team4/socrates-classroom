import { LANG_NAMES, type Lang } from "@socrates/contract";

export interface Topic {
  title: string;
  statement: string;
  prompts?: readonly string[];
  openingPrompt?: string;
}

export function topicBlock(title: string, statement: string): string {
  return `## Topic: ${title}\n${statement}`;
}

export function openingQuestionBlock(openingPrompt: string): string {
  return `The student was shown this opening question on screen before their first reply:\n${openingPrompt}`;
}

function inLanguage(request: string, lang: Lang): string {
  return `${request}\n\nWrite in ${LANG_NAMES[lang]}.`;
}

export const REPLY_LANGUAGE_LINES: Record<Lang, string> = {
  zh: "〔回覆語言：台灣繁體中文與台灣日常用語〕",
  en: "[Reply language: English]",
  es: "[Idioma de respuesta: español]",
  ja: "〔回答言語：日本語（日本の日常語）〕",
  de: "[Antwortsprache: Deutsch]",
  fr: "[Langue de réponse : français]",
  pt: "[Idioma de resposta: português]",
  ko: "[답변 언어: 한국어]",
  th: "[ภาษาที่ตอบ: ภาษาไทย]",
};

export function withReplyLanguage(said: string, lang: Lang): string {
  return `${said}\n\n${REPLY_LANGUAGE_LINES[lang]}`;
}

export function withoutReplyLanguage(said: string): string {
  for (const line of Object.values(REPLY_LANGUAGE_LINES)) {
    if (said.endsWith(`\n\n${line}`)) return said.slice(0, -`\n\n${line}`.length);
  }
  return said;
}

export function lookupInput(term: string, lang: Lang): string {
  return inLanguage(term, lang);
}

export function conclusionToolReply(): string {
  return "The end-discussion button is now shown above the student's input box and stays there until the student presses it. Now write your one reply to the student: a single short sentence saying they can press the button to end, plus a brief goodbye that does not evaluate their performance. Do not ask in words whether to end.";
}

export function violationToolReply(alreadyRecorded: boolean): string {
  return alreadyRecorded
    ? "Already recorded. Continue the dialogue."
    : "Recorded. Continue the Socratic dialogue, gently redirecting the student.";
}
