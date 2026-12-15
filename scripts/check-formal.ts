import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

type Model = { name: string; tla: string; cfg: string };

const SKILLS_DIR = join(import.meta.dirname, "..", ".agents", "skills");
const PINNED_FLAGS = ["-workers", "1", "-fp", "0", "-lncheck", "final"];
const PINNED_URL = "https://github.com/tlaplus/tlaplus/releases/download/v1.8.0/tla2tools.jar";
const PINNED_SHA256 = "23fd7a13617b05a86f2ed3de0d86776968fa1f4096bbff2f5db98190728d091d";

function discoverModels(): Model[] {
  const models: Model[] = [];
  for (const skill of readdirSync(SKILLS_DIR, { withFileTypes: true })) {
    if (!skill.isDirectory() || !skill.name.startsWith("verify-")) continue;
    const modelDir = join(SKILLS_DIR, skill.name, "model");
    if (!existsSync(modelDir)) continue;
    for (const file of readdirSync(modelDir).sort()) {
      if (!file.endsWith(".tla")) continue;
      const cfg = join(modelDir, `${file.slice(0, -4)}.cfg`);
      if (!existsSync(cfg)) throw new Error(`missing .cfg for ${join(skill.name, "model", file)}`);
      models.push({ name: `${skill.name}/${file.slice(0, -4)}`, tla: join(modelDir, file), cfg });
    }
  }
  return models;
}

function fail(message: string): never {
  process.stderr.write(`${message}\n`);
  process.exit(2);
}

function main(): number {
  const jar = process.env.TLA2TOOLS_JAR;
  if (!jar) {
    fail(
      [
        "TLA2TOOLS_JAR is not set; point it at a tla2tools.jar (Java 11+).",
        `Download the pinned release: curl -L -o tla2tools.jar ${PINNED_URL}`,
        `Expected sha256: ${PINNED_SHA256}`,
        "The /statechart skill also caches one under its mise http-tla2tools install.",
      ].join("\n"),
    );
  }
  if (!existsSync(jar)) fail(`TLA2TOOLS_JAR does not exist: ${jar}`);

  let models: Model[];
  try {
    models = discoverModels();
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
  }
  if (models.length === 0) fail(`no verify-*/model/*.tla found under ${SKILLS_DIR}`);

  process.stdout.write(`formal:check ${models.length} model(s): ${models.map((m) => m.name).join(", ")}\n`);
  const workspace = mkdtempSync(join(tmpdir(), "formal-"));
  const failed: string[] = [];
  try {
    for (const model of models) {
      const dir = join(workspace, model.name.replaceAll("/", "-"));
      mkdirSync(dir);
      const base = model.name.slice(model.name.lastIndexOf("/") + 1);
      copyFileSync(model.tla, join(dir, `${base}.tla`));
      copyFileSync(model.cfg, join(dir, `${base}.cfg`));
      const run = spawnSync(
        "java",
        [
          "-XX:+UseParallelGC",
          "-Xmx2g",
          `-Djava.io.tmpdir=${workspace}`,
          "-jar",
          jar,
          ...PINNED_FLAGS,
          "-cleanup",
          "-metadir",
          join(dir, "meta"),
          "-config",
          `${base}.cfg`,
          `${base}.tla`,
        ],
        { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, cwd: dir },
      );
      if (run.error) {
        failed.push(model.name);
        process.stdout.write(`FAIL ${model.name}: java failed to run (${run.error.message})\n`);
        continue;
      }
      const states = /(\d+) distinct states found/.exec(run.stdout)?.[1] ?? "?";
      if (run.status === 0) {
        process.stdout.write(`PASS ${model.name} (${states} states)\n`);
        continue;
      }
      failed.push(model.name);
      process.stdout.write(`FAIL ${model.name} (exit ${run.status}, ${states} states)\n`);
      const tail = `${run.stdout}${run.stderr}`.split("\n").slice(-45).join("\n");
      process.stdout.write(`${tail}\n`);
    }
  } finally {
    rmSync(workspace, { recursive: true, force: true });
  }
  if (failed.length > 0) {
    process.stdout.write(`formal:check FAILED: ${failed.join(", ")}\n`);
    return 1;
  }
  process.stdout.write(`formal:check PASSED: ${models.length} model(s)\n`);
  return 0;
}

process.exit(main());
