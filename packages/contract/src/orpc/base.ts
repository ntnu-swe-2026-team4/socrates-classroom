import { oc, type AnyContractRouter, type ContractRouterClient } from "@orpc/contract";
import type { HttpAuth, RateLimitPolicy } from "./contract-base";

export type { RestContext, RestPrincipal } from "./context";
export { HTTP_ERROR_STATUS, isErrorCode } from "./errors";

export type RestClient<T extends AnyContractRouter> = ContractRouterClient<T>;

export type { RateLimitPolicy } from "./contract-base";
export { noLimit, perCaller, perIp, perUser } from "./contract-base";

export interface RestMeta {
  readonly gate: "exempt" | "verified" | "claimed";
  readonly auth: HttpAuth;
  readonly rateLimit: RateLimitPolicy;
}

const HTTP_AUTHS: readonly HttpAuth[] = ["public", "session", "user", "admin", "dev"];

export function isRateLimitPolicy(value: unknown): value is RateLimitPolicy {
  if (typeof value !== "object" || value === null) return false;
  const kind = Reflect.get(value, "kind");
  if (kind === "perIp" || kind === "perUser" || kind === "perCaller") {
    const name = Reflect.get(value, "name");
    const limit = Reflect.get(value, "limit");
    return typeof name === "string" && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) && typeof limit === "number" && limit >= 1;
  }
  if (kind === "none") return typeof Reflect.get(value, "reason") === "string" && Reflect.get(value, "reason") !== "";
  return false;
}

export function isRestMeta(value: unknown): value is RestMeta {
  if (typeof value !== "object" || value === null) return false;
  const gate = Reflect.get(value, "gate");
  const auth = Reflect.get(value, "auth");
  if (
    !(
      (gate === "exempt" || gate === "verified" || gate === "claimed") &&
      HTTP_AUTHS.some((candidate) => candidate === auth)
    )
  )
    return false;
  return isRateLimitPolicy(Reflect.get(value, "rateLimit"));
}

const metaOf = (gate: "exempt" | "verified" | "claimed", auth: HttpAuth, rateLimit: RateLimitPolicy): RestMeta => ({
  gate,
  auth,
  rateLimit,
});

export const publicOc = (rateLimit: RateLimitPolicy) => oc.$meta<RestMeta>(metaOf("exempt", "public", rateLimit));
export const exemptSessionOc = (rateLimit: RateLimitPolicy) =>
  oc.$meta<RestMeta>(metaOf("exempt", "session", rateLimit));
export const sessionOc = (rateLimit: RateLimitPolicy) => oc.$meta<RestMeta>(metaOf("verified", "session", rateLimit));
export const userOc = (rateLimit: RateLimitPolicy) => oc.$meta<RestMeta>(metaOf("verified", "user", rateLimit));
export const claimedOc = (rateLimit: RateLimitPolicy) => oc.$meta<RestMeta>(metaOf("claimed", "user", rateLimit));
export const adminOc = (rateLimit: RateLimitPolicy) => oc.$meta<RestMeta>(metaOf("verified", "admin", rateLimit));
export const devOc = (rateLimit: RateLimitPolicy) => oc.$meta<RestMeta>(metaOf("exempt", "dev", rateLimit));
