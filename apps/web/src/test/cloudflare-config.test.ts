import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SECURITY_HEADERS } from "@socrates/contract";
import { DialoguePromptModeSchema } from "@socrates/contract/prompt-mode";
import { afterEach, describe, expect, it, vi } from "vitest";
import { aiBindingFor, buildWorkerConfig, default as cfConfig } from "../../cloudflare.config";

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function headersRuleFor(urlPattern: string): Map<string, string> {
  const text = readFileSync(path.join(webRoot, "public", "_headers"), "utf8");
  const rules = new Map<string, Map<string, string>>();
  let current: string | null = null;
  for (const line of text.split("\n")) {
    if (!line.trim()) {
      current = null;
      continue;
    }
    if (/^\s/.test(line)) {
      const [name, ...rest] = line.trim().split(": ");
      if (current === null || name === undefined || rest.length === 0)
        throw new Error(`malformed _headers line: ${line}`);
      rules.get(current)?.set(name, rest.join(": "));
      continue;
    }
    current = line.trim();
    rules.set(current, new Map());
  }
  const rule = rules.get(urlPattern);
  if (!rule) throw new Error(`no _headers rule for ${urlPattern}`);
  return rule;
}

function themeBootstrapScriptOf(html: string, origin: string): string {
  const match = html.match(/<script id="theme-bootstrap">([\s\S]*?)<\/script>/);
  if (!match?.[1]) throw new Error(`no #theme-bootstrap inline script found in ${origin}`);
  return match[1];
}

function builtShellPath(): string | null {
  const root = path.join(webRoot, ".cloudflare", "output");
  if (!existsSync(root)) return null;
  for (const version of readdirSync(root)) {
    const workers = path.join(root, version, "workers");
    if (!existsSync(workers)) continue;
    for (const worker of readdirSync(workers)) {
      const candidate = path.join(workers, worker, "assets", "index.html");
      if (existsSync(candidate)) return candidate;
    }
  }
  return null;
}

const durableObjectBindings = ["Chat", "SoloChat", "ClassroomEvents", "RateLimiter", "RoutingLedger"] as const;

const workflowBindings = [
  { name: "REPORT_WORKFLOW", suffix: "report", exportName: "ReportWorkflow" },
  { name: "SOLO_REPORT_WORKFLOW", suffix: "solo-report", exportName: "SoloReportWorkflow" },
] as const;

const config = (
  mode: "production" | "dev" | "development",
  localEnv: Record<string, string> = {},
  processEnv: Record<string, string> = {},
  isPreview = false,
) => {
  const worker = buildWorkerConfig({ mode, localEnv, processEnv, isPreview });
  if (worker.env === undefined) throw new Error("Expected worker env bindings to be declared");
  return { ...worker, env: worker.env };
};

describe("local Workers tracing", () => {
  const optIn = { SOCRATES_LOCAL_TRACES: "true" };

  const expectOff = (worker: ReturnType<typeof config>) => {
    expect(worker.observability).toMatchObject({
      enabled: true,
      traces: { enabled: false, headSamplingRate: 0, persist: false, destinations: [] },
    });
    expect(worker.env.SOCRATES_LOCAL_TRACES).toBeUndefined();
  };

  it("leaves traces off by default and ignores local opt-in for shared deployments", () => {
    expectOff(config("development"));
    expectOff(config("development", optIn));
    expectOff(config("dev", {}, optIn));
    expectOff(config("production", {}, optIn));
  });

  it("allows an explicit local mock run with no persisted traces or destinations", () => {
    const worker = config("development", {}, optIn);
    expect(worker.observability).toMatchObject({
      enabled: true,
      redactQueryString: true,
      traces: { enabled: true, headSamplingRate: 1, persist: false, destinations: [] },
    });
    expect(worker.env.SOCRATES_LOCAL_TRACES).toMatchObject({ type: "text", value: "true" });
    expect(worker.env.AI).toBeUndefined();
    expectOff(config("development", {}, optIn, true));
  });

  it("blocks capture when remote AI is enabled by either source", () => {
    expectOff(config("development", { CF_REMOTE_AI: "true" }, optIn));
    expectOff(config("development", {}, { ...optIn, CF_REMOTE_AI: "true" }));
  });

  it("blocks capture on a real provider", () => {
    expectOff(config("development", { LLM_PROVIDER: "workers-ai" }, optIn));
  });

  it("blocks capture outside the dev environment", () => {
    expectOff(config("development", { ENVIRONMENT: "production" }, optIn));
  });

  it("requires a literal true flag", () => {
    expectOff(config("development", {}, { SOCRATES_LOCAL_TRACES: "yes" }));
  });
});

