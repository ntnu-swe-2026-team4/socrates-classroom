import { describe, expect, it } from "vitest";
import { TopicDraftSchema, TopicGenAxesSchema, TopicGenSchema } from "../src/index";

const base = { title: "T", statement: "S", prompts: ["P"] };
const axis = { name: "A", left: "L", right: "R" };

describe("topic generation schemas (#1057)", () => {
  it("accepts optional axes and axesSourceLang on generated candidates", () => {
    const parsed = TopicGenSchema.parse({
      topics: [{ ...base, axes: [axis], axesSourceLang: "en" }, base],
    });
    expect(parsed.topics[0]?.axes).toEqual([axis]);
    expect(parsed.topics[0]?.axesSourceLang).toBe("en");
    expect(parsed.topics[1]?.axes).toBeUndefined();
    expect(parsed.topics[1]?.axesSourceLang).toBeUndefined();
  });

  it("validates axes against AxisSchema and the 1-3 bound", () => {
    expect(TopicGenAxesSchema.safeParse([axis]).success).toBe(true);
    expect(TopicGenAxesSchema.safeParse([]).success).toBe(false);
    expect(
      TopicGenAxesSchema.safeParse([axis, { ...axis, name: "B" }, { ...axis, name: "C" }, { ...axis, name: "D" }])
        .success,
    ).toBe(false);
    expect(TopicGenAxesSchema.safeParse([{ name: "x".repeat(41), left: "L", right: "R" }]).success).toBe(false);
    expect(
      TopicGenSchema.safeParse({ topics: [{ ...base, axes: [{ name: "A", left: "", right: "R" }] }] }).success,
    ).toBe(false);
    expect(TopicGenSchema.safeParse({ topics: [{ ...base, axesSourceLang: "xx" }] }).success).toBe(false);
  });

  it("bounds draft axes to AXES_MAX while allowing empty axes", () => {
    const draft = { id: "gen_1", title: "T", statement: "S", prompts: [], axes: [] };
    expect(TopicDraftSchema.safeParse(draft).success).toBe(true);
    expect(
      TopicDraftSchema.safeParse({
        ...draft,
        axes: [axis, { ...axis, name: "B" }, { ...axis, name: "C" }, { ...axis, name: "D" }],
      }).success,
    ).toBe(false);
    expect(TopicDraftSchema.safeParse({ ...draft, axes: [axis], axesSourceLang: "ja" }).success).toBe(true);
  });
});
