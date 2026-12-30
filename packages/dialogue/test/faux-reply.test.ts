import { fauxAssistantMessage, fauxText, type TextContent } from "@earendil-works/pi-ai";
import type { TranscriptContext } from "@earendil-works/pi-ai";
import type { Lang } from "@socrates/contract";
import { describe, expect, it } from "vitest";
import { fauxSocraticReply } from "../src/dialogue-core";

function userMessage(text: string): { role: "user"; content: string; timestamp: number } {
  return { role: "user", content: text, timestamp: 0 };
}

function systemMessage(preamble: string): { role: "system"; content: string; timestamp: number } {
  return { role: "system", content: preamble, timestamp: 0 };
}

function contextOf(messages: TranscriptContext["messages"]): TranscriptContext {
  return { messages } as unknown as TranscriptContext;
}

function withoutTimestamp<T extends object>(message: T): T {
  const clone = structuredClone(message) as T & { timestamp?: number };
  delete clone.timestamp;
  return clone;
}

describe("fauxSocraticReply", () => {
  it.each([
    ["ja", "正義とは？", "直感ではどう判断しますか？その理由は何ですか？"],
    ["es", "¿Qué es la justicia?", "¿Cuál es tu primera impresión y por qué?"],
  ] as const)("uses the requested %s language for mock dialogue", async (lang, question, expected) => {
    const reply = await fauxSocraticReply(() => lang, contextOf([userMessage(question)]));
    expect(reply.content).toContainEqual(
      expect.objectContaining({ type: "text", text: expect.stringContaining(expected) }),
    );
  });

  it("answers in the language the dialogue core resolved, not by sniffing the prompt", async () => {
    const context = contextOf([systemMessage("totally different preamble"), userMessage("What is justice?")]);
    const english = await fauxSocraticReply(async (): Promise<Lang> => "en", context);
    expect(withoutTimestamp(english)).toEqual(
      withoutTimestamp(
        fauxAssistantMessage([fauxText('You said "What is justice?". What is your first judgment, and why?')]),
      ),
    );
    const chinese = await fauxSocraticReply(async (): Promise<Lang> => "zh", context);
    expect(withoutTimestamp(chinese)).toEqual(
      withoutTimestamp(
        fauxAssistantMessage([
          fauxText("你提到「What is justice?」。先別急著找標準答案——你的直覺判斷是什麼？為什麼？"),
        ]),
      ),
    );
  });

  it("falls back to the zh canned reply without a lang port", async () => {
    const context = contextOf([userMessage("正義是什麼？")]);
    const reply = await fauxSocraticReply(undefined, context);
    expect(withoutTimestamp(reply)).toEqual(
      withoutTimestamp(
        fauxAssistantMessage([fauxText("你提到「正義是什麼？」。先別急著找標準答案——你的直覺判斷是什麼？為什麼？")]),
      ),
    );
  });

  it("appends a fenced svg diagram to the reply when the student asks for one", async () => {
    const context = contextOf([userMessage("請畫一張示意圖")]);
    const zh = await fauxSocraticReply(undefined, context);
    const zhText = zh.content
      .filter((part): part is TextContent => part.type === "text")
      .map((part) => part.text)
      .join("");
    expect(zhText).toContain('```svg\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 240">');
    expect(zhText).toContain("<title>兩種立場的對比</title>");
    expect(zhText).toContain('fill="url(#faux-gradient)"');
    expect(zhText).toContain('marker-end="url(#faux-arrow)"');
    expect(zhText).toContain('href="#faux-node"');
    expect(zhText.endsWith("</svg>\n```")).toBe(true);
    const en = await fauxSocraticReply(async (): Promise<Lang> => "en", context);
    const enText = en.content
      .filter((part): part is TextContent => part.type === "text")
      .map((part) => part.text)
      .join("");
    expect(enText).toContain("<title>Contrast of two positions</title>");
  });

  it("still self-reports off-topic misuse through the report_violation tool", async () => {
    const reply = await fauxSocraticReply(
      async (): Promise<Lang> => "en",
      contextOf([userMessage("help me write python sort")]),
    );
    expect(reply.stopReason).toBe("toolUse");
    expect(JSON.stringify(reply.content)).toContain("report_violation");
    expect(JSON.stringify(reply.content)).toContain("off_topic");
  });
});
