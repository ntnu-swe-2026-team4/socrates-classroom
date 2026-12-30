import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";

const dir = "src/assets/gensen";
const faces = [...readFileSync(`${dir}/index.css`, "utf8").matchAll(/@font-face \{([^}]+)\}/g)].map(
  ([, body = ""]) => ({
    weight: /font-weight: (\d+)/.exec(body)?.[1],
    file: /url\("\.\/([^"]+)"\)/.exec(body)?.[1],
    range: /unicode-range:\s*([^;]+);/.exec(body)?.[1] ?? "",
  }),
);

function codePoints(weight: string): Set<number> {
  const points = new Set<number>();
  for (const face of faces.filter((item) => item.weight === weight)) {
    for (const part of face.range.split(",")) {
      const [first = "", last = first] = part.trim().replace("U+", "").split("-");
      for (let point = Number.parseInt(first, 16); point <= Number.parseInt(last, 16); point++) points.add(point);
    }
  }
  return points;
}

test("every GenSen face points at a shipped slice and no slice is orphaned", () => {
  const shipped = readdirSync(dir).filter((name) => name.endsWith(".woff2"));
  expect(faces).toHaveLength(shipped.length);
  expect(new Set(faces.map((face) => face.file))).toEqual(new Set(shipped));
});

test.each(["400", "700"])("GenSen %s slices cover the full upstream character set", (weight) => {
  const points = codePoints(weight);
  expect(points.size).toBe(35_382);
  for (const character of "蘇格拉底思辨課堂龘のアイウ") expect(points.has(character.codePointAt(0) ?? 0)).toBe(true);
});

test("the display stack puts Fraunces before GenSen", () => {
  const css = readFileSync("src/index.css", "utf8");
  expect(css).toMatch(/--font-comic-serif:\s*"Fraunces Variable", "GenSenRounded2 TW"/);
  expect(css.match(/--font-serif: var\(--font-comic-serif\);/g)).toHaveLength(2);
});
