import {
  type AssistantMessage,
  fauxAssistantMessage,
  fauxProvider,
  fauxToolCall,
  getCurrentTools,
  type Message,
  normalizeContext,
  type TranscriptContext,
} from "@earendil-works/pi-ai";
import { createModels } from "@earendil-works/pi-ai/models";
import type { Lang } from "@socrates/contract";
import { describe, expect, it } from "vitest";
import {
  MODE_SELECTION_ATTEMPTS,
  modeRequestMessages,
  SET_MODE_TOOL,
  withModeSelection,
} from "../src/extensions/socrates-mode";
import { withReplyLanguage } from "../src/prompts/assemble";

const OTHER_TOOL = { ...SET_MODE_TOOL, name: "report_violation" };
const declare = (mode: string) => fauxAssistantMessage(fauxToolCall("set_mode", { mode }), { stopReason: "toolUse" });

function contextOf(lang: Lang = "zh"): TranscriptContext {
  return normalizeContext({
    systemPrompt: "ROOT PROMPT",
    tools: [SET_MODE_TOOL, OTHER_TOOL],
    messages: [
      { role: "user", content: "我會拉桿", timestamp: 1 },
      fauxAssistantMessage("為什麼？"),
      { role: "user", content: withReplyLanguage("五條命比較多", lang), timestamp: 2 },
    ],
  });
}

function run(replies: AssistantMessage[], context = contextOf()) {
  const faux = fauxProvider({ models: [{ id: "test" }] });
  const models = createModels();
  models.setProvider(faux.provider);
  const requests: (readonly Message[])[] = [];
  faux.setResponses(
    replies.map((reply) => (request: TranscriptContext) => {
      requests.push(request.messages);
      return reply;
    }),
  );
  const result = withModeSelection(models).streamSimple(faux.getModel(), context).result();
  return result.then((message) => ({ message, requests }));
}

const textOf = (message: AssistantMessage) =>
  message.content.flatMap((part) => (part.type === "text" ? [part.text] : [])).join("");
const toolsOf = (messages: readonly Message[] | undefined) =>
  getCurrentTools([...(messages ?? [])]).map((tool) => tool.name);

describe("mode selection before each reply (#961)", () => {
  it.each(["zh", "en", "es", "ja"] as const)("asks about a transcript rather than the live chat in %s", (lang) => {
    const messages = modeRequestMessages(contextOf(lang).messages, lang);
    expect(messages.map((message) => message.role)).toEqual(["system", "user"]);
    expect(toolsOf(messages)).toEqual(["set_mode"]);
    const asked = JSON.stringify(messages);
    for (const said of ["我會拉桿", "為什麼？", "五條命比較多"]) expect(asked).toContain(said);
    expect(asked).not.toContain("ROOT PROMPT");
    expect(asked).not.toMatch(/〔|\[Reply language|\[Idioma/);
  });

  it("asks again when the model answers instead of declaring, and never shows that answer", async () => {
    const { message, requests } = await run([fauxAssistantMessage("偷跑的回覆"), declare("challenging")]);
    expect(requests).toHaveLength(2);
    expect(textOf(message)).toBe("");
    expect(message.stopReason).toBe("toolUse");
    expect(message.content).toMatchObject([{ type: "toolCall", name: "set_mode", arguments: { mode: "challenging" } }]);
  });

  it("does not accept an unknown mode", async () => {
    const { message, requests } = await run([declare("debating"), declare("thinking")]);
    expect(requests).toHaveLength(2);
    expect(message.content).toMatchObject([{ arguments: { mode: "thinking" } }]);
  });

  it("still answers the student from the full dialogue when no mode is ever declared", async () => {
    const misses = Array.from({ length: MODE_SELECTION_ATTEMPTS }, () => fauxAssistantMessage("偷跑的回覆"));
    const { message, requests } = await run([...misses, fauxAssistantMessage("為什麼人數最重要？")]);
    expect(requests).toHaveLength(MODE_SELECTION_ATTEMPTS + 1);
    expect(textOf(message)).toBe("為什麼人數最重要？");
    expect(JSON.stringify(requests.at(-1))).toContain("ROOT PROMPT");
    expect(toolsOf(requests.at(-1))).toEqual(["report_violation"]);
  });

  it("passes a provider failure on without retrying", async () => {
    const failed = fauxAssistantMessage("", { stopReason: "error", errorMessage: "rate limited" });
    const { message, requests } = await run([failed, declare("probing")]);
    expect(requests).toHaveLength(1);
    expect(message).toMatchObject({ stopReason: "error", errorMessage: "rate limited" });
  });

  it("leaves requests without the mode tool untouched", async () => {
    const context = normalizeContext({
      tools: [OTHER_TOOL],
      messages: [{ role: "user", content: "嗨", timestamp: 1 }],
    });
    const { message, requests } = await run([fauxAssistantMessage("你好")], context);
    expect(textOf(message)).toBe("你好");
    expect(requests).toEqual([context.messages]);
  });
});
