import {
  defineEntry,
  defineExtension,
  defineTask,
  hook,
  GenerationTask,
  runEndTask,
  type ConversationId,
  type Cursor,
  type Entry,
  type EntryId,
  type EntryRecord,
} from "@earendil-works/pi-durable";
import type { Context } from "@earendil-works/chord/context";
import { VIOLATION_TYPES, type ViolationType } from "@socrates/contract";
import type { ClassifierRun } from "@socrates/agent/clef-prompt";
import type { TopicSource } from "../socrates";
import { createClefViolationClassifier, type ViolationJudgment } from "./classify";
import { createReportViolationTool } from "./tool";

export type ViolationData = {
  type: ViolationType;
  probability: number;
  excerpt: string;
  source: "classifier" | "agent";
};

export function readViolationType(value: string): ViolationType {
  return VIOLATION_TYPES.find((type) => type === value) ?? "other";
}

export const ViolationEntry: Entry<{ [key: string]: never }> = defineEntry("app.violation");

type ViolationTaskInput = {
  readonly latest: string;
  readonly window?: { readonly first: EntryId; readonly last: EntryId };
};

function textHash(text: string): string {
  let hash = 5381;
  for (let index = 0; index < text.length; index++) {
    hash = (Math.imul(hash, 33) + text.charCodeAt(index)) >>> 0;
  }
  return `${hash.toString(36)}:${text.length}`;
}

export function violationKey(conversationId: ConversationId, input: ViolationTaskInput): string {
  const window = input.window ? `${input.window.first}-${input.window.last}` : "unwindowed";
  return `v1:${String(conversationId)}:${window}:${textHash(input.latest)}`;
}

function violationKeyOf(record: EntryRecord): string | undefined {
  const data = record.data;
  const key = typeof data === "object" && data !== null && !Array.isArray(data) ? Reflect.get(data, "key") : undefined;
  return typeof key === "string" ? key : undefined;
}

interface ViolationScan {
  entries(
    query: { order: "ascending"; minEntryId?: EntryId },
    limit: number,
    cursor: Cursor | undefined,
    context: Context,
  ): Promise<Page>;
}

type Page = { items: readonly EntryRecord[]; next?: Cursor };

const VIOLATION_SCAN_LIMIT = 200;

// A duplicate write for a key can only be the same task's own earlier write, which sits at or after its run window's
// first entry; an ascending scan bounded there stays exact no matter how many entries the conversation adds afterwards.
async function violationRecorded(
  scan: ViolationScan,
  key: string,
  minEntryId: EntryId | undefined,
  context: Context,
): Promise<boolean> {
  let cursor: Cursor | undefined;
  for (;;) {
    const page = await scan.entries(
      { order: "ascending", ...(minEntryId === undefined ? {} : { minEntryId }) },
      VIOLATION_SCAN_LIMIT,
      cursor,
      context,
    );
    if (page.items.some((entry) => entry.kind === "app.violation" && violationKeyOf(entry) === key)) return true;
    if (page.next === undefined) return false;
    cursor = page.next;
  }
}

type ViolationSink = (violation: ViolationData) => Promise<void>;

export function createJudgmentExtension(
  run: ClassifierRun | undefined,
  reportViolation: ViolationSink,
  topicOf: TopicSource = async () => null,
) {
  const sink = reportViolation;
  const classifier = run ? createClefViolationClassifier(run) : null;
  const ViolationTask = defineTask<ViolationTaskInput, { phase: "classify" }, null>({
    name: "app.violation",
    version: 1,
    initial: () => ({ phase: "classify" }),
    phases: {
      classify: async (task, runtime, context) => {
        const judge = classifier;
        if (judge === null) {
          await runtime.commit(() => ({ status: "terminal", outcome: { status: "completed", result: null } }), context);
          return;
        }
        const recorded = await runtime.memo<string>("judgment", context);
        if (recorded !== undefined) {
          await runtime.commit(() => ({ status: "terminal", outcome: { status: "completed", result: null } }), context);
          return;
        }
        const judgment: ViolationJudgment | null = await judge(task.input.latest, await topicOf());
        if (judgment && judgment.type !== "on_topic") {
          const handle = await runtime.conversation(runtime.conversationId, context);
          if (handle) {
            const key = violationKey(runtime.conversationId, task.input);
            if (!(await violationRecorded(runtime, key, task.input.window?.first, context))) {
              const data: ViolationData = {
                type: judgment.type,
                probability: judgment.probability,
                excerpt: task.input.latest.slice(0, 200),
                source: "classifier",
              };
              await runtime.commit(async (tx) => {
                await handle.submit(tx, { type: "write", entry: { kind: "app.violation", data: { ...data, key } } });
              }, context);
            }
          }
        }
        await runtime.memo("judgment", JSON.stringify(judgment), context);
        await runtime.commit(() => ({ status: "terminal", outcome: { status: "completed", result: null } }), context);
      },
    },
    abort: (_task, runtime, context) =>
      runtime.commit(() => ({ status: "terminal", outcome: { status: "aborted" } }), context),
  });

  return defineExtension({
    name: "judgment",
    tools: [
      createReportViolationTool(async (input) => {
        await sink({
          type: readViolationType(input.type),
          probability: input.probability,
          excerpt: input.excerpt,
          source: "agent",
        });
      }),
    ],
    tasks: [ViolationTask],
    hooks: [
      hook(GenerationTask, {
        afterRun: async (run, api, context) => {
          if (!classifier || run.reason !== "answer") return undefined;
          const items = await api.entries(
            { minEntryId: run.first, maxEntryId: run.last, order: "ascending" },
            1000,
            undefined,
            context,
          );
          const spoken = items.items
            .filter((entry) => entry.kind === "pi.user")
            .map((entry) => userTextOf(entry))
            .filter((text) => text.trim());
          if (spoken.length === 0) return undefined;
          const window = { first: run.first, last: run.last };
          return { tasks: spoken.map((latest) => runEndTask(ViolationTask, { latest, window })) };
        },
      }),
    ],
  });
}

function userTextOf(entry: EntryRecord): string {
  return (entry.model ?? [])
    .map((message) => {
      if (message.role !== "user") return "";
      const content = message.content;
      if (typeof content === "string") return content;
      return content.map((part) => (part.type === "text" ? part.text : "")).join("");
    })
    .join("");
}
