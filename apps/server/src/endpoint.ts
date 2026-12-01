import { decryptKey } from "./llm/secret-box";
import { one } from "./kernel/d1";
import type { Env } from "./env";
import {
  ADMIN_CREDENTIAL_PREFIX,
  isAdminCredential,
  isTeacherCredential,
  TEACHER_CREDENTIAL_PREFIX,
} from "./llm/gateway/router";
import { recordKeyedUsage } from "./llm/gateway/usage";
import { createEndpoint, PROVIDER_ENV_NAMES } from "./llm/endpoint/adapter";
import type { LlmCredentialRef, LlmEndpoint, LlmEndpointPorts, LlmUsageSample } from "./llm/endpoint/contract";
import { keyedLegsOf } from "./llm/credentials";

interface KeyRow {
  key_enc: string;
}

const sharedByEnv = new WeakMap<Env, LlmEndpoint>();

export function portsOf(env: Env): LlmEndpointPorts {
  const common = {
    ledger: env.RoutingLedger ?? null,
    keyedMembersOf: (teacherId: string | null) => keyedLegsOf(env, teacherId),
    recordKeyedUsage: (decided: LlmCredentialRef, sample: LlmUsageSample) => recordKeyedUsage(env, decided, sample),
    keyOf: async (ref: LlmCredentialRef) => {
      if (isTeacherCredential(ref.credential)) {
        const row = await one<KeyRow>(
          env.DB,
          "SELECT key_enc FROM teacher_keys WHERE user_id = $uid AND provider_id = $pid AND disabled_by IS NULL",
          { uid: ref.credential.slice(TEACHER_CREDENTIAL_PREFIX.length), pid: ref.provider },
        );
        return row ? decryptKey(env, row.key_enc) : null;
      }
      if (isAdminCredential(ref.credential)) {
        const row = await one<KeyRow>(
          env.DB,
          "SELECT key_enc FROM admin_keys WHERE id = $id AND provider_id = $pid AND zdr_status = 'approved'",
          { id: ref.credential.slice(ADMIN_CREDENTIAL_PREFIX.length), pid: ref.provider },
        );
        return row ? decryptKey(env, row.key_enc) : null;
      }
      return null;
    },
    envSecretOf: (name: string) => {
      if (!PROVIDER_ENV_NAMES.has(name)) return undefined;
      const value = Reflect.get(env, name);
      return typeof value === "string" ? value : undefined;
    },
  };
  if (env.LLM_PROVIDER === "mock") {
    return {
      ...common,
      mode: "mock",
      ai: env.AI ?? null,
      fauxTokensPerSecond: env.FAUX_TOKENS_PER_SECOND ? Number(env.FAUX_TOKENS_PER_SECOND) : undefined,
    };
  }
  if (!env.AI) throw new Error("AI binding is not configured; set LLM_PROVIDER=mock for offline dev");
  return { ...common, mode: "live", ai: env.AI };
}

export function sharedEndpoint(env: Env): LlmEndpoint {
  let endpoint = sharedByEnv.get(env);
  if (!endpoint) {
    endpoint = createEndpoint(portsOf(env));
    sharedByEnv.set(env, endpoint);
  }
  return endpoint;
}
