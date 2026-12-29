import { describe, expect, it } from "vitest";
import { NOT_LAST_ACTIVE_ADMIN, OTHER_ACTIVE_ADMIN_EXISTS, decideAdminRoleChange } from "../src/admin-roles";

describe("decideAdminRoleChange (admin promote/demote, #798)", () => {
  it("promotes an active non-admin with the promote audit action", () => {
    expect(decideAdminRoleChange({ isAdmin: false, disabled: false }, true)).toEqual({
      kind: "apply",
      action: "admin_user.promote",
    });
  });

  it("demotes an admin with the demote audit action", () => {
    expect(decideAdminRoleChange({ isAdmin: true, disabled: false }, false)).toEqual({
      kind: "apply",
      action: "admin_user.demote",
    });
  });

  it("demotes a disabled admin too, since it is not an active admin", () => {
    expect(decideAdminRoleChange({ isAdmin: true, disabled: true }, false)).toEqual({
      kind: "apply",
      action: "admin_user.demote",
    });
  });

  it("treats a repeated promote or demote as unchanged so no audit row is written", () => {
    expect(decideAdminRoleChange({ isAdmin: true, disabled: false }, true)).toEqual({ kind: "unchanged" });
    expect(decideAdminRoleChange({ isAdmin: false, disabled: false }, false)).toEqual({ kind: "unchanged" });
    expect(decideAdminRoleChange({ isAdmin: false, disabled: true }, false)).toEqual({ kind: "unchanged" });
  });

  it("refuses to promote a disabled account so a later restore cannot silently grant admin", () => {
    expect(decideAdminRoleChange({ isAdmin: false, disabled: true }, true)).toEqual({ kind: "target_disabled" });
  });
});

describe("last active admin SQL guard", () => {
  it("keeps another active admin lookup keyed on the row being changed", () => {
    expect(OTHER_ACTIVE_ADMIN_EXISTS).toContain("other.is_admin = 1");
    expect(OTHER_ACTIVE_ADMIN_EXISTS).toContain("other.disabled_at IS NULL");
    expect(OTHER_ACTIVE_ADMIN_EXISTS).toContain("other.id IS NOT $id");
  });

  it("lets non-active-admin rows through and guards only active admins", () => {
    expect(NOT_LAST_ACTIVE_ADMIN).toContain("NOT (is_admin = 1 AND disabled_at IS NULL)");
    expect(NOT_LAST_ACTIVE_ADMIN).toContain(OTHER_ACTIVE_ADMIN_EXISTS);
  });
});
