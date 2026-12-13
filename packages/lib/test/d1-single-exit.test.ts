import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";

const D1_ACCESSOR = "packages/lib/src/d1.ts";
const PATTERN = /\.prepare\s*\(/;

function workspaceRoot(): string {
  let dir = process.cwd();
  for (;;) {
    if (existsSync(join(dir, "pnpm-workspace.yaml"))) return dir;
    const parent = dirname(dir);
    if (parent === dir) throw new Error("workspace root not found");
    dir = parent;
  }
}

function typescriptFiles(dir: string): string[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".ts"))
    .map((entry) => join(entry.parentPath, entry.name));
}

function backendSourceFiles(root: string): string[] {
  const packagesDir = join(root, "packages");
  const bases = [
    ...readdirSync(packagesDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => join(packagesDir, entry.name)),
    join(root, "apps", "server"),
  ];
  return bases.flatMap((base) => {
    const src = join(base, "src");
    return existsSync(src) ? typescriptFiles(src) : [];
  });
}

describe("D1 single-exit invariant", () => {
  it("routes every D1 statement through @socrates/lib/d1 (no bare .prepare() outside packages/lib/src/d1.ts)", () => {
    const root = workspaceRoot();
    const violations = backendSourceFiles(root)
      .filter((file) => file !== join(root, D1_ACCESSOR))
      .filter((file) => PATTERN.test(readFileSync(file, "utf8")));
    expect(violations).toEqual([]);
  });

  it("keeps the accessor itself under test so the exemption cannot be widened silently", () => {
    const root = workspaceRoot();
    expect(existsSync(join(root, D1_ACCESSOR))).toBe(true);
    expect(PATTERN.test(readFileSync(join(root, D1_ACCESSOR), "utf8"))).toBe(true);
  });
});
