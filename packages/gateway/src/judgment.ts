import { type JudgmentKind, JudgmentTaskSchema } from "@socrates/contract";
import { sharedEndpoint } from "./endpoint";
import type { LlmOneShot } from "./endpoint/contract";
import type { LlmEnv } from "./env";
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

export function judgmentGatewayOf(
  env: LlmEnv,
  oneShot: LlmOneShot | null = env.AI ? sharedEndpoint(env).oneShot : null,
): JudgmentGateway | null {
  if (!oneShot) return null;
  return createJudgmentGateway({
    run: (model, inputs) => oneShot.run(model, inputs),
    router: getRouter(env),
    models: oneShot.models.classifiers,
  });
}
