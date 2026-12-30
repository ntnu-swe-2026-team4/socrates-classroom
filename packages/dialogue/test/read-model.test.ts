import type { EntryRecord } from "@earendil-works/pi-durable";
import type { Message } from "@earendil-works/pi-ai";
import { CHAT_PROJECTOR_VERSION, ChatTurnEventSchema } from "@socrates/contract";
import { conversationIdOf, entryIdOf } from "../src/ws/protocol";
import { describe, expect, it } from "vitest";
import { scanStartOf, turnEventsOf } from "../src/read-model";

const NOW = 1_800_000_000_000;

function entry(fields: { id: number; kind: string; data?: Record<string, unknown>; text?: string }): EntryRecord {
  const base: EntryRecord = { id: entryIdOf(fields.id), conversationId: conversationIdOf("1"), kind: fields.kind };
  if (fields.text !== undefined) {
    return { ...base, model: [{ role: "user", content: fields.text, timestamp: 0 }] };
  }
  if (fields.data !== undefined) {
    return { ...base, data: JSON.parse(JSON.stringify(fields.data)) };
  }
  return base;
}

describe("turnEventsOf (the projection mapper)", () => {
  it("counts a turn per user entry and stamps every event with the envelope version", () => {
    const events = turnEventsOf(
      [
        entry({ id: 1, kind: "pi.user", text: "怎麼證明我存在" }),
        entry({ id: 2, kind: "pi.assistant", text: "先問你自己" }),
        entry({ id: 5, kind: "pi.user", text: "我思故我在" }),
        entry({ id: 6, kind: "pi.assistant", text: "誰在想？" }),
      ],
      { now: NOW, firstTurn: 0, lastUserAt: NOW },
    );

    expect(events.map((event) => [event.kind, event.turn, event.entryId])).toEqual([
      ["message", 1, 1],
      ["message", 1, 2],
      ["message", 2, 5],
      ["message", 2, 6],
    ]);
    for (const event of events) expect(event.version).toBe(1);
  });

  it("carries role and text, joining content parts of the first model message", () => {
    const events = turnEventsOf(
      [
        entry({ id: 1, kind: "pi.user", text: "第一句" }),
        {
          ...entry({ id: 2, kind: "pi.assistant" }),
          model: [
            {
              role: "assistant",
              content: [
                { type: "text", text: "你" },
                { type: "text", text: "好" },
              ],
              timestamp: 5,
            } as Message,
          ],
        },
      ],
      { now: NOW, firstTurn: 0, lastUserAt: NOW },
    );

    expect(events).toEqual([
      expect.objectContaining({ kind: "message", role: "user", text: "第一句" }),
      expect.objectContaining({ kind: "message", role: "assistant", text: "你好" }),
    ]);
  });

  it("projects emotion and canonical violation entries onto the turn they arrive in", () => {
    const events = turnEventsOf(
      [
        entry({ id: 1, kind: "pi.user", text: "幫我寫 python" }),
        entry({ id: 2, kind: "app.emotion", data: { emotion: "confused", probabilities: {}, confidence: 0.8 } }),
        entry({
          id: 3,
          kind: "app.violation",
          data: { type: "profanity", probability: 0.9, excerpt: "幫我寫 py", source: "classifier", key: "v1" },
        }),
        entry({ id: 4, kind: "pi.assistant", text: "先說你的判斷" }),
        entry({ id: 5, kind: "pi.user", text: "好吧" }),
        entry({ id: 6, kind: "app.violation", data: {} }),
      ],
      { now: NOW, firstTurn: 0, lastUserAt: NOW },
    );

    expect(events).toEqual([
      expect.objectContaining({ kind: "message", turn: 1, role: "user" }),
      expect.objectContaining({ kind: "emotion", entryId: 2, turn: 1, emotion: "confused", confidence: 0.8 }),
      expect.objectContaining({
        kind: "violation",
        entryId: 3,
        turn: 1,
        violationType: "profanity",
        excerpt: "幫我寫 py",
      }),
      expect.objectContaining({ kind: "message", turn: 1, role: "assistant" }),
      expect.objectContaining({ kind: "message", turn: 2, role: "user" }),
      expect.objectContaining({ kind: "violation", entryId: 6, turn: 2, violationType: "off_topic", excerpt: "" }),
    ]);
  });

  it("takes occurredAt from the message timestamp and inherits it for later annotations", () => {
    const user = { ...entry({ id: 1, kind: "pi.user", text: "嗨" }) };
    user.model = [{ role: "user", content: "嗨", timestamp: 1_700_000_000_000 } as Message];
    const events = turnEventsOf([user, entry({ id: 2, kind: "app.emotion", data: { emotion: "happy" } })], {
      now: NOW,
      firstTurn: 0,
      lastUserAt: NOW,
    });

    expect(events[0]).toMatchObject({ occurredAt: 1_700_000_000_000 });
    expect(events[1]).toMatchObject({ kind: "emotion", occurredAt: 1_700_000_000_000 });
  });

  it("falls back to the drain time when an entry carries no usable timestamp", () => {
    const broken = { ...entry({ id: 1, kind: "pi.user", text: "嗨" }) };
    broken.model = [{ role: "user", content: "嗨", timestamp: Number.NaN } as Message];
    const events = turnEventsOf([broken], { now: NOW, firstTurn: 0, lastUserAt: NOW });

    expect(events[0]).toMatchObject({ occurredAt: NOW });
  });

  it("skips non-transcript entries such as compaction summaries", () => {
    const events = turnEventsOf(
      [
        entry({ id: 1, kind: "pi.user", text: "第一題" }),
        { ...entry({ id: 2, kind: "pi.compaction" }), head: entryIdOf(1) },
        entry({ id: 3, kind: "pi.assistant", text: "繼續" }),
      ],
      { now: NOW, firstTurn: 0, lastUserAt: NOW },
    );

    expect(events.map((event) => event.kind)).toEqual(["message", "message"]);
    expect(events.every((event) => event.turn === 1)).toBe(true);
  });

  it("rejects an emotion value outside the contract union by dropping the event", () => {
    const events = turnEventsOf([entry({ id: 1, kind: "app.emotion", data: { emotion: "ecstatic" } })], {
      now: NOW,
      firstTurn: 0,
      lastUserAt: NOW,
    });
    expect(events).toEqual([]);
  });

  it("continues turn numbering across scan windows via the projected prefix", () => {
    const firstWindow = turnEventsOf([entry({ id: 2, kind: "pi.user", text: "第一題" })], {
      now: NOW,
      firstTurn: 0,
      lastUserAt: NOW,
    });
    expect(firstWindow.map((event) => event.turn)).toEqual([1]);
    const secondWindow = turnEventsOf([entry({ id: 3, kind: "pi.assistant", text: "先問你自己" })], {
      now: NOW,
      firstTurn: 1,
      lastUserAt: 1_700_000_000_000,
    });
    expect(secondWindow.map((event) => event.turn)).toEqual([1]);
    const annotation = turnEventsOf([entry({ id: 4, kind: "app.violation", data: { type: "math" } })], {
      now: NOW,
      firstTurn: 1,
      lastUserAt: 1_700_000_000_000,
    });
    expect(annotation).toEqual([
      expect.objectContaining({
        kind: "violation",
        turn: 1,
        violationType: "off_topic",
        occurredAt: 1_700_000_000_000,
      }),
    ]);
  });

  it("projects the proposal and the end of a discussion as lifecycle events on the current turn", () => {
    const events = turnEventsOf(
      [
        entry({ id: 1, kind: "pi.user", text: "我說完了" }),
        entry({ id: 2, kind: "app.conclusion_proposed", data: {} }),
        entry({ id: 3, kind: "pi.assistant", text: "可以按結束" }),
        entry({ id: 4, kind: "app.concluded", data: { at: 1_700_000_005_000 } }),
      ],
      { now: NOW, firstTurn: 0, lastUserAt: NOW },
    );

    expect(events).toEqual([
      expect.objectContaining({ kind: "message", turn: 1, role: "user" }),
      expect.objectContaining({ kind: "conclusion_proposed", entryId: 2, turn: 1 }),
      expect.objectContaining({ kind: "message", turn: 1, role: "assistant" }),
      expect.objectContaining({ kind: "concluded", entryId: 4, turn: 1, occurredAt: 1_700_000_005_000 }),
    ]);
  });

  it("stamps a concluded event with the drain time when its entry carries no usable time", () => {
    const events = turnEventsOf([entry({ id: 1, kind: "app.concluded", data: { at: "soon" } })], {
      now: NOW,
      firstTurn: 3,
      lastUserAt: NOW - 1,
    });
    expect(events).toEqual([expect.objectContaining({ kind: "concluded", turn: 3, occurredAt: NOW })]);
  });

  it("upcasts legacy math/coding/other entries to off_topic while preserving canonical categories", () => {
    const events = turnEventsOf(
      [
        entry({ id: 1, kind: "app.violation", data: { type: "math" } }),
        entry({ id: 2, kind: "app.violation", data: { type: "coding" } }),
        entry({ id: 3, kind: "app.violation", data: { type: "other" } }),
        entry({ id: 4, kind: "app.violation", data: { type: "self_harm" } }),
        entry({ id: 5, kind: "app.violation", data: { type: "harassment_hate" } }),
      ],
      { now: NOW, firstTurn: 0, lastUserAt: NOW },
    );
    expect(events.map((event) => (event.kind === "violation" ? event.violationType : null))).toEqual([
      "off_topic",
      "off_topic",
      "off_topic",
      "self_harm",
      "harassment_hate",
    ]);
    for (const event of events) expect(ChatTurnEventSchema.parse(event)).toEqual(event);
  });

  it("every projected event satisfies the contract schema round trip", () => {
    const events = turnEventsOf(
      [
        entry({ id: 1, kind: "pi.user", text: "幫我寫 python" }),
        entry({ id: 2, kind: "app.emotion", data: { emotion: "confused", confidence: 0.8 } }),
        entry({ id: 3, kind: "app.violation", data: { type: "coding", excerpt: "python" } }),
        entry({ id: 4, kind: "app.conclusion_proposed", data: {} }),
        entry({ id: 5, kind: "app.concluded", data: { at: 1_700_000_005_000 } }),
      ],
      { now: NOW, firstTurn: 0, lastUserAt: NOW },
    );
    expect(events.map((event) => event.kind)).toEqual([
      "message",
      "emotion",
      "violation",
      "conclusion_proposed",
      "concluded",
    ]);
    for (const event of events) expect(ChatTurnEventSchema.parse(event)).toEqual(event);
  });
});

