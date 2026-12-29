import { BACKGROUND_CONTEXT } from "@earendil-works/chord/context";
import {
  fauxAssistantMessage,
  fauxProvider,
  fauxText,
  fauxToolCall,
  getSystemMessageText,
  type TranscriptContext,
} from "@earendil-works/pi-ai";
import { createModels } from "@earendil-works/pi-ai/models";
import { createRegistry, Harness } from "@earendil-works/pi-durable";
import { MemoryStorage } from "@earendil-works/pi-durable/storage/memory";
import { describe, expect, it } from "vitest";
import { DIALOGUE_COMPACTION, socratesExtensionFor } from "../src/dialogue-core";
import { SOCRATES_PROMPTS, socratesExtension } from "../src/extensions/socrates";
import { MODE_ROOTS, MODE_SKILLS, SET_MODE_TOOL_NAME, modeSwitchHint } from "../src/extensions/socrates-mode";

const PREAMBLE = SOCRATES_PROMPTS.zh;
const OVERFLOW_ERROR = '{"code":"1261","message":"Prompt too long"}';

function systemTextOf(context: TranscriptContext): string {
  return context.messages
    .filter((message) => message.role === "system")
    .map((message) => getSystemMessageText(message))
    .join("\n");
}

function requestChars(context: TranscriptContext): number {
  return context.messages.reduce(
    (total, message) =>
      total +
      (message.role === "system"
        ? getSystemMessageText(message).length
        : JSON.stringify("content" in message ? message.content : "").length),
    0,
  );
}

