import { env, withEnv } from "cloudflare:workers";
import { afterEach, beforeAll, expect, test, vi } from "vitest";

const register = vi.fn<() => void>();

beforeAll(async () => {
  const { default: worker } = await import("../src/index");
  const response = await worker.fetch(new Request("http://worker.test/health"), env);
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ ok: true });
});

afterEach(() => {
  register.mockReset();
  vi.restoreAllMocks();
});

async function start(bindings: Record<string, string>, useSdk = false) {
  vi.resetModules();
  const local = { ...env, ...bindings };
  await withEnv(local, async () => {
    const sdk = await import("agents/observability");
    const bridge = vi.spyOn(sdk, "experimental_registerOpenTelemetry");
    if (!useSdk) bridge.mockImplementation(register);
    const { default: worker } = await import("../src/index");
    for (const path of ["/health", "/health?check=second"]) {
      const response = await worker.fetch(new Request(`http://worker.test${path}`), env);
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ ok: true });
    }
    if (useSdk) expect(bridge).toHaveReturnedTimes(1);
  });
}

const tracing = { ENVIRONMENT: "dev", LLM_PROVIDER: "mock", SOCRATES_LOCAL_TRACES: "true" };

test("the installed SDK can register the native bridge in workerd", async () => {
  await start(tracing, true);
});

test("the local Worker registers the native bridge only once across requests", async () => {
  await start(tracing);
  expect(register).toHaveBeenCalledExactlyOnceWith();
});

test("registration failure keeps the Worker available without logging the underlying payload", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  register.mockImplementationOnce(() => {
    throw new Error("test payload");
  });
  await start(tracing);
  expect(register).toHaveBeenCalledOnce();
  expect(warn).toHaveBeenCalledWith("Local Workers tracing is unavailable");
  expect(JSON.stringify(warn.mock.calls)).not.toContain("test payload");
});

test.each([
  { ...tracing, SOCRATES_LOCAL_TRACES: "false" },
  { ...tracing, ENVIRONMENT: "production" },
  { ...tracing, LLM_PROVIDER: "workers-ai" },
  { ...tracing, AI: "bound" },
])("ordinary Worker startup does not install a tracing provider", async (bindings) => {
  await start(bindings);
  expect(register).not.toHaveBeenCalled();
});
