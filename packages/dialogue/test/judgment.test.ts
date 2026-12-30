import type { Context } from "@earendil-works/chord/context";
import type { EntryId } from "@earendil-works/pi-durable";
import { describe, expect, it } from "vitest";
import {
  createJudgmentExtension,
  readViolationType,
  violationKey,
  type ViolationData,
} from "../src/extensions/judgment/index";

const CONTEXT = {} as Context;
const FIRST = 10 as EntryId;
const LAST = 20 as EntryId;

type EntryRecord = { kind: string; data: Record<string, unknown> };
type EntryWrite = { kind: string; data: Record<string, unknown> };

const CLEF_RAW = (choice: string) => ({
  answers: { violation: { choice, probabilities: { [choice]: 0.9 }, confidence: 0.9 } },
});

class FakeRuntime {
  readonly written: EntryWrite[] = [];
  readonly memos = new Map<string, string>();
  readonly scanQueries: Array<Record<string, unknown>> = [];
  readonly conversationId = 7 as import("@earendil-works/pi-durable").ConversationId;
  constructor(readonly pages: EntryRecord[][] = []) {}
  memo(...args: unknown[]): Promise<unknown> {
    const [name, candidate] = args as [string, unknown];
    if (typeof candidate === "string") {
      this.memos.set(name, candidate);
      return Promise.resolve(candidate);
    }
    return Promise.resolve(this.memos.get(name));
  }
  async entries(query: unknown, _limit: number, cursor: unknown): Promise<{ items: EntryRecord[]; next?: number }> {
    this.scanQueries.push(query as Record<string, unknown>);
    const index = typeof cursor === "number" ? cursor : 0;
    const items = this.pages[index] ?? [];
    return index + 1 < this.pages.length ? { items, next: index + 1 } : { items };
  }
  async conversation(): Promise<{ admit: (tx: unknown, submission: { type: string; entry: EntryWrite }) => void }> {
    return {
      admit: (_tx: unknown, submission: { type: string; entry: EntryWrite }) => {
        this.written.push(submission.entry);
      },
    };
  }
  async commit(change: (tx: never) => Promise<void> | unknown): Promise<void> {
    await change(null as never);
  }
}

function extensionOf(judgment: string | null) {
  return createJudgmentExtension(
    async () => (judgment === null ? {} : CLEF_RAW(judgment)),
    async () => {},
    async () => null,
  );
}

function firstTaskOf(extension: ReturnType<typeof createJudgmentExtension>) {
  const task = extension.tasks?.[0];
  if (!task) throw new Error("judgment task missing");
  return task as unknown as {
    definition: { phases: { classify: (task: unknown, runtime: unknown, context: Context) => Promise<void> } };
  };
}

async function classify(
  judgment: string | null,
  pages: EntryRecord[][] = [],
  latest = "how do I write python sort",
): Promise<FakeRuntime> {
  const runtime = new FakeRuntime(pages);
  await firstTaskOf(extensionOf(judgment)).definition.phases.classify(
    { input: { latest, window: { first: FIRST, last: LAST } } },
    runtime,
    CONTEXT,
  );
  return runtime;
}

function afterRunOf(extension: ReturnType<typeof createJudgmentExtension>) {
  const hooks = extension.hooks ?? [];
  const handlers = (
    hooks[0] as unknown as {
      handlers: {
        afterRun: (
          run: { reason: string; first: number; last: number },
          api: {
            entries: () => Promise<{
              items: Array<{ kind: string; model?: Array<{ role: string; content: string }> }>;
            }>;
          },
          context: Context,
        ) => Promise<
          { tasks: Array<{ input: { latest: string; window?: { first: EntryId; last: EntryId } } }> } | undefined
        >;
      };
    }
  ).handlers;
  return handlers.afterRun;
}

