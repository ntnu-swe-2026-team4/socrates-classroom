import { z } from "zod";

export function withLifecycle<Base extends z.ZodRawShape>(shape: Base) {
  return z.discriminatedUnion("status", [
    z.strictObject({ ...shape, status: z.literal("active"), finishedAt: z.null() }),
    z.strictObject({ ...shape, status: z.literal("finished"), finishedAt: z.iso.datetime() }),
  ]);
}
