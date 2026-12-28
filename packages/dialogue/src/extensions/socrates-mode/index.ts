import { defineTool, type Extension, type GenerationHooks, type HookRegistration } from "@earendil-works/pi-durable";
import { oneOf, obj } from "@earendil-works/pi-schema";
import { replyLanguageHook, topicSection, type LangSource, type TopicSource } from "../socrates";
import { SOCRATES_MODE_KIND } from "@socrates/contract";
import {
  SET_MODE_TOOL_NAME,
  SOCRATIC_MODES,
  MODE_ROOTS,
  modeMenu,
  modeSkillReply,
  modeSkillRequestMessages,
} from "./modes";

export * from "./modes";

export const SET_MODE_TOOL = {
  name: SET_MODE_TOOL_NAME,
  description:
    "Use set_mode to switch the Socratic teaching posture for the rest of this conversation. Calling set_mode loads the new mode's full instructions immediately and replaces the current mode. Staying in the current mode without calling set_mode is normal; call set_mode only when this reply needs a different posture.",
  parameters: obj({ mode: oneOf(SOCRATIC_MODES) }),
};

export function createSetModeTool(langOf: LangSource) {
  return defineTool({
    ...SET_MODE_TOOL,
    replay: "safe",
    async execute(args, api, context) {
      const lang = await langOf();
      const entry = { kind: SOCRATES_MODE_KIND, data: { mode: args.mode } };
      const handle = await api.conversation(api.conversationId, context);
      if (handle) {
        await api.commit(async (tx) => {
          await handle.admit(tx, { type: "write", entry });
        }, context);
      }
      return { output: [{ type: "text" as const, text: modeSkillReply(args.mode, lang) }] };
    },
  });
}

export function modeSkillExtractionHook(langOf: LangSource): HookRegistration {
  return {
    task: "pi.generation",
    handlers: {
      beforeRequest: async ({ messages }) => {
        const lang = await langOf();
        return { messages: modeSkillRequestMessages(messages, lang) };
      },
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
