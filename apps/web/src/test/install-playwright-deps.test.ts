import { execFileSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

function repoRoot(): string {
  let dir = process.cwd();
  for (;;) {
    if (existsSync(join(dir, "scripts", "install-playwright-deps.sh"))) return dir;
    const parent = dirname(dir);
    if (parent === dir) throw new Error("scripts/install-playwright-deps.sh not found above cwd");
    dir = parent;
  }
}

const scriptPath = join(repoRoot(), "scripts", "install-playwright-deps.sh");
const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function tempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function writeExecutable(path: string, content: string): void {
  writeFileSync(path, content);
  chmodSync(path, 0o755);
}

interface Scenario {
  browser?: string;
  browserCacheHit?: boolean;
  depsCacheHit?: boolean;
  cachedDebs?: readonly string[];
  archivedDebs?: readonly string[];
  sudoFails?: boolean;
}

function runInstall(scenario: Scenario = {}) {
  const root = tempDir("playwright-deps-");
  const bin = join(root, "bin");
  const cacheDir = join(root, "cache");
  const archiveDir = join(root, "archives");
  const log = join(root, "calls.log");
  mkdirSync(bin);
  mkdirSync(cacheDir);
  mkdirSync(archiveDir);
  for (const name of scenario.cachedDebs ?? []) writeFileSync(join(cacheDir, name), name);
  for (const name of scenario.archivedDebs ?? []) writeFileSync(join(archiveDir, name), name);
  writeExecutable(join(bin, "pnpm"), `#!/usr/bin/env bash\necho "pnpm $*" >> "${log}"\nexit 0\n`);
  writeExecutable(
    join(bin, "sudo"),
    `#!/usr/bin/env bash\necho "sudo $*" >> "${log}"\nif [ "${scenario.sudoFails ? "1" : "0"}" = "1" ] && [ "$1" = "dpkg" ]; then exit 1; fi\nexit 0\n`,
  );
  execFileSync("bash", [scriptPath], {
    env: {
      ...process.env,
      PATH: `${bin}:${process.env.PATH}`,
      PW_BROWSER: scenario.browser ?? "chromium",
      PW_DEPS_CACHE_DIR: cacheDir,
      PW_APT_ARCHIVES_DIR: archiveDir,
      PW_BROWSER_CACHE_HIT: String(scenario.browserCacheHit ?? false),
      PW_DEPS_CACHE_HIT: String(scenario.depsCacheHit ?? false),
    },
  });
  const prepareCalls = [
    "sudo rm -f /etc/apt/apt.conf.d/docker-clean",
    `sudo find ${archiveDir} -maxdepth 1 -name *.deb -delete`,
  ];
  const calls = existsSync(log) ? readFileSync(log, "utf8").trim().split("\n").filter(Boolean) : [];
  return { calls, cacheFiles: readdirSync(cacheDir).sort(), prepareCalls };
}

describe("scripts/install-playwright-deps.sh", () => {
  it("installs cached system packages with dpkg without calling apt or pnpm", () => {
    const result = runInstall({
      browserCacheHit: true,
      depsCacheHit: true,
      cachedDebs: ["libfoo.deb", "libbar.deb"],
    });
    expect(result.calls).toEqual([
      expect.stringMatching(/^sudo dpkg --auto-deconfigure --unpack .*libbar\.deb.*libfoo\.deb$/),
      "sudo dpkg --configure -a",
    ]);
    expect(result.cacheFiles).toEqual(["libbar.deb", "libfoo.deb"]);
  });

  it("ignores an empty dependency cache and reinstalls with install-deps", () => {
    const result = runInstall({
      browserCacheHit: true,
      depsCacheHit: true,
      archivedDebs: ["fresh.deb"],
    });
    expect(result.calls).toEqual([...result.prepareCalls, "pnpm exec playwright install-deps chromium"]);
    expect(result.cacheFiles).toEqual(["fresh.deb"]);
  });

  it("installs browser binaries and system packages when the browser cache misses", () => {
    const result = runInstall({ browser: "firefox", archivedDebs: ["fresh.deb"] });
    expect(result.calls).toEqual([...result.prepareCalls, "pnpm exec playwright install --with-deps firefox"]);
    expect(result.cacheFiles).toEqual(["fresh.deb"]);
  });

  it("installs the browser binary when system packages hit the cache but the browser cache misses", () => {
    const result = runInstall({
      browser: "chromium",
      browserCacheHit: false,
      depsCacheHit: true,
      cachedDebs: ["libfoo.deb", "libbar.deb"],
    });
    expect(result.calls).toEqual([
      expect.stringMatching(/^sudo dpkg --auto-deconfigure --unpack .*libbar\.deb.*libfoo\.deb$/),
      "sudo dpkg --configure -a",
      "pnpm exec playwright install chromium",
    ]);
    expect(result.cacheFiles).toEqual(["libbar.deb", "libfoo.deb"]);
  });

  it.each([
    {
      browserCacheHit: true,
      depsCacheHit: true,
      expected: [
        expect.stringMatching(/^sudo dpkg --auto-deconfigure --unpack .*cached\.deb$/),
        "sudo dpkg --configure -a",
      ],
    },
    {
      browserCacheHit: true,
      depsCacheHit: false,
      expected: (prepareCalls: string[]) => [...prepareCalls, "pnpm exec playwright install-deps chromium"],
    },
    {
      browserCacheHit: false,
      depsCacheHit: true,
      expected: [
        expect.stringMatching(/^sudo dpkg --auto-deconfigure --unpack .*cached\.deb$/),
        "sudo dpkg --configure -a",
        "pnpm exec playwright install chromium",
      ],
    },
    {
      browserCacheHit: false,
      depsCacheHit: false,
      expected: (prepareCalls: string[]) => [...prepareCalls, "pnpm exec playwright install --with-deps chromium"],
    },
  ])(
    "browser cache hit=$browserCacheHit and deps cache hit=$depsCacheHit installs the right pieces",
    ({ browserCacheHit, depsCacheHit, expected }) => {
      const result = runInstall({
        browserCacheHit,
        depsCacheHit,
        cachedDebs: ["cached.deb"],
        archivedDebs: ["fresh.deb"],
      });
      const resolved = typeof expected === "function" ? expected(result.prepareCalls) : expected;
      expect(result.calls).toEqual(resolved);
      expect(result.cacheFiles).toEqual(depsCacheHit ? ["cached.deb"] : ["fresh.deb"]);
    },
  );

  it("refreshes cached system packages when the dependency cache misses", () => {
    const result = runInstall({
      browser: "webkit",
      browserCacheHit: true,
      cachedDebs: ["stale.deb"],
      archivedDebs: ["fresh.deb"],
    });
    expect(result.calls).toEqual([...result.prepareCalls, "pnpm exec playwright install-deps webkit"]);
    expect(result.cacheFiles).toEqual(["fresh.deb"]);
  });

  it("falls back to install-deps when cached packages fail to unpack", () => {
    const result = runInstall({
      browserCacheHit: true,
      depsCacheHit: true,
      cachedDebs: ["broken.deb"],
      archivedDebs: ["fresh.deb"],
      sudoFails: true,
    });
    expect(result.calls[0]).toMatch(/^sudo dpkg --auto-deconfigure --unpack .*broken\.deb$/);
    expect(result.calls.slice(1, 5)).toEqual([
      "sudo apt-get update",
      "sudo apt-get install -y --fix-broken",
      ...result.prepareCalls,
    ]);
    expect(result.calls[5]).toBe("pnpm exec playwright install-deps chromium");
    expect(result.cacheFiles).toEqual(["fresh.deb"]);
  });

  it("installs the browser binary when cached packages fail and the browser cache misses", () => {
    const result = runInstall({
      browserCacheHit: false,
      depsCacheHit: true,
      cachedDebs: ["broken.deb"],
      archivedDebs: ["fresh.deb"],
      sudoFails: true,
    });
    expect(result.calls[0]).toMatch(/^sudo dpkg --auto-deconfigure --unpack .*broken\.deb$/);
    expect(result.calls.slice(1, 5)).toEqual([
      "sudo apt-get update",
      "sudo apt-get install -y --fix-broken",
      ...result.prepareCalls,
    ]);
    expect(result.calls[5]).toBe("pnpm exec playwright install --with-deps chromium");
    expect(result.cacheFiles).toEqual(["fresh.deb"]);
  });

  it("removes stale cached packages when apt archives are empty", () => {
    const result = runInstall({
      browserCacheHit: true,
      cachedDebs: ["stale.deb"],
    });
    expect(result.calls).toEqual([...result.prepareCalls, "pnpm exec playwright install-deps chromium"]);
    expect(result.cacheFiles).toEqual([]);
  });
});
