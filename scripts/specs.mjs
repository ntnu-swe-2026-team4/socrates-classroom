import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const REPO_ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const ENTRY = join(REPO_ROOT, "packages/contract/specs/gen-specs.ts");
const command = process.argv[2] ?? "check";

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
  if (command === "gen") {
    execFileSync(
      process.execPath,
      [
        join(REPO_ROOT, "node_modules", "@biomejs", "biome", "bin", "biome"),
        "check",
        "--write",
        join(REPO_ROOT, "packages/contract/specs/openapi.json"),
        join(REPO_ROOT, "packages/contract/specs/asyncapi.json"),
      ],
      { stdio: "inherit", cwd: REPO_ROOT },
    );
  }
} finally {
  rmSync(dirname(outPath), { recursive: true, force: true });
}
