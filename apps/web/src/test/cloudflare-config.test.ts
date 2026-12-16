import { afterEach, describe, expect, it, vi } from "vitest";
import { aiBindingFor, default as cfConfig } from "../../cloudflare.config";

const durableObjectBindings = ["Chat", "SoloChat", "ClassroomEvents", "RateLimiter", "RoutingLedger"] as const;

const workflowBindings = ["REPORT_WORKFLOW"] as const;

describe("local Workers tracing", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("leaves traces off by default and ignores local opt-in for shared deployments", () => {
    vi.stubEnv("SOCRATES_LOCAL_TRACES", undefined);
    const local = cfConfig({ isPreview: false, mode: "development" }).worker;
    expect(local.observability.traces.enabled).toBe(false);
    vi.stubEnv("SOCRATES_LOCAL_TRACES", "true");
    for (const mode of ["dev", "production"]) {
      const { worker } = cfConfig({ isPreview: false, mode });
      expect(worker.observability.enabled).toBe(true);
      expect(worker.observability.traces.enabled).toBe(false);
      expect(worker.env.SOCRATES_LOCAL_TRACES).toBeUndefined();
    }
  });

  it("allows an explicit local mock run with no persisted traces or destinations", () => {
    vi.stubEnv("SOCRATES_LOCAL_TRACES", "true");
    vi.stubEnv("CF_REMOTE_AI", "false");
    vi.stubEnv("LLM_PROVIDER", "mock");
    vi.stubEnv("ENVIRONMENT", "dev");
    const { worker } = cfConfig({ isPreview: false, mode: "development" });
    expect(worker.observability).toMatchObject({
      enabled: true,
      redactQueryString: true,
      traces: { enabled: true, headSamplingRate: 1, persist: false, destinations: [] },
    });
    expect(worker.env.SOCRATES_LOCAL_TRACES).toMatchObject({ type: "text", value: "true" });
    expect(worker.env.AI).toBeUndefined();
    const preview = cfConfig({ isPreview: true, mode: "development" }).worker;
    expect(preview.observability.traces.enabled).toBe(false);
    expect(preview.env.SOCRATES_LOCAL_TRACES).toBeUndefined();
  });

  it.each([
    ["CF_REMOTE_AI", "true"],
    ["LLM_PROVIDER", "workers-ai"],
    ["ENVIRONMENT", "production"],
    ["SOCRATES_LOCAL_TRACES", "yes"],
  ])("blocks local trace capture when %s is %s", (name, value) => {
    vi.stubEnv("SOCRATES_LOCAL_TRACES", "true");
    vi.stubEnv(name, value);
    const { worker } = cfConfig({ isPreview: false, mode: "development" });
    expect(worker.observability.traces.enabled).toBe(false);
    expect(worker.env.SOCRATES_LOCAL_TRACES).toBeUndefined();
  });
});

describe("cloudflare config shape", () => {
  it("routes every path through the worker except hashed assets and Vite dev protocol paths, in production and dev (#720, #733)", () => {
    for (const mode of ["production", "dev"] as const) {
      const { assets } = cfConfig({ isPreview: false, mode }).worker;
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
      const { env } = cfConfig({ isPreview: false, mode }).worker;
      expect(env.ASSETS).toMatchObject({ type: "assets" });
    }
  });

  it("isolates remote dev server resources from production (#544)", () => {
    const prod = cfConfig({ isPreview: false, mode: "production" }).worker;
    const dev = cfConfig({ isPreview: false, mode: "dev" }).worker;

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
    const local = cfConfig({ isPreview: false, mode: "development" }).worker;
    expect(local.name).toBe("socrates-classroom");
    expect(local.env.DB).toMatchObject({ name: "socrates", id: "722c35f0-eceb-4ce4-9fea-a265852d71ac" });
    expect(local.env.ENVIRONMENT).toMatchObject({ type: "text", value: "dev" });
    expect(local.env.LLM_PROVIDER).toMatchObject({ type: "text", value: "mock" });
  });

  it("omits the unsimulatable AI binding from offline local dev so pnpm dev and CI e2e need zero Cloudflare credentials (#745)", () => {
    expect(cfConfig({ isPreview: false, mode: "development" }).worker.env.AI).toBeUndefined();
  });

  it("keeps the AI binding on every deployed mode and on remote-AI local dev", () => {
    expect(cfConfig({ isPreview: false, mode: "production" }).worker.env.AI).toBeDefined();
    expect(cfConfig({ isPreview: false, mode: "dev" }).worker.env.AI).toBeDefined();
    expect(aiBindingFor(false, false)).toMatchObject({ type: "ai" });
    expect(aiBindingFor(false, true)).toMatchObject({ type: "ai", dev: { remote: true } });
  });

  it("aiBindingFor is a pure offline-dev truth table", () => {
    expect(aiBindingFor(true, false)).toBeNull();
    expect(aiBindingFor(true, true)).toMatchObject({ type: "ai", dev: { remote: true } });
    expect(aiBindingFor(false, false)).toMatchObject({ type: "ai" });
    expect(aiBindingFor(false, true)).toMatchObject({ type: "ai", dev: { remote: true } });
  });
});
