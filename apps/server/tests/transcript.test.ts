import { describe, expect, it } from "vitest";
import { readTranscript } from "@socrates/dialogue/chat";
import { collapseViolations } from "@socrates/classroom/report-pipeline";
import { entryFixture as entry } from "./helpers";

describe("readTranscript (transcript() is the raw entry scan)", () => {
  it("counts a turn per user entry and keeps every canonical violation entry", () => {
    const read = readTranscript([
      entry({ id: 1, kind: "pi.user", text: "怎麼證明我存在" }),
      entry({ id: 2, kind: "app.violation", data: { type: "profanity", excerpt: "damn" } }),
      entry({ id: 3, kind: "pi.assistant", text: "先問你自己" }),
      entry({ id: 4, kind: "app.violation", data: { type: "profanity", excerpt: "damn" } }),
    ]);

    expect(read.messages.map((message) => message.role)).toEqual(["user", "assistant"]);
    expect(read.violations).toEqual([
      { turn: 1, type: "profanity", excerpt: "damn" },
      { turn: 1, type: "profanity", excerpt: "damn" },
    ]);
  });

  it("attributes a violation to the turn it arrives in", () => {
    const read = readTranscript([
      entry({ id: 1, kind: "pi.user", text: "第一題" }),
      entry({ id: 2, kind: "pi.user", text: "第二題" }),
      entry({ id: 3, kind: "app.violation", data: { type: "harassment_hate", excerpt: "threat" } }),
    ]);

    expect(read.violations).toEqual([{ turn: 2, type: "harassment_hate", excerpt: "threat" }]);
  });

  it("upcasts legacy math/coding/other entries to off_topic and falls back to off_topic when absent", () => {
    const read = readTranscript([
      entry({ id: 1, kind: "pi.user", text: "嗨" }),
      entry({ id: 2, kind: "app.violation", data: { type: "math", excerpt: "2+2" } }),
      entry({ id: 3, kind: "app.violation", data: { type: "coding", excerpt: "print(1)" } }),
      entry({ id: 4, kind: "app.violation", data: { type: "other", excerpt: "chatter" } }),
      entry({ id: 5, kind: "app.violation", data: {} }),
      entry({ id: 6, kind: "app.violation", data: { type: "self_harm", excerpt: "care" } }),
    ]);

    expect(read.violations).toEqual([
      { turn: 1, type: "off_topic", excerpt: "2+2" },
      { turn: 1, type: "off_topic", excerpt: "print(1)" },
      { turn: 1, type: "off_topic", excerpt: "chatter" },
      { turn: 1, type: "off_topic", excerpt: "" },
      { turn: 1, type: "self_harm", excerpt: "care" },
    ]);
  });
});

describe("collapseViolations (the report layer keeps one slice per turn/type/excerpt)", () => {
  it("keeps the first of identical slices and preserves the rest", () => {
    const collapsed = collapseViolations([
      { turn: 1, type: "off_topic", excerpt: "寫作業" },
      { turn: 1, type: "off_topic", excerpt: "寫作業" },
      { turn: 1, type: "profanity", excerpt: "寫作業" },
      { turn: 2, type: "off_topic", excerpt: "寫作業" },
    ]);

    expect(collapsed).toEqual([
      { turn: 1, type: "off_topic", excerpt: "寫作業" },
      { turn: 1, type: "profanity", excerpt: "寫作業" },
      { turn: 2, type: "off_topic", excerpt: "寫作業" },
    ]);
  });

  it("leaves an already-distinct list untouched", () => {
    const slices = [
      { turn: 1, type: "profanity" as const, excerpt: "a" },
      { turn: 2, type: "injection" as const, excerpt: "b" },
    ];

    expect(collapseViolations(slices)).toEqual(slices);
  });
});
