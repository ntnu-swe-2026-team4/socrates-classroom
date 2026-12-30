import { z } from "zod";
import { supportsTools, WORKERS_AI_PROVIDER } from "../tool-support";

export const ProviderKindSchema = z.enum(["openai-completions", "binding"]);

export const ProviderModelSchema = z
  .object({
    id: z.string().min(1),
    cost: z.enum(["free", "paid"]).optional(),
    reasoning: z.boolean().optional(),
    input: z.array(z.enum(["text", "image"])).optional(),
    contextWindow: z.number().int().min(1).optional(),
    maxTokens: z.number().int().min(1).optional(),
  })
  .strict();

export const ProviderSchema = z
  .object({
    kind: ProviderKindSchema,
    model: z.string().optional(),
    baseUrl: z.string().optional(),
    baseUrlEnv: z.string().optional(),
    compat: z.record(z.string(), z.union([z.string(), z.boolean(), z.number()])).optional(),
    models: z.array(ProviderModelSchema).optional(),
    cost: z.enum(["free", "paid"]).optional(),
  })
  .strict()
  .superRefine((def, ctx) => {
    if (def.kind === "openai-completions" && !def.baseUrl && !def.baseUrlEnv) {
      ctx.addIssue({ code: "custom", message: "openai-completions provider needs baseUrl or baseUrlEnv" });
    }
  });

export const AvailabilityEntrySchema = z
  .object({
    provider: z.string(),
    model: z.string().optional(),
    credential: z.enum(["platform"]).or(z.string().regex(/^teacher:|^admin:/)),
    maxConcurrency: z.number().int().min(0),
    priority: z.number().int(),
    providerMaxConcurrency: z.number().int().min(1).max(100).nullable().optional(),
    rpmLimit: z.number().int().min(1).max(10000).nullable().optional(),
    estimatedCostUsd: z.number().min(0).optional(),
    keyHeadroomUsd: z.number().min(0).nullable().optional(),
    legHeadroomUsd: z.number().min(0).nullable().optional(),
  })
  .strict();

export const AvailabilityChainSchema = z
  .object({
    availability: z.array(AvailabilityEntrySchema),
  })
  .strict();

export const TrafficClassAvailabilitySchema = z.union([z.string().min(1), z.array(AvailabilityEntrySchema)]);

export const TrafficClassSchema = z
  .object({
    availability: TrafficClassAvailabilitySchema,
  })
  .strict();

export const BindingModelSchema = z
  .string()
  .min(1)
  .regex(
    /^(?:@cf\/[a-z0-9-]+\/[a-z0-9._-]+|[a-z][a-z0-9-]*\/[a-z0-9._-]+)$/i,
    "must be a Workers AI binding model id like @cf/org/model or a partner model id like xai/grok-tts",
  );

