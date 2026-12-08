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
  it("accepts member two-segment names and guest three-segment names", () => {
    expect(parseSoloThreadName("user-1:thread-2")).toEqual({
      kind: "member",
      userId: "user-1",
      threadId: "thread-2",
    });
    expect(parseSoloThreadName("guest:g_1:solo_2")).toEqual({
      kind: "guest",
      guestId: "g_1",
      threadId: "solo_2",
    });
  });

  it("rejects malformed member or guest names", () => {
    expect(parseSoloThreadName(undefined)).toBeNull();
    expect(parseSoloThreadName("user-1:thread-2:extra")).toBeNull();
    expect(parseSoloThreadName(":thread-2")).toBeNull();
    expect(parseSoloThreadName("guest:solo_2")).toBeNull();
    expect(parseSoloThreadName("guest::solo_2")).toBeNull();
    expect(parseSoloThreadName("guest:g_1:")).toBeNull();
    expect(parseSoloThreadName("guest:g_1:solo_2:extra")).toBeNull();
  });
});
