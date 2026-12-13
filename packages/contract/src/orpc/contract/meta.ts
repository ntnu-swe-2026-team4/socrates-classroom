import { ClientConfigSchema } from "../../index";
import { publicOc } from "../base";

export const metaContract = {
  config: {
    get: publicOc.route({ method: "GET", path: "/config", summary: "Client feature configuration (report axes policy)", tags: ["meta"] }).output(ClientConfigSchema),
  },
} as const;

export type MetaContract = typeof metaContract;
