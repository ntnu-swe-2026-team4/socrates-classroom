import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { isContractProcedure } from "@orpc/contract";
import { describe, expect, it } from "vitest";
import { appContract, isRateLimitPolicy, isRestMeta } from "../src/orpc/index";

const REPO_ROOT = join(import.meta.dirname, "../../..");
const APPLIER = "packages/lib/src/http.ts";
const ENFORCERS = ["enforceIpLimitByHeader(", "enforceUserLimitById("];
const SKIP_DIRS = new Set(["node_modules", "dist", ".cloudflare", ".git", "public", "coverage"]);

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

function walk(dir: string): string[] {
  const paths: string[] = [];
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) paths.push(...walk(path));
    else if (/\.(ts|tsx)$/.test(name)) paths.push(path);
  }
  return paths;
}

describe("rate-limit meta coverage", () => {
  const procedures = collectProcedures(appContract);

  it("every contract procedure declares a valid rateLimit policy through the RestMeta builder", () => {
    const missing: string[] = [];
    for (const proc of procedures) {
      const meta = isRestMeta(proc.meta) ? proc.meta : undefined;
      if (!meta || !isRateLimitPolicy(meta.rateLimit)) {
        missing.push(
          `${proc.path} — declare it with the RestMeta builder in packages/contract/src/orpc/base.ts (perIp(name, limit) / perUser(name, limit) / noLimit(reason))`,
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
          `${proc.path} — this route is cost-bearing or auth-changing; replace noLimit with perIp(name, limit) or perUser(name, limit) from packages/contract/src/orpc/base.ts`,
        );
      }
    }
    expect(silent).toEqual([]);
  });

  it("applies every policy through the single generic applier in packages/lib/src/http.ts", () => {
    const offenders: string[] = [];
    for (const path of walk(REPO_ROOT)) {
      const rel = path.slice(REPO_ROOT.length + 1).replaceAll("\\", "/");
      if (rel === APPLIER || rel === "packages/contract/test/rate-limit-coverage.test.ts") continue;
      const content = readFileSync(path, "utf8");
      for (const enforcer of ENFORCERS) {
        if (content.includes(enforcer))
          offenders.push(
            `${rel} calls ${enforcer.trim()} — apply the RestMeta rateLimit policy via enforceRestRateLimit in ${APPLIER}`,
          );
      }
    }
    expect(offenders).toEqual([]);
  });
});
