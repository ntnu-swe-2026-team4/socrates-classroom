import { type JudgmentKind, JudgmentTaskSchema } from "@socrates/contract";
import { aiRunOf } from "./ai-run";
import type { LlmEnv } from "./env";
import { gatewayConfig } from "./gateway/config.gen";
import { classifyFailure } from "./gateway/failure-class";
import { getRouter, type Router } from "./gateway/router";

export class JudgmentUnavailableError extends Error {
  constructor() {
    super("judgment_unavailable");
    this.name = "JudgmentUnavailableError";
  }
}

export interface JudgmentGateway {
  readonly models: Readonly<Record<JudgmentKind, string>>;
  run(kind: JudgmentKind, task: unknown): Promise<unknown>;
}

export interface JudgmentGatewayPorts {
  readonly run: (model: string, inputs: Record<string, unknown>) => Promise<unknown>;
  readonly router: Pick<Router, "pick" | "settle">;
  readonly models: Readonly<Record<JudgmentKind, string>>;
}

function errorMessageOf(error: unknown): string {
  if (error instanceof Error) return error.message;
  return typeof error === "string" ? error : "";
}

export function createJudgmentGateway(ports: JudgmentGatewayPorts): JudgmentGateway {
  return {
    models: ports.models,
    async run(kind, task) {
      const parsed = JudgmentTaskSchema.parse(task);
      const model = ports.models[kind];
      const decision = await ports.router.pick("judgment", (entry) => entry.model === model, []);
      if (!decision) throw new JudgmentUnavailableError();
      try {
        const result = await ports.run(decision.model, parsed);
        await ports.router.settle(decision, "ok");
        return result;
      } catch (error) {
        const { failureClass, retryAfterMs } = classifyFailure({ errorMessage: errorMessageOf(error) });
        await ports.router.settle(decision, failureClass, retryAfterMs);
        throw error;
      }
    },
  };
}

const sharedByEnv = new WeakMap<LlmEnv, JudgmentGateway | null>();

export function judgmentGatewayOf(env: LlmEnv): JudgmentGateway | null {
  const existing = sharedByEnv.get(env);
  if (existing !== undefined) return existing;
  const gateway = env.AI
    ? createJudgmentGateway({
        run: aiRunOf(env.AI),
        router: getRouter(env),
        models: gatewayConfig.classifiers,
      })
    : null;
  sharedByEnv.set(env, gateway);
  return gateway;
}
