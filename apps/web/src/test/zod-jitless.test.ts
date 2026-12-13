import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { z } from "zod";
import "../lib/zodJitless";

test("the browser bundle pins zod to jitless so the CSP eval ban never fires zod's eval probe (#739)", () => {
  expect(z.core.globalConfig.jitless).toBe(true);
  const main = readFileSync(join(import.meta.dirname, "../main.tsx"), "utf8");
  expect(main.slice(0, main.indexOf("\n"))).toBe('import "./lib/zodJitless";');
});
