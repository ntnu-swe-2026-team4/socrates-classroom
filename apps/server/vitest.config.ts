import { defineConfig } from "vitest/config";
import { cloudflareTest } from "@cloudflare/vitest-plugin";

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./wrangler.vitest.jsonc" },
      miniflare: {
        outboundService: () => new Response("outbound fetch is not available in tests", { status: 503 }),
      },
    }),
  ],
  test: {
    fsModuleCache: false,
    hookTimeout: 120_000,
    globalSetup: ["./tests/global-setup.ts"],
  },
});
