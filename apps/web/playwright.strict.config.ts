import { defineConfig, devices } from "@playwright/test";
import { E2E_SECRETS } from "./e2e/utils/env.ts";

const STRICT_PORT = 4173;
const STRICT_BASE_URL = `http://localhost:${STRICT_PORT}`;

export default defineConfig({
  testDir: "./e2e",
  testMatch: /strict-csp\.spec\.ts/,
  fullyParallel: true,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: {
    baseURL: STRICT_BASE_URL,
    locale: "zh-TW",
    timezoneId: "Asia/Taipei",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: {
          args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
        },
      },
    },
  ],
  webServer: {
    command: `pnpm migrate && pnpm exec vite build --mode development && pnpm exec vite preview --port ${STRICT_PORT} --strictPort`,
    cwd: import.meta.dirname,
    url: `${STRICT_BASE_URL}/manifest.webmanifest`,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    env: E2E_SECRETS,
  },
});
