import { BACKGROUND_CONTEXT } from "@earendil-works/chord/context";
import { fauxAssistantMessage, fauxProvider, fauxText } from "@earendil-works/pi-ai";
import { createModels } from "@earendil-works/pi-ai/models";
import { createRegistry, Harness, type Conversation, type EntryId, type EntryRecord } from "@earendil-works/pi-durable";
import { MemoryStorage } from "@earendil-works/pi-durable/storage/memory";
import { describe, expect, it } from "vitest";
import { readAllEntries, readTranscript } from "../src/dialogue-core";
import { socratesExtension } from "../src/extensions/socrates";

// What PiSession.entries() does: the conversation's entry scan without a cursor.
function sessionOf(conversation: Conversation): Parameters<typeof readAllEntries>[0] {
  return { entries: (query, limit) => conversation.entries(query, limit, undefined, BACKGROUND_CONTEXT) };
}

describe("readAllEntries", () => {
  it("pages through the whole log in ascending order", async () => {
    const log = Array.from({ length: 7 }, (_, index) => ({ id: index + 1, kind: "pi.user" }) as unknown as EntryRecord);
    const queries: Array<{ minEntryId?: EntryId; limit: number }> = [];
    const pageSize = 3;
    const items = await readAllEntries({
      entries: async (query, limit) => {
        queries.push({ minEntryId: query.minEntryId, limit });
        const from = log.filter((entry) => entry.id >= (query.minEntryId ?? 0));
        const page = from.slice(0, pageSize);
        return from.length > pageSize ? { items: page, next: {} as never } : { items: page };
      },
    });
    expect(items.map((entry) => entry.id)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(queries.map((query) => query.minEntryId)).toEqual([undefined, 3, 5]);
  });
});

describe("transcript after a compaction", () => {
  it("still reads every turn and the violations written before the cut", async () => {
    const faux = fauxProvider({ models: [{ id: "small-window", contextWindow: 5000, maxTokens: 1024 }] });
    const models = createModels();
    models.setProvider(faux.provider);
    const model = faux.getModel();
    faux.setResponses(
      Array.from({ length: 200 }, () => fauxAssistantMessage([fauxText("你剛才的說法背後預設了什麼？請舉一個反例。")])),
    );

    const socrates = socratesExtension();
    const registry = createRegistry();
    registry.install(socrates);
    const harness = await Harness.open(
      new MemoryStorage(),
      {
        models,
        registry,
        settings: { compaction: { enabled: true, reserveTokens: 1250, keepRecentTokens: 600, backgroundTokens: 0 } },
      },
      BACKGROUND_CONTEXT,
    );
    const conversation = await harness.createConversation(
      {
        ownership: { kind: "ownerless" },
        agent: { model: { provider: model.provider, modelId: model.id }, extensions: [socrates] },
      },
      BACKGROUND_CONTEXT,
    );

    const claim = "我認為正義就是讓每個人得到他應得的東西，因為這樣大家才會覺得公平。".repeat(5);
    const turns = 30;
    for (let turn = 1; turn <= turns; turn++) {
      const submission = await conversation.submit(
        { type: "input", content: `第 ${turn} 輪學生發言：${claim}` },
        BACKGROUND_CONTEXT,
      );
      expect((await submission.wait(BACKGROUND_CONTEXT)).status, `turn ${turn}`).toBe("done");
      if (turn === 1) {
        const write = await conversation.submit(
          {
            type: "write",
            entry: { kind: "app.violation", data: { type: "coding", excerpt: "幫我寫作業", key: "k1" } },
          },
          BACKGROUND_CONTEXT,
        );
        await write.wait(BACKGROUND_CONTEXT);
      }
    }

    const all = await readAllEntries(sessionOf(conversation));
    expect(all.some((entry) => entry.kind === "pi.compaction")).toBe(true);
    // The active context lost the first turn and the violation: that is what transcript() used to read.
    const active = readTranscript((await conversation.context(BACKGROUND_CONTEXT)).entries);
    expect(active.messages.some((message) => message.text.startsWith("第 1 輪"))).toBe(false);
    expect(active.violations).toEqual([]);

    const full = readTranscript(all);
    const userTurns = full.messages.filter((message) => message.role === "user");
    expect(userTurns).toHaveLength(turns);
    expect(userTurns[0]?.text.startsWith("第 1 輪學生發言")).toBe(true);
    expect(userTurns.at(-1)?.turn).toBe(turns);
    expect(full.violations).toEqual([{ turn: 1, type: "coding", excerpt: "幫我寫作業" }]);
  });
});
