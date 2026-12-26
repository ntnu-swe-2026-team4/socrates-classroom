const port = process.env.E2E_PORT ?? "5173";

export const BASE_URL = process.env.E2E_BASE_URL ?? `http://localhost:${port}`;

export const E2E_SECRETS = {
  AUTH_SECRET: "e2e-fixture-auth-secret",
  BYOK_ENC_KEY: "e2e-fixture-byok-enc-key",
  SEED_TOKEN: "e2e-fixture-seed-token",
  FAUX_TOKENS_PER_SECOND: "60",
} as const;

export const E2E_SEED_TOKEN = E2E_SECRETS.SEED_TOKEN;
