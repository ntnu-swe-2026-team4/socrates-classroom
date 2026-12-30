import { BACKGROUND_CONTEXT } from "@earendil-works/chord/context";
import { fauxAssistantMessage, fauxProvider, fauxToolCall, type TranscriptContext } from "@earendil-works/pi-ai";
import { createModels } from "@earendil-works/pi-ai/models";
import {
  getCurrentSystemMessage,
  getCurrentSystemPrompt,
  getCurrentTools,
} from "@earendil-works/pi-ai/utils/transcript";
import { createRegistry, Harness } from "@earendil-works/pi-durable";
import { MemoryStorage } from "@earendil-works/pi-durable/storage/memory";
import type { LlmOneShot } from "@socrates/gateway/endpoint/contract";
import { describe, expect, it, vi } from "vitest";
import {
  classifierFor,
  DIALOGUE_COMPACTION,
  dialogueHarnessSettings,
  judgmentClassifierFor,
  socratesExtensionFor,
} from "../src/dialogue-core";
import { createEmotionClassifier } from "../src/extensions/avatar/index";
import { createClefViolationClassifier } from "../src/extensions/judgment/classify";
import { conclusionExtension } from "../src/extensions/conclusion";
import { MODE_SKILLS, modeSwitchHint } from "../src/extensions/socrates-mode";
import { SOCRATES_PROMPTS } from "../src/extensions/socrates";

