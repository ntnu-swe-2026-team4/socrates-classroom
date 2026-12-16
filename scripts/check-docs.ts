import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const DOCS_DIR = join(REPO_ROOT, "docs");
const SKILLS_DIR = join(REPO_ROOT, ".agents/skills");
const IGNORED_DIRS = new Set([
  ".agents/.standing",
  ".claude",
  ".cloudflare",
  ".git",
  ".playwright-cli",
  ".turbo",
  "dist",
  "node_modules",
]);
const BINARY_EXTENSIONS = new Set([
  ".gif",
  ".glb",
  ".ico",
  ".jpg",
  ".jpeg",
  ".onnx",
  ".pdf",
  ".png",
  ".ttf",
  ".wasm",
  ".webp",
  ".woff",
  ".woff2",
  ".zip",
]);
const AGENTS_LINE_LIMIT = 120;
const WORKFLOW_STEP_NAME_MAX = 50;
const WORKFLOW_STEP_NAME_RE = /^\s*-\s+name:\s*(.*)$/;

const RETIRED_DOCS_PATH_RE = /(?<![\w./\\-])docs\/(?!changelog)[A-Za-z0-9_.\\-]+/;

const HAN_RE = /\p{Script=Han}/u;
const EXTERNAL_TARGET_RE = /^(?:https?:|mailto:|tel:)/i;
const FENCE_RE = /^\s*(`{3,}|~{3,})/;
const HEADING_RE = /^#{1,6}\s+(.+?)\s*#*\s*$/;
const MARKDOWN_LINK_RE = /(?<!!)\[[^\]]*\]\(([^)]+)\)/g;

export function slugifyGithubHeading(raw: string): string {
  const withoutInlineLinks = raw.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
  const withoutFormatting = withoutInlineLinks.replace(/[`*~<>]/g, "").replace(/(?<!\w)_|_(?!\w)/g, "");
  return withoutFormatting
    .trim()
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Number}\s_-]/gu, "")
    .replace(/ /g, "-");
}

function stripFencedCodeBlocks(markdown: string): Array<{ lineNumber: number; text: string }> {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const visible: Array<{ lineNumber: number; text: string }> = [];
  let activeFence: string | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    const match = FENCE_RE.exec(line);
    if (match) {
      const marker = match[1] ?? "";
      if (activeFence === null) {
        activeFence = marker[0] ?? "`";
      } else if (marker[0] === activeFence) {
        activeFence = null;
      }
      continue;
    }
    if (activeFence === null) {
      visible.push({ lineNumber: i + 1, text: line });
    }
  }
  return visible;
}

function collectHeadingSlugs(filePath: string, cache: Map<string, Set<string>>): Set<string> {
  const cached = cache.get(filePath);
  if (cached) return cached;

  const content = readFileSync(filePath, "utf8");
  const slugs = new Set<string>();
  const counts = new Map<string, number>();

  for (const { text } of stripFencedCodeBlocks(content)) {
    const match = HEADING_RE.exec(text);
    if (!match) continue;
    const base = slugifyGithubHeading(match[1] ?? "");
    if (!base) continue;
    const seen = counts.get(base) ?? 0;
    counts.set(base, seen + 1);
    slugs.add(seen === 0 ? base : `${base}-${seen}`);
  }

  cache.set(filePath, slugs);
  return slugs;
}

function findAgentsFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      findAgentsFiles(join(dir, entry.name), acc);
    } else if (entry.isFile() && entry.name === "AGENTS.md") {
      acc.push(join(dir, entry.name));
    }
  }
  return acc.sort((a, b) => a.localeCompare(b));
}

function listTrackedTextFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      listTrackedTextFiles(fullPath, acc);
    } else if (entry.isFile()) {
      if (BINARY_EXTENSIONS.has(entry.name.slice(entry.name.lastIndexOf(".")))) continue;
      if (entry.name === "pnpm-lock.yaml") continue;
      acc.push(fullPath);
    }
  }
  return acc.sort((a, b) => a.localeCompare(b));
}

function listSkillFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      listSkillFiles(fullPath, acc);
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      acc.push(fullPath);
    }
  }
  return acc.sort((a, b) => a.localeCompare(b));
}

function parseFrontmatter(content: string): Map<string, string> | null {
  if (!content.startsWith("---")) return null;
  const end = content.indexOf("\n---", 3);
  if (end < 0) return null;
  const fields = new Map<string, string>();
  let currentKey: string | null = null;
  let folded: string[] = [];
  const flush = (): void => {
    if (currentKey !== null) fields.set(currentKey, folded.join(" ").trim());
    folded = [];
  };
  for (const rawLine of content.slice(4, end).split("\n")) {
    const match = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(rawLine.trim());
    if (match?.[1] && match[2] !== undefined) {
      flush();
      currentKey = match[1];
      const value = match[2].trim();
      if (value === "" || /^>[-+]?\s*$/.test(value) || /^\|[-+]?\s*$/.test(value)) {
        folded = [];
      } else {
        folded = [value];
        flush();
        currentKey = null;
      }
    } else if (currentKey !== null && rawLine.trim() !== "" && rawLine.startsWith("  ")) {
      folded.push(rawLine.trim());
    }
  }
  flush();
  return fields;
}

