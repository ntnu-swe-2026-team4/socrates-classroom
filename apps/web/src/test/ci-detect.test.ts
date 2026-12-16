import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

function repoRoot(): string {
  let dir = process.cwd();
  for (;;) {
    if (existsSync(join(dir, "scripts", "ci-detect.sh"))) return dir;
    const parent = dirname(dir);
    if (parent === dir) throw new Error("scripts/ci-detect.sh not found above cwd");
    dir = parent;
  }
}

const scriptPath = join(repoRoot(), "scripts", "ci-detect.sh");

interface Repo {
  dir: string;
  base: string;
  head: string;
}

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function git(dir: string, args: readonly string[]): string {
  return execFileSync("git", ["-c", "user.email=ci-detect@test", "-c", "user.name=ci-detect", ...args], {
    cwd: dir,
  })
    .toString()
    .trim();
}

function makeRepo(changed: readonly string[]): Repo {
  const dir = mkdtempSync(join(tmpdir(), "ci-detect-repo-"));
  tempDirs.push(dir);
  execFileSync("git", ["init", "-b", "main"], { cwd: dir });
  mkdirSync(join(dir, "seed"), { recursive: true });
  writeFileSync(join(dir, "seed", "keep.txt"), "seed\n");
  git(dir, ["add", "."]);
  git(dir, ["commit", "-m", "base"]);
  const base = git(dir, ["rev-parse", "HEAD"]);
  git(dir, ["update-ref", "refs/remotes/origin/main", base]);
  for (const rel of changed) {
    const abs = join(dir, rel);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, `${rel}\n`);
  }
  git(dir, ["add", "."]);
  git(dir, ["commit", "-m", "changes"]);
  return { dir, base, head: git(dir, ["rev-parse", "HEAD"]) };
}

type Outputs = Record<"server" | "web" | "e2e", string>;

function requiredOutput(outputs: Record<string, string>, key: keyof Outputs): string {
  const value = outputs[key];
  if (value === undefined) throw new Error(`ci-detect.sh produced no ${key} output`);
  return value;
}

function runDetect(
  repo: { dir: string; base: string; head: string },
  options: { eventName?: string; force?: string; baseRef?: string } = {},
): Outputs {
  const outDir = mkdtempSync(join(tmpdir(), "ci-detect-out-"));
  tempDirs.push(outDir);
  const outputPath = join(outDir, "github-output");
  execFileSync("bash", [scriptPath], {
    cwd: repo.dir,
    env: {
      ...process.env,
      GITHUB_OUTPUT: outputPath,
      EVENT_NAME: options.eventName ?? "pull_request",
      FORCE_INPUT: options.force ?? "false",
      BASE_REF: options.baseRef ?? "main",
      PR_SHA: repo.head,
    },
  });
  const outputs: Record<string, string> = {};
  for (const line of readFileSync(outputPath, "utf8").trim().split("\n")) {
    const [key, value] = line.split("=", 2);
    if (key !== undefined && value !== undefined) outputs[key] = value;
  }
  return {
    server: requiredOutput(outputs, "server"),
    web: requiredOutput(outputs, "web"),
    e2e: requiredOutput(outputs, "e2e"),
  };
}

const allOn = { server: "true", web: "true", e2e: "true" };
const allOff = { server: "false", web: "false", e2e: "false" };
const webE2eOnly = { server: "false", web: "true", e2e: "true" };

