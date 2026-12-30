import { GatewayConfigSchema, type GatewayConfig } from "./gateway-schema";

// Generated from providers.config.yaml (build time); rerun scripts/gen-config.mjs after editing the YAML
const CONFIG = {
  "providers": {
    "workers-ai": {
      "kind": "binding",
      "models": [
        {
          "id": "@cf/zai-org/glm-5.3",
          "cost": "paid"
        },
        {
          "id": "@cf/deepseek-ai/deepseek-v4.1-flash-1017",
          "cost": "paid"
        },
        {
          "id": "@cf/zai-org/glm-4.7-flash",
          "cost": "free"
        }
      ]
    },
    "openrouter": {
      "kind": "openai-completions",
      "model": "z-ai/glm-5.3-flash",
      "baseUrl": "https://openrouter.ai/api/v1",
      "cost": "paid"
    },
    "glm": {
      "kind": "openai-completions",
      "model": "glm-4.6",
      "baseUrl": "https://api.z.ai/api/coding/paas/v4",
      "cost": "paid",
      "models": [
        {
          "id": "glm-4.6",
          "cost": "paid"
        },
        {
          "id": "glm-4.7",
          "cost": "paid"
        },
        {
          "id": "glm-5.3",
          "cost": "paid"
        },
        {
          "id": "glm-4.5-air",
          "cost": "paid"
        }
      ]
    }
  },
  "classifiers": {
    "emotion": "@cf/cloudflare/clef-flash",
    "violation": "@cf/cloudflare/clef-flash"
  },
  "judgment": {
    "provider": "workers-ai",
    "maxConcurrency": 20
  },
  "voice": {
    "stt": "@cf/openai/whisper-large-v3-turbo",
    "tts": "xai/grok-tts"
  },
  "report": {
    "studentAttempts": 2,
    "studentStepAttempts": 3,
    "studentStepBackoffMs": 5000,
    "classAttempts": 2,
    "repairRounds": 1,
    "alarmAttempts": 3,
    "alarmBackoffMs": 4000,
    "alarmTimeoutMs": 300000,
    "callTimeoutMs": 600000,
    "runTimeoutMs": 1800000,
    "stepTimeoutMs": 900000,
    "cleanupGraceMs": 30000,
    "finalizeTimeoutMs": 60000,
    "pseudonymPrefix": "學生",
    "axes": "both"
  },
  "teacherChain": {
    "maxConcurrency": 4
  },
  "adminChain": {
    "maxConcurrency": 4,
    "attestationFreshnessWeeks": 4
  },
  "defaults": {
    "availability": [
      {
        "provider": "workers-ai",
        "model": "@cf/zai-org/glm-5.3",
        "credential": "platform",
        "maxConcurrency": 20,
        "priority": 1
      },
      {
        "provider": "workers-ai",
        "model": "@cf/deepseek-ai/deepseek-v4.1-flash-1017",
        "credential": "platform",
        "maxConcurrency": 20,
        "priority": 2
      },
      {
        "provider": "workers-ai",
        "model": "@cf/zai-org/glm-4.7-flash",
        "credential": "platform",
        "maxConcurrency": 50,
        "priority": 3
      }
    ]
  },
  "chains": {
    "batch": {
      "availability": [
        {
          "provider": "workers-ai",
          "model": "@cf/zai-org/glm-5.3",
          "credential": "platform",
          "maxConcurrency": 2,
          "priority": 1
        },
        {
          "provider": "workers-ai",
          "model": "@cf/deepseek-ai/deepseek-v4.1-flash-1017",
          "credential": "platform",
          "maxConcurrency": 2,
          "priority": 2
        },
        {
          "provider": "workers-ai",
          "model": "@cf/zai-org/glm-4.7-flash",
          "credential": "platform",
          "maxConcurrency": 2,
          "priority": 3
        }
      ]
    }
  },
  "trafficClasses": {
    "interactive": {
      "availability": "defaults"
    },
    "judgment": {
      "availability": "classifiers"
    },
    "batch": {
      "availability": "batch"
    }
  }
} as unknown;

export const gatewayConfig: GatewayConfig = GatewayConfigSchema.parse(CONFIG);