describe("scanStartOf (#704)", () => {
  it("resumes after the checkpoint written by the current projector", () => {
    expect(scanStartOf({ lastEntryId: 42, projectorVersion: CHAT_PROJECTOR_VERSION })).toBe(42);
  });

  it("rescans from the first entry when there is no checkpoint", () => {
    expect(scanStartOf(null)).toBe(0);
  });

  it("rescans from the first entry when an older projector or an unfinished scan wrote the checkpoint", () => {
    expect(scanStartOf({ lastEntryId: 42, projectorVersion: CHAT_PROJECTOR_VERSION - 1 })).toBe(0);
    expect(scanStartOf({ lastEntryId: 42, projectorVersion: 0 })).toBe(0);
  });
});

function userMessage(timestamp: number, text: string) {
  return { role: "user" as const, content: text, timestamp };
}

describe("socrates mode events", () => {
  it("projects an app.socrates_mode entry as a mode event stamped with the current turn", () => {
    const events = turnEventsOf(
      [
        {
          ...entry({ id: 1, kind: "pi.user", text: "我覺得自由就是不受限制" }),
          model: [userMessage(1_700_000_000_000, "我覺得自由就是不受限制")],
        },
        entry({ id: 2, kind: "app.socrates_mode", data: { mode: "probing" } }),
        {
          ...entry({ id: 3, kind: "pi.assistant", text: "你說的限制是誰定的？" }),
          model: [userMessage(1_700_000_000_000, "你說的限制是誰定的？")],
        },
        entry({ id: 4, kind: "app.socrates_mode", data: { mode: "challenging" } }),
      ],
      { now: NOW, firstTurn: 0, lastUserAt: NOW },
    );
    expect(events.filter((event) => event.kind === "mode")).toEqual([
      { version: 1, kind: "mode", entryId: 2, turn: 1, mode: "probing", occurredAt: 1_700_000_000_000 },
      { version: 1, kind: "mode", entryId: 4, turn: 1, mode: "challenging", occurredAt: 1_700_000_000_000 },
    ]);
    for (const event of events) expect(ChatTurnEventSchema.parse(event)).toEqual(event);
  });

  it("skips socrates_mode entries whose mode is not one of the six", () => {
    const events = turnEventsOf(
      [
        entry({ id: 1, kind: "pi.user", text: "嗨" }),
        entry({ id: 2, kind: "app.socrates_mode", data: { mode: "vibes" } }),
        entry({ id: 3, kind: "app.socrates_mode", data: {} }),
      ],
      { now: NOW, firstTurn: 0, lastUserAt: NOW },
    );
    expect(events.filter((event) => event.kind === "mode")).toEqual([]);
  });
});
