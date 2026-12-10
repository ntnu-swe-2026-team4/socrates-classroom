import { oc } from "@orpc/contract";
import { ClientConfigSchema } from "../../index";
import type { RestMeta } from "../base";

const exemptPublic: RestMeta = { gate: "exempt", auth: "public" };

export const metaContract = {
  config: {
    get: oc.route({ method: "GET", path: "/config" }).meta(exemptPublic).output(ClientConfigSchema),
  },
} as const;

export type MetaContract = typeof metaContract;
