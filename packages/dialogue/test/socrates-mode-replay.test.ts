import { mkdtempDisposableSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BACKGROUND_CONTEXT } from "@earendil-works/chord/context";
import { createModels } from "@earendil-works/pi-ai/models";
import { createRegistry, Harness, type ToolExecutionApi } from "@earendil-works/pi-durable";
import { openNodeSqliteStorage } from "@earendil-works/pi-durable/storage/sqlite/node";
import { SOCRATES_MODE_KIND, type SocraticMode } from "@socrates/contract";
import { describe, expect, it } from "vitest";
import { createSetModeTool, modeSkillReply } from "../src/extensions/socrates-mode";

async function session(file: string) {
  const harness = await Harness.open(
    await openNodeSqliteStorage(file),
    { models: createModels(), registry: createRegistry() },
    BACKGROUND_CONTEXT,
  );
  const root = await harness.root(BACKGROUND_CONTEXT);
  const tool = createSetModeTool(() => "en");
  return {
    invoke(taskId: number, mode: SocraticMode) {
      const api = {
        taskId: taskId as ToolExecutionApi["taskId"],
        conversationId: root.id,
        conversation: harness.conversation.bind(harness),
        commit: harness.commit.bind(harness),
      } satisfies Pick<ToolExecutionApi, "taskId" | "conversationId" | "conversation" | "commit">;
      return tool.execute({ mode }, api as ToolExecutionApi, BACKGROUND_CONTEXT);
    },
    async entries() {
      const page = await root.entries({ order: "ascending" }, 100, undefined, BACKGROUND_CONTEXT);
      return page.items.map(({ kind, data }) => ({ kind, data }));
    },
    [Symbol.asyncDispose]: () => harness.close(BACKGROUND_CONTEXT),
  };
}

describe("set_mode task recovery (#914)", () => {
  it("replies after reopening SQLite without overwriting a later declaration", async () => {
    using directory = mkdtempDisposableSync(join(tmpdir(), "socrates-mode-"));
    const path = join(directory.path, "session.sqlite");
    const modes = ["probing", "challenging", "confirming", "thinking", "summarizing", "probing", "lookup"] as const;
    {
      await using first = await session(path);
      for (const [index, mode] of modes.entries()) await first.invoke(index + 1, mode);
    }
    await using restored = await session(path);
    expect(await restored.invoke(1, "probing")).toEqual({
      output: [{ type: "text", text: modeSkillReply("probing", "en") }],
    });
    expect(await restored.entries()).toEqual(modes.map((mode) => ({ kind: SOCRATES_MODE_KIND, data: { mode } })));
  });

  it("admits concurrent retries once per task while keeping the same choice in distinct tasks", async () => {
    await using current = await session(":memory:");
    await Promise.all([1, 1, 2, 2].map((id) => current.invoke(id, "thinking")));
    expect(await current.entries()).toEqual([
      { kind: SOCRATES_MODE_KIND, data: { mode: "thinking" } },
      { kind: SOCRATES_MODE_KIND, data: { mode: "thinking" } },
    ]);
  });
});
