import { readFile } from "node:fs/promises";

const SHELL_PATH = ".cloudflare/output/v0/workers/default/assets/index.html";
const MARKER = /<script id="theme-bootstrap">([\s\S]*?)<\/script>/;
const PREFS_SCRIPT = '<script>window.__PREFS__={"userId":"smoke","preferences":{"theme":"dark"}}</script>';

const html = await readFile(SHELL_PATH, "utf8");
const match = MARKER.exec(html);
if (!match) throw new Error(`built shell is missing the inline theme-bootstrap script: ${SHELL_PATH}`);
if (!match[1]?.includes("localStorage.getItem")) {
  throw new Error(`built shell theme-bootstrap script lost its browser-theme fallback: ${SHELL_PATH}`);
}
const markerIndex = match.index;
const injected = `${html.slice(0, markerIndex)}${PREFS_SCRIPT}${html.slice(markerIndex)}`;
if (injected.indexOf(match[0], markerIndex) !== markerIndex + PREFS_SCRIPT.length) {
  throw new Error("bootstrap injection would not land immediately before the theme script in the built shell");
}
console.log(`built shell smoke ok: theme-bootstrap marker present and injectable in ${SHELL_PATH}`);
