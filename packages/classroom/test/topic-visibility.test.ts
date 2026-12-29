import { describe, expect, it } from "vitest";
import { topicListScopes, topicPoolSql, topicScope, topicVisibleTo } from "../src/services/topic-visibility";

describe("topic visibility pure rules", () => {
  it("lists system and personal scopes by default and filters on request", () => {
    expect(topicListScopes()).toEqual(["system", "personal"]);
    expect(topicListScopes("system")).toEqual(["system"]);
    expect(topicListScopes("personal")).toEqual(["personal"]);
  });

  it("parameterizes the personal pool by owner and excludes classrooms", () => {
    const pool = topicPoolSql(topicListScopes("personal"), { userId: "u_1" });
    expect(pool.params).toEqual({ uid: "u_1" });
    expect(pool.sql).toContain("owner_id = $uid");
    expect(pool.sql).toContain("classroom_id IS NULL");
  });

  it("classifies identity and rejects soft-deleted topics", () => {
    const personal = { owner_id: "u_1", classroom_id: null, deleted_at: null };
    expect(topicScope(personal)).toBe("personal");
    expect(topicVisibleTo(personal, { userId: "u_1" })).toBe(true);
    expect(topicVisibleTo(personal, { userId: "u_2" })).toBe(false);
    expect(topicVisibleTo({ ...personal, deleted_at: "2026-01-01T00:00:00Z" }, { userId: "u_1" })).toBe(false);
  });
});
