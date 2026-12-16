import { afterEach, describe, expect, it, vi } from "vitest";
import { aiBindingFor, buildWorkerConfig, default as cfConfig } from "../../cloudflare.config";

const durableObjectBindings = ["Chat", "SoloChat", "ClassroomEvents", "RateLimiter", "RoutingLedger"] as const;

const workflowBindings = ["REPORT_WORKFLOW"] as const;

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

    for (const name of workflowBindings) {
      expect(dev.env[name]).toMatchObject({
        name: "socrates-classroom-dev-report",
        worker: "socrates-classroom-dev",
        exportName: "ReportWorkflow",
      });
      expect(prod.env[name]).toMatchObject({
        name: "socrates-classroom-report",
        worker: "socrates-classroom",
        exportName: "ReportWorkflow",
      });
    }

    expect(dev.env.PUBLIC_BASE_URL).toMatchObject({ type: "text", value: "https://dev.socrates.g36maid.dev" });
    expect(prod.env.PUBLIC_BASE_URL).toMatchObject({ type: "text", value: "https://socrates.g36maid.dev" });
    expect(dev.env.ENVIRONMENT).toMatchObject({ type: "text", value: "dev" });
    expect(prod.env.ENVIRONMENT).toMatchObject({ type: "text", value: "production" });
    expect(dev.env.LLM_PROVIDER).toMatchObject({ type: "text", value: "" });
  });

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
