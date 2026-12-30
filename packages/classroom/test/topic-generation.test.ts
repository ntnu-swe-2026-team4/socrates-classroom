import { AxisSchema, TopicGenAxesSchema } from "@socrates/contract";
import { describe, expect, it } from "vitest";
import { mockTopics, topicDraftsFromGeneratedText, withGeneratedTopicIds } from "../src/services/background-tasks";

const base = { title: "T", statement: "S", prompts: ["P"] };
const axis = { name: "A", left: "L", right: "R" };

describe("topic generation axes (#1057)", () => {
  it("preserves validated axes and stamps axesSourceLang", () => {
    const drafts = withGeneratedTopicIds([{ ...base, axes: [axis] }], "en");
    expect(drafts).toHaveLength(1);
    expect(drafts[0]?.axes).toEqual([axis]);
    expect(drafts[0]?.sourceLang).toBe("en");
    expect(drafts[0]?.axesSourceLang).toBe("en");
  });

  it("falls back to empty axes when axes are missing or invalid", () => {
    const missing = withGeneratedTopicIds([base], "zh");
    expect(missing[0]?.axes).toEqual([]);
    expect(missing[0]?.axesSourceLang).toBe("zh");
    const invalid = withGeneratedTopicIds([{ ...base, axes: [{ name: "A", left: "", right: "R" }] }], "zh");
    expect(invalid[0]?.axes).toEqual([]);
    const tooMany = withGeneratedTopicIds(
      [{ ...base, axes: [axis, { ...axis, name: "B" }, { ...axis, name: "C" }, { ...axis, name: "D" }] }],
      "zh",
    );
    expect(tooMany[0]?.axes).toEqual([]);
  });

  it("parses model JSON with missing or invalid axes without failing generation", () => {
    const model = JSON.stringify({
      topics: [
        { ...base, title: "with axes", axes: [axis] },
        { ...base, title: "missing axes" },
        { ...base, title: "invalid axes", axes: [{ name: "x".repeat(41), left: "L", right: "R" }] },
      ],
    });
    const drafts = topicDraftsFromGeneratedText(model, "es");
    expect(drafts.map(({ axes }) => axes)).toEqual([[axis], [], []]);
    expect(drafts.map(({ axesSourceLang }) => axesSourceLang)).toEqual(["es", "es", "es"]);
  });

  it("mock provider returns valid 1-3 axes per candidate", () => {
    const topics = mockTopics("科技與隱私").topics;
    expect(topics).toHaveLength(3);
    for (const topic of topics) {
      expect(topic.axes.length).toBeGreaterThanOrEqual(1);
      expect(topic.axes.length).toBeLessThanOrEqual(3);
      expect(TopicGenAxesSchema.safeParse(topic.axes).success).toBe(true);
      for (const entry of topic.axes) expect(AxisSchema.safeParse(entry).success).toBe(true);
    }
    const drafts = withGeneratedTopicIds(topics, "zh");
    expect(drafts.every(({ axes }) => axes.length > 0)).toBe(true);
    expect(drafts.every(({ axesSourceLang }) => axesSourceLang === "zh")).toBe(true);
  });
});
