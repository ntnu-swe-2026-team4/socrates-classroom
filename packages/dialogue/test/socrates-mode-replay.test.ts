import { BACKGROUND_CONTEXT } from "@earendil-works/chord/context";
import type { SubmissionDraft, ToolExecutionApi } from "@earendil-works/pi-durable";
import { SOCRATES_MODE_KIND, type SocraticMode } from "@socrates/contract";
import { describe, expect, it } from "vitest";
import { createSetModeTool, modeSkillReply } from "../src/extensions/socrates-mode";
import { conversationIdOf } from "../src/ws/protocol";

function session() {
  const tool = createSetModeTool(() => "en");
  const entries: unknown[] = [];
  const requests = new Set<string>();
  const conversationId = conversationIdOf("1");
  const handle = {
    async admit(_tx: unknown, draft: SubmissionDraft) {
      if (draft.type !== "write") throw new Error("expected a mode entry");
      if (draft.requestId !== undefined) {
        if (requests.has(draft.requestId)) return;
        requests.add(draft.requestId);
      }
      entries.push(draft.entry);
    },
  };

  async function invoke(taskId: number, mode: SocraticMode) {
    const api = {
      taskId,
      conversationId,
      conversation: async () => handle,
      commit: async (write: (tx: object) => Promise<void>) => write({}),
    } as unknown as ToolExecutionApi;
    return tool.execute({ mode }, api, BACKGROUND_CONTEXT);
  }
  return { invoke, entries };
}

describe("set_mode task recovery (#914)", () => {
  it("replies on recovery without overwriting a later declaration", async () => {
    const { entries, invoke } = session();
    await invoke(1, "probing");
    await invoke(2, "lookup");
    expect(await invoke(1, "probing")).toEqual({ output: [{ type: "text", text: modeSkillReply("probing", "en") }] });
    expect(entries).toEqual([
      { kind: SOCRATES_MODE_KIND, data: { mode: "probing" } },
      { kind: SOCRATES_MODE_KIND, data: { mode: "lookup" } },
    ]);
  });

  it("keeps the same choice in distinct tasks while admitting each task only once", async () => {
    const { entries, invoke } = session();
    await invoke(1, "thinking");
    await invoke(1, "thinking");
    await invoke(2, "thinking");
    await invoke(2, "thinking");
    expect(entries).toHaveLength(2);
  });
});
