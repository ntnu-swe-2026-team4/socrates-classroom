export interface AdminAccountState {
  isAdmin: boolean;
  disabled: boolean;
}

export type AdminRoleDecision =
  | { kind: "apply"; action: "admin_user.promote" | "admin_user.demote" }
  | { kind: "unchanged" }
  | { kind: "target_disabled" };

export function decideAdminRoleChange(state: AdminAccountState, nextIsAdmin: boolean): AdminRoleDecision {
  if (state.isAdmin === nextIsAdmin) return { kind: "unchanged" };
  if (nextIsAdmin && state.disabled) return { kind: "target_disabled" };
  return { kind: "apply", action: nextIsAdmin ? "admin_user.promote" : "admin_user.demote" };
}

export const OTHER_ACTIVE_ADMIN_EXISTS = `EXISTS (
  SELECT 1 FROM users other
  WHERE other.is_admin = 1 AND other.disabled_at IS NULL AND other.id IS NOT $id
)`;

export const NOT_LAST_ACTIVE_ADMIN = `(NOT (is_admin = 1 AND disabled_at IS NULL) OR ${OTHER_ACTIVE_ADMIN_EXISTS})`;