describe("cloudflare config shape", () => {
  it("routes every path through the worker except hashed assets and Vite dev protocol paths, in production and dev (#720, #733)", () => {
    for (const mode of ["production", "dev"] as const) {
      const { assets } = config(mode);
      expect(assets?.notFoundHandling).toBe("single-page-application");
      expect(assets?.runWorkerFirst).toEqual([
        "/*",
        "!/assets/*",
        "!/sounds/*",
        "!/story/*",
        "!/@vite/*",
        "!/@react-refresh",
        "!/@id/*",
        "!/@fs/*",
      ]);
    }
  });

  it("declares the ASSETS binding so the worker can fetch the shell (#720)", () => {
    for (const mode of ["production", "dev"] as const) {
      const { env } = config(mode);
      expect(env.ASSETS).toMatchObject({ type: "assets" });
    }
  });

  it("isolates remote dev server resources from production (#544)", () => {
    const prod = config("production");
    const dev = config("dev");

    expect(dev.name).toBe("socrates-classroom-dev");
    expect(prod.name).toBe("socrates-classroom");
    expect(dev.domains).toEqual(["dev.socrates.g36maid.dev"]);
    expect(prod.domains).toEqual(["socrates.g36maid.dev"]);

    expect(dev.env.DB).toMatchObject({ name: "socrates-dev", id: "e4fed291-86f6-4d49-a505-ee0b736fac0c" });
    expect(prod.env.DB).toMatchObject({ name: "socrates", id: "722c35f0-eceb-4ce4-9fea-a265852d71ac" });
    expect(dev.env.DB).not.toEqual(prod.env.DB);

    expect(dev.env.AVATARS).toMatchObject({ name: "socrates-avatars-dev" });
    expect(prod.env.AVATARS).toMatchObject({ name: "socrates-avatars" });

    for (const name of durableObjectBindings) {
      expect(dev.env[name]).toMatchObject({ worker: "socrates-classroom-dev", exportName: name });
      expect(prod.env[name]).toMatchObject({ worker: "socrates-classroom", exportName: name });
    }

    for (const { name, suffix, exportName } of workflowBindings) {
      expect(dev.env[name]).toMatchObject({
        name: `socrates-classroom-dev-${suffix}`,
        worker: "socrates-classroom-dev",
        exportName,
      });
      expect(prod.env[name]).toMatchObject({
        name: `socrates-classroom-${suffix}`,
        worker: "socrates-classroom",
        exportName,
      });
    }

    expect(dev.env.PUBLIC_BASE_URL).toMatchObject({ type: "text", value: "https://dev.socrates.g36maid.dev" });
    expect(prod.env.PUBLIC_BASE_URL).toMatchObject({ type: "text", value: "https://socrates.g36maid.dev" });
    expect(dev.env.ENVIRONMENT).toMatchObject({ type: "text", value: "dev" });
    expect(prod.env.ENVIRONMENT).toMatchObject({ type: "text", value: "production" });
    expect(dev.env.LLM_PROVIDER).toMatchObject({ type: "text", value: "" });
  });

  it.each(["development", "dev", "production"] as const)(
    "uses modes in %s with an explicit legacy rollback",
    (mode) => {
      expect(config(mode).env.SOCRATES_PROMPT_MODE).toMatchObject({
        type: "text",
        value: DialoguePromptModeSchema.parse(undefined),
      });
      for (const value of DialoguePromptModeSchema.unwrap().options) {
        expect(config(mode, {}, { SOCRATES_PROMPT_MODE: value }).env.SOCRATES_PROMPT_MODE).toMatchObject({
          type: "text",
          value,
        });
      }
    },
  );

  it.each(["LEGACY", "legcy", "legacy ", "", "other"])(
    "rejects invalid SOCRATES_PROMPT_MODE %j before deployment",
    (value) => {
      const env = { SOCRATES_PROMPT_MODE: value };
      const message = /SOCRATES_PROMPT_MODE.*modes.*legacy/;
      expect(() => config("development", env, { SOCRATES_PROMPT_MODE: "legacy" })).toThrow(message);
      expect(() => config("dev", {}, env)).toThrow(message);
      expect(() => config("production", {}, env)).toThrow(message);
    },
  );

  it("keeps local development mode bound to local D1 id and mock LLM defaults", () => {
    const local = config("development");
    expect(local.name).toBe("socrates-classroom");
    expect(local.env.DB).toMatchObject({ name: "socrates", id: "722c35f0-eceb-4ce4-9fea-a265852d71ac" });
    expect(local.env.ENVIRONMENT).toMatchObject({ type: "text", value: "dev" });
    expect(local.env.LLM_PROVIDER).toMatchObject({ type: "text", value: "mock" });
  });

  it("omits the unsimulatable AI binding from offline local dev so pnpm dev and CI e2e need zero Cloudflare credentials (#745)", () => {
    expect(config("development").env.AI).toBeUndefined();
  });

  it("keeps the AI binding on every deployed mode and on remote-AI local dev", () => {
    expect(config("production").env.AI).toBeDefined();
    expect(config("dev").env.AI).toBeDefined();
    expect(config("development", {}, { CF_REMOTE_AI: "true" }).env.AI).toBeDefined();
    expect(aiBindingFor(false, false)).toMatchObject({ type: "ai" });
    expect(aiBindingFor(false, true)).toMatchObject({ type: "ai", dev: { remote: true } });
  });

  it("aiBindingFor is a pure offline-dev truth table", () => {
    expect(aiBindingFor(true, false)).toBeNull();
    expect(aiBindingFor(true, true)).toMatchObject({ type: "ai", dev: { remote: true } });
    expect(aiBindingFor(false, false)).toMatchObject({ type: "ai" });
    expect(aiBindingFor(false, true)).toMatchObject({ type: "ai", dev: { remote: true } });
  });

  it("applies the contract security headers to every static asset response (#739)", () => {
    for (const mode of ["production", "dev"] as const) {
      const { assets } = config(mode);
      expect(assets?.notFoundHandling).toBe("single-page-application");
      const wildcard = headersRuleFor("/*");
      for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
        expect(wildcard.get(name), `${mode} ${name}`).toBe(value);
      }
    }
  });

  it("allows the inline theme-bootstrap script by its exact sha256 hash (#739)", () => {
    const script = themeBootstrapScriptOf(readFileSync(path.join(webRoot, "index.html"), "utf8"), "index.html");
    const hash = createHash("sha256").update(script, "utf8").digest("base64");
    const csp = headersRuleFor("/*").get("Content-Security-Policy");
    expect(csp).toBe(SECURITY_HEADERS["Content-Security-Policy"]);
    expect(csp).toContain(`'sha256-${hash}'`);
  });

  it("allows the theme-bootstrap script in the built shell after Vite transforms (#739)", (context) => {
    const built = builtShellPath();
    if (built === null) {
      if (process.env.CI) throw new Error("no built shell found — build before running vitest");
      return context.skip();
    }
    const script = themeBootstrapScriptOf(readFileSync(built, "utf8"), built);
    const hash = createHash("sha256").update(script, "utf8").digest("base64");
    const csp = headersRuleFor("/*").get("Content-Security-Policy");
    expect(csp, built).toContain(`'sha256-${hash}'`);
  });

  it("keeps hashed assets on their immutable cache rule alongside the security headers (#739)", () => {
    expect(headersRuleFor("/assets/*").get("Cache-Control")).toBe("public, max-age=31536000, immutable");
    expect(headersRuleFor("/story/*").get("Cache-Control")).toBe("public, max-age=31536000, immutable");
  });

  it("applies local env file values over local development defaults (#735)", () => {
    const local = config("development", {
      LLM_PROVIDER: "real",
      PUBLIC_BASE_URL: "http://localhost:5173",
      ENVIRONMENT: "custom",
    });
    expect(local.env.LLM_PROVIDER).toMatchObject({ type: "text", value: "real" });
    expect(local.env.PUBLIC_BASE_URL).toMatchObject({ type: "text", value: "http://localhost:5173" });
    expect(local.env.ENVIRONMENT).toMatchObject({ type: "text", value: "custom" });
  });

  it("applies local env file values over production defaults (#735)", () => {
    const prod = config("production", { TTS_MODEL: "other/tts", LLM_PROVIDER: "real" });
    expect(prod.env.TTS_MODEL).toMatchObject({ type: "text", value: "other/tts" });
    expect(prod.env.LLM_PROVIDER).toMatchObject({ type: "text", value: "real" });
  });

  it("keeps AI local unless CF_REMOTE_AI is true in either env source (#735)", () => {
    expect(config("dev").env.AI).toMatchObject({ type: "ai" });
    expect(config("dev", { CF_REMOTE_AI: "true" }).env.AI).toMatchObject({ type: "ai", dev: { remote: true } });
    expect(config("dev", {}, { CF_REMOTE_AI: "true" }).env.AI).toMatchObject({ type: "ai", dev: { remote: true } });
    expect(config("dev", { CF_REMOTE_AI: "false" }).env.AI).toMatchObject({ type: "ai" });
    expect(config("development", { CF_REMOTE_AI: "true" }).env.AI).toMatchObject({ type: "ai", dev: { remote: true } });
  });

  it("binds the language guard knobs from local and process env with empty defaults (#867)", () => {
    for (const mode of ["production", "dev"] as const) {
      const { env } = config(mode);
      expect(env.LANGUAGE_GUARD_WINDOW_UNITS).toMatchObject({ type: "text", value: "" });
      expect(env.LANGUAGE_GUARD_MAX_FOREIGN_SHARE).toMatchObject({ type: "text", value: "" });
      expect(env.LANGUAGE_GUARD_MAX_RETRIES).toMatchObject({ type: "text", value: "" });
    }
    const local = config("development", {
      LANGUAGE_GUARD_WINDOW_UNITS: "80",
      LANGUAGE_GUARD_MAX_FOREIGN_SHARE: "0.5",
      LANGUAGE_GUARD_MAX_RETRIES: "4",
    });
    expect(local.env.LANGUAGE_GUARD_WINDOW_UNITS).toMatchObject({ type: "text", value: "80" });
    expect(local.env.LANGUAGE_GUARD_MAX_FOREIGN_SHARE).toMatchObject({ type: "text", value: "0.5" });
    expect(local.env.LANGUAGE_GUARD_MAX_RETRIES).toMatchObject({ type: "text", value: "4" });
    const process = config("production", {}, { LANGUAGE_GUARD_WINDOW_UNITS: "120" });
    expect(process.env.LANGUAGE_GUARD_WINDOW_UNITS).toMatchObject({ type: "text", value: "120" });
  });

  it("falls back from local env to process env for oauth client ids (#735)", () => {
    const fromProcess = config("production", {}, { GOOGLE_CLIENT_ID: "cid.apps.googleusercontent.com" });
    expect(fromProcess.env.GOOGLE_CLIENT_ID).toMatchObject({
      type: "text",
      value: "cid.apps.googleusercontent.com",
    });
    expect(fromProcess.env.GOOGLE_CLIENT_SECRET).toMatchObject({ type: "secret" });

    const localWins = config(
      "production",
      { GOOGLE_CLIENT_ID: "local-cid.apps.googleusercontent.com" },
      { GOOGLE_CLIENT_ID: "process-cid.apps.googleusercontent.com" },
    );
    expect(localWins.env.GOOGLE_CLIENT_ID).toMatchObject({
      type: "text",
      value: "local-cid.apps.googleusercontent.com",
    });
  });
});

