import { defineTool, type Extension, type GenerationHooks, type HookRegistration } from "@earendil-works/pi-durable";
import { oneOf, obj } from "@earendil-works/pi-schema";
import { replyLanguageHook, topicSection, type LangSource, type TopicSource } from "../socrates";
import { SOCRATES_MODE_KIND } from "@socrates/contract";
import {
  SET_MODE_TOOL_NAME,
  SOCRATIC_MODES,
  MODE_ROOTS,
  currentModeOf,
  extractModeSkillHistory,
  modeMenu,
  modeSkillReply,
} from "./modes";
import { modeRequestMessages } from "./request";

export * from "./modes";
export * from "./request";

export const SET_MODE_TOOL = {
  name: SET_MODE_TOOL_NAME,
  description:
    "Declare the posture for this one reply before you write it. Declaring loads the full instructions of that mode. Wait for its result before writing your reply. There is no persistent current mode: every reply starts with a fresh declaration, and repeating the same mode is normal.",
  parameters: obj({ mode: oneOf(SOCRATIC_MODES) }),
};

export interface ModeEntrySink {
  admit: (entry: { kind: string; data: unknown }) => Promise<void>;
}

export function createSetModeTool(langOf: LangSource, sink?: ModeEntrySink) {
  return defineTool({
    ...SET_MODE_TOOL,
    replay: "safe",
    async execute(args, api, context) {
      const lang = await langOf();
      const entry = { kind: SOCRATES_MODE_KIND, data: { mode: args.mode } };
      const handle = await api?.conversation(api.conversationId, context);
      if (handle) {
        await api?.commit(async (tx) => {
          await handle.admit(tx, { type: "write", entry });
        }, context);
      } else {
        await sink?.admit(entry);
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
        return { messages: modeRequestMessages(extractModeSkillHistory(messages, lang), lang) };
      },
      afterRun: async (run, api, context) => {
        if (run.reason !== "answer") return undefined;
        const { items } = await api.entries(
          { minEntryId: run.first, maxEntryId: run.last, order: "ascending" },
          1000,
          undefined,
          context,
        );
        const messages = items.flatMap((entry) => entry.model ?? []);
        if (messages.some((message) => message.role === "user") && currentModeOf(messages) === null) {
          console.warn("[socrates-mode] answer without set_mode");
        }
        return undefined;
      },
    } satisfies Partial<GenerationHooks>,
  };
}

export function socratesModeExtension(
  langOf: LangSource = () => "zh",
  topicOf: TopicSource = async () => null,
  modeSink?: ModeEntrySink,
): Extension {
  return {
    name: "socrates-mode",
    sections: [
      { key: "preamble", render: async () => MODE_ROOTS[await langOf()], tag: false },
      modeMenuSection(langOf),
      topicSection(topicOf),
    ],
    tools: [createSetModeTool(langOf, modeSink)],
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
