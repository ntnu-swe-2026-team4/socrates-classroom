import { Hono } from "hono";
import type { BlankEnv, ExtractSchema } from "hono/types";
import type { createApi } from "./app";

const _rpc = new Hono<BlankEnv, ExtractSchema<ReturnType<typeof createApi>>>();
export type RpcApi = typeof _rpc;
