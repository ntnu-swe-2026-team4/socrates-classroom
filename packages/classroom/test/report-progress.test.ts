import { describe, expect, it } from "vitest";
import { JUDGMENT_KINDS, emptyJudgments, judgedCountOf } from "../src/report-pipeline";
import { reportProgressOf } from "../src/report-store";

describe("report progress percent", () => {
  it("keeps progress below 100 when 67 students are done but the class report is outstanding", () => {
    const completed = 67 * JUDGMENT_KINDS.length;
    expect(reportProgressOf(completed, completed + 1)).toBeLessThan(100);
  });

  it("maps completed units onto a bounded integer percentage", () => {
    expect(reportProgressOf(0, 10)).toBe(0);
    expect(reportProgressOf(1, 3)).toBe(33);
    expect(reportProgressOf(2, 3)).toBe(67);
    expect(reportProgressOf(10, 10)).toBe(100);
  });

  it("never leaves the representable range, even for degenerate totals", () => {
    expect(reportProgressOf(0, 0)).toBe(0);
    expect(reportProgressOf(1, 0)).toBe(0);
    expect(reportProgressOf(5, -2)).toBe(0);
    expect(reportProgressOf(-1, 10)).toBe(0);
    expect(reportProgressOf(11, 10)).toBe(100);
  });

  it("rounds to nearest instead of truncating", () => {
    expect(reportProgressOf(1, 8)).toBe(13);
    expect(reportProgressOf(3, 8)).toBe(38);
    expect(reportProgressOf(5, 8)).toBe(63);
  });
});

describe("judged unit counting", () => {
  it("counts zero for a fresh judgment set", () => {
    expect(judgedCountOf(emptyJudgments())).toBe(0);
  });

  it("sums completed judgments across all three kinds", () => {
    const judgments = emptyJudgments();
    judgments.analyses.p_1 = null;
    judgments.indicators.p_1 = null;
    judgments.indicators.p_2 = null;
    judgments.engagement.p_3 = null;
    expect(judgedCountOf(judgments)).toBe(4);
  });

  it("keeps the kinds that drive the workflow step names", () => {
    expect(JUDGMENT_KINDS).toEqual(["analyses", "indicators", "engagement"]);
  });
});
