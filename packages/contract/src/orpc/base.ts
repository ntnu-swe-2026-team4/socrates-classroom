import { oc, type AnyContractRouter, type ContractRouterClient } from "@orpc/contract";
import type { HttpAuth } from "./contract-base";

export type { RestContext, RestPrincipal } from "./context";
export { HTTP_ERROR_STATUS, isErrorCode } from "./errors";

export type RestClient<T extends AnyContractRouter> = ContractRouterClient<T>;

export interface RestMeta {
  readonly gate: "exempt" | "verified";
  readonly auth: HttpAuth;
}

const HTTP_AUTHS: readonly HttpAuth[] = ["public", "session", "user", "admin", "dev"];

export function isRestMeta(value: unknown): value is RestMeta {
  if (typeof value !== "object" || value === null) return false;
  const gate = Reflect.get(value, "gate");
  const auth = Reflect.get(value, "auth");
  return (gate === "exempt" || gate === "verified") && HTTP_AUTHS.some((candidate) => candidate === auth);
}

export const publicOc = oc.$meta<RestMeta>({ gate: "exempt", auth: "public" });
export const exemptSessionOc = oc.$meta<RestMeta>({ gate: "exempt", auth: "session" });
export const sessionOc = oc.$meta<RestMeta>({ gate: "verified", auth: "session" });
export const userOc = oc.$meta<RestMeta>({ gate: "verified", auth: "user" });
export const adminOc = oc.$meta<RestMeta>({ gate: "verified", auth: "admin" });
export const devOc = oc.$meta<RestMeta>({ gate: "exempt", auth: "dev" });
