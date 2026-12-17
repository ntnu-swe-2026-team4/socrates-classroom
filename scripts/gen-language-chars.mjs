#!/usr/bin/env node
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const REVISION = "ver.1.4.2";
const BASE = `https://raw.githubusercontent.com/BYVoid/OpenCC/${REVISION}/data/dictionary`;
const TARGET = fileURLToPath(new URL("../packages/dialogue/src/language-guard-chars.ts", import.meta.url));

const parse = (text) =>
  text
    .split("\n")
    .filter((line) => line.length > 0 && !line.startsWith("#"))
    .map((line) => line.split("\t"))
    .filter((parts) => parts.length >= 2)
    .map(([key, values]) => [key.trim(), values.trim().split(" ")]);

const [stResponse, tsResponse] = await Promise.all([
  fetch(`${BASE}/STCharacters.txt`),
  fetch(`${BASE}/TSCharacters.txt`),
]);
if (!stResponse.ok || !tsResponse.ok) throw new Error(`OpenCC fetch failed: ${stResponse.status} ${tsResponse.status}`);
const st = parse(await stResponse.text());
const traditionalKeys = new Set(parse(await tsResponse.text()).map(([key]) => key));

const simplified = st
  .filter(([key, candidates]) => !candidates.includes(key) && !traditionalKeys.has(key))
  .map(([key]) => key)
  .join("");

const chunks = [];
for (let at = 0; at < simplified.length; at += 80) chunks.push(simplified.slice(at, at + 80));
const literal = chunks.map((chunk) => `  "${chunk}"`).join(" +\n");
writeFileSync(TARGET, `export const SIMPLIFIED_HANZI =\n${literal};\n`);
process.stdout.write(`generated ${TARGET} (${simplified.length} characters, OpenCC @ ${REVISION})\n`);
