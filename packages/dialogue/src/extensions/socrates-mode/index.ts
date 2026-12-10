import { defineTool, type Extension, type GenerationHooks, type HookRegistration } from "@earendil-works/pi-durable";
import { oneOf, obj } from "@earendil-works/pi-schema";
import { replyLanguageHook, topicSection, type LangSource, type TopicSource } from "../socrates";
import {
  SET_MODE_TOOL_NAME,
  SOCRATIC_MODES,
  MODE_ROOTS,
  modeMenu,
  modeSkillReply,
  withModeNoteOnLastStudentMessage,
} from "./modes";

export * from "./modes";

export function createSetModeTool(langOf: LangSource) {
  return defineTool({
    name: SET_MODE_TOOL_NAME,
    description:
      "Declare the conversational posture for your next replies. Calling it loads the full instructions of that mode, followed by the menu of the other modes. Declare it only when the posture changes; a same-mode declaration reloads its instructions.",
    parameters: obj({ mode: oneOf(SOCRATIC_MODES) }),
    replay: "safe",
    async execute(args, _api, _context) {
      const lang = await langOf();
      return { output: [{ type: "text" as const, text: modeSkillReply(args.mode, lang) }] };
    },
  });
}

export function modeNoteHook(langOf: LangSource): HookRegistration {
  return {
    task: "pi.generation",
    handlers: {
      beforeRequest: async ({ messages }) => ({
        messages: withModeNoteOnLastStudentMessage(messages, await langOf()),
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
    hooks: [replyLanguageHook(langOf), modeNoteHook(langOf)],
  };
}

function modeMenuSection(langOf: LangSource) {
  return {
    key: "socrates-mode-menu",
    render: async () => modeMenu(await langOf()),
    tag: false,
  };
}
