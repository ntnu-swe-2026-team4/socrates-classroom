import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const D1_MODULE = "packages/lib/src/d1.ts";
const SKIP_DIRS = new Set(["node_modules", "dist", ".cloudflare", ".git", "public", "coverage", ".turbo"]);
const TEST_RE = /(^|\/)(test|tests)(\/|$)|\.test\.ts$/;
const SCAN_GLOBS = ["packages", "apps/server/src", "apps/server/migrations"];

const NULL_TRAP_REFERENCE =
  "SQLite NULL semantics: `x <> NULL` is NULL, filtering every row (guest redemption 422, issue #772) — compare with `x IS NOT $param`, or guard the bind with `$param IS NULL OR ...` / `$param IS NOT NULL`";

interface Finding {
  readonly file: string;
  readonly line: number;
  readonly message: string;
}

function pad(n: number): string {
  return String(n).padStart(3, "0");
}

function walk(dir: string): string[] {
  const paths: string[] = [];
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) paths.push(...walk(path));
    else if (/\.(ts|sql)$/.test(name)) paths.push(path);
  }
  return paths;
}

interface SqlLiteral {
  readonly text: string;
  readonly offset: number;
}

function extractSqlLiterals(source: string): SqlLiteral[] {
  const literals: SqlLiteral[] = [];
  let index = 0;
  while (index < source.length) {
    const char = source[index];
    if (char === "/" && source[index + 1] === "/") {
      const newline = source.indexOf("\n", index);
      index = newline === -1 ? source.length : newline + 1;
      continue;
    }
    if (char === "/" && source[index + 1] === "*") {
      const end = source.indexOf("*/", index + 2);
      index = end === -1 ? source.length : end + 2;
      continue;
    }
    if (char === "'" || char === '"' || char === "`") {
      const start = index;
      let cursor = index + 1;
      while (cursor < source.length) {
        if (source[cursor] === "\\") {
          cursor += 2;
          continue;
        }
        if (source[cursor] === char) {
          if (char !== "`" && source[cursor + 1] === char) {
            cursor += 2;
            continue;
          }
          break;
        }
        cursor += 1;
      }
      const text = source.slice(start, cursor + 1);
      if (/\b(SELECT|INSERT|UPDATE|DELETE|WITH)\b/i.test(text)) {
        literals.push({ text, offset: start });
      }
      index = cursor + 1;
      continue;
    }
    index += 1;
  }
  return literals;
}

function lineOf(source: string, offset: number): number {
  return source.slice(0, offset).split("\n").length;
}

function checkNullUnsafeComparisons(rel: string, source: string, findings: Finding[]): void {
  for (const literal of extractSqlLiterals(source)) {
    const text = literal.text;
    const pattern = /(<>|!=)\s*(\$\w+|\(SELECT\b)/gi;
    let match = pattern.exec(text);
    while (match !== null) {
      const param = match[2];
      const guarded =
        new RegExp(`\\${param}\\s+IS\\s+NULL`, "i").test(text) ||
        new RegExp(`\\${param}\\s+IS\\s+NOT\\s+NULL`, "i").test(text);
      if (!guarded) {
        findings.push({
          file: rel,
          line: lineOf(source, literal.offset + match.index),
          message: `null-unsafe comparison \`${match[1]} ${param}\` — ${NULL_TRAP_REFERENCE}`,
        });
      }
      match = pattern.exec(text);
    }
  }
}

function checkRawPrepare(rel: string, source: string, findings: Finding[]): void {
  const pattern = /[^?]\.prepare\s*\(/g;
  let match = pattern.exec(source);
  while (match !== null) {
    findings.push({
      file: rel,
      line: lineOf(source, match.index),
      message: `raw D1 \`.prepare()\` — route all queries through the @socrates/lib/d1 accessors (one / all / run / batch) defined in ${D1_MODULE}`,
    });
    match = pattern.exec(source);
  }
}

const findings: Finding[] = [];
for (const root of SCAN_GLOBS) {
  for (const path of walk(join(REPO_ROOT, root))) {
    const rel = path.slice(REPO_ROOT.length + 1).replaceAll("\\", "/");
    const isTest = TEST_RE.test(rel);
    const source = readFileSync(path, "utf8");
    checkNullUnsafeComparisons(rel, source, findings);
    if (!isTest && rel !== D1_MODULE) checkRawPrepare(rel, source, findings);
  }
}

if (findings.length > 0) {
  process.stderr.write(`d1 guard checks failed (${findings.length}):\n`);
  for (const finding of findings) process.stderr.write(`  ${finding.file}:${pad(finding.line)} ${finding.message}\n`);
  process.exit(1);
}
process.stdout.write("d1 guards ok: no null-unsafe SQL comparisons, no raw .prepare() outside @socrates/lib/d1\n");
