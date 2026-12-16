import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const MIGRATIONS_DIR = join(REPO_ROOT, "apps", "server", "migrations");
const NAME_RE = /^(\d{3})_[a-z0-9_]+\.sql$/;

interface MigrationFile {
  readonly file: string;
  readonly number: number | null;
}

function pad3(value: number): string {
  return String(value).padStart(3, "0");
}

function hasSqlComment(sql: string): boolean {
  let quoted = false;
  for (let index = 0; index < sql.length; index += 1) {
    const char = sql[index];
    if (quoted) {
      if (char === "'" && sql[index + 1] === "'") {
        index += 1;
        continue;
      }
      if (char === "'") quoted = false;
      continue;
    }
    if (char === "'") {
      quoted = true;
      continue;
    }
    if (char === "-" && sql[index + 1] === "-") return true;
    if (char === "/" && sql[index + 1] === "*") return true;
  }
  return false;
}

const failures: string[] = [];
const files = readdirSync(MIGRATIONS_DIR)
  .filter((name) => name.endsWith(".sql"))
  .sort();

const parsed: MigrationFile[] = files.map((file) => {
  const match = NAME_RE.exec(file);
  return match ? { file, number: Number(match[1]) } : { file, number: null };
});

for (const entry of parsed) {
  if (entry.number === null) {
    failures.push(
      `${entry.file}: invalid migration file name — rename to NNN_snake_case_description.sql with a 3-digit numeric prefix`,
    );
    continue;
  }
  if (hasSqlComment(readFileSync(join(MIGRATIONS_DIR, entry.file), "utf8"))) {
    failures.push(`${entry.file}: SQL comments are not allowed in migrations`);
  }
}

const numbered = parsed.filter((entry): entry is MigrationFile & { number: number } => entry.number !== null);
const seen = new Map<number, string>();
for (const entry of numbered) {
  const previous = seen.get(entry.number);
  if (previous !== undefined) {
    failures.push(`duplicate migration number ${pad3(entry.number)} in ${previous} and ${entry.file}`);
    continue;
  }
  seen.set(entry.number, entry.file);
}

const sorted = [...numbered].sort((a, b) => a.number - b.number);
let nextNumber = sorted.length + 1;
for (let index = 0; index < sorted.length; index += 1) {
  const expected = index + 1;
  if (sorted[index].number === expected) continue;
  nextNumber = expected;
  failures.push(
    `${sorted[index].file}: migration numbering must be strictly monotonic 001..NNN with no gaps — expected ${pad3(expected)} at position ${index + 1}, found ${pad3(sorted[index].number)}`,
  );
  break;
}

if (failures.length > 0) {
  process.stderr.write(`migration checks failed (${failures.length}):\n`);
  for (const failure of failures) process.stderr.write(`  - ${failure}\n`);
  process.stderr.write(`fix under apps/server/migrations/ — next migration number is ${pad3(nextNumber)}\n`);
  process.exit(1);
}
process.stdout.write(
  `migrations ok: ${files.length} files, numbering 001..${pad3(files.length)}, next is ${pad3(files.length + 1)}\n`,
);