export const GatewayConfigSchema = z
  .object({
    providers: z.record(z.string(), ProviderSchema),
    classifiers: z.object({
      emotion: BindingModelSchema,
      violation: BindingModelSchema,
    }),
    judgment: z
      .object({
        provider: z.string().min(1),
        maxConcurrency: z.number().int().min(1).max(10000),
      })
      .strict()
      .optional(),
    voice: z.object({
      stt: BindingModelSchema,
      tts: BindingModelSchema,
    }),
    report: z.object({
      studentAttempts: z.number().int().min(1),
      studentStepAttempts: z.number().int().min(1),
      studentStepBackoffMs: z.number().int().min(0),
      classAttempts: z.number().int().min(1),
      repairRounds: z.number().int().min(0),
      alarmAttempts: z.number().int().min(1),
      alarmBackoffMs: z.number().int().min(0),
      alarmTimeoutMs: z.number().int().min(1000),
      callTimeoutMs: z.number().int().min(1000),
      runTimeoutMs: z.number().int().min(1000),
      stepTimeoutMs: z.number().int().min(1000),
      cleanupGraceMs: z.number().int().min(1000),
      finalizeTimeoutMs: z.number().int().min(1000),
      pseudonymPrefix: z.string().min(1),
      axes: z.enum(["teacher", "ai", "both"]),
    }),
    teacherChain: z.object({
      maxConcurrency: z.number().int().min(1).max(100),
    }),
    adminChain: z.object({
      maxConcurrency: z.number().int().min(1).max(100),
      attestationFreshnessWeeks: z.number().int().min(1).max(520),
    }),
    defaults: z.object({ availability: z.array(AvailabilityEntrySchema) }),
    chains: z.record(z.string(), AvailabilityChainSchema).default({}),
    trafficClasses: z.record(z.string(), TrafficClassSchema),
  })
  .strict()
  .superRefine((config, ctx) => {
    if (config.report.callTimeoutMs > config.report.stepTimeoutMs) {
      ctx.addIssue({
        code: "custom",
        path: ["report", "callTimeoutMs"],
        message: "callTimeoutMs must not exceed stepTimeoutMs",
      });
    }
    if (config.report.stepTimeoutMs > config.report.runTimeoutMs) {
      ctx.addIssue({
        code: "custom",
        path: ["report", "stepTimeoutMs"],
        message: "stepTimeoutMs must not exceed runTimeoutMs",
      });
    }
    const classifierModels = Object.values(config.classifiers);
    const validateAvailability = (
      entries: readonly AvailabilityEntry[],
      path: readonly (string | number)[],
      allowClassifierModels: boolean,
    ): void => {
      entries.forEach((entry, index) => {
        const def = config.providers[entry.provider];
        if (!def) {
          ctx.addIssue({
            code: "custom",
            message: `availability[${index}] references unknown provider "${entry.provider}"`,
            path: [...path, index, "provider"],
          });
          return;
        }
        const model = entry.model ?? providerModelOf(def);
        const offered = def.model
          ? [def.model, ...(def.models?.map((m) => m.id) ?? [])]
          : (def.models?.map((m) => m.id) ?? []);
        const known = def.kind === "binding" && allowClassifierModels ? [...offered, ...classifierModels] : offered;
        if (!model || !known.includes(model)) {
          ctx.addIssue({
            code: "custom",
            message: `availability[${index}] model "${model}" is not offered by provider "${entry.provider}"`,
            path: [...path, index, "model"],
          });
        } else if (def.kind === "binding" && !supportsTools(WORKERS_AI_PROVIDER, model)) {
          ctx.addIssue({
            code: "custom",
            message: `availability[${index}] model "${model}" cannot call tools (#670)`,
            path: [...path, index, "model"],
          });
        }
      });
    };
    validateAvailability(config.defaults.availability, ["defaults", "availability"], false);
    for (const [name, chain] of Object.entries(config.chains)) {
      if (name === "defaults" || name === "classifiers") {
        ctx.addIssue({
          code: "custom",
          message: `chain name "${name}" collides with a reserved availability target`,
          path: ["chains", name],
        });
        continue;
      }
      validateAvailability(chain.availability, ["chains", name, "availability"], false);
    }
    for (const [trafficClass, definition] of Object.entries(config.trafficClasses)) {
      const target = definition.availability;
      if (target === "defaults") continue;
      if (target === "classifiers") {
        if (config.judgment === undefined) {
          ctx.addIssue({
            code: "custom",
            message: `trafficClasses.${trafficClass} needs a judgment provider configuration`,
            path: ["trafficClasses", trafficClass, "availability"],
          });
        }
        continue;
      }
      if (Array.isArray(target)) {
        validateAvailability(target, ["trafficClasses", trafficClass, "availability"], true);
        continue;
      }
      if (!Object.hasOwn(config.chains, target)) {
        ctx.addIssue({
          code: "custom",
          message: `traffic class "${trafficClass}" references unknown availability chain "${target}"`,
          path: ["trafficClasses", trafficClass, "availability"],
        });
      }
    }
    if (config.judgment !== undefined) {
      const def = config.providers[config.judgment.provider];
      if (!def) {
        ctx.addIssue({
          code: "custom",
          message: `judgment provider "${config.judgment.provider}" is not configured`,
          path: ["judgment", "provider"],
        });
      } else if (def.kind !== "binding") {
        ctx.addIssue({
          code: "custom",
          message: `judgment provider "${config.judgment.provider}" must be a binding provider`,
          path: ["judgment", "provider"],
        });
      }
    }
  });

export type GatewayConfig = z.infer<typeof GatewayConfigSchema>;
export type AvailabilityEntry = z.infer<typeof AvailabilityEntrySchema>;

export interface LedgerKey {
  provider: string;
  model: string;
  credential: string;
}

export const providerModelOf = (providerDef: z.infer<typeof ProviderSchema>): string =>
  providerDef.model ?? providerDef.models?.[0]?.id ?? "";

export const ledgerKey = (entry: AvailabilityEntry, providerDef: z.infer<typeof ProviderSchema>): LedgerKey => ({
  provider: entry.provider,
  model: entry.model ?? providerModelOf(providerDef),
  credential: entry.credential,
});