function checkWorkflowStepNames(errors: string[]): number {
  const workflowsDir = join(REPO_ROOT, ".github/workflows");
  let count = 0;
  for (const entry of readdirSync(workflowsDir).sort()) {
    if (!entry.endsWith(".yml") && !entry.endsWith(".yaml")) continue;
    const filePath = join(workflowsDir, entry);
    const lines = readFileSync(filePath, "utf8").replace(/\r\n/g, "\n").split("\n");
    for (let i = 0; i < lines.length; i++) {
      const match = WORKFLOW_STEP_NAME_RE.exec(lines[i] ?? "");
      const name = (match?.[1] ?? "").trim();
      if (!match) continue;
      if (name.length === 0 || name.startsWith("|") || name.startsWith(">")) {
        errors.push(
          `${rel(filePath)}:${i + 1}: workflow step name must be a single-line imperative title — empty names and multiline block scalars (| or >) are rejected so verbose prose cannot bypass the length checks; document rationale in skills or PR descriptions`,
        );
        continue;
      }
      count += 1;
      const commentLike =
        name.length > WORKFLOW_STEP_NAME_MAX || name.includes("(") || name.includes(")") || name.includes(";");
      if (!commentLike) continue;
      errors.push(
        `${rel(filePath)}:${i + 1}: workflow step name "${name}" is comment-like — keep step names as short imperative titles of at most ${WORKFLOW_STEP_NAME_MAX} characters without parentheses or semicolons; document rationale in skills or PR descriptions`,
      );
    }
  }
  return count;
}

function rel(filePath: string): string {
  return relative(REPO_ROOT, filePath).replace(/\\/g, "/");
}

function listGithubMarkdownFiles(): string[] {
  const files: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) walk(fullPath);
      else if (entry.isFile() && entry.name.endsWith(".md")) files.push(fullPath);
    }
  };
  walk(join(REPO_ROOT, ".github"));
  return files;
}

