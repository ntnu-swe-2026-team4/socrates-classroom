import type { Topic } from "./prompts/assemble";

export const TOPIC_RETRY_MS = 15_000;

export type TopicCache =
  | { readonly kind: "empty" }
  | { readonly kind: "loaded"; readonly topic: Topic | null }
  | { readonly kind: "failed"; readonly retryAt: number };

export function emptyTopicCache(): TopicCache {
  return { kind: "empty" };
}

export function topicCached(cache: TopicCache, now: number): { topic: Topic | null; stale: boolean } {
  switch (cache.kind) {
    case "empty":
      return { topic: null, stale: true };
    case "loaded":
      return { topic: cache.topic, stale: false };
    case "failed":
      return { topic: null, stale: now >= cache.retryAt };
  }
}
