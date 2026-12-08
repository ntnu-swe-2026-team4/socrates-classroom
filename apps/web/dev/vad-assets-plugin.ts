import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import type { Plugin } from "vite";

const VIRTUAL_ID = "virtual:socrates-vad-assets";
const RESOLVED_ID = `\0${VIRTUAL_ID}`;
const VAD_FILES = [
  { name: "vad.worklet.bundle.min.js", contentType: "text/javascript" },
  { name: "silero_vad_v6.onnx", contentType: "application/octet-stream" },
] as const;

export function vadAssetsPlugin(): Plugin {
  const require = createRequire(import.meta.url);
  const dist = path.dirname(require.resolve("@ricky0123/vad-web/dist/vad.worklet.bundle.min.js"));
  const files = VAD_FILES.map((file) => ({ ...file, source: readFileSync(path.join(dist, file.name)) }));
  const hash = createHash("sha256");
  for (const file of files) hash.update(file.source);
  const folder = `assets/vad-${hash.digest("hex").slice(0, 12)}/`;
  let base = "/";

  return {
    name: "socrates-vad-assets",
    configResolved(config) {
      base = config.base;
    },
    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_ID;
      return undefined;
    },
    load(id) {
      if (id !== RESOLVED_ID) return undefined;
      return `export const VAD_ASSET_BASE = ${JSON.stringify(`${base}${folder}`)};`;
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const file = files.find((candidate) => req.url === `${base}${folder}${candidate.name}`);
        if (!file) return next();
        res.setHeader("Content-Type", file.contentType);
        res.end(file.source);
      });
    },
    generateBundle() {
      if (this.environment.name !== "client") return;
      for (const file of files) {
        this.emitFile({ type: "asset", fileName: `${folder}${file.name}`, source: file.source });
      }
    },
  };
}
