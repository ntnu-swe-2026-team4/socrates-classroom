import { oc } from "@orpc/contract";
import { z } from "zod";
import {
  GuestSoloSessionSchema,
  GuestSoloStartInputSchema,
  LookupInputSchema,
  SoloThreadCreateInputSchema,
  SoloThreadSchema,
  SoloThreadUpdateInputSchema,
  SttResultSchema,
  TermExplanationSchema,
  TtsInputSchema,
} from "../../index";
import type { RestMeta } from "../base";

const exemptPublic: RestMeta = { gate: "exempt", auth: "public" };
const sessionAuth: RestMeta = { gate: "verified", auth: "session" };
const userAuth: RestMeta = { gate: "verified", auth: "user" };

export const dialogueContract = {
  solo: {
    guest: {
      get: oc
        .route({ method: "GET", path: "/solo/guest" })
        .meta(exemptPublic)
        .output(GuestSoloSessionSchema.nullable()),
      start: oc
        .route({ method: "POST", path: "/solo/guest" })
        .meta(exemptPublic)
        .input(GuestSoloStartInputSchema)
        .output(GuestSoloSessionSchema),
    },
    threads: {
      list: oc.route({ method: "GET", path: "/solo/threads" }).meta(userAuth).output(z.array(SoloThreadSchema)),
      create: oc
        .route({ method: "POST", path: "/solo/threads", successStatus: 201 })
        .meta(userAuth)
        .input(SoloThreadCreateInputSchema)
        .output(SoloThreadSchema),
      find: oc
        .route({ method: "GET", path: "/solo/threads/{id}" })
        .meta(userAuth)
        .input(z.object({ id: z.string() }))
        .output(SoloThreadSchema),
      rename: oc
        .route({ method: "PATCH", path: "/solo/threads/{id}" })
        .meta(userAuth)
        .input(SoloThreadUpdateInputSchema.extend({ id: z.string() }))
        .output(SoloThreadSchema),
      remove: oc
        .route({ method: "DELETE", path: "/solo/threads/{id}" })
        .meta(userAuth)
        .input(z.object({ id: z.string() }))
        .output(z.void()),
    },
  },
  lookup: {
    explain: oc
      .route({ method: "POST", path: "/lookup" })
      .meta(sessionAuth)
      .input(LookupInputSchema)
      .output(TermExplanationSchema),
  },
  voice: {
    stt: oc
      .route({ method: "POST", path: "/stt" })
      .meta(sessionAuth)
      .input(z.object({ audio: z.instanceof(File) }))
      .output(SttResultSchema),
    tts: oc
      .route({ method: "POST", path: "/tts" })
      .meta(sessionAuth)
      .input(TtsInputSchema)
      .output(z.instanceof(ReadableStream<Uint8Array>)),
  },
} as const;

export type DialogueContract = typeof dialogueContract;
