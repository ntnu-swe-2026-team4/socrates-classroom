import { describe, expect, it } from "vitest";
import { parseServerMessage } from "../src/ws";

const base = { type: "event" } as const;

describe("ws server message schema (seq sync)", () => {
  it("a view event carries seq and cursor", () => {
    const frame = parseServerMessage(
      JSON.stringify({
        ...base,
        event: "view",
        seq: 0,
        cursor: 7,
        view: { conversation: { id: 1 }, entries: [], docs: {} },
      }),
    );
    expect(frame).toMatchObject({ type: "event", event: "view", seq: 0, cursor: 7 });
  });

  it("a view event without seq is rejected", () => {
    const frame = parseServerMessage(
      JSON.stringify({ ...base, event: "view", cursor: 7, view: { conversation: { id: 1 }, entries: [], docs: {} } }),
    );
    expect(frame).toBeNull();
  });

  it("an ops event with a non-empty range parses", () => {
    const frame = parseServerMessage(
      JSON.stringify({ ...base, event: "ops", from: 3, to: 4, cursor: 9, ops: [["r", { a: 1 }]] }),
    );
    expect(frame).toMatchObject({ type: "event", event: "ops", from: 3, to: 4, cursor: 9 });
  });

  it("an ops event with an empty range (to <= from) is rejected", () => {
    for (const range of [
      { from: 3, to: 3 },
      { from: 4, to: 3 },
    ]) {
      const frame = parseServerMessage(
        JSON.stringify({ ...base, event: "ops", ...range, cursor: 9, ops: [["r", { a: 1 }]] }),
      );
      expect(frame).toBeNull();
    }
  });

  it("an ops event with a negative from is rejected", () => {
    const frame = parseServerMessage(JSON.stringify({ ...base, event: "ops", from: -1, to: 0, cursor: 0, ops: [] }));
    expect(frame).toBeNull();
  });
});
