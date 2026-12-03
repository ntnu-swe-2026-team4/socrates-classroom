import type { Topic } from "./prompts/assemble";

export const TOPIC_RETRY_MS = 15_000;

export type TopicCache<T = Topic> =
  | { readonly kind: "empty" }
  | { readonly kind: "loaded"; readonly topic: T | null }
  | { readonly kind: "failed"; readonly retryAt: number };

export function emptyTopicCache<T = Topic>(): TopicCache<T> {
  return { kind: "empty" };
}

export function topicCached<T>(cache: TopicCache<T>, now: number): { topic: T | null; stale: boolean } {
  switch (cache.kind) {
    case "empty":
      return { topic: null, stale: true };
    case "loaded":
      return { topic: cache.topic, stale: false };
    case "failed":
      return { topic: null, stale: now >= cache.retryAt };
  }
}
