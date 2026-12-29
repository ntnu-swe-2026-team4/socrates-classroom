import { describe, expect, it } from "vitest";
import {
  TOPIC_BATCH_MAX,
  TopicBatchCopyInputSchema,
  TopicBatchCopyResultSchema,
  TopicListQuerySchema,
} from "../src/index";

const topic = {
  id: "t_1",
  classroomId: "c_1",
  title: "題",
  statement: "述",
  prompts: [],
  axes: [],
};

describe("personal topic library schemas", () => {
  it("accepts an absent or explicit topic list scope", () => {
    expect(TopicListQuerySchema.parse({})).toEqual({});
    expect(TopicListQuerySchema.parse({ scope: "personal" })).toEqual({ scope: "personal" });
    expect(TopicListQuerySchema.parse({ scope: "system" })).toEqual({ scope: "system" });
    expect(TopicListQuerySchema.safeParse({ scope: "classroom" }).success).toBe(false);
  });

  it("bounds the batch copy input to non-empty unique-capable topic ids", () => {
    expect(TopicBatchCopyInputSchema.parse({ classroomId: "c_1", topicIds: ["t_1"] })).toEqual({
      classroomId: "c_1",
      topicIds: ["t_1"],
    });
    expect(TopicBatchCopyInputSchema.safeParse({ classroomId: "c_1", topicIds: [] }).success).toBe(false);
    expect(TopicBatchCopyInputSchema.safeParse({ classroomId: "", topicIds: ["t_1"] }).success).toBe(false);
    expect(
      TopicBatchCopyInputSchema.safeParse({
        classroomId: "c_1",
        topicIds: Array.from({ length: TOPIC_BATCH_MAX + 1 }, (_, index) => `t_${index}`),
      }).success,
    ).toBe(false);
  });

  it("parses the batch copy result envelope with topic snapshots and a created count", () => {
    expect(TopicBatchCopyResultSchema.parse({ topics: [topic], created: 1 })).toEqual({
      topics: [topic],
      created: 1,
    });
    expect(TopicBatchCopyResultSchema.safeParse({ topics: [topic], created: -1 }).success).toBe(false);
    expect(TopicBatchCopyResultSchema.safeParse({ topics: [topic] }).success).toBe(false);
  });
});
