import { LANG_NAMES, type Lang } from "@socrates/contract";

export interface Topic {
  title: string;
  statement: string;
}

export function topicBlock(title: string, statement: string): string {
  return `## Topic: ${title}\n${statement}`;
}

function inLanguage(request: string, lang: Lang): string {
  return `${request}\n\nWrite in ${LANG_NAMES[lang]}.`;
}

export function lookupInput(term: string, lang: Lang): string {
  return inLanguage(term, lang);
}

export function violationToolReply(alreadyRecorded: boolean): string {
  return alreadyRecorded
    ? "Already recorded. Continue the dialogue."
    : "Recorded. Continue the Socratic dialogue, gently redirecting the student.";
}