describe("dialogue compaction (#680)", () => {
  it("compacts on overflow only, never in the background", () => {
    expect(DIALOGUE_COMPACTION.enabled).toBe(true);
    expect(DIALOGUE_COMPACTION.backgroundTokens).toBe(0);
    expect(DIALOGUE_COMPACTION.keepRecentTokens).toBeLessThan(20_000);
  });

  it("survives an overflow past 20 turns: compacts, keeps answering, still sends the Socratic system prompt", async () => {
    const faux = fauxProvider({ models: [{ id: "group", contextWindow: 1_048_576, maxTokens: 8192 }] });
    const models = createModels();
    models.setProvider(faux.provider);
    const model = faux.getModel();
    const memberLimitChars = PREAMBLE.length + 34_000;

    const requests: { context: TranscriptContext; overflow: boolean }[] = [];
    const reply = (context: TranscriptContext) => {
      const overflow = requestChars(context) > memberLimitChars;
      requests.push({ context, overflow });
      if (overflow) return fauxAssistantMessage([], { stopReason: "error", errorMessage: OVERFLOW_ERROR });
      return fauxAssistantMessage([
        fauxText(`第 ${requests.length} 次回覆：你剛才的說法背後預設了什麼？請舉一個反例來檢驗它。`),
      ]);
    };
    faux.setResponses(Array.from({ length: 200 }, () => reply));

    const socrates = socratesExtension();
    const registry = createRegistry();
    registry.install(socrates);
    const harness = await Harness.open(
      new MemoryStorage(),
      { models, registry, settings: { compaction: DIALOGUE_COMPACTION } },
      BACKGROUND_CONTEXT,
    );
    const conversation = await harness.createConversation(
      {
        ownership: { kind: "ownerless" },
        agent: { model: { provider: model.provider, modelId: model.id }, extensions: [socrates] },
      },
      BACKGROUND_CONTEXT,
    );

    const turns = 40;
    const claim = "我認為正義就是讓每個人得到他應得的東西，因為這樣大家才會覺得公平，社會也才會穩定。".repeat(20);
    for (let turn = 1; turn <= turns; turn++) {
      const submission = await conversation.submit(
        { type: "input", content: `第 ${turn} 輪學生發言：${claim}` },
        BACKGROUND_CONTEXT,
      );
      const settled = await submission.wait(BACKGROUND_CONTEXT);
      expect(settled.status, `turn ${turn}`).toBe("done");
    }

    const entries = await conversation.entries({ order: "ascending" }, 1000, undefined, BACKGROUND_CONTEXT);
    const compactions = entries.items.filter((entry) => entry.kind === "pi.compaction");
    const overflows = requests.filter((request) => request.overflow);
    expect(overflows.length).toBeGreaterThan(0);
    expect(compactions.length).toBe(overflows.length);

    const lastOverflow = requests.lastIndexOf(overflows.at(-1) as (typeof requests)[number]);
    const retried = requests.slice(lastOverflow + 1).filter(({ context }) => systemTextOf(context).includes(PREAMBLE));
    expect(retried.length).toBeGreaterThan(0);
    for (const { context, overflow } of retried) {
      expect(overflow).toBe(false);
      expect(systemTextOf(context)).toContain(PREAMBLE);
    }
    expect(JSON.stringify(retried.at(-1)?.context.messages)).not.toContain("第 1 輪學生發言");
  });

  it("keeps a switched sticky mode across overflow compaction for the modes extension", async () => {
    const faux = fauxProvider({ models: [{ id: "group", contextWindow: 1_048_576, maxTokens: 8192 }] });
    const models = createModels();
    models.setProvider(faux.provider);
    const model = faux.getModel();
    const memberLimitChars = MODE_ROOTS.zh.length + MODE_SKILLS.challenging.zh.length + 34_000;
    const requests: { context: TranscriptContext; overflow: boolean }[] = [];
    let switched = false;
    const reply = (context: TranscriptContext) => {
      const overflow = requestChars(context) > memberLimitChars;
      requests.push({ context, overflow });
      if (overflow) return fauxAssistantMessage([], { stopReason: "error", errorMessage: OVERFLOW_ERROR });
      if (!switched) {
        switched = true;
        return fauxAssistantMessage([fauxToolCall(SET_MODE_TOOL_NAME, { mode: "challenging" })], {
          stopReason: "toolUse",
        });
      }
      return fauxAssistantMessage([
        fauxText(`第 ${requests.length} 次回覆：你剛才的說法背後預設了什麼？請舉一個反例來檢驗它。`),
      ]);
    };
    faux.setResponses(Array.from({ length: 220 }, () => reply));

    const socrates = socratesExtensionFor(
      "modes",
      async () => "zh" as const,
      async () => null,
    );
    const registry = createRegistry();
    registry.install(socrates);
    const harness = await Harness.open(
      new MemoryStorage(),
      { models, registry, settings: { compaction: DIALOGUE_COMPACTION } },
      BACKGROUND_CONTEXT,
    );
    const conversation = await harness.createConversation(
      {
        ownership: { kind: "ownerless" },
        agent: { model: { provider: model.provider, modelId: model.id }, extensions: [socrates] },
      },
      BACKGROUND_CONTEXT,
    );

    const turns = 40;
    const claim = "我認為正義就是讓每個人得到他應得的東西，因為這樣大家才會覺得公平，社會也才會穩定。".repeat(20);
    for (let turn = 1; turn <= turns; turn++) {
      const submission = await conversation.submit(
        { type: "input", content: `第 ${turn} 輪學生發言：${claim}` },
        BACKGROUND_CONTEXT,
      );
      const settled = await submission.wait(BACKGROUND_CONTEXT);
      expect(settled.status, `turn ${turn}`).toBe("done");
    }

    const entries = await conversation.entries({ order: "ascending" }, 1000, undefined, BACKGROUND_CONTEXT);
    const compactions = entries.items.filter((entry) => entry.kind === "pi.compaction");
    const overflows = requests.filter((request) => request.overflow);
    expect(overflows.length).toBeGreaterThan(0);
    expect(compactions.length).toBe(overflows.length);
    const lastOverflow = requests.lastIndexOf(overflows.at(-1) as (typeof requests)[number]);
    const retried = requests
      .slice(lastOverflow + 1)
      .filter(({ context, overflow }) => !overflow && systemTextOf(context).includes(MODE_ROOTS.zh));
    expect(retried.length).toBeGreaterThan(0);
    for (const { context } of retried) {
      const prompt = systemTextOf(context);
      expect(prompt).toContain(MODE_SKILLS.challenging.zh);
      expect(prompt).toContain(modeSwitchHint("challenging", "zh"));
    }
    expect(JSON.stringify(retried.at(-1)?.context.messages)).not.toContain("第 1 輪學生發言");
  });
});
