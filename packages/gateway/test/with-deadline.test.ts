import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { byCodeUnit } from "@socrates/contract";
import { describe, expect, it, vi } from "vitest";
import type { LlmLedgerCooldown } from "../src/endpoint/contract";
import { readShardHealth, type ShardHealthSource, withDeadline } from "../src/gateway/deadline";

const GATEWAY_SOURCE_ROOT = path.resolve(import.meta.dirname, "../src");
const WORKSPACE_ROOT = path.resolve(GATEWAY_SOURCE_ROOT, "../../..");
const HEALTH_FILE = path.join(GATEWAY_SOURCE_ROOT, "gateway", "health.ts");
const DEADLINE_FILE = path.join(GATEWAY_SOURCE_ROOT, "gateway", "deadline.ts");
const HEALTH_SOURCE = readFileSync(HEALTH_FILE, "utf8");
const DEADLINE_SOURCE = readFileSync(DEADLINE_FILE, "utf8");
const SHARD_HEALTH_SCAN_ROOTS = [
  path.join(WORKSPACE_ROOT, "packages"),
  path.join(WORKSPACE_ROOT, "apps", "server", "src"),
];

const flatten = (source: string): string => source.replace(/\s+/g, " ").trim();

const GATEWAY_SOURCE_EXTENSIONS = /\.(?:ts|tsx|mts|cts|js|jsx|mjs|cjs)$/;
const IGNORED_SOURCE_DIRS = new Set(["node_modules", "test", "tests", "dist", "coverage", ".turbo", ".cloudflare"]);

function gatewaySourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const name of readdirSync(dir)) {
    const entry = path.join(dir, name);
    if (statSync(entry).isDirectory()) {
      if (!IGNORED_SOURCE_DIRS.has(name)) files.push(...gatewaySourceFiles(entry));
    } else if (GATEWAY_SOURCE_EXTENSIONS.test(name)) {
      files.push(entry);
    }
  }
  return files;
}

function workspaceSourceFiles(): string[] {
  return SHARD_HEALTH_SCAN_ROOTS.flatMap(gatewaySourceFiles);
}

