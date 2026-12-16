import { describe, expect, it } from "vitest";
import { buildWorkerConfig } from "../../cloudflare.config";

const config = (mode: "production" | "dev" | "development", localEnv: Record<string, string> = {}) => {
  const worker = buildWorkerConfig({ mode, localEnv, processEnv: {} });
  if (worker.env === undefined) throw new Error("Expected worker env bindings to be declared");
  return { ...worker, env: worker.env };
};

describe("cloudflare.config google oauth bindings", () => {
  it("production with unset GOOGLE_CLIENT_ID declares no GOOGLE_CLIENT_SECRET", () => {
    const worker = config("production");
    expect(worker.env.GOOGLE_CLIENT_ID).toMatchObject({ type: "text", value: "" });
    expect(worker.env.GOOGLE_CLIENT_SECRET).toBeUndefined();
  });

  it("production with GOOGLE_CLIENT_ID declares it with the required secret", () => {
    const worker = config("production", { GOOGLE_CLIENT_ID: "cid.apps.googleusercontent.com" });
    expect(worker.env.GOOGLE_CLIENT_ID).toMatchObject({
      type: "text",
      value: "cid.apps.googleusercontent.com",
    });
    expect(worker.env.GOOGLE_CLIENT_SECRET).toMatchObject({ type: "secret" });
  });

  it("dev mode with GOOGLE_CLIENT_ID declares GOOGLE_CLIENT_SECRET as a secret", () => {
    const worker = config("dev", { GOOGLE_CLIENT_ID: "dev-cid.apps.googleusercontent.com" });
    expect(worker.env.GOOGLE_CLIENT_ID).toMatchObject({
      type: "text",
      value: "dev-cid.apps.googleusercontent.com",
    });
    expect(worker.env.GOOGLE_CLIENT_SECRET).toMatchObject({ type: "secret" });
  });

  it("development with GOOGLE_CLIENT_ID keeps GOOGLE_CLIENT_SECRET optional text", () => {
    const worker = config("development", { GOOGLE_CLIENT_ID: "cid.apps.googleusercontent.com" });
    expect(worker.env.GOOGLE_CLIENT_SECRET).toMatchObject({ type: "text" });
  });

  it("development with unset GOOGLE_CLIENT_ID declares no GOOGLE_CLIENT_SECRET", () => {
    const worker = config("development");
    expect(worker.env.GOOGLE_CLIENT_SECRET).toBeUndefined();
  });

  it("facebook oauth bindings mirror the google pattern", () => {
    const withAppId = config("production", { FACEBOOK_APP_ID: "1234567890" });
    expect(withAppId.env.FACEBOOK_APP_ID).toMatchObject({ type: "text", value: "1234567890" });
    expect(withAppId.env.FACEBOOK_APP_SECRET).toMatchObject({ type: "secret" });

    const withoutAppId = config("production");
    expect(withoutAppId.env.FACEBOOK_APP_ID).toMatchObject({ type: "text", value: "" });
    expect(withoutAppId.env.FACEBOOK_APP_SECRET).toBeUndefined();
  });
});
