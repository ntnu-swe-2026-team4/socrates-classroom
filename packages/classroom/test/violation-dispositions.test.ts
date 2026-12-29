import { describe, expect, it } from "vitest";
import { classroomInteractionAllowedSql, dispositionStatusOf } from "../src/services/violation-dispositions";

describe("dispositionStatusOf", () => {
  const at = "2099-01-01T12:00:00.000Z";

  it("keeps an unrevoked ban active without an expiry", () => {
    expect(dispositionStatusOf({ action: "ban", expiresAt: null, revokedAt: null }, at)).toBe("active");
  });

  it("marks a mute active before expiry and expired at or after it", () => {
    expect(dispositionStatusOf({ action: "mute", expiresAt: "2099-01-01T12:00:01.000Z", revokedAt: null }, at)).toBe(
      "active",
    );
    expect(dispositionStatusOf({ action: "mute", expiresAt: at, revokedAt: null }, at)).toBe("expired");
    expect(dispositionStatusOf({ action: "mute", expiresAt: "2098-01-01T00:00:00.000Z", revokedAt: null }, at)).toBe(
      "expired",
    );
  });

  it("marks any revoked disposition as revoked", () => {
    expect(dispositionStatusOf({ action: "ban", expiresAt: null, revokedAt: "2099-01-01T11:00:00.000Z" }, at)).toBe(
      "revoked",
    );
  });
});

describe("classroomInteractionAllowedSql", () => {
  it("gates only active classroom bans, not temporary mutes", () => {
    const sql = classroomInteractionAllowedSql("(SELECT classroom_id FROM activities WHERE id = $aid)", "$uid");
    expect(sql).toContain("d.action = 'ban'");
    expect(sql).toContain("d.revoked_at IS NULL");
    expect(sql).not.toContain("expires_at");
    expect(sql).toContain("d.classroom_id = (SELECT classroom_id FROM activities WHERE id = $aid)");
    expect(sql).toContain("d.target_user_id = $uid");
  });
});
