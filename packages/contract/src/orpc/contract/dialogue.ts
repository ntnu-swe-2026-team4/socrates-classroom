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
      get: publicOc
        .route({
          method: "GET",
          path: "/solo/guest",
          summary: "Current guest solo trial session, or null",
          tags: ["solo"],
        })
        .output(GuestSoloSessionSchema.nullable()),
      start: publicOc
        .route({
          method: "POST",
          path: "/solo/guest",
          summary: "Start or resume a guest solo trial session (zero sign-up, platform-only routing)",
          tags: ["solo"],
          successDescription: "Guest solo session",
        })
        .input(GuestSoloStartInputSchema)
        .output(GuestSoloSessionSchema),
    },
    threads: {
      list: userOc
        .route({
          method: "GET",
          path: "/solo/threads",
          summary: "Solo chat threads of the current user",
          tags: ["solo"],
        })
        .output(z.array(SoloThreadSchema)),
      create: userOc
        .route({
          method: "POST",
          path: "/solo/threads",
          successStatus: 201,
          summary: "Create a solo chat thread",
          tags: ["solo"],
          successDescription: "Thread created",
        })
        .input(SoloThreadCreateInputSchema)
        .output(SoloThreadSchema),
      find: userOc
        .route({
          method: "GET",
          path: "/solo/threads/{id}",
          summary: "One solo chat thread",
          tags: ["solo"],
          successDescription: "Thread",
        })
        .input(z.object({ id: z.string() }))
        .output(SoloThreadSchema),
      rename: userOc
        .route({
          method: "PATCH",
          path: "/solo/threads/{id}",
          summary: "Rename a solo chat thread",
          tags: ["solo"],
          successDescription: "Updated thread",
        })
        .input(SoloThreadUpdateInputSchema.extend({ id: z.string() }))
        .output(SoloThreadSchema),
      remove: userOc
        .route({
          method: "DELETE",
          path: "/solo/threads/{id}",
          successStatus: 204,
          summary: "Delete a solo chat thread",
          tags: ["solo"],
        })
        .input(z.object({ id: z.string() }))
        .output(z.void()),
    },
  },
  lookup: {
    explain: sessionOc
      .route({
        method: "POST",
        path: "/lookup",
        summary: "Look up a term (profile-generated markdown explanation)",
        tags: ["dialogue"],
        successDescription: "Markdown explanation",
      })
      .input(LookupInputSchema)
      .output(TermExplanationSchema),
  },
  voice: {
    stt: sessionOc
      .route({
        method: "POST",
        path: "/stt",
        summary: "Speech-to-text (multipart form `audio` file)",
        tags: ["voice"],
        successDescription: "Transcript",
        spec: (current) => ({
          ...current,
          requestBody: {
            required: true,
            content: {
              "multipart/form-data": {
                schema: {
                  type: "object",
                  properties: { audio: { type: "string", format: "binary", description: "Audio recording (≤15MB)" } },
                  required: ["audio"],
                },
              },
            },
          },
        }),
      })
      .input(z.object({ audio: z.instanceof(File) }))
      .output(SttResultSchema),
    tts: sessionOc
      .route({ method: "POST", path: "/tts", summary: "Text-to-speech (binary audio response)", tags: ["voice"] })
      .input(TtsInputSchema)
      .output(z.instanceof(ReadableStream<Uint8Array>)),
  },
} as const;

export type DialogueContract = typeof dialogueContract;
