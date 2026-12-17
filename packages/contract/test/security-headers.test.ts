import { describe, expect, it } from "vitest";
import { LOCAL_DEV_SECURITY_HEADERS, SECURITY_HEADERS } from "../src/index";

const scriptSrcOf = (csp: string): string | undefined => csp.match(/script-src ([^;]+);/)?.[1];

describe("SECURITY_HEADERS (#739)", () => {
  it("carries the three hardening headers with frame-ancestors 'none' in the CSP", () => {
    expect(Object.keys(SECURITY_HEADERS)).toEqual(
      expect.arrayContaining(["Content-Security-Policy", "Referrer-Policy", "X-Content-Type-Options"]),
    );
    expect(Object.keys(SECURITY_HEADERS)).toHaveLength(3);
    expect(SECURITY_HEADERS["X-Content-Type-Options"]).toBe("nosniff");
    expect(SECURITY_HEADERS["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(SECURITY_HEADERS["Content-Security-Policy"]).toContain("frame-ancestors 'none'");
    expect(SECURITY_HEADERS["Content-Security-Policy"]).toContain("object-src 'none'");
    expect(SECURITY_HEADERS["Content-Security-Policy"]).toContain("base-uri 'self'");
    expect(SECURITY_HEADERS["Content-Security-Policy"]).not.toContain("'unsafe-eval'");
  });

  it("allows scripts only from self, the theme script hash, wasm compilation and blob workers", () => {
    const scriptSrc = scriptSrcOf(SECURITY_HEADERS["Content-Security-Policy"]);
    if (scriptSrc === undefined) throw new Error("CSP has no script-src");
    expect(scriptSrc).not.toContain("unsafe-inline");
    expect(scriptSrc).toMatch(/^'self' 'sha256-[A-Za-z0-9+/]{43}=' 'wasm-unsafe-eval' blob:$/);
  });

  it("allows the small font subsets the production build inlines as data: URIs", () => {
    expect(SECURITY_HEADERS["Content-Security-Policy"]).toContain("font-src 'self' data:;");
  });

  it("derives the local dev policy by replacing the theme hash with 'unsafe-inline' in script-src", () => {
    const strict = SECURITY_HEADERS["Content-Security-Policy"];
    const dev = LOCAL_DEV_SECURITY_HEADERS["Content-Security-Policy"];
    const strictScriptSrc = scriptSrcOf(strict);
    if (strictScriptSrc === undefined) throw new Error("strict CSP has no script-src");
    const devScriptSrc = scriptSrcOf(dev);
    if (devScriptSrc === undefined) throw new Error("dev CSP has no script-src");
    expect(devScriptSrc).not.toContain("sha256-");
    expect(devScriptSrc).toContain("'unsafe-inline'");
    expect(devScriptSrc.replace(" 'unsafe-inline'", "")).toBe(strictScriptSrc.replace(/ 'sha256-[^']+'/, ""));
    for (const name of ["X-Content-Type-Options", "Referrer-Policy"] as const) {
      expect(LOCAL_DEV_SECURITY_HEADERS[name]).toBe(SECURITY_HEADERS[name]);
    }
  });
});