describe("scripts/ci-detect.sh", () => {
  it("skips every runtime job for docs-only changes", () => {
    expect(runDetect(makeRepo(["docs/changelog.d/ci-speed-e2e-stability.enhancement.md"]))).toEqual(allOff);
  });

  it("skips every runtime job for nested docs and README changes", () => {
    expect(runDetect(makeRepo(["docs/changelog.d/rename-me.bugfix.md", "README.md"]))).toEqual(allOff);
  });

  it("skips every runtime job for agent skills changes", () => {
    expect(
      runDetect(makeRepo([".agents/skills/new-skill/SKILL.md", ".agents/skills/new-skill/model/spec.tla"])),
    ).toEqual(allOff);
  });

  it("skips every runtime job for AGENTS.md changes at any depth", () => {
    expect(runDetect(makeRepo(["AGENTS.md", "apps/web/AGENTS.md", "packages/lib/AGENTS.md"]))).toEqual(allOff);
  });

  it("skips every runtime job for governance files", () => {
    expect(
      runDetect(
        makeRepo([
          "CONTRIBUTING.md",
          ".github/CODEOWNERS",
          ".github/PULL_REQUEST_TEMPLATE.md",
          ".github/ISSUE_TEMPLATE/bug_report.yml",
        ]),
      ),
    ).toEqual(allOff);
  });

  it("runs every runtime job for workflow changes", () => {
    expect(runDetect(makeRepo([".github/workflows/ci.yml"]))).toEqual(allOn);
  });

  it("keeps web and e2e but skips server integration for apps/web-only changes", () => {
    expect(runDetect(makeRepo(["apps/web/src/app.tsx", "apps/web/vite.config.ts"]))).toEqual(webE2eOnly);
  });

  it("runs every runtime job for apps/server-only changes", () => {
    expect(runDetect(makeRepo(["apps/server/src/app.ts"]))).toEqual(allOn);
  });

  it("runs every runtime job for packages changes", () => {
    expect(runDetect(makeRepo(["packages/lib/src/d1.ts"]))).toEqual(allOn);
  });

  it("keeps web and e2e but skips server integration for mixed docs and apps/web changes", () => {
    expect(
      runDetect(makeRepo(["docs/changelog.d/ci-speed-e2e-stability.enhancement.md", "apps/web/src/app.tsx"])),
    ).toEqual(webE2eOnly);
  });

  it("runs every runtime job for mixed docs and apps/server changes", () => {
    expect(
      runDetect(makeRepo(["docs/changelog.d/ci-speed-e2e-stability.enhancement.md", "apps/server/src/app.ts"])),
    ).toEqual(allOn);
  });

  it("runs every runtime job for mixed skills and workflow changes", () => {
    expect(runDetect(makeRepo([".agents/skills/new-skill/SKILL.md", ".github/workflows/ci.yml"]))).toEqual(allOn);
  });

  it("forces every runtime job outside pull_request events", () => {
    expect(
      runDetect(makeRepo(["docs/changelog.d/ci-speed-e2e-stability.enhancement.md"]), { eventName: "push" }),
    ).toEqual(allOn);
    expect(
      runDetect(makeRepo(["docs/changelog.d/ci-speed-e2e-stability.enhancement.md"]), { eventName: "workflow_call" }),
    ).toEqual(allOn);
  });

  it("forces every runtime job when force input is set", () => {
    expect(runDetect(makeRepo(["docs/changelog.d/ci-speed-e2e-stability.enhancement.md"]), { force: "true" })).toEqual(
      allOn,
    );
  });

  it("fails safe to every runtime job when the diff fails", () => {
    const repo = makeRepo(["docs/changelog.d/ci-speed-e2e-stability.enhancement.md"]);
    expect(runDetect(repo, { baseRef: "no-such-ref" })).toEqual(allOn);
  });

  it("fails safe to every runtime job when the diff is empty", () => {
    const repo = makeRepo(["docs/changelog.d/ci-speed-e2e-stability.enhancement.md"]);
    expect(runDetect({ ...repo, head: repo.base })).toEqual(allOn);
  });

  it("fails safe on a hostile base ref without executing it", () => {
    const repo = makeRepo(["docs/changelog.d/ci-speed-e2e-stability.enhancement.md"]);
    const marker = join(repo.dir, "pwned.txt");
    expect(runDetect(repo, { baseRef: "main; touch pwned.txt" })).toEqual(allOn);
    expect(() => readFileSync(marker)).toThrow();
  });
});