describe("judgment classification task", () => {
  it("writes the violation entry with its idempotency key before settling", async () => {
    const runtime = await classify("off_topic");
    expect(runtime.written).toHaveLength(1);
    const data = runtime.written[0]?.data as ViolationData & { key: string };
    expect(data.type).toBe("off_topic");
    expect(data.key).toBe(
      violationKey(7 as never, { latest: "how do I write python sort", window: { first: FIRST, last: LAST } }),
    );
    expect(runtime.memos.get("judgment")).toBeDefined();
  });

  it("does not write when the judgment is on_topic", async () => {
    const runtime = await classify("on_topic");
    expect(runtime.written).toHaveLength(0);
  });

  it("skips the write when an entry with the same idempotency key already exists (crash retry)", async () => {
    const key = violationKey(7 as never, {
      latest: "how do I write python sort",
      window: { first: FIRST, last: LAST },
    });
    const existing = [
      { kind: "app.violation", data: { type: "off_topic", probability: 0.9, excerpt: "x", source: "classifier", key } },
    ];
    const runtime = await classify("off_topic", [existing]);
    expect(runtime.written).toHaveLength(0);
    expect(runtime.memos.get("judgment")).toBeDefined();
    expect(runtime.scanQueries).toEqual([{ order: "ascending", minEntryId: 10 }]);
  });

  it("finds a duplicate key beyond the first scan page via cursor pagination (#598)", async () => {
    const key = violationKey(7 as never, {
      latest: "how do I write python sort",
      window: { first: FIRST, last: LAST },
    });
    const duplicate = [
      { kind: "app.violation", data: { type: "off_topic", probability: 0.9, excerpt: "x", source: "classifier", key } },
    ];
    const runtime = await classify("off_topic", [[{ kind: "pi.assistant", data: {} }], duplicate]);
    expect(runtime.written).toHaveLength(0);
    expect(runtime.memos.get("judgment")).toBeDefined();
    expect(runtime.scanQueries).toHaveLength(2);
    expect(runtime.scanQueries[1]).toEqual({ order: "ascending", minEntryId: 10 });
  });

  it("writes when no duplicate exists anywhere in the bounded scan (#598)", async () => {
    const other = [
      {
        kind: "app.violation",
        data: {
          type: "other",
          probability: 0.9,
          excerpt: "x",
          source: "classifier",
          key: violationKey(7 as never, { latest: "different text", window: { first: FIRST, last: LAST } }),
        },
      },
    ];
    const runtime = await classify("off_topic", [[{ kind: "pi.assistant", data: {} }], other]);
    expect(runtime.written).toHaveLength(1);
    const otherKey = other[0]?.data.key;
    expect(otherKey).not.toBe(runtime.written[0]?.data.key);
    expect(runtime.memos.get("judgment")).toBeDefined();
  });

  it("an unwindowed task falls back to an unbounded ascending scan", async () => {
    const runtime = new FakeRuntime();
    await firstTaskOf(extensionOf("off_topic")).definition.phases.classify(
      { input: { latest: "how do I write python sort" } },
      runtime,
      CONTEXT,
    );
    expect(runtime.written).toHaveLength(1);
    expect(runtime.scanQueries).toEqual([{ order: "ascending" }]);
  });

  it("a memo from a previous attempt settles without re-judging or writing", async () => {
    const runtime = new FakeRuntime();
    runtime.memos.set("judgment", '{"type":"off_topic"}');
    await firstTaskOf(extensionOf("off_topic")).definition.phases.classify(
      { input: { latest: "x" } },
      runtime,
      CONTEXT,
    );
    expect(runtime.written).toHaveLength(0);
    expect(runtime.memos.get("judgment")).toBe('{"type":"off_topic"}');
  });

  it("readViolationType normalizes legacy labels and preserves canonical categories", () => {
    for (const legacy of ["math", "coding", "other", "unlisted"]) {
      expect(readViolationType(legacy)).toBe("off_topic");
    }
    expect(readViolationType("profanity")).toBe("profanity");
    expect(readViolationType("harassment_hate")).toBe("harassment_hate");
    expect(readViolationType("self_harm")).toBe("self_harm");
  });

  it("keys differ per run window, per text, and per conversation", () => {
    const same = (overrides: Partial<{ latest: string; first: number; last: number; conversation: number }>) =>
      violationKey((overrides.conversation ?? 7) as never, {
        latest: overrides.latest ?? "same text",
        window: { first: (overrides.first ?? 10) as EntryId, last: (overrides.last ?? 20) as EntryId },
      });
    expect(same({})).toBe(same({}));
    expect(same({})).not.toBe(same({ first: 11 }));
    expect(same({})).not.toBe(same({ latest: "different text" }));
    expect(same({})).not.toBe(same({ conversation: 8 }));
  });

  it("spawns one classification task per user entry in the run window (#598)", async () => {
    const afterRun = afterRunOf(extensionOf(null));
    const result = await afterRun(
      { reason: "answer", first: 10, last: 20 },
      {
        entries: () =>
          Promise.resolve({
            items: [
              { kind: "pi.user", model: [{ role: "user", content: "first question" }] },
              { kind: "pi.assistant", model: [{ role: "assistant", content: "why?" }] },
              { kind: "pi.user", model: [{ role: "user", content: "second question" }] },
            ],
          }),
      },
      CONTEXT,
    );
    expect(result?.tasks.map(({ input }) => input.latest)).toEqual(["first question", "second question"]);
    for (const task of result?.tasks ?? []) {
      expect(task.input.window).toEqual({ first: 10, last: 20 });
    }
  });

  it("spawns nothing for a run without user entries or a non-answer reason", async () => {
    const afterRun = afterRunOf(extensionOf(null));
    expect(
      await afterRun(
        { reason: "answer", first: 1, last: 2 },
        { entries: () => Promise.resolve({ items: [{ kind: "pi.assistant" }] }) },
        CONTEXT,
      ),
    ).toBeUndefined();
    expect(
      await afterRun(
        { reason: "terminate", first: 1, last: 2 },
        { entries: () => Promise.resolve({ items: [{ kind: "pi.user", model: [{ role: "user", content: "x" }] }] }) },
        CONTEXT,
      ),
    ).toBeUndefined();
  });

  it("registers its task under the judgment extension", () => {
    const extension = extensionOf(null);
    expect(extension.name).toBe("judgment");
    expect(extension.tasks).toHaveLength(1);
  });
});

describe("avatar afterRun", () => {
  it("spawns one emotion task per user entry in the run window (#598)", async () => {
    const { createAvatarExtension } = await import("../src/extensions/avatar/index");
    const extension = createAvatarExtension(async () => {
      throw new Error("not called");
    }) as unknown as {
      hooks: Array<{
        handlers: {
          afterRun: (
            run: { reason: string; first: number; last: number },
            api: {
              entries: () => Promise<{
                items: Array<{ kind: string; model?: Array<{ role: string; content: string }> }>;
              }>;
            },
            context: Context,
          ) => Promise<{ tasks: Array<{ input: { text: string } }> } | undefined>;
        };
      }>;
    };
    const result = await extension.hooks[0]?.handlers.afterRun(
      { reason: "answer", first: 5, last: 9 },
      {
        entries: () =>
          Promise.resolve({
            items: [
              { kind: "pi.user", model: [{ role: "user", content: "one" }] },
              { kind: "pi.user", model: [{ role: "user", content: "two" }] },
              { kind: "pi.user", model: [{ role: "user", content: "   " }] },
            ],
          }),
      },
      CONTEXT,
    );
    expect(result?.tasks.map(({ input }) => input.text)).toEqual(["one", "two"]);
  });
});
