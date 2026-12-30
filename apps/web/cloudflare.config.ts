import { loadEnv } from "vite";
import type { DialoguePromptMode } from "@socrates/contract/prompt-mode";
import { bindings, defineConfig, exports, triggers, type WorkerConfig } from "cf/config";

type Env = Record<string, string | undefined>;

type WorkerConfigInput = {
  mode: string | undefined;
  localEnv: Env;
  isPreview?: boolean;
  processEnv: Env;
};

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

function promptModeFor(value: string = "modes"): DialoguePromptMode {
  if (value === "modes" || value === "legacy") return value;
  throw new Error("SOCRATES_PROMPT_MODE must be modes or legacy");
}

export function aiBindingFor(isLocalDev: boolean, remoteAi: boolean) {
  if (isLocalDev && !remoteAi) return null;
  return remoteAi ? bindings.ai({ dev: { remote: true } }) : bindings.ai({});
}

export const buildWorkerConfig = ({
  mode,
  localEnv,
  processEnv,
  isPreview = false,
}: WorkerConfigInput): WorkerConfig => {
  const isLocalDev = mode === "development";
  const target = mode === "dev" ? TARGETS.dev : TARGETS.production;
  const text = (key: string, fallback: string) => bindings.text(localEnv[key] ?? fallback);
  const optionalText = (key: string) => bindings.text(localEnv[key] ?? processEnv[key] ?? "");
  const promptMode = promptModeFor(localEnv.SOCRATES_PROMPT_MODE ?? processEnv.SOCRATES_PROMPT_MODE);
  const googleClientId = localEnv.GOOGLE_CLIENT_ID ?? processEnv.GOOGLE_CLIENT_ID ?? "";
  const facebookAppId = localEnv.FACEBOOK_APP_ID ?? processEnv.FACEBOOK_APP_ID ?? "";
  const remoteAi = localEnv.CF_REMOTE_AI === "true" || processEnv.CF_REMOTE_AI === "true";
  const environment = localEnv.ENVIRONMENT || (isLocalDev ? "dev" : target.environment);
  const provider = localEnv.LLM_PROVIDER ?? (isLocalDev ? "mock" : "");
  const traceLocal =
    isLocalDev &&
    !isPreview &&
    processEnv.SOCRATES_LOCAL_TRACES === "true" &&
    environment === "dev" &&
    provider === "mock" &&
    !remoteAi;
  const ai = aiBindingFor(isLocalDev, remoteAi);

  return {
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
      SOLO_REPORT_WORKFLOW: bindings.workflow({
        name: `${target.workerName}-solo-report`,
        worker: target.workerName,
        exportName: "SoloReportWorkflow",
      }),
      RateLimiter: bindings.durableObject({ worker: target.workerName, exportName: "RateLimiter" }),
      RoutingLedger: bindings.durableObject({ worker: target.workerName, exportName: "RoutingLedger" }),
      PUBLIC_BASE_URL: text("PUBLIC_BASE_URL", `https://${target.domain}`),
      ENVIRONMENT: bindings.text(environment),
      LLM_PROVIDER: bindings.text(provider),
      ...(traceLocal ? { SOCRATES_LOCAL_TRACES: bindings.text("true") } : {}),
      SOCRATES_PROMPT_MODE: bindings.text(promptMode),
      FAUX_TOKENS_PER_SECOND: text("FAUX_TOKENS_PER_SECOND", ""),
      SEED_TOKEN: bindings.secret(),
      TTS_MODEL: text("TTS_MODEL", "xai/grok-tts"),
      LANGUAGE_GUARD_WINDOW_UNITS: optionalText("LANGUAGE_GUARD_WINDOW_UNITS"),
      LANGUAGE_GUARD_MAX_FOREIGN_SHARE: optionalText("LANGUAGE_GUARD_MAX_FOREIGN_SHARE"),
      LANGUAGE_GUARD_MAX_RETRIES: optionalText("LANGUAGE_GUARD_MAX_RETRIES"),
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
      SoloReportWorkflow: exports.workflow({ name: `${target.workerName}-solo-report` }),
      SoloChat: exports.durableObject({ storage: "sqlite" }),
      ClassroomEvents: exports.durableObject({ storage: "sqlite" }),
      RateLimiter: exports.durableObject({ storage: "sqlite" }),
      RoutingLedger: exports.durableObject({ storage: "sqlite" }),
    },
  };
};

export default defineConfig(({ mode, isPreview }) => ({
  worker: buildWorkerConfig({
    mode,
    isPreview,
    localEnv: mode === "development" ? loadEnv(mode, import.meta.dirname, "") : {},
    processEnv: process.env,
  }),
}));
