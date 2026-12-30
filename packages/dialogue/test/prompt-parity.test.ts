import { readdirSync } from "node:fs";
import { join } from "node:path";
import { GUIDANCE_PROMPTS } from "../src/extensions/guidance";
import { byCodeUnit, DialogueGuidanceSchema, LANGUAGES, LANG_CODES } from "@socrates/contract";
import { describe, expect, it } from "vitest";

const PROMPT_TREES = [
  join(import.meta.dirname, "../src/prompts"),
  join(import.meta.dirname, "../../classroom/src/prompts"),
];

const BASE_LANG = LANG_CODES[0];
const LOCALIZED_SUFFIXES = LANGUAGES.filter(({ lang }) => lang !== BASE_LANG)
  .map(({ lang }) => `.${lang}.md`)
  .sort((a, b) => b.length - a.length);
const SUFFIXES = [...LOCALIZED_SUFFIXES, ".md"];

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

describe("prompt all-language parity", () => {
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
    it(`${treeName}: every localized prompt has the ${LANG_CODES.join(" / ")} set`, () => {
      const missing: string[] = [];
      const groupKeys = [...groups.keys()].sort(byCodeUnit);
      for (const key of groupKeys) {
        const present = groups.get(key) ?? new Set<string>();
        const localized = LOCALIZED_SUFFIXES.some((suffix) => present.has(suffix));
        if (!localized) continue;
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
    absolutist: {
      zh: ["沒有標準答案", "日常", "confirming"],
      en: ["no single right answer", "everyday", "confirming"],
      es: ["respuesta correcta", "cotidiano", "confirming"],
      ja: ["正解は一つではない", "日常", "学生自身が使った言葉だけ", "confirming"],
      de: ["keine einzige richtige Antwort", "Alltag", "confirming"],
      fr: ["pas de réponse unique", "vie quotidienne", "confirming"],
      pt: ["não há uma única resposta certa", "cotidiano", "confirming"],
      ko: ["하나의 정답이 없", "일상", "confirming"],
      th: ["ไม่มีคำตอบที่ถูกต้องเพียงคำตอบเดียว", "ชีวิตประจำวัน", "confirming"],
    },
    multiplist: {
      zh: ["標準", "反例"],
      en: ["criterion", "counterexample"],
      es: ["criterio", "contraejemplo"],
      ja: ["基準", "反例"],
      de: ["Kriterium", "Gegenbeispiel"],
      fr: ["critère", "contre-exemple"],
      pt: ["critério", "contraexemplo"],
      ko: ["기준", "반례"],
      th: ["เกณฑ์", "ตัวอย่างโต้แย้ง"],
    },
    evaluativist: {
      zh: ["前提", "邊界", "最強"],
      en: ["premises", "boundary", "strongest"],
      es: ["premisas", "límite", "más sólido"],
      ja: ["前提", "境界", "最も説得力"],
      de: ["Prämissen", "Grenzfälle", "stärkste"],
      fr: ["prémisses", "cas limites", "plus solide"],
      pt: ["premissas", "condições de contorno", "mais forte"],
      ko: ["전제", "경계", "가장 강력한"],
      th: ["ข้ออ้างตั้งต้น", "ขอบเขต", "หนักแน่นที่สุด"],
    },
  };
  for (const level of DialogueGuidanceSchema.options) {
    it(`${level} gives distinct instructions in every supported language`, () => {
      const prompts = GUIDANCE_PROMPTS[level];
      expect(prompts.ja).toContain("引き留め");
      for (const lang of LANG_CODES) {
        for (const term of expected[level][lang]) expect(prompts[lang]).toContain(term);
        expect(prompts[lang]).not.toContain("set_mode");
      }
    });
  }
});
