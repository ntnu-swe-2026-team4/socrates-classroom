import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const WEB_ROOT = join(import.meta.dirname, "../..");
const PUBLIC_ROOT = join(WEB_ROOT, "public");

function pngSize(path: string): { width: number; height: number } {
  const buffer = readFileSync(path);
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function icoEmbeddedSizes(path: string): string[] {
  const buffer = readFileSync(path);
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  expect(view.getUint16(0, true)).toBe(0);
  expect(view.getUint16(2, true)).toBe(1);
  const count = view.getUint16(4, true);
  const sizes: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const base = 6 + i * 16;
    const dim = (byte: number) => (byte === 0 ? 256 : byte);
    sizes.push(`${dim(view.getUint8(base))}x${dim(view.getUint8(base + 1))}`);
  }
  return sizes.toSorted((a, b) => a.localeCompare(b));
}

describe("app icon delivery", () => {
  const html = readFileSync(join(WEB_ROOT, "index.html"), "utf8");
  const links = [...html.matchAll(/<link\s+rel="([^"]+)"\s+href="([^"]+)"/g)];
  const byRel = new Map<string, string[]>();
  for (const match of links) {
    const rel = match[1];
    const href = match[2];
    if (!rel || !href) throw new Error(`unparseable link tag: ${match[0]}`);
    const hrefs = byRel.get(rel) ?? [];
    hrefs.push(href);
    byRel.set(rel, hrefs);
  }

  it("declares favicon, apple-touch-icon and manifest, never inline data URIs", () => {
    expect(byRel.get("icon")).toEqual(["/favicon.ico", "/icons/app-icon.svg"]);
    expect(byRel.get("apple-touch-icon")).toEqual(["/apple-touch-icon.png"]);
    expect(byRel.get("manifest")).toEqual(["/manifest.webmanifest"]);
    expect(html.match(/href="data:[^"]*"/)).toBeNull();
  });

  it("serves every declared static file", () => {
    for (const match of links) {
      const href = match[2];
      const served = typeof href === "string" && readFileSync(join(PUBLIC_ROOT, href)).length > 0;
      expect(served, `missing ${href}`).toBe(true);
    }
  });
});

type WebManifest = {
  name: string;
  short_name: string;
  start_url: string;
  display: string;
  icons: { src: string; sizes: string; type: string; purpose?: string }[];
};

describe("web manifest", () => {
  const manifest: WebManifest = JSON.parse(readFileSync(join(PUBLIC_ROOT, "manifest.webmanifest"), "utf8"));

  it("carries the Enji brand identity and browser display", () => {
    expect(manifest.name).toBe("Enji · 蘇格拉底式對話教室");
    expect(manifest.short_name).toBe("Enji");
    expect(manifest.start_url).toBe("/");
    expect(manifest.display).toBe("browser");
  });

  it("declares existing PNG icons whose real pixel sizes match the declared ones", () => {
    expect(manifest.icons.length).toBeGreaterThanOrEqual(2);
    for (const icon of manifest.icons) {
      const path = join(PUBLIC_ROOT, icon.src);
      const { width, height } = pngSize(path);
      expect(`${width}x${height}`, icon.src).toBe(icon.sizes);
      expect(icon.type).toBe("image/png");
      expect(readFileSync(path).length).toBeGreaterThan(0);
    }
    expect(manifest.icons.filter((icon) => icon.purpose === "maskable").map((icon) => icon.sizes)).toEqual([
      "192x192",
      "512x512",
    ]);
  });
});

describe("icon artwork", () => {
  const svg = readFileSync(join(PUBLIC_ROOT, "icons/app-icon.svg"), "utf8");

  it("renders the brand mark without font dependency", () => {
    expect(svg).not.toMatch(/<text|font-family/);
    expect(svg).toMatch(/<path d=/);
  });

  it("keeps the brand palette: cream ground, navy line work", () => {
    expect(svg).toContain('fill="#f3f3e7"');
    expect(svg).toContain('stroke="#181f2a"');
  });

  it("ships a real multi-size favicon.ico", () => {
    expect(icoEmbeddedSizes(join(PUBLIC_ROOT, "favicon.ico"))).toEqual(["16x16", "32x32", "48x48"]);
  });

  function glyphSpanRatio(svgText: string): number {
    const face = [...svgText.matchAll(/<path d="([^"]+)"/g)][1]?.[1];
    expect(face, "icon must draw the brand face as a path").toBeDefined();
    const scale = Number(svgText.match(/scale\(([\d.]+)\)/)?.[1]);
    expect(scale).toBeGreaterThan(0);
    const coords = (face ?? "").match(/[\d.]+/g)?.map(Number) ?? [];
    return ((Math.max(...coords) - Math.min(...coords)) * scale) / 512;
  }

  it("keeps maskable artwork inside the launcher safe zone", () => {
    const maskable = readFileSync(join(PUBLIC_ROOT, "icons/app-icon-maskable.svg"), "utf8");
    expect(maskable).toContain('viewBox="0 0 512 512"');
    const span = glyphSpanRatio(svg);
    const maskableSpan = glyphSpanRatio(maskable);
    expect(span).toBeGreaterThan(0.55);
    expect(span).toBeLessThan(0.7);
    expect(maskableSpan).toBeLessThan(0.55);
    expect(maskableSpan).toBeLessThan(span);
  });
});
