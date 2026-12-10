import type { AnyContractRouter, ContractRouterClient } from "@orpc/contract";
import type { HttpAuth } from "../http-manifest";

export type { RestContext, RestCookieOptions, RestPrincipal } from "./context";
export { HTTP_ERROR_STATUS, isErrorCode } from "./errors";

/** Typed client surface derived purely from a contract object. */
export type RestClient<T extends AnyContractRouter> = ContractRouterClient<T>;

/**
 * Per-procedure metadata carried on every REST contract. `gate: "exempt"`
 * marks the endpoint as exempt from the email-verified gate (the former
 * `VERIFICATION_BYPASS` string list); `auth` mirrors the manifest auth level
 * for routing middleware and documentation.
 */
export interface RestMeta {
  readonly gate: "exempt" | "verified";
  readonly auth: HttpAuth;
}
