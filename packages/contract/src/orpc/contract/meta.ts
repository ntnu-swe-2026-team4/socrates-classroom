import { ClientConfigSchema } from "../../index";
import { publicOc } from "../base";

export const metaContract = {
  config: {
    get: publicOc.route({ method: "GET", path: "/config" }).output(ClientConfigSchema),
  },
} as const;

export type MetaContract = typeof metaContract;
