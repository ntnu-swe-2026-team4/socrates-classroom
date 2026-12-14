import { execSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import { paraglideVitePlugin } from "@inlang/paraglide-js";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import { changelogVirtualPlugin } from "./dev/changelog-plugin.ts";
import { vadAssetsPlugin } from "./dev/vad-assets-plugin.ts";

function autoMigrate(): Plugin {
  return {
    name: "d1-auto-migrate",
    configureServer() {
      execSync("pnpm migrate", { stdio: "inherit", cwd: import.meta.dirname });
    },
  };
}

const DEV_SECRETS = [
  ["AUTH_SECRET", "login, register and every session path return 500"],
  ["BYOK_ENC_KEY", "teacher key endpoints (/settings/keys*) return 500"],
] as const;

function devSecretWarning(): Plugin {
  return {
    name: "dev-secret-warning",
    configureServer(server) {
      const warn = (env: Record<string, string | undefined>, source: string, note: string) => {
        const missing = DEV_SECRETS.filter(([key]) => !env[key]);
        if (missing.length === 0) return;
        const lines = missing.map(([key, effect]) => `  ${key} — ${effect}`).join("\n");
        server.config.logger.warn(
          `[dev] missing secrets in apps/web/${source}:${note}\n${lines}\n[dev] fix: openssl rand -base64 32, paste into apps/web/${source}, restart pnpm dev\n[dev] the UI and landing page still work without them.`,
        );
      };
      const devVarsPath = path.join(import.meta.dirname, ".dev.vars");
      if (existsSync(devVarsPath)) {
        warn(
          parseDotenv(readFileSync(devVarsPath, "utf8")),
          ".dev.vars",
          ' (it wholesale replaces the .env files — see docs/guides/deployment.md "Secrets")',
        );
        return;
      }
      warn({ ...loadEnv(server.config.mode, import.meta.dirname, ""), ...process.env }, ".env.local", "");
    },
  };
}

function parseDotenv(text: string): Record<string, string> {
  const env: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(line.trim());
    const key = match?.[1];
    if (match && key !== undefined) env[key] = (match[2] ?? "").trim().replace(/^["']|["']$/g, "");
  }
  return env;
}

function devNoIndexHeaders(): Plugin {
  let isRemoteDevBuild = false;
  return {
    name: "dev-noindex-headers",
    configResolved(config) {
      isRemoteDevBuild = config.command === "build" && config.mode === "dev";
    },
    writeBundle(options) {
      if (!isRemoteDevBuild || this.environment.name !== "client" || !options.dir) return;
      const headersPath = path.join(options.dir, "_headers");
      const current = existsSync(headersPath) ? readFileSync(headersPath, "utf8").trimEnd() : "";
      if (current.includes("X-Robots-Tag:")) return;
      const rule = "/*\n  X-Robots-Tag: noindex, nofollow\n";
      writeFileSync(headersPath, current ? `${current}\n\n${rule}` : rule);
    },
  };
}

export default defineConfig({
  assetsInclude: ["**/*.glb"],
  plugins: [
    tanstackRouter({ target: "react", autoCodeSplitting: true }),
    paraglideVitePlugin({ project: "./project.inlang", outdir: "./src/paraglide" }),
    react({ compiler: true }),
    tailwindcss(),
    changelogVirtualPlugin(),
    vadAssetsPlugin(),
    devSecretWarning(),
    autoMigrate(),
    devNoIndexHeaders(),
    cloudflare(),
  ],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  build: { target: "es2022" },
  server: { port: 5173, strictPort: true },
});