describe("cloudflare.config default export", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("keeps local tracing off during preview even with an explicit development opt-in", () => {
    vi.stubEnv("SOCRATES_LOCAL_TRACES", "true");
    vi.stubEnv("LLM_PROVIDER", "mock");
    vi.stubEnv("ENVIRONMENT", "dev");
    vi.stubEnv("CF_REMOTE_AI", "false");

    const local = cfConfig({ isPreview: false, mode: "development" }).worker;
    expect(local?.observability?.traces).toMatchObject({ enabled: true });
    const preview = cfConfig({ isPreview: true, mode: "development" }).worker;
    expect(preview?.observability?.traces).toMatchObject({ enabled: false, headSamplingRate: 0 });
    expect(preview?.env?.SOCRATES_LOCAL_TRACES).toBeUndefined();
  });

  it("wraps the worker config for cf CLI without reading local env files in remote modes (#735)", () => {
    vi.stubEnv("GOOGLE_CLIENT_ID", undefined);
    vi.stubEnv("FACEBOOK_APP_ID", undefined);
    const { worker } = cfConfig({ isPreview: false, mode: "dev" });
    expect(worker?.name).toBe("socrates-classroom-dev");
    expect(worker?.env?.DB).toMatchObject({ name: "socrates-dev", id: "e4fed291-86f6-4d49-a505-ee0b736fac0c" });
    expect(worker?.env?.LLM_PROVIDER).toMatchObject({ type: "text", value: "" });
    expect(worker).toEqual(buildWorkerConfig({ mode: "dev", localEnv: {}, processEnv: process.env }));
  });
});
