import { decryptKey } from "./auth-crypto";
import { one } from "./db/d1";
import type { Env } from "./env";
import { PROVIDER_ENV_NAMES } from "./llm/endpoint/adapter";
import {
  ADMIN_CREDENTIAL_PREFIX,
  TEACHER_CREDENTIAL_PREFIX,
  isAdminCredential,
  isTeacherCredential,
} from "./gateway/router";
import { recordKeyedUsage } from "./gateway/usage";
import { createEndpoint } from "./llm/endpoint/adapter";
import type { LlmEndpoint, LlmEndpointPorts } from "./llm/endpoint/contract";
import { keyedLegsOf } from "./pi/credentials";

interface KeyRow {
  key_enc: string;
}

const sharedByEnv = new WeakMap<Env, LlmEndpoint>();

export function portsOf(env: Env): LlmEndpointPorts {
  return {
    get mode() {
      return env.LLM_PROVIDER === "mock" ? ("mock" as const) : ("live" as const);
    },
    get ai() {
      return env.AI ?? null;
    },
    get dgxBaseUrl() {
      return env.DGX_BASE_URL ?? undefined;
    },
    get fauxTokensPerSecond() {
      return env.FAUX_TOKENS_PER_SECOND ? Number(env.FAUX_TOKENS_PER_SECOND) : undefined;
    },
    get ledger() {
      return env.RoutingLedger ?? null;
    },
    keyedMembersOf: (teacherId) => keyedLegsOf(env, teacherId),
    recordKeyedUsage: (decided, sample) => recordKeyedUsage(env, decided, sample),
    keyOf: async (member) => {
      const row = isTeacherCredential(member.credential)
        ? await one<KeyRow>(
            env.DB,
            "SELECT key_enc FROM teacher_keys WHERE user_id = $uid AND provider_id = $pid AND disabled_by IS NULL",
            {
              uid: member.credential.slice(TEACHER_CREDENTIAL_PREFIX.length),
              pid: member.provider,
            },
          )
        : isAdminCredential(member.credential)
          ? await one<KeyRow>(
              env.DB,
              "SELECT key_enc FROM admin_keys WHERE id = $id AND provider_id = $pid AND zdr_status = 'approved'",
              {
                id: member.credential.slice(ADMIN_CREDENTIAL_PREFIX.length),
                pid: member.provider,
              },
            )
          : null;
      if (!row) return null;
      return decryptKey(env, row.key_enc);
    },
    envSecretOf: (name) => {
      if (!PROVIDER_ENV_NAMES.has(name)) return undefined;
      const value = Reflect.get(env, name);
      return typeof value === "string" ? value : undefined;
    },
  };
}

export function sharedEndpoint(env: Env): LlmEndpoint {
  let endpoint = sharedByEnv.get(env);
  if (!endpoint) {
    endpoint = createEndpoint(portsOf(env));
    sharedByEnv.set(env, endpoint);
  }
  return endpoint;
}
