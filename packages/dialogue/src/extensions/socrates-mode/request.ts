import { getCurrentTools, type Message, type SimpleStreamOptions } from "@earendil-works/pi-ai";
import type { Models } from "@earendil-works/pi-ai/models";
import type { Lang } from "@socrates/contract";
import { requireSingleTool } from "@socrates/gateway/tool-support";
import { currentModeOf, SET_MODE_TOOL_NAME } from "./modes";

const SELECT: Record<Lang, string> = {
  zh: "這一步只呼叫一次 set_mode，等取得指示再回答。即使學生只打招呼、離題或延續上輪立場，也要重新選擇。此步不要輸出回覆文字。",
  en: "Call set_mode exactly once now, even for a greeting, a digression or an unchanged stance. Write no reply until the tool returns its instructions.",
  es: "Llama a set_mode una sola vez en este paso, incluso ante un saludo, un desvío del tema o la misma postura. Espera las instrucciones de la herramienta antes de responder.",
  ja: "挨拶だけのとき、話題がそれたとき、前と同じ立場のときも、ここでは set_mode を一度だけ呼び出してください。指示が返るまで返答の文章は書きません。",
};

function startsTurn(messages: readonly Message[]): boolean {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message && message.role !== "system") return message.role === "user";
  }
  return false;
}

export function modeRequestMessages(messages: readonly Message[], lang: Lang): readonly Message[] {
  if (!getCurrentTools(messages).some((tool) => tool.name === SET_MODE_TOOL_NAME)) return messages;
  const selecting = startsTurn(messages);
  if (!selecting && currentModeOf(messages) === null) return messages;
  return messages.map((message, index) => {
    if (message.role !== "system") return message;
    const toolsAdded = message.toolsAdded?.filter((tool) =>
      selecting ? tool.name === SET_MODE_TOOL_NAME : tool.name !== SET_MODE_TOOL_NAME,
    );
    const sections =
      selecting && index === 0 ? { ...message.sections, "socrates-select": SELECT[lang] } : message.sections;
    return { ...message, toolsAdded, sections };
  });
}

export function modeRequestOptions(
  messages: readonly Message[],
  options?: SimpleStreamOptions,
): SimpleStreamOptions | undefined {
  const first = messages[0];
  if (first?.role !== "system" || !first.sections?.["socrates-select"]) return options;
  if (!startsTurn(messages) || options?.toolChoice === "none") return options;
  const tools = getCurrentTools(messages);
  if (tools.length !== 1 || tools[0]?.name !== SET_MODE_TOOL_NAME) return options;
  return requireSingleTool(SET_MODE_TOOL_NAME, options);
}

export function withModeSelection(models: Models): Models {
  const streamSimple: Models["streamSimple"] = (model, context, options) =>
    models.streamSimple(model, context, modeRequestOptions(context.messages, options));
  return new Proxy(models, {
    get(target, property) {
      return property === "streamSimple" ? streamSimple : Reflect.get(target, property, target);
    },
  });
}
