import { describe, expect, it } from "vitest";
import { CHAT_TURN_EVENT_KINDS, CHAT_TURN_EVENT_VERSION, ChatTurnEventSchema, StudentLiveSchema } from "../src/index";

const student = {
  id: "p1",
  name: "Bea",
  kind: "member",
  status: "active",
  rounds: 1,
  lastActiveAt: "2026-12-01T04:00:30Z",
  concludedAt: null,
  conclusionProposed: false,
  flags: [],
  tone: null,
};
const declaration = { version: CHAT_TURN_EVENT_VERSION, entryId: 5, turn: 2, kind: "mode", occurredAt: 1600 };

describe("live mode declarations in the #913 contract", () => {
  it.each(["probing", "challenging", "confirming", "thinking", "summarizing", "lookup"])(
    "preserves %s in both a turn event and a teacher snapshot",
    (mode) => {
      expect(ChatTurnEventSchema.parse({ ...declaration, mode })).toEqual({ ...declaration, mode });
      expect(StudentLiveSchema.parse({ ...student, mode })).toEqual({ ...student, mode });
    },
  );

  it("requires a known declaration and reserves null for students without one", () => {
    expect(CHAT_TURN_EVENT_KINDS).toContain("mode");
    expect(StudentLiveSchema.parse({ ...student, mode: null })).toEqual({ ...student, mode: null });
    expect(StudentLiveSchema.safeParse(student).success).toBe(false);
    expect(ChatTurnEventSchema.safeParse({ ...declaration, mode: null }).success).toBe(false);
    expect(ChatTurnEventSchema.safeParse(declaration).success).toBe(false);
    for (const mode of ["concluded", "active", "LOOKUP", 1, {}]) {
      expect(StudentLiveSchema.safeParse({ ...student, mode }).success).toBe(false);
      expect(ChatTurnEventSchema.safeParse({ ...declaration, mode }).success).toBe(false);
    }
  });
});
