import { describe, expect, it } from "vitest";
import { emptyTopicCache, topicCached, TOPIC_RETRY_MS } from "../src/topic-cache";

describe("TopicCache", () => {
  it("starts empty and reloadable", () => {
    expect(topicCached(emptyTopicCache(), 1000)).toEqual({ topic: null, stale: true });
  });

  it("a loaded topic (or a topic-less activity) never goes stale", () => {
    const withTopic = { kind: "loaded", topic: { title: "t", statement: "s" } } as const;
    expect(topicCached(withTopic, 0)).toEqual({ topic: { title: "t", statement: "s" }, stale: false });
    const withoutTopic = { kind: "loaded", topic: null } as const;
    expect(topicCached(withoutTopic, Number.MAX_SAFE_INTEGER)).toEqual({ topic: null, stale: false });
  });

  it("a failed load returns no topic and goes stale only after the retry window", () => {
    const failed = { kind: "failed", retryAt: 5_000 } as const;
    expect(topicCached(failed, 4_999)).toEqual({ topic: null, stale: false });
    expect(topicCached(failed, 5_000)).toEqual({ topic: null, stale: true });
    expect(TOPIC_RETRY_MS).toBeGreaterThan(0);
  });
});
