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
import { publicOc, sessionOc, userOc } from "../base";

export const dialogueContract = {
  solo: {
    guest: {
      get: publicOc.route({ method: "GET", path: "/solo/guest" }).output(GuestSoloSessionSchema.nullable()),
      start: publicOc
        .route({ method: "POST", path: "/solo/guest" })
        .input(GuestSoloStartInputSchema)
        .output(GuestSoloSessionSchema),
    },
    threads: {
      list: userOc.route({ method: "GET", path: "/solo/threads" }).output(z.array(SoloThreadSchema)),
      create: userOc
        .route({ method: "POST", path: "/solo/threads", successStatus: 201 })
        .input(SoloThreadCreateInputSchema)
        .output(SoloThreadSchema),
      find: userOc
        .route({ method: "GET", path: "/solo/threads/{id}" })
        .input(z.object({ id: z.string() }))
        .output(SoloThreadSchema),
      rename: userOc
        .route({ method: "PATCH", path: "/solo/threads/{id}" })
        .input(SoloThreadUpdateInputSchema.extend({ id: z.string() }))
        .output(SoloThreadSchema),
      remove: userOc
        .route({ method: "DELETE", path: "/solo/threads/{id}", successStatus: 204 })
        .input(z.object({ id: z.string() }))
        .output(z.void()),
    },
  },
  lookup: {
    explain: sessionOc
      .route({ method: "POST", path: "/lookup" })
      .input(LookupInputSchema)
      .output(TermExplanationSchema),
  },
  voice: {
    stt: sessionOc
      .route({ method: "POST", path: "/stt" })
      .input(z.object({ audio: z.instanceof(File) }))
      .output(SttResultSchema),
    tts: sessionOc
      .route({ method: "POST", path: "/tts" })
      .input(TtsInputSchema)
      .output(z.instanceof(ReadableStream<Uint8Array>)),
  },
} as const;

export type DialogueContract = typeof dialogueContract;
