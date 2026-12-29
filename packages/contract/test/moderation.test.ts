import { describe, expect, it } from "vitest";
import {
  ActivityRestrictionSchema,
  ClassroomDispositionCreateInputSchema,
  ClassroomDispositionRecordSchema,
  DispositionSummarySchema,
} from "../src/moderation";

describe("moderation schemas", () => {
  it("requires an expiry only for temporary mutes", () => {
    expect(
      ClassroomDispositionCreateInputSchema.safeParse({
        userId: "u1",
        action: "mute",
        reason: "Time out",
        expiresAt: "2099-01-01T00:00:00.000Z",
      }).success,
    ).toBe(true);
    expect(
      ClassroomDispositionCreateInputSchema.safeParse({ userId: "u1", action: "mute", reason: "Time out" }).success,
    ).toBe(false);
    expect(
      ClassroomDispositionCreateInputSchema.safeParse({ userId: "u1", action: "ban", reason: "Block" }).success,
    ).toBe(true);
    expect(
      ClassroomDispositionCreateInputSchema.safeParse({
        userId: "u1",
        action: "ban",
        reason: "Block",
        expiresAt: "2099-01-01T00:00:00.000Z",
      }).success,
    ).toBe(false);
  });

  it("parses activity restriction variants and disposition summaries", () => {
    expect(ActivityRestrictionSchema.parse({ kind: "none" })).toEqual({ kind: "none" });
    expect(ActivityRestrictionSchema.parse({ kind: "ban" })).toEqual({ kind: "ban" });
    expect(ActivityRestrictionSchema.parse({ kind: "mute", expiresAt: "2099-01-01T00:00:00.000Z" })).toEqual({
      kind: "mute",
      expiresAt: "2099-01-01T00:00:00.000Z",
    });
    expect(
      DispositionSummarySchema.parse({
        id: "m1",
        action: "mute",
        reason: "Repeated interruption",
        createdAt: "2099-01-01T00:00:00.000Z",
        expiresAt: "2099-01-01T01:00:00.000Z",
      }),
    ).toMatchObject({ id: "m1", action: "mute" });
    expect(
      ClassroomDispositionRecordSchema.safeParse({
        id: "b1",
        classroomId: "c1",
        userId: "u1",
        actorId: "u2",
        action: "ban",
        reason: "Abuse",
        createdAt: "2099-01-01T00:00:00.000Z",
        expiresAt: null,
        revokedAt: null,
        revokedBy: null,
        status: "active",
        userName: "Learner",
        actorName: "Teacher",
        revokedByName: null,
      }).success,
    ).toBe(true);
  });
});
