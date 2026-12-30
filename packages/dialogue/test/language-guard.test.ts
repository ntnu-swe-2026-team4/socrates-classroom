import { fauxText, type Api } from "@earendil-works/pi-ai";
import type {
  AssistantMessage,
  AssistantMessageEvent,
  Message,
  Model,
  SimpleStreamOptions,
  TranscriptContext,
  Usage,
} from "@earendil-works/pi-ai";
import type { Models } from "@earendil-works/pi-ai/models";
import { createAssistantMessageEventStream } from "@earendil-works/pi-ai/utils/event-stream";
import { describe, expect, it } from "vitest";
import {
  continuationOf,
  DEFAULT_GUARD_SETTINGS,
  foreignShare,
  LanguageMonitor,
  MIN_UNITS,
  parseGuardSettings,
  shareExceeds,
  shareRatio,
  stripRepeat,
  withLanguageGuard,
  type GuardSettings,
  type Pushed,
} from "../src/language-guard";

const ZH = "你把幻覺說成感受和因果不一致，那麼是什麼讓你相信選擇是被決定的呢？";
const EN = "You said free will is an illusion. What makes you believe our choices are caused?";
const ES = "Dices que la libertad es una ilusión. ¿Qué te hace pensar que todo está determinado?";

const settings = (overrides: Partial<GuardSettings> = {}): GuardSettings => ({
  ...DEFAULT_GUARD_SETTINGS,
  ...overrides,
});

const collect = async (stream: AsyncIterable<AssistantMessageEvent>): Promise<AssistantMessageEvent[]> => {
  const events: AssistantMessageEvent[] = [];
  for await (const event of stream) events.push(event);
  return events;
};

const textOfDone = (events: AssistantMessageEvent[]): string => {
  const done = events.at(-1);
  if (done?.type !== "done") throw new Error(`expected a done event, got ${done?.type ?? "nothing"}`);
  return done.message.content
    .filter((block): block is { type: "text"; text: string } => block.type === "text")
    .map((block) => block.text)
    .join("");
};

const model = (): Model<Api> =>
  ({
    api: "test" as Api,
    provider: "test",
    id: "test-model",
    name: "Test",
    baseUrl: "",
    input: ["text"],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    reasoning: false,
  }) as unknown as Model<Api>;

const contextOf = (messages: Message[]): TranscriptContext => ({ messages }) as unknown as TranscriptContext;

const usage = (output: number): Usage => ({
  input: 10,
  output,
  cacheRead: 0,
  cacheWrite: 0,
  totalTokens: 10 + output,
  cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
});

const baseMessage = (text: string, messageUsage: Usage): AssistantMessage => ({
  role: "assistant",
  api: "test" as Api,
  provider: "test",
  model: "test-model",
  content: [fauxText(text)],
  usage: messageUsage,
  stopReason: "stop",
  timestamp: 1_000,
});

interface Scripted {
  models: Models;
  signals: AbortSignal[];
  requests: Message[][];
}

const scriptedModels = (
  attempts: Array<{ chunks: string[]; stopReason?: AssistantMessage["stopReason"] }>,
  messageUsage: Usage = usage(5),
): Scripted => {
  const signals: AbortSignal[] = [];
  const requests: Message[][] = [];
  const models = {
    streamSimple: (_model: Model<Api>, context: TranscriptContext, options?: SimpleStreamOptions) => {
      if (options?.signal) signals.push(options.signal);
      requests.push([...context.messages]);
      const attempt = requests.length - 1;
      const { chunks, stopReason } = attempts[Math.min(attempt, attempts.length - 1)] ?? { chunks: [] };
      const stream = createAssistantMessageEventStream();
      let text = "";
      const partial = (): AssistantMessage => baseMessage(text, messageUsage);
      stream.push({ type: "start", partial: partial() });
      stream.push({ type: "text_start", contentIndex: 0, partial: partial() });
      for (const chunk of chunks) {
        text += chunk;
        stream.push({ type: "text_delta", contentIndex: 0, delta: chunk, partial: partial() });
      }
      stream.push({ type: "text_end", contentIndex: 0, content: text, partial: partial() });
      stream.push({ type: "done", reason: "stop", message: { ...partial(), stopReason: stopReason ?? "stop" } });
      return stream;
    },
  } as unknown as Models;
  return { models, signals, requests };
};