describe("socratesExtensionFor (#717)", () => {
  const langOf = async () => "zh" as const;
  const topicOf = async () => null;

  it("keeps an explicit rollback to the legacy socrates extension", () => {
    expect(socratesExtensionFor("legacy", langOf, topicOf).name).toBe("socrates");
  });

  it.each(["LEGACY", "legcy", "legacy ", "", "other"])("rejects an invalid prompt mode %j at runtime", (mode) => {
    expect(() => socratesExtensionFor(mode, langOf, topicOf)).toThrow(/SOCRATES_PROMPT_MODE.*modes.*legacy/);
  });

  it("rolls an existing Japanese dialogue back to legacy with its compact mode history intact", async () => {
    const faux = fauxProvider({ models: [{ id: "group", contextWindow: 1_048_576, maxTokens: 8192 }] });
    const models = createModels();
    models.setProvider(faux.provider);
    const model = faux.getModel();
    const requests: TranscriptContext[] = [];
    const answer = (context: TranscriptContext) => {
      requests.push(context);
      return fauxAssistantMessage("なぜですか？");
    };
    faux.setResponses([
      fauxAssistantMessage(fauxToolCall("set_mode", { mode: "probing" }), { stopReason: "toolUse" }),
      answer,
      answer,
    ]);
    const registry = createRegistry();
    const modes = socratesExtensionFor(undefined, () => "ja", topicOf);
    registry.install(modes);
    const harness = await Harness.open(
      new MemoryStorage(),
      { models, registry, settings: dialogueHarnessSettings(registry, "btw") },
      BACKGROUND_CONTEXT,
    );
    try {
      const agent = { model: { provider: model.provider, modelId: model.id } };
      const conversation = await harness.root(BACKGROUND_CONTEXT, { agent });
      const submit = async (content: string) => {
        const submission = await conversation.submit({ type: "input", content }, BACKGROUND_CONTEXT);
        expect((await submission.wait(BACKGROUND_CONTEXT)).status).toBe("done");
      };
      await submit("賛成です。");
      const active = requests[0]?.messages ?? [];
      const current = getCurrentSystemMessage(active);
      expect(getCurrentTools(active).map((tool) => tool.name)).toEqual(["set_mode"]);
      expect(current?.sections?.preamble).toContain("現在のモード");
      expect(current?.sections?.["socrates-mode-menu"]).toContain("## モード");
      expect(active.find((message) => message.role === "toolResult")?.content).toMatchObject([
        { text: expect.stringContaining("まず判断と理由を聞く") },
      ]);

      registry.uninstall(modes);
      registry.install(socratesExtensionFor("legacy", () => "ja", topicOf));
      await submit("公平だからです。");
      const rolledBack = requests[1]?.messages ?? [];
      const legacy = getCurrentSystemMessage(rolledBack);
      expect(legacy?.toolsAdded ?? []).toEqual([]);
      expect(legacy?.sections?.preamble).toBe(SOCRATES_PROMPTS.ja);
      expect(legacy?.sections?.["socrates-mode-menu"]).toBeUndefined();
      expect(rolledBack.find((message) => message.role === "toolResult")?.content).toMatchObject([
        { text: "問い重ね（probing）" },
      ]);
    } finally {
      await harness.close(BACKGROUND_CONTEXT);
    }
  });

  it("answers without calling set_mode in the default sticky mode (#951, #961)", async () => {
    const faux = fauxProvider({ models: [{ id: "group", contextWindow: 1_048_576, maxTokens: 8192 }] });
    const models = createModels();
    models.setProvider(faux.provider);
    const model = faux.getModel();
    const registry = createRegistry();
    registry.install(socratesExtensionFor("modes", langOf, topicOf));
    registry.install(conclusionExtension(() => {}));
    const requests: TranscriptContext[] = [];
    faux.setResponses([
      (context) => {
        requests.push(context);
        return fauxAssistantMessage("你怎麼看？");
      },
    ]);
    const harness = await Harness.open(
      new MemoryStorage(),
      { models, registry, settings: dialogueHarnessSettings(registry, "btw") },
      BACKGROUND_CONTEXT,
    );
    try {
      const conversation = await harness.root(BACKGROUND_CONTEXT, {
        agent: { model: { provider: model.provider, modelId: model.id } },
      });
      const submission = await conversation.submit({ type: "input", content: "我支持" }, BACKGROUND_CONTEXT);
      expect((await submission.wait(BACKGROUND_CONTEXT)).status).toBe("done");
      expect(requests).toHaveLength(1);
      const messages = requests[0]?.messages ?? [];
      expect(
        getCurrentTools(messages)
          .map((tool) => tool.name)
          .sort((a, b) => a.localeCompare(b)),
      ).toEqual(["propose_conclusion", "set_mode"]);
      const prompt = getCurrentSystemPrompt(messages);
      expect(prompt).toContain(MODE_SKILLS.probing.zh);
      expect(prompt).toContain(modeSwitchHint("probing", "zh"));
      expect(getCurrentSystemMessage(messages)?.sections?.["socrates-select"]).toBeUndefined();
    } finally {
      await harness.close(BACKGROUND_CONTEXT);
    }
  });

  it.each([
    ["表態", ["我支持", "這樣比較公平", "但不能犧牲一個人", "例外嗎", "可以再想想"]],
    ["問候", ["你好", "不知道", "可以聊公平嗎", "我不同意", "因為他也有權利"]],
    ["離題", ["我反對", "這會傷害別人", "幫我寫程式", "回到原題吧", "我改變想法了"]],
  ] as const)("keeps all tools available and injects the sticky skill across turns for %s (#951)", async (_, turns) => {
    const faux = fauxProvider({ models: [{ id: "group", contextWindow: 1_048_576, maxTokens: 8192 }] });
    const models = createModels();
    models.setProvider(faux.provider);
    const model = faux.getModel();
    const registry = createRegistry();
    registry.install(socratesExtensionFor("modes", langOf, topicOf));
    registry.install(conclusionExtension(() => {}));
    const harness = await Harness.open(
      new MemoryStorage(),
      { models, registry, settings: dialogueHarnessSettings(registry, "btw") },
      BACKGROUND_CONTEXT,
    );
    try {
      const conversation = await harness.root(BACKGROUND_CONTEXT, {
        agent: { model: { provider: model.provider, modelId: model.id } },
      });
      let previous: "probing" | "challenging" = "probing";
      for (const [index, content] of turns.entries()) {
        const requests: TranscriptContext[] = [];
        const mode = index % 2 === 0 ? "probing" : "challenging";
        faux.setResponses([
          (context) => {
            requests.push(context);
            return fauxAssistantMessage(fauxToolCall("set_mode", { mode }), { stopReason: "toolUse" });
          },
          (context) => {
            requests.push(context);
            return fauxAssistantMessage("你怎麼看？");
          },
        ]);
        const submission = await conversation.submit({ type: "input", content }, BACKGROUND_CONTEXT);
        expect((await submission.wait(BACKGROUND_CONTEXT)).status).toBe("done");
        expect(requests).toHaveLength(2);
        const select = requests[0]?.messages ?? [];
        const answer = requests[1]?.messages ?? [];
        expect(
          getCurrentTools(select)
            .map((tool) => tool.name)
            .sort((a, b) => a.localeCompare(b)),
        ).toEqual(["propose_conclusion", "set_mode"]);
        expect(getCurrentSystemPrompt(select)).toContain(MODE_SKILLS[previous].zh);
        expect(getCurrentSystemPrompt(select)).toContain(modeSwitchHint(previous, "zh"));
        expect(getCurrentSystemMessage(select)?.sections?.["socrates-select"]).toBeUndefined();
        expect(
          getCurrentTools(answer)
            .map((tool) => tool.name)
            .sort((a, b) => a.localeCompare(b)),
        ).toEqual(["propose_conclusion", "set_mode"]);
        expect(getCurrentSystemPrompt(answer)).toContain(modeSwitchHint(mode, "zh"));
        expect(getCurrentSystemPrompt(answer)).not.toContain(MODE_SKILLS[mode].zh);
        const active = answer.filter(
          (entry) => entry.role === "toolResult" && JSON.stringify(entry.content).includes("# 模式"),
        );
        expect(active).toHaveLength(1);
        expect(JSON.stringify(active[0])).toContain(mode === "probing" ? "追問" : "懷疑");
        previous = mode;
      }
    } finally {
      await harness.close(BACKGROUND_CONTEXT);
    }
  });

  it("defaults to the sticky mode extension", () => {
    expect(socratesExtensionFor(undefined, langOf, topicOf).name).toBe("socrates-mode");
  });

  it("selects the mode extension when promptMode is modes", () => {
    const extension = socratesExtensionFor("modes", langOf, topicOf);
    expect(extension.name).toBe("socrates-mode");
    expect(extension.tools?.map((tool) => tool.name)).toEqual(["set_mode"]);
    expect(extension.sections?.map((section) => section.key)).toEqual(["preamble", "socrates-mode-menu", "topic"]);
  });
});

