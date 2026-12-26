import { readdirSync } from "node:fs";
import { join } from "node:path";
import { GUIDANCE_PROMPTS } from "../src/extensions/guidance";
import { byCodeUnit, DialogueGuidanceSchema } from "@socrates/contract";
import { describe, expect, it } from "vitest";

const PROMPT_TREES = [
  join(import.meta.dirname, "../src/prompts"),
  join(import.meta.dirname, "../../classroom/src/prompts"),
];

const SUFFIXES = [".en.md", ".es.md", ".md"] as const;

function baseOf(name: string): string | null {
  for (const suffix of SUFFIXES) {
    if (name.endsWith(suffix)) return name.slice(0, -suffix.length);
  }
  return null;
}

function walkRel(dir: string, prefix = ""): string[] {
  const paths: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix === "" ? entry.name : `${prefix}/${entry.name}`;
    if (entry.isDirectory()) paths.push(...walkRel(join(dir, entry.name), rel));
    else paths.push(rel);
  }
  return paths;
}

function groupKeyOf(rel: string): { key: string; suffix: string } | null {
  const name = rel.split("/").pop() ?? rel;
  const base = baseOf(name);
  if (base === null) return null;
  const suffix = SUFFIXES.find((candidate) => name === base + candidate);
  if (!suffix) return null;
  const dir = rel.includes("/") ? rel.slice(0, rel.lastIndexOf("/") + 1) : "";
  return { key: `${dir}${base}`, suffix };
}

describe("prompt trilingual parity", () => {
  for (const tree of PROMPT_TREES) {
    const groups = new Map<string, Set<string>>();
    for (const rel of walkRel(tree)) {
      const grouped = groupKeyOf(rel);
      if (!grouped) continue;
      const group = groups.get(grouped.key) ?? new Set<string>();
      group.add(grouped.suffix);
      groups.set(grouped.key, group);
    }
    const treeName = tree.slice(tree.lastIndexOf("packages/"));
    it(`${treeName}: every localized prompt has the zh-TW / en / es triplet`, () => {
      const missing: string[] = [];
      const groupKeys = [...groups.keys()].sort(byCodeUnit);
      for (const key of groupKeys) {
        const present = groups.get(key) ?? new Set<string>();
        if (!present.has(".en.md") && !present.has(".es.md")) continue;
        for (const suffix of SUFFIXES) {
          if (!present.has(suffix)) {
            missing.push(
              `${key}${suffix} is missing while ${[...present].map((s) => `${key}${s}`).join(", ")} exist under ${treeName}`,
            );
          }
        }
      }
      expect(missing).toEqual([]);
    });
    it(`${treeName}: prompt files all resolve to a known locale suffix`, () => {
      const odd = walkRel(tree).filter((rel) => rel.endsWith(".md") && groupKeyOf(rel) === null);
      expect(odd).toEqual([]);
    });
  }
});

describe("self-selected dialogue guidance", () => {
  const expected = {
    absolutist: [
      ["沒有標準答案", "日常", "confirming"],
      ["no single right answer", "everyday", "confirming"],
      ["respuesta correcta", "cotidiano", "confirming"],
    ],
    multiplist: [
      ["標準", "反例"],
      ["criterion", "counterexample"],
      ["criterio", "contraejemplo"],
    ],
    evaluativist: [
      ["前提", "邊界", "最強"],
      ["premises", "boundary", "strongest"],
      ["premisas", "límite", "más sólido"],
    ],
  };
  for (const [level, terms] of Object.entries(expected)) {
    it(`${level} gives distinct instructions in all three languages`, () => {
      const prompts = GUIDANCE_PROMPTS[DialogueGuidanceSchema.parse(level)];
      for (const [index, lang] of (["zh", "en", "es"] as const).entries()) {
        for (const term of terms[index] ?? []) expect(prompts[lang]).toContain(term);
        expect(prompts[lang]).not.toContain("set_mode");
      }
    });
  }
});