const streamed = async (
  models: Models,
  lang: string,
  context: TranscriptContext,
  settingsOverride: Partial<GuardSettings> = {},
): Promise<AssistantMessageEvent[]> => {
  const guarded = withLanguageGuard(models, {
    langOf: () => Promise.resolve(lang as never),
    settings: settings(settingsOverride),
  });
  return await collect(guarded.streamSimple(model(), context, undefined));
};

const finishWith = (monitor: LanguageMonitor, text: string): Pushed => {
  const first = monitor.push(text);
  const last = monitor.finish();
  return { passed: first.passed + last.passed, rejected: first.rejected ?? last.rejected };
};

describe("foreignShare", () => {
  it("gives the expected language no foreign share", () => {
    expect(foreignShare("zh", ZH).foreign).toBe(0);
    expect(foreignShare("en", EN).foreign).toBe(0);
    expect(foreignShare("es", ES).foreign).toBe(0);
  });

  it("counts another language as entirely foreign", () => {
    expect(shareRatio(foreignShare("en", ZH))).toBeGreaterThan(0.99);
    expect(shareRatio(foreignShare("zh", EN))).toBeGreaterThan(0.99);
    expect(shareRatio(foreignShare("es", EN))).toBeGreaterThan(0.99);
    expect(shareRatio(foreignShare("en", ES))).toBeGreaterThan(0.99);
  });

  it("counts simplified characters as foreign but keeps shared ones", () => {
    expect(shareExceeds(foreignShare("zh", "我们今天讨论到这里，谢谢你的思考。"), 0.3)).toBe(true);
    const tw = "台灣的皇后在里長家後面游泳，范先生只准我們占一個位置。";
    expect(foreignShare("zh", tw).foreign).toBe(0);
  });

  it("keeps a few foreign words under the threshold", () => {
    expect(
      shareExceeds(foreignShare("zh", "你提到 free will，這個說法很有意思，那麼你認為它和責任有什麼關係呢？"), 0.3),
    ).toBe(false);
    expect(
      shareExceeds(foreignShare("en", "When you say 自由 you seem to mean being free from outside pressure."), 0.3),
    ).toBe(false);
  });

  it("counts a hanzi as one unit and an alphabetic word as one unit", () => {
    const at = "這個問題很有趣 free will matters";
    const over = "這個問題很有趣 free will really matters";
    expect(foreignShare("zh", at)).toEqual({ judged: 10, foreign: 3 });
    expect(shareExceeds(foreignShare("zh", at), 0.3)).toBe(false);
    expect(shareExceeds(foreignShare("zh", over), 0.3)).toBe(true);
    expect(foreignShare("zh", "想想想 categorical，123！").judged).toBe(4);
    for (const window of [
      "你提到 free will，這個說法很有意思，那麼你認",
      "你提到康德的定言令式（categorical imperative），那麼你認為",
    ]) {
      expect(shareRatio(foreignShare("zh", window))).toBeLessThan(0.2);
    }
  });

  it("does not judge short text", () => {
    expect(shareExceeds(foreignShare("en", "好的"), 0.3)).toBe(false);
    expect(shareExceeds(foreignShare("zh", "OK"), 0.3)).toBe(false);
    expect(foreignShare("zh", "OK")).toEqual({ judged: 1, foreign: 1 });
  });

  it("uses the detector only when enough latin words decide between supported latin languages", () => {
    expect(shareExceeds(foreignShare("en", "Pero la libertad del pueblo es importante para la sociedad."), 0.3)).toBe(
      true,
    );
    expect(shareExceeds(foreignShare("es", EN), 0.3)).toBe(true);
    expect(foreignShare("en", "the five people").foreign).toBe(0);
    expect(foreignShare("en", "What makes it fair?").foreign).toBe(0);
    expect(shareExceeds(foreignShare("en", "Mais quelle est la raison de cette conviction que tu défends"), 0.3)).toBe(
      true,
    );
    expect(
      shareExceeds(foreignShare("en", "Warum denkst du, dass diese Entscheidung gerecht und richtig ist?"), 0.3),
    ).toBe(true);
    expect(
      shareExceeds(foreignShare("en", "Por que você acha que essa decisão é justa para todas as pessoas?"), 0.3),
    ).toBe(true);
    expect(shareExceeds(foreignShare("en", "당신이 말하는 정의란 정확히 무엇을 의미하나요?"), 0.3)).toBe(true);
    expect(shareExceeds(foreignShare("en", "ทำไมคุณจึงคิดว่าการตัดสินใจนี้เป็นธรรมสำหรับทุกคน"), 0.3)).toBe(true);
  });

  it("treats non-latin alphabetic words as foreign", () => {
    expect(foreignShare("en", "Когда ты говоришь о свободе, что ты имеешь в виду?").foreign).toBe(10);
  });

  it("ignores quoted spans when counting foreign units", () => {
    const reply = "你提到「We should always maximize happiness for the greatest number of people」。這個原則有界限嗎？";
    expect(foreignShare("zh", reply).foreign).toBe(0);
    expect(shareExceeds(foreignShare("zh", reply), 0.3)).toBe(false);
  });

  it("ignores fenced code blocks and inline code when counting foreign units", () => {
    const fenced =
      "這個想法可以用程式表示：\n```js\nconst total = items.reduce((sum, item) => sum + item.price, 0);\nconsole.log(total);\n```\n你認為這個例子能證明什麼呢？";
    expect(foreignShare("zh", fenced).foreign).toBe(0);
    const inline = "你可以寫成 `const total = items.reduce((sum, item) => sum + item.price, 0)` 來表示這個想法，對嗎？";
    expect(foreignShare("zh", inline).foreign).toBe(0);
  });
});

