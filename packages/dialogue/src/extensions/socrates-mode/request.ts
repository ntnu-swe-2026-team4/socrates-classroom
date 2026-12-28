import {
  type Api,
  type AssistantMessage,
  type AssistantMessageEventStream,
  getCurrentTools,
  type Message,
  type Model,
  type SimpleStreamOptions,
  normalizeContext,
  type TranscriptContext,
} from "@earendil-works/pi-ai";
import type { Models } from "@earendil-works/pi-ai/models";
import { createAssistantMessageEventStream } from "@earendil-works/pi-ai/utils/event-stream";
import type { Lang } from "@socrates/contract";
import { requireSingleTool } from "@socrates/gateway/tool-support";
import { addUsage, EMPTY_USAGE, errorEventOf, passthrough } from "../../language-guard";
import { withoutReplyLanguage } from "../../prompts/assemble";
import type { LangSource } from "../socrates";
import { currentModeOf, isSocraticMode, modeMenu, SET_MODE_TOOL_NAME } from "./modes";

const SELECT_SECTION = "socrates-select";
export const MODE_SELECTION_ATTEMPTS = 3;

interface SelectionPrompt {
  readonly role: string;
  readonly guide: string;
  readonly student: string;
  readonly partner: string;
  readonly ask: string;
}

const SELECT: Record<Lang, SelectionPrompt> = {
  zh: {
    role: "你負責替一場蘇格拉底式對話選擇下一則回覆的模式。你不是對話者，不要回覆學生。",
    guide:
      "學生還沒說出判斷與理由時選 probing；已經說出判斷與理由後通常選 challenging；說不出理由時選 thinking；準備結束時選 summarizing；質疑或提出現實世界的事實時選 lookup；不確定自己有沒有聽懂時選 confirming。",
    student: "學生：",
    partner: "對話者：",
    ask: "呼叫 set_mode 選擇下一則回覆的模式。",
  },
  en: {
    role: "You choose the mode of the next reply in a Socratic dialogue. You are not the dialogue partner; do not reply to the student.",
    guide:
      "Choose probing while the student has not yet stated a judgment and a reason; usually challenging once they have; thinking when they cannot give a reason; summarizing when the dialogue is about to end; lookup when they raise or question a real-world fact; confirming when it is unclear whether they were understood.",
    student: "Student: ",
    partner: "Partner: ",
    ask: "Call set_mode to choose the mode of the next reply.",
  },
  es: {
    role: "Eliges el modo de la próxima respuesta en un diálogo socrático. No eres el interlocutor; no respondas al estudiante.",
    guide:
      "Elige probing mientras el estudiante no haya expuesto un juicio y una razón; normalmente challenging cuando ya lo haya hecho; thinking cuando no pueda dar una razón; summarizing cuando el diálogo esté por terminar; lookup cuando plantee o cuestione un hecho del mundo real; confirming cuando no esté claro si se le ha entendido.",
    student: "Estudiante: ",
    partner: "Interlocutor: ",
    ask: "Llama a set_mode para elegir el modo de la próxima respuesta.",
  },
  ja: {
    role: "あなたの役割は、ソクラテス式対話の次の返答で使うモードを選ぶことです。対話の相手ではないので、学生に返答しないでください。",
    guide:
      "学生がまだ判断と理由を述べていなければ probing、すでに述べていれば通常は challenging、理由を説明できなければ thinking、対話を終えようとしていれば summarizing、現実世界の事実を挙げたり疑ったりしていれば lookup、正しく理解できたか不確かなら confirming を選びます。",
    student: "学生：",
    partner: "対話相手：",
    ask: "set_mode を呼び出して、次の返答のモードを選んでください。",
  },
};

function startsTurn(messages: readonly Message[]): boolean {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message && message.role !== "system") return message.role === "user";
  }
  return false;
}

function selectsMode(messages: readonly Message[]): boolean {
  return startsTurn(messages) && getCurrentTools([...messages]).some((tool) => tool.name === SET_MODE_TOOL_NAME);
}

function textOf(content: Message["content"]): string {
  if (typeof content === "string") return content;
  return content.flatMap((part) => (part.type === "text" ? [part.text] : [])).join("");
}

