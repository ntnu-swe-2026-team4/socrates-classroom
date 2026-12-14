import { isContractProcedure } from "@orpc/contract";
import { describe, expect, it } from "vitest";
import { appContract, isRateLimitPolicy, isRestMeta } from "../src/orpc/index";

interface CollectedProcedure {
  readonly path: string;
  readonly meta: unknown;
}

function collectProcedures(node: unknown, prefix: readonly string[] = []): CollectedProcedure[] {
  if (isContractProcedure(node)) {
    return [{ path: prefix.join("."), meta: node["~orpc"].meta }];
  }
  if (typeof node !== "object" || node === null) return [];
  const out: CollectedProcedure[] = [];
  for (const [key, value] of Object.entries(node)) {
    out.push(...collectProcedures(value, [...prefix, key]));
  }
  return out;
}

describe("rate-limit meta coverage", () => {
  const procedures = collectProcedures(appContract);

  it("every contract procedure declares a valid rateLimit policy through the RestMeta builder", () => {
    const missing: string[] = [];
    for (const proc of procedures) {
      const meta = isRestMeta(proc.meta) ? proc.meta : undefined;
      if (!meta || !isRateLimitPolicy(meta.rateLimit)) {
        missing.push(
          `${proc.path} — declare it with the RestMeta builder in packages/contract/src/orpc/base.ts (perIp(name, limit) / perUser(name, limit) / perCaller(name, limit) / noLimit(reason))`,
        );
      }
    }
    expect(missing).toEqual([]);
  });

  it("cost-bearing and auth-changing routes keep an enforced perIp/perUser policy, not a silent noLimit", () => {
    const COST_BEARING = new Set(["topics.generate", "voice.stt", "voice.tts"]);
    const AUTH_CHANGING = new Set([
      "auth.login",
      "auth.register",
      "auth.signup",
      "auth.emailVerify",
      "auth.emailVerifyResend",
      "auth.passwordForgot",
      "auth.passwordReset",
      "auth.emailChangeVerify",
      "auth.reauthPassword",
      "auth.reauthOauthStart",
      "me.password",
      "me.emailChange",
      "me.emailChangeCancel",
      "me.avatar.upload",
      "me.avatar.remove",
      "me.identities.oauthStart",
      "me.identities.bindEmail",
      "me.identities.unbind",
      "join.join",
      "invites.join",
      "classroomInvites.join",
      "solo.guest.start",
      "lookup.explain",
      "me.preferences.update",
      "me.update",
      "notifications.adminCreate",
      "platform.users.create",
      "platform.teacherKeys.setDisabled",
      "platform.keys.create",
      "platform.keys.update",
      "platform.keys.zdr",
      "activity.finish",
    ]);
    const silent: string[] = [];
    for (const proc of procedures) {
      if (!COST_BEARING.has(proc.path) && !AUTH_CHANGING.has(proc.path)) continue;
      if (!isRestMeta(proc.meta)) continue;
      const meta = proc.meta;
      if (meta.rateLimit.kind === "none") {
        silent.push(
          `${proc.path} — this route is cost-bearing or auth-changing; replace noLimit with perIp(name, limit), perUser(name, limit) or perCaller(name, limit) from packages/contract/src/orpc/base.ts`,
        );
      }
    }
    expect(silent).toEqual([]);
  });
});