describe("LanguageMonitor windowing", () => {
  it("cuts the window in units, not characters", () => {
    const first = new LanguageMonitor("en", settings({ windowUnits: 10 }));
    expect(first.push("You said free will is an illusion and that it means nothing to you").passed).toBe(
      "You said free will is an illusion and that it ",
    );
    const held = new LanguageMonitor("en", settings({ windowUnits: 10 }));
    expect(held.push("You said free will is an illusion and that it").passed).toBe("");
    const zh = new LanguageMonitor("zh", settings({ windowUnits: 10 }));
    expect(zh.push("你說自由意志是一種幻覺而且").passed).toBe("你說自由意志是一種幻");
  });

  it("checks the first complete sentence before the window fills", () => {
    const monitor = new LanguageMonitor("en", settings());
    expect(monitor.push("You said free will is an illusion. What makes").passed).toBe(
      "You said free will is an illusion. ",
    );
    const decimals = new LanguageMonitor("en", settings());
    expect(decimals.push("Yes. It costs 3.5 dollars").passed).toBe("");
  });

  it("waits for the next character when a piece ends on a period", () => {
    const monitor = new LanguageMonitor("en", settings());
    expect(monitor.push("The price is about 3.").passed).toBe("");
    expect(monitor.push("5 dollars. Is that fair?").passed).toBe("The price is about 3.5 dollars. ");
    expect(monitor.finish().passed).toBe("Is that fair?");
  });

  it("extends a short ambiguous window until there is enough content to decide", () => {
    const monitor = new LanguageMonitor("zh", settings());
    expect(monitor.push("你提到「What is justice?")).toEqual({ passed: "", rejected: null });
    expect(monitor.push("」。先別急著找標準答案——").passed).toBe("");
    expect(monitor.push("你的直覺判斷是什麼？")).toEqual({
      passed: "你提到「What is justice?」。先別急著找標準答案——你的直覺判斷是什麼？",
      rejected: null,
    });
  });

  it("keeps what was sent when a window switches language", () => {
    const monitor = new LanguageMonitor("en", settings());
    const pushed = monitor.push(
      "You said justice matters most here, and that is an important point. 但是你有沒有想過，如果那五個人是罪犯呢？這樣還公平嗎？",
    );
    expect(pushed.passed).toBe("You said justice matters most here, and that is an important point. ");
    expect(pushed.rejected).not.toBeNull();
    expect(shareRatio(pushed.rejected?.share ?? { judged: 0, foreign: 0 })).toBeGreaterThan(0.9);
  });

  it("deduplicates a continuation that repeats what was sent", () => {
    const sent = "You said justice matters most here, and that is an important point. ";
    const monitor = new LanguageMonitor("en", settings());
    monitor.beginContinuation(sent);
    let out = monitor.push("You said ").passed;
    out += monitor.push("justice matters most here, and that is an important point.").passed;
    out += monitor.push(" But what if they were criminals?").passed;
    out += monitor.finish().passed;
    expect(out).toBe("But what if they were criminals?");
  });

  it("joins an overlapping continuation without repeating", () => {
    expect(stripRepeat("that is an important ", "important point. Why?")).toBe("point. Why?");
    expect(stripRepeat("an important point,", "and why?")).toBe(" and why?");
    expect(stripRepeat("你說得很清楚。", "那麼為什麼？")).toBe("那麼為什麼？");
    expect(stripRepeat("我們可以想想", "想想看別的例子")).toBe("想想看別的例子");
    expect(stripRepeat("The answer is", "isn't it?")).toBe(" isn't it?");
    expect(stripRepeat("你說得很清楚，我們可以想想", "我們可以想想看別的例子")).toBe("看別的例子");
  });

  it("strips trailing whitespace and repeated runs in linear time", () => {
    expect(stripRepeat("hello\u3000", "hello world")).toBe("world");
    const adversarial = `a${" ".repeat(60_000)}b`;
    const startedAt = Date.now();
    const stripped = stripRepeat(adversarial, "tail");
    expect(stripped).toBe(" tail");
    expect(Date.now() - startedAt).toBeLessThan(500);
  });

  it("keeps new text that happens to match the last characters", () => {
    const monitor = new LanguageMonitor("zh", settings());
    monitor.beginContinuation("你說得很清楚，我們可以想想");
    let out = monitor.push("我們可以").passed;
    out += monitor.push("想想看別的例子").passed;
    out += monitor.finish().passed;
    expect(out).toBe("看別的例子");
  });

  it("passes everything through after the retry limit", () => {
    const monitor = new LanguageMonitor("en", settings({ maxRetries: 1 }));
    expect(monitor.push(ZH).rejected).not.toBeNull();
    monitor.beginContinuation("");
    expect(finishWith(monitor, ZH).passed).toBe(ZH);
    expect(monitor.gaveUp).toBe(true);
  });

  it("passes through immediately with zero retries", () => {
    const monitor = new LanguageMonitor("en", settings({ maxRetries: 0 }));
    expect(finishWith(monitor, ZH).passed).toBe(ZH);
    expect(monitor.gaveUp).toBe(true);
  });

  it("honors a configurable threshold", () => {
    const mixed = "You said 正義很重要 but what about the five people?";
    expect(finishWith(new LanguageMonitor("en", settings({ maxForeignShare: 0.3 })), mixed).rejected).not.toBeNull();
    expect(finishWith(new LanguageMonitor("en", settings({ maxForeignShare: 0.95 })), mixed).rejected).toBeNull();
  });

  it("still checks a short last sentence written in another script", () => {
    const simplified = new LanguageMonitor("zh", settings());
    expect(simplified.push(ZH).rejected).toBeNull();
    expect(simplified.push("谢谢。").rejected).toBeNull();
    expect(simplified.finish().rejected).not.toBeNull();

    const traditional = new LanguageMonitor("zh", settings());
    traditional.push(ZH);
    traditional.push("謝謝。");
    expect(traditional.finish().passed).toBe("謝謝。");

    const english = new LanguageMonitor("en", settings());
    english.push(EN);
    english.push(" ¿No?");
    expect(english.finish().rejected).toBeNull();
  });

  it("does not reject a short en tail with a single CJK character", () => {
    const pushed = finishWith(new LanguageMonitor("en", settings()), "Confucius called this 仁. Yes: 仁。");
    expect(pushed.rejected).toBeNull();
    expect(pushed.passed).toBe("Confucius called this 仁. Yes: 仁。");
  });

  it("does not reject short zh tails on a single simplified character", () => {
    expect(finishWith(new LanguageMonitor("zh", settings()), "你们好。").rejected).toBeNull();
    expect(finishWith(new LanguageMonitor("zh", settings()), "你们好啊。").rejected).toBeNull();
  });

  it("keeps a quoted foreign span from rejecting a zh reply", () => {
    const reply =
      "你提到「We should always maximize happiness for the greatest number of people」。先別急著找標準答案——你的直覺判斷是什麼？為什麼？";
    const pushed = finishWith(new LanguageMonitor("zh", settings()), reply);
    expect(pushed.rejected).toBeNull();
    expect(pushed.passed).toBe(reply);
  });

  it("keeps a zh reply containing a fenced code block", () => {
    const reply =
      "這個想法可以用程式表示：\n```js\nconst total = items.reduce((sum, item) => sum + item.price, 0);\nconsole.log(total);\n```\n你認為這個例子能證明什麼呢？";
    const pushed = finishWith(new LanguageMonitor("zh", settings()), reply);
    expect(pushed.rejected).toBeNull();
    expect(pushed.passed).toBe(reply);
  });
});

