import type { Context } from "@earendil-works/chord/context";
import { describe, expect, it } from "vitest";
import { createJudgmentExtension, violationKey, type ViolationData } from "../src/extensions/judgment/index";

const CONTEXT = {} as Context;

type EntryRecord = { kind: string; data: Record<string, unknown> };
type EntryWrite = { kind: string; data: Record<string, unknown> };

const CLEF_RAW = (choice: string) => ({
  answers: { violation: { choice, probabilities: { [choice]: 0.9 }, confidence: 0.9 } },
});

class FakeRuntime {
  readonly written: EntryWrite[] = [];
  readonly memos = new Map<string, string>();
  readonly conversationId = 7 as import("@earendil-works/pi-durable").ConversationId;
  constructor(readonly existing: EntryRecord[] = []) {}
  memo(...args: unknown[]): Promise<unknown> {
    const [name, candidate] = args as [string, unknown];
    if (typeof candidate === "string") {
      this.memos.set(name, candidate);
      return Promise.resolve(candidate);
    }
    return Promise.resolve(this.memos.get(name));
  }
  async conversation(): Promise<{ submit: (tx: unknown, submission: { type: string; entry: EntryWrite }) => void }> {
    return {
      submit: (_tx: unknown, submission: { type: string; entry: EntryWrite }) => {
        this.written.push(submission.entry);
      },
    };
  }
  async entries(): Promise<{ items: EntryRecord[] }> {
    return { items: this.existing };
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
  existing: EntryRecord[] = [],
  latest = "how do I write python sort",
): Promise<FakeRuntime> {
  const runtime = new FakeRuntime(existing);
  await firstTaskOf(extensionOf(judgment)).definition.phases.classify(
    { input: { latest, window: { first: 10, last: 20 } } },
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
          { tasks: Array<{ input: { latest: string; window?: { first: number; last: number } } }> } | undefined
        >;
      };
    }
  ).handlers;
  return handlers.afterRun;
}

describe("judgment classification task", () => {
  it("writes the violation entry with its idempotency key before settling", async () => {
    const runtime = await classify("coding");
    expect(runtime.written).toHaveLength(1);
    const data = runtime.written[0]?.data as ViolationData & { key: string };
    expect(data.type).toBe("coding");
    expect(data.key).toBe(
      violationKey(7 as never, { latest: "how do I write python sort", window: { first: 10, last: 20 } }),
    );
    expect(runtime.memos.get("judgment")).toBeDefined();
  });

  it("does not write when the judgment is on_topic", async () => {
    const runtime = await classify("on_topic");
    expect(runtime.written).toHaveLength(0);
  });

  it("skips the write when an entry with the same idempotency key already exists (crash retry)", async () => {
    const key = violationKey(7 as never, { latest: "how do I write python sort", window: { first: 10, last: 20 } });
    const existing = [
      { kind: "app.violation", data: { type: "coding", probability: 0.9, excerpt: "x", source: "classifier", key } },
    ];
    const runtime = await classify("coding", existing);
    expect(runtime.written).toHaveLength(0);
    expect(runtime.memos.get("judgment")).toBeDefined();
  });

  it("a memo from a previous attempt settles without re-judging or writing", async () => {
    const runtime = new FakeRuntime();
    runtime.memos.set("judgment", '{"type":"coding"}');
    await firstTaskOf(extensionOf("coding")).definition.phases.classify({ input: { latest: "x" } }, runtime, CONTEXT);
    expect(runtime.written).toHaveLength(0);
    expect(runtime.memos.get("judgment")).toBe('{"type":"coding"}');
  });

  it("keys differ per run window, per text, and per conversation", () => {
    const same = (overrides: Partial<{ latest: string; first: number; last: number; conversation: number }>) =>
      violationKey((overrides.conversation ?? 7) as never, {
        latest: overrides.latest ?? "same text",
        window: { first: overrides.first ?? 10, last: overrides.last ?? 20 },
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