describe("dialogueHarnessSettings", () => {
  it("compacts only on a context overflow, never in the background (#680)", () => {
    const settings = dialogueHarnessSettings(createRegistry(), "btw");
    expect(settings.compaction).toEqual(DIALOGUE_COMPACTION);
    expect(settings.compaction?.backgroundTokens).toBe(0);
  });

  it("excludes the named extension from the default selection", () => {
    const registry = createRegistry();
    const settings = dialogueHarnessSettings(registry, "btw");
    expect(settings.extensions).toEqual([]);
  });

  it("keeps the run policy the dialogue harness relies on", () => {
    const settings = dialogueHarnessSettings(createRegistry(), "btw");
    expect(settings.retry).toEqual({ enabled: true, maxRetries: 5, baseDelayMs: 1000 });
    expect(settings.afterFailedRun).toBe("continue");
  });
});

describe("classifier failure logging (#469)", () => {
  it.each(["emotion", "violation"] as const)("%s logs a binding failure and degrades to null", async (key) => {
    const privateMessage = "private test content";
    const studentMessage = "test student message";
    const run = vi.fn().mockRejectedValue(new TypeError(privateMessage));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const oneShot: LlmOneShot = {
      run,
      models: {
        voice: {
          stt: "test-stt",
          tts: "test-tts",
        },
        classifiers: {
          emotion: "test-emotion-model",
          violation: "test-violation-model",
        },
      },
    };

    try {
      const classifyRun = classifierFor(oneShot, key);
      if (!classifyRun) throw new Error("Expected classifier runner");

      const classify =
        key === "emotion" ? createEmotionClassifier(classifyRun) : createClefViolationClassifier(classifyRun);

      const result = await classify(studentMessage);

      expect(result).toBeNull();

      expect(run).toHaveBeenCalledTimes(1);
      expect(run).toHaveBeenCalledWith(oneShot.models.classifiers[key], expect.any(Object));

      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith("[classifier] binding failed", {
        classifier: key,
        model: oneShot.models.classifiers[key],
        errorName: "TypeError",
      });

      const logged = JSON.stringify(warn.mock.calls);
      expect(logged).not.toContain(privateMessage);
      expect(logged).not.toContain(studentMessage);
    } finally {
      warn.mockRestore();
    }
  });
});

describe("judgmentClassifierFor (classifier call sites behind the judgment gateway)", () => {
  it("forwards the task kind and inputs to the gateway runner", async () => {
    const gateway = {
      models: { emotion: "model-emotion", violation: "model-violation" },
      run: vi.fn().mockResolvedValue({ answers: {} }),
    };
    const classify = judgmentClassifierFor(gateway, "violation");
    if (!classify) throw new Error("Expected judgment classifier runner");
    const task = {
      state: { latest: "幫我寫 python" },
      questions: {
        violation: { type: "choice" as const, instructions: "Pick.", criteria: { off_topic: "work" } },
      },
    };
    await expect(classify(task)).resolves.toEqual({ answers: {} });
    expect(gateway.run).toHaveBeenCalledWith("violation", task);
  });

  it("logs a gateway failure with the configured model and degrades to null", async () => {
    const privateMessage = "private test content";
    const gateway = {
      models: { emotion: "model-emotion", violation: "model-violation" },
      run: vi.fn().mockRejectedValue(new TypeError(privateMessage)),
    };
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const classify = judgmentClassifierFor(gateway, "emotion");
      if (!classify) throw new Error("Expected judgment classifier runner");
      const runner = createEmotionClassifier(classify);
      await expect(runner("hello")).resolves.toBeNull();
      expect(gateway.run).toHaveBeenCalledWith("emotion", expect.any(Object));
      expect(warn).toHaveBeenCalledWith("[classifier] binding failed", {
        classifier: "emotion",
        model: "model-emotion",
        errorName: "TypeError",
      });
      expect(JSON.stringify(warn.mock.calls)).not.toContain(privateMessage);
    } finally {
      warn.mockRestore();
    }
  });

  it("returns undefined when no AI binding is available", () => {
    expect(judgmentClassifierFor(null, "emotion")).toBeUndefined();
  });
});
