import { expect, type APIResponse, type Page } from "@playwright/test";

const CSP_VIOLATION = /content.security.policy/i;

export function collectCspViolations(page: Page): { violations(): string[] } {
  const seen: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" && CSP_VIOLATION.test(message.text())) seen.push(message.text());
  });
  page.on("pageerror", (error) => {
    if (CSP_VIOLATION.test(error.message)) seen.push(error.message);
  });
  return { violations: () => seen };
}

export async function expectHardeningHeaders(page: Page, path: string): Promise<APIResponse> {
  const response = await page.request.get(path);
  expect(response.headers()["content-security-policy"], `CSP on ${path}`).toBeTruthy();
  expect(response.headers()["x-content-type-options"], `nosniff on ${path}`).toBe("nosniff");
  expect(response.headers()["referrer-policy"], `Referrer-Policy on ${path}`).toBe("strict-origin-when-cross-origin");
  return response;
}
