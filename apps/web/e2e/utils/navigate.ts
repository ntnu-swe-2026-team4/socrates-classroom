import type { Page } from "@playwright/test";

const SUPERSEDED = [
  "NS_BINDING_ABORTED",
  "NS_ERROR_FAILURE",
  "<unknown error>",
  "is interrupted by another navigation",
  "Frame load interrupted",
];
const MAX_ATTEMPTS = 3;
const FIRST_RETRY_SPACING_MS = 250;
const MAX_RETRY_SPACING_MS = 1000;

export const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function isSuperseded(message: string): boolean {
  return SUPERSEDED.some((marker) => message.includes(marker));
}

export function retrySpacing(attempt: number): number {
  return Math.min(FIRST_RETRY_SPACING_MS * 2 ** (attempt - 1), MAX_RETRY_SPACING_MS);
}

export function navigateWithRetry(navigate: () => Promise<unknown>): Promise<void> {
  const attempt = async (attemptIndex: number): Promise<void> => {
    try {
      await navigate();
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (!isSuperseded(message) || attemptIndex >= MAX_ATTEMPTS) throw error;
      await sleep(retrySpacing(attemptIndex));
      return attempt(attemptIndex + 1);
    }
  };
  return attempt(1);
}

export async function goto(page: Page, path: string): Promise<void> {
  await navigateWithRetry(() => page.goto(path));
}

export async function reload(page: Page): Promise<void> {
  await navigateWithRetry(() => page.reload());
}
