import { describe, expect, it } from "vitest";
import { settlementOf } from "../src/run-settlement";

describe("settlementOf", () => {
  it("treats a done run as completed", () => {
    expect(settlementOf({ operationId: "op", session: "1", status: "done" })).toBe("completed");
    expect(settlementOf({ operationId: "op", session: "1", status: "done", text: "你怎麼看？" })).toBe("completed");
  });

  it("treats a done run whose final reply has no text as failed (#634)", () => {
    // pi reports `text: ""` for an empty text block and for a thinking-only reply alike
    expect(settlementOf({ operationId: "op", session: "1", status: "done", text: "" })).toBe("failed");
    expect(settlementOf({ operationId: "op", session: "1", status: "done", text: " \n" })).toBe("failed");
  });

  it("treats an aborted run as aborted, not failed", () => {
    expect(settlementOf({ operationId: "op", session: "1", status: "unanswered", reason: "aborted" })).toBe("aborted");
  });

  it("treats a never-submitted operation as an orphan, not a failure (#597)", () => {
    expect(settlementOf({ operationId: "op", session: "1", status: "unanswered", reason: "not_found" })).toBe(
      "never_submitted",
    );
  });

  it("treats an inconclusive wait or any other unanswered reason as failed", () => {
    expect(settlementOf(undefined)).toBe("failed");
    expect(settlementOf({ operationId: "op", session: "1", status: "unanswered", reason: "error" })).toBe("failed");
    expect(settlementOf({ operationId: "op", session: "1", status: "unanswered" })).toBe("failed");
  });
});
