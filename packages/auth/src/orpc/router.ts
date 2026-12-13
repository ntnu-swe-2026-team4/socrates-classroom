import { implement } from "@orpc/server";
import { authContract, type RestContext } from "@socrates/contract/orpc";
import type { DevAccounts } from "@socrates/contract";
import type { AuthPorts } from "./ports";
import { registerAdmin } from "./admin";
import { registerAdminKeys } from "./admin-keys";
import { registerAuthHandlers } from "./handlers";
import { registerNotifications } from "./notifications";
import { registerTeacherKeys } from "./teacher-keys";
import { registerUsage } from "./usage";

export interface AuthDevHandlers {
  accounts: (options: { input: unknown }) => DevAccounts | Promise<DevAccounts>;
  login: (options: { input: unknown }) => unknown;
}

/**
 * Transport-agnostic auth router. The dev handlers (fixture account listing
 * and login) are implemented by the composition root — the fixtures live in
 * apps/server — and attached here so the contract's output schemas still
 * validate their results.
 */
export function authRouter(ports: AuthPorts, context: RestContext, dev: AuthDevHandlers) {
  const implementer = implement(authContract).$context<RestContext>();
  const h = registerAuthHandlers(implementer, ports, context);
  const notifications = registerNotifications(implementer, ports, context);
  const teacherKeys = registerTeacherKeys(implementer, ports, context);
  const usage = registerUsage(implementer, ports, context);
  const admin = registerAdmin(implementer, ports, context);
  const adminKeys = registerAdminKeys(implementer, ports, context);

  return implementer.router({
    dev: {
      accounts: implementer.dev.accounts.handler(dev.accounts),
      login: implementer.dev.login.handler(dev.login),
    },
    auth: h.auth,
    me: h.me,
    avatars: h.avatars,
    notifications,
    teacherKeys,
    platform: {
      overview: admin.overview,
      actions: admin.actions,
      users: admin.users,
      settings: admin.settings,
      teacherKeys: adminKeys.teacherKeys,
      keys: adminKeys.keys,
      usage: usage.platform.usage,
    },
    settings: usage.settings,
  });
}

export type AuthRouter = ReturnType<typeof authRouter>;
