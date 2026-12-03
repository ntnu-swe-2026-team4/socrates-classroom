import { describe, expect, it } from "vitest";
import { parseChatThreadName, parseSoloThreadName } from "../src/thread-name";

describe("parseChatThreadName", () => {
  it("accepts exactly two non-empty segments", () => {
    expect(parseChatThreadName("act-1:part-2")).toEqual({ activityId: "act-1", participantId: "part-2" });
  });

  it("rejects names with empty segments, extra colons, or missing parts", () => {
    expect(parseChatThreadName(undefined)).toBeNull();
    expect(parseChatThreadName("")).toBeNull();
    expect(parseChatThreadName("act-1")).toBeNull();
    expect(parseChatThreadName(":part-2")).toBeNull();
    expect(parseChatThreadName("act-1:")).toBeNull();
    expect(parseChatThreadName("act-1:part-2:extra")).toBeNull();
    expect(parseChatThreadName("a:b:c")).toBeNull();
  });
});

describe("parseSoloThreadName", () => {
  it("accepts exactly two non-empty segments", () => {
    expect(parseSoloThreadName("user-1:thread-2")).toEqual({ userId: "user-1", threadId: "thread-2" });
  });

  it("rejects names with empty segments, extra colons, or missing parts", () => {
    expect(parseSoloThreadName(undefined)).toBeNull();
    expect(parseSoloThreadName("user-1:thread-2:extra")).toBeNull();
    expect(parseSoloThreadName(":thread-2")).toBeNull();
  });
});
