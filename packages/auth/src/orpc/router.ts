import { implement } from "@orpc/server";
import type { DevAccounts, DevLoginInput, User } from "@socrates/contract";
import { authContract } from "@socrates/contract/orpc";
import { registerAdmin } from "./admin";
import { registerAdminKeys } from "./admin-keys";
import { registerAuthHandlers } from "./handlers";
import { registerNotifications } from "./notifications";
import type { AuthContext } from "./ports";
import { registerRouting } from "./routing";
import { registerTeacherKeys } from "./teacher-keys";
import { registerUsage } from "./usage";

export interface AuthDevHandlers {
  accounts: (options: { context: AuthContext }) => DevAccounts | Promise<DevAccounts>;
  login: (options: { input: DevLoginInput; context: AuthContext }) => User | Promise<User>;
}

export function createAuthRouter(dev: AuthDevHandlers) {
  const implementer = implement(authContract).$context<AuthContext>();
  const h = registerAuthHandlers(implementer);
  const notifications = registerNotifications(implementer);
  const teacherKeys = registerTeacherKeys(implementer);
  const routing = registerRouting(implementer);
  const usage = registerUsage(implementer);
  const admin = registerAdmin(implementer);
  const adminKeys = registerAdminKeys(implementer);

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
    routing,
    platform: {
      overview: admin.overview,
      systemHealth: admin.systemHealth,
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

export type AuthRouter = ReturnType<typeof createAuthRouter>;
