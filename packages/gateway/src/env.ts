import type { Ai, D1Database } from "@cloudflare/workers-types";
import type { SendEmailBinding } from "@socrates/lib/mail-types";
import type { LlmLedgerNamespace } from "./endpoint/contract";

export interface LlmEnv {
  DB: D1Database;
  AI?: Ai;
  RoutingLedger?: LlmLedgerNamespace;
  BYOK_ENC_KEY?: string;
  LLM_PROVIDER?: string;
  DGX_BASE_URL?: string;
  FAUX_TOKENS_PER_SECOND?: string;
  SEND_EMAIL?: SendEmailBinding;
  ALERT_FROM_EMAIL?: string;
  ADMIN_ALERT_EMAIL?: string;
}
