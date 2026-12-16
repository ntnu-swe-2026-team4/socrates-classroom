import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { byCodeUnit } from "@socrates/contract";
import { expect, test } from "vitest";

const REPO_ROOT = join(import.meta.dirname, "../../../../../");
const WALK_ROOTS = ["apps", "packages"];
const SKIP_DIRS = new Set(["node_modules", "dist", ".cloudflare", ".git", "public", "paraglide"]);
const LINTABLE_EXTENSIONS = /\.(ts|tsx|js|jsx|css|json|jsonc|yml|yaml)$/;
const NON_MODULE_EXTENSIONS = /\.(d\.ts|css|json|jsonc|yml|yaml|sql)$/;

const WHITELIST_PATHS: ReadonlyArray<readonly [string, string]> = [
  ["apps/web/src/components/AdminProviderKeys.tsx", "lint/a11y/useKeyWithClickEvents"],
  ["apps/web/src/components/AdminProviderKeys.tsx", "lint/a11y/noStaticElementInteractions"],
  ["apps/web/src/components/DialogueView.tsx", "lint/correctness/useExhaustiveDependencies"],
  ["apps/web/src/components/ProviderKeys.tsx", "lint/a11y/useKeyWithClickEvents"],
  ["apps/web/src/components/ProviderKeys.tsx", "lint/a11y/noStaticElementInteractions"],
  ["apps/web/src/components/StanceConstellation.tsx", "lint/nursery/useReactCompiler"],
  ["apps/web/src/components/StanceConstellation.tsx", "lint/a11y/useSemanticElements"],
  ["apps/web/src/components/StanceConstellation.tsx", "lint/a11y/useSemanticElements"],
  ["apps/web/src/components/ui.tsx", "lint/a11y/useKeyWithClickEvents"],
  ["apps/web/src/components/ui.tsx", "lint/a11y/noStaticElementInteractions"],
  ["apps/web/src/components/ui.tsx", "lint/a11y/noLabelWithoutControl"],
  ["apps/web/src/routes/report.$id.tsx", "lint/suspicious/noArrayIndexKey"],
];

const SUPPRESSION_PATTERN =
  /biome-ignore(?:-all|-start|-end)?\s+((?:lint|assist|syntax)\/[a-z0-9]+\/[a-zA-Z]+(?:\([^)]*\))?)/g;

function walk(dir: string, extensions: RegExp): string[] {
  const paths: string[] = [];
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      paths.push(...walk(path, extensions));
    } else if (extensions.test(name)) {
      paths.push(path);
    }
  }
  return paths;
}

test("#293 step 3: biome-ignore suppressions are frozen to the whitelist — adding or removing one MUST edit this test", () => {
  const found: string[] = [];
  for (const root of WALK_ROOTS) {
    for (const path of walk(join(REPO_ROOT, root), LINTABLE_EXTENSIONS)) {
      for (const line of readFileSync(path, "utf-8").split("\n")) {
        for (const match of line.matchAll(SUPPRESSION_PATTERN)) {
          found.push(`${path.slice(REPO_ROOT.length).replace(/\\/g, "/")}: ${match[1]}`);
        }
      }
    }
  }

  const expected = WHITELIST_PATHS.map(([file, rule]) => `${file}: ${rule}`);
  const unexpected = found.filter((entry) => !expected.includes(entry));
  const stale = expected.filter((entry) => !found.includes(entry));

  expect(unexpected, `new suppressions MUST replace a real fix — found outside the whitelist`).toEqual([]);
  expect(stale, `whitelist entries no longer matching a live suppression MUST be pruned`).toEqual([]);
  expect(found.sort(byCodeUnit), `frozen count (whitelist: ${WHITELIST_PATHS.length})`).toEqual(
    expected.sort(byCodeUnit),
  );
});

