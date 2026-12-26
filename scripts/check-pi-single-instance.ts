import { readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const STORE_DIR = join(REPO_ROOT, "node_modules", ".pnpm");

const PI_PACKAGES = [
  "@earendil-works+pi-durable@",
  "@earendil-works+pi-ai@",
  "@earendil-works+chord@",
  "@earendil-works+pi-schema@",
  "@earendil-works+pi-telemetry@",
];

const lines: string[] = [];
let failed = false;
for (const prefix of PI_PACKAGES) {
  const variants = readdirSync(STORE_DIR).filter((entry) => entry.startsWith(prefix));
  if (variants.length !== 1) {
    failed = true;
    lines.push(
      `pi-single-instance: expected exactly 1 installed variant of ${prefix.replace(/@$/, "")}, found ${variants.length}:`,
      ...variants.map((name) => `  ${name}`),
      "The pi graph must resolve to ONE instance (pi 1.6 module-global state is keyed by object identity).",
      'Check overrides["openai>undici"] in pnpm-workspace.yaml and run: pnpm why undici (#535).',
    );
  } else {
    lines.push(`pi-single-instance: ok, 1 variant of ${prefix.replace(/@$/, "")}`);
  }
}
process.stdout.write(`${lines.join("\n")}\n`);
process.exit(failed ? 1 : 0);