describe("parseGuardSettings", () => {
  it("accepts the defaults", () => {
    expect(parseGuardSettings({})).toEqual(DEFAULT_GUARD_SETTINGS);
  });

  it("reads overrides from the environment", () => {
    expect(
      parseGuardSettings({
        LANGUAGE_GUARD_WINDOW_UNITS: "80",
        LANGUAGE_GUARD_MAX_FOREIGN_SHARE: "0.5",
        LANGUAGE_GUARD_MAX_RETRIES: "4",
      }),
    ).toEqual({ windowUnits: 80, maxForeignShare: 0.5, maxRetries: 4 });
  });

  it("rejects out-of-range values", () => {
    expect(parseGuardSettings({ LANGUAGE_GUARD_WINDOW_UNITS: "5" })).toBeNull();
    expect(parseGuardSettings({ LANGUAGE_GUARD_WINDOW_UNITS: "401" })).toBeNull();
    expect(parseGuardSettings({ LANGUAGE_GUARD_WINDOW_UNITS: "10.5" })).toBeNull();
    expect(parseGuardSettings({ LANGUAGE_GUARD_MAX_FOREIGN_SHARE: "0" })).toBeNull();
    expect(parseGuardSettings({ LANGUAGE_GUARD_MAX_FOREIGN_SHARE: "1" })).toBeNull();
    expect(parseGuardSettings({ LANGUAGE_GUARD_MAX_RETRIES: "6" })).toBeNull();
    expect(parseGuardSettings({ LANGUAGE_GUARD_MAX_RETRIES: "1.5" })).toBeNull();
    expect(parseGuardSettings({ LANGUAGE_GUARD_WINDOW_UNITS: "abc" })).toEqual(DEFAULT_GUARD_SETTINGS);
  });
});