function selectionMessages(messages: readonly Message[], lang: Lang): Message[] {
  const prompt = SELECT[lang];
  const lines = messages.flatMap((message) => {
    if (message.role !== "user" && message.role !== "assistant") return [];
    const text = withoutReplyLanguage(textOf(message.content)).trim();
    return text ? [`${message.role === "user" ? prompt.student : prompt.partner}${text}`] : [];
  });
  const timestamp = messages.at(-1)?.timestamp ?? 0;
  return [
    {
      role: "system",
      content: "",
      sections: { [SELECT_SECTION]: [prompt.role, modeMenu(lang), prompt.guide].join("\n\n") },
      toolsAdded: getCurrentTools([...messages]).filter((tool) => tool.name === SET_MODE_TOOL_NAME),
      timestamp,
    },
    { role: "user", content: `<dialogue>\n${lines.join("\n")}\n</dialogue>\n\n${prompt.ask}`, timestamp },
  ];
}

function withoutModeTool(messages: readonly Message[]): Message[] {
  return messages.map((message) =>
    message.role === "system"
      ? { ...message, toolsAdded: message.toolsAdded?.filter((tool) => tool.name !== SET_MODE_TOOL_NAME) }
      : message,
  );
}

export function modeAnswerMessages(messages: readonly Message[]): readonly Message[] {
  return startsTurn(messages) || currentModeOf(messages) === null ? messages : withoutModeTool(messages);
}

export function modeRequestMessages(messages: readonly Message[], lang: Lang): readonly Message[] {
  return selectsMode(messages) ? selectionMessages(messages, lang) : modeAnswerMessages(messages);
}

export function modeRequestOptions(
  messages: readonly Message[],
  options?: SimpleStreamOptions,
): SimpleStreamOptions | undefined {
  const first = messages[0];
  if (first?.role !== "system" || !first.sections?.[SELECT_SECTION]) return options;
  if (!startsTurn(messages) || options?.toolChoice === "none") return options;
  const tools = getCurrentTools([...messages]);
  if (tools.length !== 1 || tools[0]?.name !== SET_MODE_TOOL_NAME) return options;
  return requireSingleTool(SET_MODE_TOOL_NAME, options);
}

function declarationOf(message: AssistantMessage) {
  return message.content.find(
    (part) => part.type === "toolCall" && part.name === SET_MODE_TOOL_NAME && isSocraticMode(part.arguments.mode),
  );
}

async function selectThenAnswer(
  models: Models,
  model: Model<Api>,
  context: TranscriptContext,
  options: SimpleStreamOptions | undefined,
  langOf: LangSource,
  output: AssistantMessageEventStream,
): Promise<void> {
  try {
    const messages = selectionMessages(context.messages, await langOf());
    const request = normalizeContext({ messages });
    let usage = EMPTY_USAGE;
    for (let attempt = 1; attempt <= MODE_SELECTION_ATTEMPTS; attempt += 1) {
      const message = await models.streamSimple(model, request, modeRequestOptions(messages, options)).result();
      if (message.stopReason === "error" || message.stopReason === "aborted") {
        output.push({ type: "error", reason: message.stopReason, error: message });
        return;
      }
      usage = addUsage(usage, message.usage);
      const call = declarationOf(message);
      if (call) {
        const done: AssistantMessage = { ...message, content: [call], usage, stopReason: "toolUse" };
        output.push({ type: "start", partial: done });
        output.push({ type: "done", reason: "toolUse", message: done });
        return;
      }
    }
    await passthrough(
      models,
      model,
      normalizeContext({ messages: withoutModeTool(context.messages) }),
      options,
      output,
    );
  } catch (error) {
    output.push(errorEventOf(model, error instanceof Error ? error.message : "mode selection failed"));
  }
}

export function withModeSelection(models: Models, langOf: LangSource = () => "zh"): Models {
  const streamSimple: Models["streamSimple"] = (model, context, options) => {
    if (options?.toolChoice === "none" || !selectsMode(context.messages)) {
      return models.streamSimple(model, context, options);
    }
    const output = createAssistantMessageEventStream();
    void selectThenAnswer(models, model, normalizeContext(context), options, langOf, output);
    return output;
  };
  return new Proxy(models, {
    get(target, property) {
      return property === "streamSimple" ? streamSimple : Reflect.get(target, property, target);
    },
  });
}
