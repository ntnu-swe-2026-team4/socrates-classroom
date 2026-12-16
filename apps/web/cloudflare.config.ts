import { loadEnv } from "vite";
import { bindings, defineConfig, exports, triggers } from "cf/config";

const TARGETS = {
  dev: {
    workerName: "socrates-classroom-dev",
    d1Name: "socrates-dev",
    d1Id: "e4fed291-86f6-4d49-a505-ee0b736fac0c",
    r2Name: "socrates-avatars-dev",
    domain: "dev.socrates.g36maid.dev",
    environment: "dev",
  },
  production: {
    workerName: "socrates-classroom",
    d1Name: "socrates",
    d1Id: "722c35f0-eceb-4ce4-9fea-a265852d71ac",
    r2Name: "socrates-avatars",
    domain: "socrates.g36maid.dev",
    environment: "production",
  },
} as const;

export function aiBindingFor(isLocalDev: boolean, remoteAi: boolean) {
  if (isLocalDev && !remoteAi) return null;
  return remoteAi ? bindings.ai({ dev: { remote: true } }) : bindings.ai({});
}

export default defineConfig(({ mode, isPreview }) => {
  const isLocalDev = mode === "development";
  const target = mode === "dev" ? TARGETS.dev : TARGETS.production;
  const local: Record<string, string | undefined> = isLocalDev ? loadEnv(mode, import.meta.dirname, "") : {};
  const environment = local.ENVIRONMENT || (isLocalDev ? "dev" : target.environment);
  const provider = local.LLM_PROVIDER ?? (isLocalDev ? "mock" : "");
  const remoteAi = local.CF_REMOTE_AI === "true" || process.env.CF_REMOTE_AI === "true";
  const traceLocal =
    isLocalDev &&
    !isPreview &&
    process.env.SOCRATES_LOCAL_TRACES === "true" &&
    environment === "dev" &&
    provider === "mock" &&
    !remoteAi;
  const text = (key: string, fallback: string) => bindings.text(local[key] ?? fallback);
  const googleClientId = local.GOOGLE_CLIENT_ID ?? process.env.GOOGLE_CLIENT_ID ?? "";
  const facebookAppId = local.FACEBOOK_APP_ID ?? process.env.FACEBOOK_APP_ID ?? "";
  const ai = aiBindingFor(isLocalDev, remoteAi);

  return {
    worker: {
      name: target.workerName,
      entrypoint: "../server/src/index.ts",
      compatibilityDate: "2026-11-01",
      compatibilityFlags: ["nodejs_compat"],
      observability: {
        enabled: true,
        ...(traceLocal ? { redactQueryString: true } : {}),
        traces: { enabled: traceLocal, headSamplingRate: traceLocal ? 1 : 0, persist: false, destinations: [] },
      },
      triggers: [triggers.scheduled({ schedule: "* * * * *" })],
      env: {
        ASSETS: bindings.assets(),
        DB: bindings.d1({ name: target.d1Name, id: target.d1Id }),
        AVATARS: bindings.r2({ name: target.r2Name }),
        ...(ai ? { AI: ai } : {}),
        Chat: bindings.durableObject({ worker: target.workerName, exportName: "Chat" }),
        SoloChat: bindings.durableObject({ worker: target.workerName, exportName: "SoloChat" }),
        ClassroomEvents: bindings.durableObject({ worker: target.workerName, exportName: "ClassroomEvents" }),
        REPORT_WORKFLOW: bindings.workflow({
          name: `${target.workerName}-report`,
          worker: target.workerName,
          exportName: "ReportWorkflow",
        }),
        RateLimiter: bindings.durableObject({ worker: target.workerName, exportName: "RateLimiter" }),
        RoutingLedger: bindings.durableObject({ worker: target.workerName, exportName: "RoutingLedger" }),
        PUBLIC_BASE_URL: text("PUBLIC_BASE_URL", `https://${target.domain}`),
        ENVIRONMENT: bindings.text(environment),
        LLM_PROVIDER: bindings.text(provider),
        ...(traceLocal ? { SOCRATES_LOCAL_TRACES: bindings.text("true") } : {}),
        SEED_TOKEN: bindings.secret(),
        TTS_MODEL: text("TTS_MODEL", "xai/grok-tts"),
        AUTH_SECRET: bindings.secret(),
        BYOK_ENC_KEY: bindings.secret(),
        GOOGLE_CLIENT_ID: bindings.text(googleClientId),
        ...(googleClientId
          ? {
              GOOGLE_CLIENT_SECRET: isLocalDev ? text("GOOGLE_CLIENT_SECRET", "") : bindings.secret(),
            }
          : {}),
        FACEBOOK_APP_ID: bindings.text(facebookAppId),
        ...(facebookAppId
          ? {
              FACEBOOK_APP_SECRET: isLocalDev ? text("FACEBOOK_APP_SECRET", "") : bindings.secret(),
            }
          : {}),
        ALERT_FROM_EMAIL: text("ALERT_FROM_EMAIL", "noreply@socrates.g36maid.dev"),
        ADMIN_ALERT_EMAIL: text("ADMIN_ALERT_EMAIL", ""),
        SEND_EMAIL: bindings.sendEmail(),
      },
      assets: {
        notFoundHandling: "single-page-application",
        runWorkerFirst: [
          "/*",
          "!/assets/*",
          "!/sounds/*",
          "!/story/*",
          "!/@vite/*",
          "!/@react-refresh",
          "!/@id/*",
          "!/@fs/*",
        ],
      },
      domains: [target.domain],
      exports: {
        Chat: exports.durableObject({ storage: "sqlite" }),
        ReportRunner: exports.durableObject({ state: "deleted" }),
        ReportWorkflow: exports.workflow({ name: `${target.workerName}-report` }),
        SoloChat: exports.durableObject({ storage: "sqlite" }),
        ClassroomEvents: exports.durableObject({ storage: "sqlite" }),
        RateLimiter: exports.durableObject({ storage: "sqlite" }),
        RoutingLedger: exports.durableObject({ storage: "sqlite" }),
      },
    },
  };
});
