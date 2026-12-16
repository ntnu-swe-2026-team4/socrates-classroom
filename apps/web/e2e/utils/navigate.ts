import type { Page } from "@playwright/test";

const SUPERSEDED = ["NS_BINDING_ABORTED", "is interrupted by another navigation", "Frame load interrupted"];
const MAX_ATTEMPTS = 3;

export async function goto(page: Page, path: string): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      await page.goto(path);
      return;
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      const superseded = SUPERSEDED.some((marker) => message.includes(marker));
      if (!superseded || attempt >= MAX_ATTEMPTS) throw error;
    }
  }
}

export async function reload(page: Page): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      await page.reload();
      return;
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      const superseded = SUPERSEDED.some((marker) => message.includes(marker));
      if (!superseded || attempt >= MAX_ATTEMPTS) throw error;
    }
  }
}
