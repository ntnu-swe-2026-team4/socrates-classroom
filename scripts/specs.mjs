/**
 * Build-and-run wrapper for `packages/contract/specs/gen-specs.ts` (the
 * generator imports workspace TS sources, so it is bundled with esbuild before
 * execution).
 *
 * Usage: node scripts/specs.mjs <gen|check>
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const REPO_ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const ENTRY = join(REPO_ROOT, "packages/contract/specs/gen-specs.ts");
const command = process.argv[2] ?? "check";

// esbuild is a transitive dependency (vite backend); resolve it from vite's
// install, whose node_modules the root does not re-export.
const require = createRequire(import.meta.url);
const vitePath = dirname(require.resolve("vite/package.json", { paths: [join(REPO_ROOT, "apps/web")] }));
const esbuild = require(require.resolve("esbuild", { paths: [vitePath] }));

const outPath = join(mkdtempSync(join(tmpdir(), "socrates-specs-")), "gen-specs.mjs");
try {
  esbuild.buildSync({
    entryPoints: [ENTRY],
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node26",
    outfile: outPath,
    logLevel: "error",
    external: ["cloudflare:workers"],
    loader: { ".md": "text" },
    footer: { js: "main(process.argv);" },
  });
  execFileSync(process.execPath, [outPath, command], {
    stdio: "inherit",
    env: { ...process.env, SOCRATES_REPO_ROOT: REPO_ROOT },
  });
} finally {
  rmSync(dirname(outPath), { recursive: true, force: true });
}
