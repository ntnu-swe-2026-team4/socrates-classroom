import { SoloJourneySchema, type SoloJourney } from "@socrates/contract";
import { z } from "zod";

const reviewed = SoloJourneySchema.options[1].shape;

export const SoloReviewSchema = z.union([
  SoloJourneySchema.options[0],
  SoloJourneySchema.options[1].omit({ journey: true }).extend({
    currentPosition: z.string().min(1).nullable(),
    turns: z.array(
      z.object({
        turn: reviewed.settledTurn,
        change: z
          .object({
            before: z.string().min(1).nullable(),
            after: z.string().min(1),
            prompt: z.string().min(1).nullable(),
          })
          .nullable(),
      }),
    ),
  }),
]);

export type SoloReview = z.infer<typeof SoloReviewSchema>;

interface SpokenMessage {
  role: "user" | "assistant";
  text: string;
  turn: number;
}

type Journey = Extract<SoloJourney, { sufficient: true }>["journey"];

const compact = (text: string) => text.replace(/\s+/gu, "");

export function coversEveryTurn(turns: ReadonlyArray<{ turn: number }>, spoken: number): boolean {
  const seen = new Set(turns.map((entry) => entry.turn));
  return turns.length === spoken && seen.size === spoken && turns.every((entry) => entry.turn <= spoken);
}

function askedBefore(messages: readonly SpokenMessage[], turn: number, prompt: string | null): string | null {
  if (!prompt) return null;
  const asked = messages.some(
    (message) =>
      message.role === "assistant" && message.turn === turn - 1 && compact(message.text).includes(compact(prompt)),
  );
  return asked ? prompt : null;
}

export function journeyOf(
  turns: Extract<SoloReview, { sufficient: true }>["turns"],
  messages: readonly SpokenMessage[],
): Journey {
  const journey: Journey = [];
  for (const { turn, change } of [...turns].sort((a, b) => a.turn - b.turn)) {
    if (!change) continue;
    const start = journey.length === 0;
    if (!start && (!change.before || compact(change.before) === compact(change.after))) continue;
    journey.push({ turn, stance: change.after, prompt: start ? null : askedBefore(messages, turn, change.prompt) });
  }
  return journey;
}
