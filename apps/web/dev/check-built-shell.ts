import { readFile } from "node:fs/promises";

const SHELL_PATH = ".cloudflare/output/v0/workers/default/assets/index.html";
const MARKER = /<script id="theme-bootstrap">([\s\S]*?)<\/script>/;

const html = await readFile(SHELL_PATH, "utf8");
const match = MARKER.exec(html);
if (!match) throw new Error(`built shell is missing the inline theme-bootstrap script: ${SHELL_PATH}`);
if (!match[1]?.includes("localStorage.getItem")) {
  throw new Error(`built shell theme-bootstrap script lost its browser-theme fallback: ${SHELL_PATH}`);
}
const injected = html.replace(
  MARKER,
  '<script>window.__PREFS__={"userId":"smoke","preferences":{"theme":"dark"}}</script>$&',
);
if (injected.indexOf("window.__PREFS__") > injected.indexOf("localStorage.getItem")) {
  throw new Error("bootstrap injection would not land before the theme script in the built shell");
}
console.log(`built shell smoke ok: theme-bootstrap marker present and injectable in ${SHELL_PATH}`);
