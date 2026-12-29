import { defineConfig, devices } from "@playwright/test";
import { BASE_URL, E2E_SECRETS } from "./e2e/utils/env.ts";

const devServerPort = new URL(BASE_URL).port || "5173";

export default defineConfig({
  testDir: "./e2e",
  testIgnore: /strict-csp\.spec\.ts/,
  fullyParallel: true,
  workers: 4,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: {
    baseURL: BASE_URL,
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
    {
      name: "firefox",
      use: {
        ...devices["Desktop Firefox"],
        launchOptions: {
          firefoxUserPrefs: {
            "media.navigator.streams.fake": true,
            "media.navigator.permission.disabled": true,
          },
        },
      },
    },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  webServer: {
    command: `pnpm migrate && pnpm exec vite build --mode development && pnpm exec vite preview --port ${devServerPort} --strictPort`,
    cwd: import.meta.dirname,
    url: `${BASE_URL}/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    env: E2E_SECRETS,
  },
});
