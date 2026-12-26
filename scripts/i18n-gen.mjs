import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const REPO_ROOT = resolve(import.meta.dirname, "..");
const MESSAGES_DIR = resolve(REPO_ROOT, "apps/web/messages");
const CONTRACT_PATH = resolve(REPO_ROOT, "packages/contract/src/orpc/contract-base.ts");
const OUT_PATH = resolve(REPO_ROOT, "packages/lib/src/messages.gen.ts");

function contractConstArray(name) {
  const source = readFileSync(CONTRACT_PATH, "utf8");
  const match = new RegExp(`export const ${name} = \\[([\\s\\S]*?)\\n\\] as const;`).exec(source);
  if (!match) throw new Error(`Cannot find ${name} in packages/contract/src/orpc/contract-base.ts`);
  return [...match[1].matchAll(/lang: "(\w+)", locale: "([\w-]+)"/g)].map((entry) => ({
    lang: entry[1],
    locale: entry[2],
  }));
}

function contractErrorCodes() {
  const source = readFileSync(CONTRACT_PATH, "utf8");
  const match = /export const ERROR_CODES = \[([\s\S]*?)\] as const;/.exec(source);
  if (!match) throw new Error("Cannot find ERROR_CODES in packages/contract/src/orpc/contract-base.ts");
  return [...match[1].matchAll(/"(\w+)"/g)].map((entry) => entry[1]);
}

const languages = contractConstArray("LANGUAGES");
if (languages.length === 0) throw new Error("No languages found in contract LANGUAGES");
const errorCodes = contractErrorCodes();
const prefix = "api_err_";
const SHELL_KEYS = ["shell_failure_title", "shell_failure_body"];

const catalogs = new Map();
for (const { locale } of languages) {
  const catalog = JSON.parse(readFileSync(resolve(MESSAGES_DIR, `${locale}.json`), "utf8"));
  catalogs.set(locale, catalog);
}

const problems = [];
for (const code of errorCodes) {
  for (const { locale } of languages) {
    if (typeof catalogs.get(locale)[`${prefix}${code}`] !== "string") {
      problems.push(`${locale}: missing ${prefix}${code}`);
    }
  }
}
for (const { locale } of languages) {
  for (const key of Object.keys(catalogs.get(locale))) {
    if (key.startsWith(prefix) && !errorCodes.includes(key.slice(prefix.length))) {
      problems.push(`${locale}: unknown error code ${key}`);
    }
  }
}
for (const key of SHELL_KEYS) {
  for (const { locale } of languages) {
    const value = catalogs.get(locale)[key];
    if (typeof value !== "string" || value.trim().length === 0) {
      problems.push(`${locale}: missing ${key}`);
    }
  }
}
if (problems.length > 0) throw new Error(`Catalog/contract mismatch:\n${problems.join("\n")}`);

const lines = ["export const ERROR_MESSAGES = {"];
for (const code of errorCodes) {
  lines.push(`  ${code}: {`);
  for (const { lang, locale } of languages) {
    lines.push(`    ${lang}: ${JSON.stringify(catalogs.get(locale)[`${prefix}${code}`])},`);
  }
  lines.push("  },");
}
lines.push("} as const;");
lines.push("");
lines.push("export const SHELL_MESSAGES = {");
for (const key of SHELL_KEYS) {
  lines.push(`  ${key}: {`);
  for (const { lang, locale } of languages) {
    lines.push(`    ${lang}: ${JSON.stringify(catalogs.get(locale)[key])},`);
  }
  lines.push("  },");
}
lines.push("} as const;");
lines.push("");
lines.push("export const GEN_LANGUAGES = [");
for (const { lang, locale } of languages) {
  lines.push(`  { lang: ${JSON.stringify(lang)}, locale: ${JSON.stringify(locale)} },`);
}
lines.push("] as const;");
lines.push("");

const generated = lines.join("\n");
const existing = existsSync(OUT_PATH) ? readFileSync(OUT_PATH, "utf8") : undefined;
if (process.argv[2] === "check") {
  if (existing !== generated) {
    throw new Error("packages/lib/src/messages.gen.ts is stale; run `pnpm i18n:gen`");
  }
  console.log("messages.gen.ts is up to date");
} else {
  writeFileSync(OUT_PATH, generated);
  console.log(`messages.gen.ts written (${errorCodes.length} codes × ${languages.length} languages)`);
}
