import type { Message } from "@earendil-works/pi-ai";
import type { Extension, GenerationHooks, HookRegistration, PromptSection } from "@earendil-works/pi-durable";
import type { Lang } from "@socrates/contract";
import {
  openingQuestionBlock,
  REPLY_LANGUAGE_LINES,
  topicBlock,
  withReplyLanguage,
  type Topic,
} from "../prompts/assemble";
import ZH from "../prompts/socrates.md?raw";
import EN from "../prompts/socrates.en.md?raw";
import ES from "../prompts/socrates.es.md?raw";
import JA from "../prompts/socrates.ja.md?raw";
import DE from "../prompts/socrates.de.md?raw";
import FR from "../prompts/socrates.fr.md?raw";
import PT from "../prompts/socrates.pt.md?raw";
import KO from "../prompts/socrates.ko.md?raw";
import TH from "../prompts/socrates.th.md?raw";

export const SOCRATES_PROMPTS: Record<Lang, string> = {
  zh: ZH.trim(),
  en: EN.trim(),
  es: ES.trim(),
  ja: JA.trim(),
  de: DE.trim(),
  fr: FR.trim(),
  pt: PT.trim(),
  ko: KO.trim(),
  th: TH.trim(),
};

export type TopicSource = () => Promise<Topic | null>;

export function topicSection(topicOf: TopicSource): PromptSection {
  return {
    key: "topic",
    render: async () => {
      const topic = await topicOf();
      if (!topic) return undefined;
      const blocks = [topicBlock(topic.title, topic.statement)];
      if (topic.openingPrompt) blocks.push(openingQuestionBlock(topic.openingPrompt));
      return blocks.join("\n\n");
    },
    tag: false,
  };
}

export type LangSource = () => Lang | Promise<Lang>;

export function withReplyLanguageOnLastStudentMessage(messages: readonly Message[], lang: Lang): readonly Message[] {
  let index = messages.length - 1;
  while (index >= 0 && messages[index]?.role !== "user") index -= 1;
  const last = messages[index];
  if (last?.role !== "user") return messages;
  const content =
    typeof last.content === "string"
      ? withReplyLanguage(last.content, lang)
      : [...last.content, { type: "text" as const, text: REPLY_LANGUAGE_LINES[lang] }];
  return messages.map((message, at) => (at === index ? { ...last, content } : message));
}

export function replyLanguageHook(langOf: LangSource): HookRegistration {
  return {
    task: "pi.generation",
    handlers: {
      beforeRequest: async ({ messages }) => ({
        messages: withReplyLanguageOnLastStudentMessage(messages, await langOf()),
      }),
    } satisfies Partial<GenerationHooks>,
  };
}

export function socratesExtension(langOf: LangSource = () => "zh", topicOf: TopicSource = async () => null): Extension {
  return {
    name: "socrates",
    sections: [
      { key: "preamble", render: async () => SOCRATES_PROMPTS[await langOf()], tag: false },
      topicSection(topicOf),
    ],
    hooks: [replyLanguageHook(langOf)],
  };
}
