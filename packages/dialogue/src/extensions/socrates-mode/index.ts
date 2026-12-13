import { defineTool, type Extension, type GenerationHooks, type HookRegistration } from "@earendil-works/pi-durable";
import { oneOf, obj } from "@earendil-works/pi-schema";
import { replyLanguageHook, topicSection, type LangSource, type TopicSource } from "../socrates";
import {
  SET_MODE_TOOL_NAME,
  SOCRATIC_MODES,
  MODE_ROOTS,
  extractModeSkillHistory,
  modeMenu,
  modeSkillReply,
} from "./modes";

export * from "./modes";

export function createSetModeTool(langOf: LangSource) {
  return defineTool({
    name: SET_MODE_TOOL_NAME,
    description:
      "Declare the posture for this one reply before you write it. Declaring loads the full instructions of that mode, followed by the menu of the other modes; write your reply after the declaration. There is no persistent current mode: every reply starts with a fresh declaration, and repeating the same mode is normal.",
    parameters: obj({ mode: oneOf(SOCRATIC_MODES) }),
    replay: "safe",
    async execute(args, _api, _context) {
      const lang = await langOf();
      return { output: [{ type: "text" as const, text: modeSkillReply(args.mode, lang) }] };
    },
  });
}

export function modeSkillExtractionHook(langOf: LangSource): HookRegistration {
  return {
    task: "pi.generation",
    handlers: {
      beforeRequest: async ({ messages }) => ({
        messages: extractModeSkillHistory(messages, await langOf()),
      }),
    } satisfies Partial<GenerationHooks>,
  };
}

export function socratesModeExtension(
  langOf: LangSource = () => "zh",
  topicOf: TopicSource = async () => null,
): Extension {
  return {
    name: "socrates-mode",
    sections: [
      { key: "preamble", render: async () => MODE_ROOTS[await langOf()], tag: false },
      modeMenuSection(langOf),
      topicSection(topicOf),
    ],
    tools: [createSetModeTool(langOf)],
    hooks: [replyLanguageHook(langOf), modeSkillExtractionHook(langOf)],
  };
}

function modeMenuSection(langOf: LangSource) {
  return {
    key: "socrates-mode-menu",
    render: async () => modeMenu(await langOf()),
    tag: false,
  };
}