const SHARD_HEALTH_REFERENCE_PATTERNS: readonly (readonly [string, RegExp])[] = [
  ['property access ".health"', /\.\s*health\b/g],
  ['bracket access ["health"]', /\[\s*["'`]health["'`]\s*\]/g],
  ["health-named string literal", /["'`]health["'`]/g],
  ["destructured or bound health property", /\{[^{}]*\bhealth\b\s*[,}:=]/g],
];

function shardHealthReferenceViolations(source: string): string[] {
  const flat = flatten(source);
  const violations: string[] = [];
  for (const [name, pattern] of SHARD_HEALTH_REFERENCE_PATTERNS) {
    const hits = [...flat.matchAll(pattern)].map((match) => match[0]);
    if (hits.length > 0) violations.push(`${name}: ${hits.join(" | ")}`);
  }
  return violations;
}

function healthSourceViolations(source: string): string[] {
  const flat = flatten(source);
  const violations: string[] = [];
  if (/\b(?:setTimeout|setInterval)\b/.test(flat)) {
    violations.push("health.ts inline timer; read shards through readShardHealth: setTimeout/setInterval");
  }
  if (/\brace\b/.test(flat)) {
    violations.push("health.ts inline deadline race; read shards through readShardHealth: race");
  }
  if (/\bhealth\b/.test(flat)) {
    violations.push("health.ts references the ledger shard health method; read shards through readShardHealth");
  }
  return violations;
}

function deadlineSourceViolations(source: string): string[] {
  const flat = flatten(source);
  const violations: string[] = [];
  if (!/\bPick\s*<\s*LlmLedgerShard\s*,\s*["'`]health["'`]/.test(flat)) {
    violations.push('deadline.ts must declare ShardHealthSource as Pick<LlmLedgerShard, "health">');
  }
  const mentions = flat.match(/\bhealth\b/g) ?? [];
  if (mentions.length !== 2) {
    violations.push(
      `deadline.ts must name the shard health method exactly twice (the ShardHealthSource type and the single guarded read); found ${mentions.length}`,
    );
  }
  if (!/\bwithDeadline\s*\(\s*\(\)\s*=>\s*[\w$]+\s*\.\s*health\s*\(/.test(flat)) {
    violations.push("the ledger shard health read must be the withDeadline(() => stub.health(teacherId), ...) call");
  }
  return violations;
}

describe("withDeadline", () => {
  it("returns the RPC result when it settles before the deadline", async () => {
    await expect(
      withDeadline(
        async () => "ok",
        50,
        () => "fallback",
      ),
    ).resolves.toBe("ok");
  });

  it("fails open when the RPC rejects", async () => {
    await expect(
      withDeadline(
        async () => Promise.reject(new Error("down")),
        50,
        () => "fallback",
      ),
    ).resolves.toBe("fallback");
  });

  it("fails open when the RPC throws synchronously", async () => {
    await expect(
      withDeadline(
        () => {
          throw new Error("sync");
        },
        50,
        () => "fallback",
      ),
    ).resolves.toBe("fallback");
  });

  it("fails open when the RPC never settles before the deadline", async () => {
    vi.useFakeTimers();
    try {
      const pending = withDeadline(
        () => new Promise<string>(() => {}),
        2_000,
        () => "fallback",
      );
      await vi.advanceTimersByTimeAsync(2_000);
      await expect(pending).resolves.toBe("fallback");
    } finally {
      vi.useRealTimers();
    }
  });

  it("leaves no timer behind when the RPC wins", async () => {
    vi.useFakeTimers();
    try {
      await expect(
        withDeadline(
          async () => "ok",
          2_000,
          () => "fallback",
        ),
      ).resolves.toBe("ok");
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("propagates a throwing fail-open as a rejection when the RPC rejects", async () => {
    await expect(
      withDeadline(
        async () => Promise.reject(new Error("down")),
        50,
        () => {
          throw new Error("fail-open exploded");
        },
      ),
    ).rejects.toThrow("fail-open exploded");
  });

  it("fails open once and clears the timer when the RPC rejects after the deadline", async () => {
    vi.useFakeTimers();
    try {
      const failOpen = vi.fn(() => "fallback");
      const pending = withDeadline(
        () => new Promise<string>((_, reject) => setTimeout(() => reject(new Error("late")), 100)),
        10,
        failOpen,
      );
      await vi.advanceTimersByTimeAsync(10);
      await expect(pending).resolves.toBe("fallback");
      await vi.advanceTimersByTimeAsync(100);
      expect(failOpen).toHaveBeenCalledTimes(1);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("propagates a throwing fail-open as a rejection at the deadline and clears the timer", async () => {
    vi.useFakeTimers();
    try {
      const pending = withDeadline(
        () => new Promise<string>(() => {}),
        2_000,
        () => {
          throw new Error("fail-open exploded");
        },
      );
      const observed = pending.then(
        () => "resolved",
        (error: unknown) => error,
      );
      await vi.advanceTimersByTimeAsync(2_000);
      const outcome = await observed;
      expect(outcome).toBeInstanceOf(Error);
      expect(outcome instanceof Error ? outcome.message : "").toBe("fail-open exploded");
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("readShardHealth", () => {
  it("returns the shard cooldowns when the ledger answers in time", async () => {
    const snapshot: LlmLedgerCooldown[] = [{ provider: "glm", failureClass: "credit", until: 1_000 }];
    const stub = { health: vi.fn(async () => snapshot) };
    await expect(readShardHealth(stub, "u_1", 50)).resolves.toEqual(snapshot);
    expect(stub.health).toHaveBeenCalledWith("u_1");
  });

  it("fails open to an empty snapshot when the shard rejects", async () => {
    const stub: ShardHealthSource = { health: vi.fn(async () => Promise.reject(new Error("shard down"))) };
    await expect(readShardHealth(stub, "u_1", 50)).resolves.toEqual([]);
  });

  it("fails open at the deadline when the shard never answers", async () => {
    vi.useFakeTimers();
    try {
      const stub: ShardHealthSource = { health: vi.fn(() => new Promise<LlmLedgerCooldown[]>(() => {})) };
      let settled: LlmLedgerCooldown[] | "pending" = "pending";
      void readShardHealth(stub, "u_1", 10).then((value) => {
        settled = value;
      });
      await vi.advanceTimersByTimeAsync(10);
      expect(settled).toEqual([]);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("ledger shard deadline discipline", () => {
  it("keeps health.ts free of ledger shard health references", () => {
    const violations = healthSourceViolations(HEALTH_SOURCE);
    expect(
      violations.join("\n") || "no violations",
      [
        "Ledger shard reads must go through readShardHealth(stub, teacherId, deadlineMs) so a hung DO cannot wedge the live board.",
        "health.ts must not name or reach the shard health method at all; the per-shard deadline race lives only in gateway/deadline.ts.",
        "Violations:",
        ...violations,
      ].join("\n"),
    ).toBe("no violations");
  });

  it("keeps deadline.ts reading the ledger shard health exactly once, behind withDeadline", () => {
    const violations = deadlineSourceViolations(DEADLINE_SOURCE);
    expect(
      violations.join("\n") || "no violations",
      [
        "deadline.ts owns the only ledger shard health read in the gateway and must wrap it in withDeadline.",
        "Violations:",
        ...violations,
      ].join("\n"),
    ).toBe("no violations");
  });

  it("keeps every workspace module outside deadline.ts free of direct ledger shard health reads", () => {
    const violations = workspaceSourceFiles()
      .filter((file) => file !== DEADLINE_FILE)
      .flatMap((file) =>
        shardHealthReferenceViolations(readFileSync(file, "utf8")).map(
          (violation) => `${path.relative(WORKSPACE_ROOT, file)} ${violation}`,
        ),
      );
    expect(
      violations.join("\n") || "no violations",
      [
        "Every ledger shard health read must live in gateway/deadline.ts behind readShardHealth so a hung DO cannot wedge the live board.",
        "Violations:",
        ...violations,
      ].join("\n"),
    ).toBe("no violations");
  });

  it("covers workspace package sources and the server composition root but skips tests", () => {
    const files = workspaceSourceFiles();
    expect(files).toContain(path.join(WORKSPACE_ROOT, "packages", "classroom", "src", "orpc", "activity.ts"));
    expect(files).toContain(path.join(WORKSPACE_ROOT, "apps", "server", "src", "env.ts"));
    expect(files).toContain(HEALTH_FILE);
    expect(files.some((file) => file.split(path.sep).includes("test"))).toBe(false);
    expect(files.some((file) => file.split(path.sep).includes("tests"))).toBe(false);
  });

  it("scans nested directories and every JS/TS module extension in the gateway source tree", () => {
    const root = mkdtempSync(path.join(tmpdir(), "gateway-source-scan-"));
    try {
      const names = [
        path.join("nested", "a.mts"),
        path.join("nested", "b.tsx"),
        "c.cts",
        "d.js",
        "e.jsx",
        "f.mjs",
        "g.cjs",
        "h.ts",
      ];
      for (const name of names) {
        const file = path.join(root, name);
        mkdirSync(path.dirname(file), { recursive: true });
        writeFileSync(
          file,
          "export const read = (stub: { health(t: string | null): Promise<unknown[]> }) => stub.health(null);",
        );
      }
      const files = gatewaySourceFiles(root);
      expect(files.map((file) => path.relative(root, file)).sort(byCodeUnit)).toEqual([...names].sort(byCodeUnit));
      const violations = files.flatMap((file) => shardHealthReferenceViolations(readFileSync(file, "utf8")));
      expect(violations.length).toBeGreaterThanOrEqual(names.length);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("accepts a health.ts that reads shards through readShardHealth", () => {
    expect(
      healthSourceViolations('export const f = (shard: ShardHealthSource) => readShardHealth(shard, "u", 10);'),
    ).toEqual([]);
  });

  it("accepts a deadline.ts with only the ShardHealthSource type and the single guarded read", () => {
    expect(
      deadlineSourceViolations(
        'export type ShardHealthSource = Pick<LlmLedgerShard, "health">; export const readShardHealth = (stub: ShardHealthSource, teacherId: string | null, deadlineMs: number) => withDeadline(() => stub.health(teacherId), deadlineMs, () => []);',
      ),
    ).toEqual([]);
  });

  it.each([
    ["a property read", 'export const f = async (stub: any) => await stub.health("u");'],
    ["a bracket read", 'export const f = (stub: any) => stub["health"]("u");'],
    ["a Reflect.get read", 'export const f = (stub: any) => Reflect.get(stub, "health")("u");'],
    ["a variable-keyed read", 'export const f = (stub: any) => { const key = "health"; return stub[key]("u"); };'],
    [
      "a destructured second-property read",
      'export const f = (stub: any) => { const { scope, health } = stub; return health("u"); };',
    ],
    [
      "a renamed destructured read",
      'export const f = (stub: any) => { const { ...rest, health: read } = stub; return read("u"); };',
    ],
  ])("flags a gateway module with %s", (_name, source) => {
    expect(shardHealthReferenceViolations(source).length).toBeGreaterThan(0);
  });

  it.each([
    [
      "a shard method declaration",
      "export class Ledger { health(teacherId: string | null) { return Promise.resolve([teacherId]); } }",
    ],
    ["a shard contract member", "export interface Shard { health(teacherId: string | null): Promise<string[]>; }"],
  ])("accepts a gateway module with %s", (_name, source) => {
    expect(shardHealthReferenceViolations(source)).toEqual([]);
  });

  it.each([
    ["parenthesized race", "export const f = () => (Promise).race([Promise.resolve([])]);"],
    ["aliased Promise race", "export const f = () => { const p = Promise; return p.race([Promise.resolve([])]); };"],
    [
      "destructured Promise race",
      "export const f = () => { const { race } = Promise; return race([Promise.resolve([])]); };",
    ],
    ["interval timer", "export const f = () => setInterval(() => {}, 1);"],
  ])("flags health.ts with %s", (_name, source) => {
    expect(healthSourceViolations(source).length).toBeGreaterThan(0);
  });

  it.each([
    ["bare awaited read", 'export const f = async (shard: any) => await shard.stub.health("u");'],
    [
      "destructured read",
      'export const f = async (shard: any) => { const { health } = shard.stub; return await health("u"); };',
    ],
    ["line-wrapped awaited read", 'export const f = async (shard: any) => await\n  shard.stub.health("u");'],
    ["bracket health access", 'export const f = async (shard: any) => await shard.stub["health"]("u");'],
    ["inline Promise.race", 'export const f = (shard: any) => Promise.race([shard.stub.health("u")]);'],
    ["inline setTimeout", "export const f = () => setTimeout(() => {}, 1);"],
    [
      "method reference extraction",
      'export const f = async (shard: any) => { await readShardHealth(shard.stub, "u", 10); const read = shard.stub.health; return await read("u"); };',
    ],
    [
      "bound health reference",
      "export const f = (shard: any) => { readShardHealth(shard.stub, null, 10); return shard.stub.health.bind(shard.stub); };",
    ],
    [
      "optional-call health read",
      'export const f = async (shard: any) => { readShardHealth(shard.stub, "u", 10); return await shard.stub.health?.("u"); };',
    ],
    [
      "same-statement decoy read",
      'export const f = async (shard: any) => { const a = readShardHealth(shard.stub, "u", 10), b = shard.stub.health("u"); return [a, b]; };',
    ],
    [
      "unbalanced paren in a template literal argument",
      'export const f = async (shard: any) => { const a = readShardHealth(shard.stub, `x(`, 10); const b = shard.stub.health("u"); return [a, b]; };',
    ],
    [
      "phantom wrapper inside a template literal",
      "export const f = async (shard: any) => { const label = `withDeadline(`; const leaked = shard.stub.health; return [label, leaked, systemHealthOfShards(settled, now)]; };",
    ],
    [
      "apostrophes in template literals",
      "export const f = async (shard: any) => { const note = `don't panic`; const leaked = shard.stub.health; const tail = `can't`; return [note, leaked, tail]; };",
    ],
    [
      "template literal mimicking a guarded read",
      'export const f = async (shard: any) => { const a = withDeadline(() => Promise.resolve(`health`), 10, () => []); const b = shard.stub.health("u"); return [a, b]; };',
    ],
  ])("flags health.ts with %s", (_name, source) => {
    expect(healthSourceViolations(source).length).toBeGreaterThan(0);
  });

  it.each([
    [
      "unguarded single read",
      "export function readShardHealth(stub: any, teacherId: string | null) { return stub.health(teacherId); }",
    ],
    [
      "guarded read plus a second unguarded read",
      "export const readShardHealth = (stub: any, teacherId: string | null, deadlineMs: number) => withDeadline(() => stub.health(teacherId), deadlineMs, () => []); export const leak = (stub: any) => stub.health(null);",
    ],
    ["wrapper without any shard read", "export const f = () => withDeadline(() => Promise.resolve([]), 10, () => []);"],
    [
      "phantom guarded read inside a template literal",
      "export const f = (stub: any) => { const decoy = `withDeadline(() => stub.health(`; return stub.health(null); };",
    ],
    [
      "optional-call read beside the guarded one",
      "export const readShardHealth = (stub: any, teacherId: string | null, deadlineMs: number) => withDeadline(() => stub.health(teacherId), deadlineMs, () => []); export const leak = (stub: any) => stub.health?.(null);",
    ],
    [
      "bracket read beside the guarded one",
      'export const readShardHealth = (stub: any, teacherId: string | null, deadlineMs: number) => withDeadline(() => stub.health(teacherId), deadlineMs, () => []); export const leak = (stub: any) => stub["health"](null);',
    ],
    [
      "destructured read beside the guarded one",
      "export const readShardHealth = (stub: any, teacherId: string | null, deadlineMs: number) => withDeadline(() => stub.health(teacherId), deadlineMs, () => []); export const leak = (stub: any) => { const { health } = stub; return health(null); };",
    ],
    [
      "destructured second-property read beside the guarded one",
      'export type ShardHealthSource = Pick<LlmLedgerShard, "health">; export const readShardHealth = (stub: any, teacherId: string | null, deadlineMs: number) => withDeadline(() => stub.health(teacherId), deadlineMs, () => []); export const leak = (stub: any) => { const { scope, health } = stub; return health(null); };',
    ],
    [
      "Reflect.get read beside the guarded one",
      'export type ShardHealthSource = Pick<LlmLedgerShard, "health">; export const readShardHealth = (stub: any, teacherId: string | null, deadlineMs: number) => withDeadline(() => stub.health(teacherId), deadlineMs, () => []); export const leak = (stub: any) => Reflect.get(stub, "health")(null);',
    ],
    [
      "variable-keyed read beside the guarded one",
      'export type ShardHealthSource = Pick<LlmLedgerShard, "health">; export const readShardHealth = (stub: any, teacherId: string | null, deadlineMs: number) => withDeadline(() => stub.health(teacherId), deadlineMs, () => []); const key = "health"; export const leak = (stub: any) => stub[key](null);',
    ],
    [
      "comment mentioning health beside the guarded one",
      'export type ShardHealthSource = Pick<LlmLedgerShard, "health">; export const readShardHealth = (stub: any, teacherId: string | null, deadlineMs: number) => withDeadline(() => stub.health(teacherId), deadlineMs, () => []); // health',
    ],
  ])("flags deadline.ts with %s", (_name, source) => {
    expect(deadlineSourceViolations(source).length).toBeGreaterThan(0);
  });
});