function main(): void {
  const errors: string[] = [];
  const headingCache = new Map<string, Set<string>>();

  const agentsFiles = findAgentsFiles(REPO_ROOT);

  const docsEntries: string[] = [];
  const walkDocs = (dir: string): void => {
    if (dir === join(DOCS_DIR, "changelog.d")) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== "changelog.d") docsEntries.push(`${rel(fullPath)}/`);
        walkDocs(fullPath);
      } else if (entry.isFile() && entry.name !== "changelog.md") {
        docsEntries.push(rel(fullPath));
      }
    }
  };
  if (existsSync(DOCS_DIR)) walkDocs(DOCS_DIR);
  for (const entry of docsEntries) {
    errors.push(
      `${entry}: docs/ holds only changelog.md and changelog.d/ — agent context lives in nested AGENTS.md and .agents/skills/, generated specs in packages/contract/specs/`,
    );
  }

  const textFiles = listTrackedTextFiles(REPO_ROOT).filter((filePath) => !filePath.startsWith(`${DOCS_DIR}${sep}`));
  const workflowStepCount = checkWorkflowStepNames(errors);
  for (const filePath of textFiles) {
    if (statSync(filePath).isFile() === false) continue;
    const content = readFileSync(filePath, "utf8");
    const lines = content.replace(/\r\n/g, "\n").split("\n");
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i] ?? "";
      const match = RETIRED_DOCS_PATH_RE.exec(line);
      if (match) {
        errors.push(
          `${rel(filePath)}:${i + 1}: retired path "${match[0]}" — docs/ is retired; point at the owning code, nested AGENTS.md, or .agents/skills/`,
        );
      }
    }
  }

  const skillMarkdownFiles = listSkillFiles(SKILLS_DIR);
  const githubMarkdownFiles = listGithubMarkdownFiles();
  const markdownFilesToCheck = Array.from(
    new Set([
      join(REPO_ROOT, "README.md"),
      join(REPO_ROOT, "CONTRIBUTING.md"),
      ...agentsFiles,
      ...skillMarkdownFiles,
      ...githubMarkdownFiles,
    ]),
  )
    .filter((filePath) => existsSync(filePath))
    .sort((a, b) => a.localeCompare(b));

  for (const filePath of markdownFilesToCheck) {
    const githubDir = join(REPO_ROOT, ".github") + sep;
    const baseDir = filePath.startsWith(githubDir) ? REPO_ROOT : dirname(filePath);
    const content = readFileSync(filePath, "utf8");
    const visibleLines = stripFencedCodeBlocks(content);

    const slugCounts = new Map<string, number>();
    for (const { text } of visibleLines) {
      const match = HEADING_RE.exec(text);
      if (!match) continue;
      const base = slugifyGithubHeading(match[1] ?? "");
      if (!base) continue;
      const seen = (slugCounts.get(base) ?? 0) + 1;
      slugCounts.set(base, seen);
      if (seen === 2) {
        errors.push(`${rel(filePath)}: duplicate heading "#${base}" — stale merges duplicate sections; keep one`);
      }
    }

    for (const { lineNumber, text } of visibleLines) {
      for (const match of text.matchAll(MARKDOWN_LINK_RE)) {
        const rawTarget = (match[1] ?? "").trim().replace(/^<|>$/g, "");
        if (!rawTarget || EXTERNAL_TARGET_RE.test(rawTarget)) continue;

        const targetWithoutTitle = rawTarget.split(/\s+/)[0] ?? "";
        const hashIdx = targetWithoutTitle.indexOf("#");
        const pathPart = hashIdx >= 0 ? targetWithoutTitle.slice(0, hashIdx) : targetWithoutTitle;
        const anchorPart = hashIdx >= 0 ? targetWithoutTitle.slice(hashIdx + 1) : "";

        const targetPath = pathPart ? resolve(baseDir, pathPart) : filePath;
        if (!existsSync(targetPath)) {
          errors.push(`${rel(filePath)}:${lineNumber}: broken relative link "${rawTarget}"`);
          continue;
        }

        if (anchorPart && statSync(targetPath).isFile() && targetPath.endsWith(".md")) {
          const decodedAnchor = decodeURIComponent(anchorPart).toLowerCase();
          const slugs = collectHeadingSlugs(targetPath, headingCache);
          if (!slugs.has(decodedAnchor)) {
            errors.push(`${rel(filePath)}:${lineNumber}: broken heading anchor "#${anchorPart}" in ${rel(targetPath)}`);
          }
        }
      }
    }
  }

  for (const skillDir of readdirSync(SKILLS_DIR, { withFileTypes: true }).filter((e) => e.isDirectory())) {
    const skillPath = join(SKILLS_DIR, skillDir.name, "SKILL.md");
    if (!existsSync(skillPath)) {
      errors.push(`.agents/skills/${skillDir.name}: missing SKILL.md`);
      continue;
    }
    const frontmatter = parseFrontmatter(readFileSync(skillPath, "utf8"));
    if (frontmatter === null) {
      errors.push(`.agents/skills/${skillDir.name}/SKILL.md: missing YAML frontmatter`);
      continue;
    }
    const name = frontmatter.get("name");
    const description = frontmatter.get("description");
    if (!name) {
      errors.push(`.agents/skills/${skillDir.name}/SKILL.md: frontmatter missing "name"`);
    } else if (name !== skillDir.name) {
      errors.push(
        `.agents/skills/${skillDir.name}/SKILL.md: frontmatter name "${name}" does not match the directory name`,
      );
    }
    const descriptionBody = (description ?? "").replace(/^>-\s*/, "");
    if (!descriptionBody || descriptionBody.length < 10) {
      errors.push(
        `.agents/skills/${skillDir.name}/SKILL.md: frontmatter needs a trigger "description" (what it covers + when to use it)`,
      );
    }
  }

  for (const agentsPath of agentsFiles) {
    const lines = readFileSync(agentsPath, "utf8").replace(/\r\n/g, "\n").split("\n");
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i] ?? "";
      if (HAN_RE.test(line)) {
        errors.push(`${rel(agentsPath)}:${i + 1}: AGENTS.md must be English-only`);
      }
    }
    if (lines.length > AGENTS_LINE_LIMIT) {
      errors.push(
        `${rel(agentsPath)}: ${lines.length} lines exceeds the ${AGENTS_LINE_LIMIT}-line budget — move detail into a skill reference or the code it describes`,
      );
    }
  }

  const skillNames = readdirSync(SKILLS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  const mentionFiles = Array.from(
    new Set([
      ...agentsFiles,
      join(REPO_ROOT, "README.md"),
      join(REPO_ROOT, "CONTRIBUTING.md"),
      join(REPO_ROOT, ".github", "PULL_REQUEST_TEMPLATE.md"),
      ...skillMarkdownFiles,
    ]),
  ).filter((filePath) => existsSync(filePath));
  const mentions = mentionFiles.map((filePath) => ({ filePath, text: readFileSync(filePath, "utf8") }));
  for (const name of skillNames) {
    const ownDir = join(SKILLS_DIR, name) + sep;
    const linked = mentions.some(
      ({ filePath, text }) =>
        !filePath.startsWith(ownDir) && (text.includes(`.agents/skills/${name}`) || text.includes(`\`${name}\``)),
    );
    if (!linked) {
      errors.push(
        `${rel(join(SKILLS_DIR, name))}: orphan skill — no inbound mention anywhere; link it from the owning layer's AGENTS.md or .github/PULL_REQUEST_TEMPLATE.md, or delete the unused skill`,
      );
    }
  }

  if (errors.length > 0) {
    process.stderr.write(`docs:check failed with ${errors.length} issue(s):\n`);
    for (const error of errors) {
      process.stderr.write(`  - ${error}\n`);
    }
    process.exit(1);
  }

  process.stdout.write(
    `docs:check ok (docs/ clean, ${textFiles.length} files scanned for retired paths, ${workflowStepCount} workflow step names checked, ${markdownFilesToCheck.length} markdown files link/heading-checked, all ${skillNames.length} skills linked, ${skillMarkdownFiles.length} skill files, ${agentsFiles.length} AGENTS.md files)`,
  );
}

main();