describe("withLanguageGuard streaming", () => {
  it("buffers deltas until a window passes and rewrites every partial", async () => {
    const scripted = scriptedModels([
      { chunks: ["You said justice", " matters most here,", " and that is an important point. ", "More text"] },
    ]);
    const events = await streamed(scripted.models, "en", contextOf([{ role: "user", content: "hi", timestamp: 0 }]));
    const deltas = events.filter((event) => event.type === "text_delta");
    expect(deltas.map((event) => (event as { delta: string }).delta)).toEqual([
      "You said justice matters most here, and that is an important point. ",
      "More text",
    ]);
    for (const event of events) {
      const partial = "partial" in event ? (event.partial as AssistantMessage) : undefined;
      if (event.type === "text_delta" || event.type === "text_start" || event.type === "text_end") {
        const block = partial?.content[0];
        expect(block?.type).toBe("text");
        expect(partial?.content.filter((item) => item.type === "text").length).toBeLessThanOrEqual(1);
      }
    }
    const lastDelta = deltas.at(-1) as { partial: AssistantMessage };
    expect(textOfDone(events)).toBe("You said justice matters most here, and that is an important point. More text");
    expect(lastDelta.partial.content[0]).toEqual({
      type: "text",
      text: "You said justice matters most here, and that is an important point. More text",
    });
    expect(scripted.requests).toHaveLength(1);
  });

  it("keeps a zh reply that quotes the student's English question", async () => {
    const reply =
      "你提到「We should always maximize happiness for the greatest number of people」。先別急著找標準答案——你的直覺判斷是什麼？為什麼？";
    const scripted = scriptedModels([
      { chunks: [reply.slice(0, 7), reply.slice(7, 16), reply.slice(16, 24), reply.slice(24)] },
    ]);
    const events = await streamed(
      scripted.models,
      "zh",
      contextOf([{ role: "user", content: "What is justice?", timestamp: 0 }]),
    );
    expect(textOfDone(events)).toBe(reply);
    expect(scripted.requests).toHaveLength(1);
  });

  it("keeps a zh reply that contains a fenced code block", async () => {
    const reply =
      "這個想法可以用程式表示：\n```js\nconst total = items.reduce((sum, item) => sum + item.price, 0);\nconsole.log(total);\n```\n你認為這個例子能證明什麼呢？";
    const scripted = scriptedModels([
      { chunks: [reply.slice(0, 12), reply.slice(12, 40), reply.slice(40, 90), reply.slice(90)] },
    ]);
    const events = await streamed(scripted.models, "zh", contextOf([{ role: "user", content: "hi", timestamp: 0 }]));
    expect(textOfDone(events)).toBe(reply);
    expect(scripted.requests).toHaveLength(1);
  });

  it("aborts the rejected attempt and continues from what was sent", async () => {
    const sentence = "You said justice matters most here, and that is an important point. ";
    const scripted = scriptedModels([
      { chunks: [`${sentence}但是你有沒有想過，如果那五個人是罪犯呢？這樣還公平嗎？`] },
      { chunks: ["But what if those five people were criminals?"] },
    ]);
    const events = await streamed(scripted.models, "en", contextOf([{ role: "user", content: "hi", timestamp: 0 }]));
    expect(scripted.signals[0]?.aborted).toBe(true);
    expect(scripted.requests[1]?.at(-2)).toMatchObject({
      role: "assistant",
      content: [{ type: "text", text: sentence }],
    });
    expect(scripted.requests[1]?.at(-1)).toMatchObject({ role: "user" });
    expect(JSON.stringify(scripted.requests[1]?.at(-1))).toContain("Continue it from exactly where it stops");
    expect(textOfDone(events)).toBe(`${sentence}But what if those five people were criminals?`);
    const done = events.at(-1) as { type: "done"; message: AssistantMessage };
    expect(done.message.usage.output).toBe(5);
  });

  it("keeps the reply when the retry limit runs out", async () => {
    const scripted = scriptedModels([{ chunks: [ZH] }]);
    const events = await streamed(scripted.models, "en", contextOf([{ role: "user", content: "hi", timestamp: 0 }]), {
      maxRetries: 0,
    });
    expect(textOfDone(events)).toBe(ZH);
    expect(scripted.requests).toHaveLength(1);
    const done = events.at(-1) as { type: "done"; message: AssistantMessage };
    expect(done.message.stopReason).toBe("stop");
  });

  it("continues without repeating after a rejection mid-stream", async () => {
    const sentence = "You said justice matters most here, and that is an important point. ";
    const scripted = scriptedModels([
      { chunks: [sentence, "但是你有沒有想過，如果那五個人是罪犯呢？這樣還公平嗎？"] },
      { chunks: [sentence, "But what if they were criminals?"] },
    ]);
    const events = await streamed(scripted.models, "en", contextOf([{ role: "user", content: "hi", timestamp: 0 }]));
    expect(textOfDone(events)).toBe(`${sentence}But what if they were criminals?`);
  });

  it("forwards tool calls and keeps the toolUse stop reason", async () => {
    const call = { type: "toolCall" as const, id: "t1", name: "report_violation", arguments: { excerpt: "python" } };
    const messageUsage = usage(7);
    const models = {
      streamSimple: () => {
        const stream = createAssistantMessageEventStream();
        const partial = (content: AssistantMessage["content"]): AssistantMessage => ({
          ...baseMessage("", messageUsage),
          content,
          stopReason: "toolUse",
        });
        stream.push({ type: "start", partial: partial([]) });
        stream.push({ type: "toolcall_start", contentIndex: 0, partial: partial([call]) });
        stream.push({
          type: "toolcall_delta",
          contentIndex: 0,
          delta: '{"excerpt":"python"}',
          partial: partial([call]),
        });
        stream.push({ type: "toolcall_end", contentIndex: 0, toolCall: call, partial: partial([call]) });
        stream.push({ type: "done", reason: "toolUse", message: { ...partial([call]), stopReason: "toolUse" } });
        return stream;
      },
    } as unknown as Models;
    const events = await streamed(models, "en", contextOf([{ role: "user", content: "hi", timestamp: 0 }]));
    const done = events.at(-1);
    expect(done?.type).toBe("done");
    if (done?.type !== "done") throw new Error("expected done");
    expect(done.message.content).toEqual([call]);
    expect(done.message.stopReason).toBe("toolUse");
    expect(events.some((event) => event.type === "toolcall_start")).toBe(true);
  });

  it("drops tool calls from a rejected attempt", async () => {
    const call = { type: "toolCall" as const, id: "t1", name: "report_violation", arguments: { excerpt: "x" } };
    const messageUsage = usage(3);
    const models = {
      streamSimple: (() => {
        let attempt = 0;
        return () => {
          attempt += 1;
          const stream = createAssistantMessageEventStream();
          const text =
            attempt === 1
              ? "但是你有沒有想過，如果那五個人是罪犯呢？這樣還公平嗎？"
              : "But what if they were criminals?";
          const content: AssistantMessage["content"] = attempt === 1 ? [call, fauxText(text)] : [fauxText(text)];
          const partial = (): AssistantMessage => ({
            ...baseMessage("", messageUsage),
            content,
            stopReason: attempt === 1 ? "toolUse" : "stop",
          });
          stream.push({ type: "start", partial: partial() });
          for (const [index, block] of content.entries()) {
            if (block.type === "toolCall")
              stream.push({ type: "toolcall_start", contentIndex: index, partial: partial() });
            else {
              stream.push({ type: "text_start", contentIndex: index, partial: partial() });
              stream.push({ type: "text_delta", contentIndex: index, delta: text, partial: partial() });
            }
          }
          stream.push({
            type: "done",
            reason: "stop",
            message: { ...partial(), stopReason: attempt === 1 ? "toolUse" : "stop" },
          });
          return stream;
        };
      })(),
    } as unknown as Models;
    const events = await streamed(models, "en", contextOf([{ role: "user", content: "hi", timestamp: 0 }]));
    const done = events.at(-1);
    if (done?.type !== "done") throw new Error("expected done");
    expect(done.message.content.map((block) => block.type)).toEqual(["text"]);
    expect(textOfDone(events)).toBe("But what if they were criminals?");
  });

  it("forwards thinking events and keeps them in the final message", async () => {
    const messageUsage = usage(4);
    const models = {
      streamSimple: () => {
        const stream = createAssistantMessageEventStream();
        const partial = (content: AssistantMessage["content"]): AssistantMessage => ({
          ...baseMessage("", messageUsage),
          content,
        });
        stream.push({ type: "start", partial: partial([]) });
        stream.push({
          type: "thinking_start",
          contentIndex: 0,
          partial: partial([{ type: "thinking", thinking: "" }]),
        });
        stream.push({
          type: "thinking_delta",
          contentIndex: 0,
          delta: "weighing",
          partial: partial([{ type: "thinking", thinking: "weighing" }]),
        });
        stream.push({
          type: "thinking_end",
          contentIndex: 0,
          content: "weighing",
          partial: partial([{ type: "thinking", thinking: "weighing" }]),
        });
        stream.push({
          type: "text_start",
          contentIndex: 1,
          partial: partial([{ type: "thinking", thinking: "weighing" }, fauxText("")]),
        });
        stream.push({
          type: "text_delta",
          contentIndex: 1,
          delta: "Yes. It costs nothing.",
          partial: partial([{ type: "thinking", thinking: "weighing" }, fauxText("Yes. It costs nothing.")]),
        });
        stream.push({
          type: "text_end",
          contentIndex: 1,
          content: "Yes. It costs nothing.",
          partial: partial([{ type: "thinking", thinking: "weighing" }, fauxText("Yes. It costs nothing.")]),
        });
        stream.push({
          type: "done",
          reason: "stop",
          message: { ...partial([{ type: "thinking", thinking: "weighing" }, fauxText("Yes. It costs nothing.")]) },
        });
        return stream;
      },
    } as unknown as Models;
    const events = await streamed(models, "en", contextOf([{ role: "user", content: "hi", timestamp: 0 }]));
    const done = events.at(-1);
    if (done?.type !== "done") throw new Error("expected done");
    expect(done.message.content).toEqual([
      { type: "thinking", thinking: "weighing" },
      { type: "text", text: "Yes. It costs nothing." },
    ]);
    expect(
      events.filter((event) => event.type === "thinking_delta").map((event) => (event as { delta: string }).delta),
    ).toEqual(["weighing"]);
  });

  it("forwards error events untouched", async () => {
    const messageUsage = usage(1);
    const failure: AssistantMessage = { ...baseMessage("", messageUsage), stopReason: "error", errorMessage: "boom" };
    const models = {
      streamSimple: () => {
        const stream = createAssistantMessageEventStream();
        stream.push({ type: "start", partial: failure });
        stream.push({ type: "error", reason: "error", error: failure });
        return stream;
      },
    } as unknown as Models;
    const events = await streamed(models, "en", contextOf([{ role: "user", content: "hi", timestamp: 0 }]));
    expect(events).toHaveLength(2);
    expect(events.at(-1)).toMatchObject({ type: "error", reason: "error" });
  });

  it("passes the stream through untouched when the language is unknown", async () => {
    const scripted = scriptedModels([{ chunks: ["Whatever. "] }]);
    const failingGuard = withLanguageGuard(scripted.models, {
      langOf: () => Promise.reject(new Error("storage unavailable")),
      settings: settings(),
    });
    const events = await collect(
      failingGuard.streamSimple(model(), contextOf([{ role: "user", content: "hi", timestamp: 0 }]), undefined),
    );
    expect(events.map((event) => event.type)).toEqual(["start", "text_start", "text_delta", "text_end", "done"]);
    expect(textOfDone(events)).toBe("Whatever. ");
  });

  it("synthesizes an error event when the guarded stream fails", async () => {
    const models = {
      streamSimple: () => {
        throw new Error("endpoint exploded");
      },
    } as unknown as Models;
    const events = await streamed(models, "en", contextOf([{ role: "user", content: "hi", timestamp: 0 }]));
    expect(events).toHaveLength(1);
    const error = events[0];
    expect(error?.type).toBe("error");
    if (error?.type !== "error") throw new Error("expected error");
    expect(error.error.errorMessage).toBe("endpoint exploded");
  });
});

describe("continuationOf", () => {
  it("does not repeat the retry instruction on repeated empty-text rejections", () => {
    const messages: Message[] = [{ role: "user", content: "hi", timestamp: 0 }];
    const once = continuationOf("en", "", messages, model(), () => 1);
    const twice = continuationOf("en", "", once, model(), () => 2);
    expect(twice).toEqual(once);
    expect(JSON.stringify(twice).split("Your previous attempt was not in English")).toHaveLength(2);
  });

  it("does not repeat identical continuation scaffolding", () => {
    const messages: Message[] = [{ role: "user", content: "hi", timestamp: 0 }];
    const once = continuationOf("en", "You said justice matters. ", messages, model(), () => 1);
    const twice = continuationOf("en", "You said justice matters. ", once, model(), () => 2);
    expect(twice).toEqual(once);
    expect(twice).toHaveLength(messages.length + 2);
  });
});

describe("guard constants", () => {
  it("keeps the minimum judged units aligned with the windowing rule", () => {
    expect(MIN_UNITS).toBe(4);
  });
});