const BIOME_OVERRIDE_WHITELIST: ReadonlyArray<readonly [string, string]> = [
  ["apps/server/**", "suspicious/noConsole"],
  ["packages/**", "suspicious/noConsole"],
  ["scripts/**", "suspicious/noConsole"],
  ["apps/web/src/test/**", "suspicious/noConsole"],
  ["apps/web/dev/**", "suspicious/noConsole"],
  ["packages/contract/src/stored.ts", "nursery/noUnsafeTypeAssertion"],
  ["packages/contract/specs/gen-specs.ts", "nursery/noUnsafeTypeAssertion"],
  ["packages/contract/test/arbitraries.ts", "nursery/noUnsafeTypeAssertion"],
  ["packages/contract/test/stored-property.test.ts", "nursery/noUnsafeTypeAssertion"],
  ["packages/contract/test/ws-property.test.ts", "nursery/noUnsafeTypeAssertion"],
  ["packages/contract/test/http-property.test.ts", "nursery/noUnsafeTypeAssertion"],
  ["packages/contract/src/orpc/contract-base.ts", "nursery/noUnsafeTypeAssertion"],
  ["packages/classroom/src/services/system-topics.ts", "nursery/noUnsafeTypeAssertion"],
  ["apps/web/src/i18n/index.ts", "nursery/noUnsafeTypeAssertion"],
  ["packages/contract/src/ws.ts", "nursery/noUnsafeTypeAssertion"],
  ["packages/contract/test/ws.test.ts", "nursery/noUnsafeTypeAssertion"],
  ["packages/contract/test/ws-client-fsm.test.ts", "nursery/noUnsafeTypeAssertion"],
  ["packages/dialogue/src/ws/protocol.ts", "nursery/noUnsafeTypeAssertion"],
  ["packages/dialogue/test/**", "nursery/noUnsafeTypeAssertion"],
  ["packages/agent/test/profiles.test.ts", "nursery/noUnsafeTypeAssertion"],
  ["packages/gateway/test/ai-run.test.ts", "nursery/noUnsafeTypeAssertion"],
  ["apps/web/src/hooks/useSubscription.ts", "nursery/noUnsafeTypeAssertion"],
  ["apps/web/src/lib/voiceInput.ts", "nursery/noUnsafeTypeAssertion"],
  ["apps/server/tests/helpers.ts", "nursery/noUnsafeTypeAssertion"],
  ["apps/web/src/test/helpers.ts", "nursery/noUnsafeTypeAssertion"],
  ["apps/web/src/test/useBtw.test.tsx", "nursery/noUnsafeTypeAssertion"],
  ["apps/web/src/test/ws-seq-sync.test.ts", "nursery/noUnsafeTypeAssertion"],
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

test("biome.jsonc rule-off overrides are frozen to the whitelist — adding or removing one MUST edit this test", () => {
  const parsed: unknown = JSON.parse(readFileSync(join(REPO_ROOT, "biome.jsonc"), "utf-8"));
  if (!isRecord(parsed) || !Array.isArray(parsed.overrides)) {
    throw new Error("biome.jsonc missing overrides array");
  }
  const found: string[] = [];
  for (const override of parsed.overrides) {
    if (!isRecord(override) || !Array.isArray(override.includes)) continue;
    const linter = isRecord(override.linter) ? override.linter : undefined;
    const rules = linter && isRecord(linter.rules) ? linter.rules : undefined;
    if (!rules) continue;
    for (const [group, groupRules] of Object.entries(rules)) {
      if (!isRecord(groupRules)) continue;
      for (const [rule, setting] of Object.entries(groupRules)) {
        const disabled = setting === "off" || (isRecord(setting) && setting.level === "off");
        if (!disabled) continue;
        for (const glob of override.includes) {
          if (typeof glob === "string") found.push(`${glob}: ${group}/${rule}`);
        }
      }
    }
  }

  const expected = BIOME_OVERRIDE_WHITELIST.map(([glob, rule]) => `${glob}: ${rule}`);
  const unexpected = found.filter((entry) => !expected.includes(entry));
  const stale = expected.filter((entry) => !found.includes(entry));

  expect(unexpected, "new biome.jsonc rule-off overrides MUST NOT bypass lint — fix the code instead").toEqual([]);
  expect(stale, "biome.jsonc override whitelist entries no longer present MUST be pruned").toEqual([]);
  expect(found.sort(byCodeUnit)).toEqual(expected.sort(byCodeUnit));
});

test("#703: non-Biome surfaces (.d.ts/.css/.json/.jsonc/.yml/.yaml/.sql) carry zero comment lines — adding one MUST edit this test", () => {
  const offenders: string[] = [];
  for (const root of WALK_ROOTS) {
    for (const path of walk(join(REPO_ROOT, root), NON_MODULE_EXTENSIONS)) {
      const numbered = commentLineNumbers(readFileSync(path, "utf-8").split("\n"), path);
      if (numbered.length > 0) {
        offenders.push(`${path.slice(REPO_ROOT.length).replace(/\\/g, "/")}: ${numbered.join(", ")}`);
      }
    }
  }
  expect(
    offenders,
    "comments on non-Biome surfaces violate the AGENTS.md no-comments rule; record rationale in docs, PRs, or issues instead",
  ).toEqual([]);
});

function commentLineNumbers(lines: readonly string[], path: string): number[] {
  const hits: number[] = [];
  let inBlock = false;
  for (const [index, line] of lines.entries()) {
    if (/\.ya?ml$/.test(path)) {
      if (/^\s*#/.test(line)) hits.push(index + 1);
      continue;
    }
    if (/\.sql$/.test(path)) {
      if (/^\s*--/.test(line)) hits.push(index + 1);
      continue;
    }
    if (inBlock) {
      hits.push(index + 1);
      if (line.includes("*/")) inBlock = false;
      continue;
    }
    if (/^\s*\/\/\s*biome-ignore/.test(line)) continue;
    if (/^\s*\/\//.test(line)) {
      hits.push(index + 1);
      continue;
    }
    if (/^\s*\/\*/.test(line)) {
      hits.push(index + 1);
      if (!line.includes("*/")) inBlock = true;
    }
  }
  return hits;
}
