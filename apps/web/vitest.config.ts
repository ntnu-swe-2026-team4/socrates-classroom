import { fileURLToPath } from "node:url";
import path from "node:path";
import { defineConfig } from "vitest/config";
import { changelogVirtualPlugin } from "./dev/changelog-plugin.ts";
import { vadAssetsPlugin } from "./dev/vad-assets-plugin.ts";

export default defineConfig({
  plugins: [changelogVirtualPlugin(), vadAssetsPlugin()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
  },
  resolve: {
    alias: {
      "@": path.resolve(path.dirname(fileURLToPath(import.meta.url)), "./src"),
    },
  },
});
