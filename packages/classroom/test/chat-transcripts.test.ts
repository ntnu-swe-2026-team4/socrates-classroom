import { describe, expect, it } from "vitest";
import { transcriptOfEventRows } from "../src/services/chat-transcripts";

type EventRow = Parameters<typeof transcriptOfEventRows>[0][number];

function rowOf(role: "user" | "assistant", text: string, turn = 1): EventRow {
  return { participant_id: "p1", kind: "message", turn, role, text, violation_type: null, excerpt: null };
}

describe("transcriptOfEventRows diagram stripping (#434)", () => {
  it("strips svg fences from assistant rows so report models never see raw svg", () => {
    const transcript = transcriptOfEventRows([
      rowOf(
        "assistant",
        '先用一句話說明這張圖呈現什麼。\n```svg\n<svg xmlns="http://www.w3.org/2000/svg"><rect width="1"/></svg>\n```',
      ),
    ]);
    expect(transcript.messages).toEqual([{ role: "assistant", turn: 1, text: "先用一句話說明這張圖呈現什麼。" }]);
  });

  it("truncates an unclosed svg fence so a truncated reply never leaks raw svg to report models", () => {
    const transcript = transcriptOfEventRows([
      rowOf("assistant", '先說重點。\n```svg\n<svg xmlns="http://www.w3.org/2000/svg"><rect width="1"/>'),
    ]);
    expect(transcript.messages).toEqual([{ role: "assistant", turn: 1, text: "先說重點。" }]);
  });

  it("keeps a student's fenced svg words verbatim as report evidence", () => {
    const raw = "```svg\n<svg><rect/></svg>\n```\n我畫的是電車";
    const transcript = transcriptOfEventRows([rowOf("user", raw)]);
    expect(transcript.messages).toEqual([{ role: "user", turn: 1, text: raw }]);
  });

  it("still rebuilds messages and canonical violations in entry order", () => {
    const transcript = transcriptOfEventRows([
      rowOf("user", "怎麼證明我存在"),
      {
        participant_id: "p1",
        kind: "violation",
        turn: 1,
        role: null,
        text: null,
        violation_type: "profanity",
        excerpt: "寫作業",
      },
      rowOf("assistant", "先問你自己"),
    ]);
    expect(transcript.messages).toEqual([
      { role: "user", turn: 1, text: "怎麼證明我存在" },
      { role: "assistant", turn: 1, text: "先問你自己" },
    ]);
    expect(transcript.violations).toEqual([{ turn: 1, type: "profanity", excerpt: "寫作業" }]);
  });

  it("upcasts legacy math/coding/other rows to off_topic while preserving canonical categories", () => {
    const transcript = transcriptOfEventRows([
      {
        participant_id: "p1",
        kind: "violation",
        turn: 1,
        role: null,
        text: null,
        violation_type: "math",
        excerpt: "2+2",
      },
      {
        participant_id: "p1",
        kind: "violation",
        turn: 2,
        role: null,
        text: null,
        violation_type: "coding",
        excerpt: "print(1)",
      },
      {
        participant_id: "p1",
        kind: "violation",
        turn: 3,
        role: null,
        text: null,
        violation_type: "other",
        excerpt: "chatter",
      },
      {
        participant_id: "p1",
        kind: "violation",
        turn: 4,
        role: null,
        text: null,
        violation_type: "harassment_hate",
        excerpt: "insult",
      },
    ]);
    expect(transcript.violations.map((violation) => violation.type)).toEqual([
      "off_topic",
      "off_topic",
      "off_topic",
      "harassment_hate",
    ]);
  });
});
