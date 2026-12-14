import { describe, expect, it } from "vitest";
import { targetFromEnv, variantLabelOf } from "./targets";

const BASE_ENV = { EVAL_API_KEY: "key" };

describe("targetFromEnv", () => {
  it("returns null without an API key and never spends tokens", () => {
    expect(targetFromEnv({})).toBeNull();
    expect(targetFromEnv({ EVAL_API_KEY: "   " })).toBeNull();
  });

  it("rejects an unknown provider or model by name", () => {
    expect(() => targetFromEnv({ ...BASE_ENV, EVAL_PROVIDER: "no-such-provider" })).toThrow(/unknown EVAL_PROVIDER/);
    expect(() => targetFromEnv({ ...BASE_ENV, EVAL_MODEL: "no-such-model" })).toThrow(/does not list model/);
  });

  it("defaults to zai / glm-5.3-flash with low,high efforts and 3 repeats", () => {
    const target = targetFromEnv(BASE_ENV);
    if (!target) throw new Error("target expected");
    expect(target.providerId).toBe("zai");
    expect(target.modelId).toBe("glm-5.3-flash");
    expect(target.efforts).toEqual(["low", "high"]);
    expect(target.repeats).toBe(3);
    expect(target.suites).toEqual(["report", "socrates"]);
  });

  it("defaults the judge effort to high when EVAL_JUDGE_EFFORT is unset", () => {
    const target = targetFromEnv(BASE_ENV);
    if (!target) throw new Error("target expected");
    expect(target.judgeEffort).toBe("high");
  });

  it("keeps a valid explicit judge effort, falling back to high for invalid ones", () => {
    const low = targetFromEnv({ ...BASE_ENV, EVAL_JUDGE_EFFORT: "low" });
    if (!low) throw new Error("target expected");
    expect(low.judgeEffort).toBe("low");
    const max = targetFromEnv({ ...BASE_ENV, EVAL_JUDGE_EFFORT: "max" });
    if (!max) throw new Error("target expected");
    expect(max.judgeEffort).toBe("max");
    const invalid = targetFromEnv({ ...BASE_ENV, EVAL_JUDGE_EFFORT: "ultra" });
    if (!invalid) throw new Error("target expected");
    expect(invalid.judgeEffort).toBe("high");
  });

  it("parses explicit efforts, repeats and suites, dropping unknown efforts", () => {
    const target = targetFromEnv({
      ...BASE_ENV,
      EVAL_EFFORTS: "low, ultra, max",
      EVAL_REPEATS: "5",
      EVAL_SUITES: "report",
    });
    if (!target) throw new Error("target expected");
    expect(target.efforts).toEqual(["low", "max"]);
    expect(target.repeats).toBe(5);
    expect(target.suites).toEqual(["report"]);
  });

  it("labels variants as model@effort", () => {
    const target = targetFromEnv(BASE_ENV);
    if (!target) throw new Error("target expected");
    expect(variantLabelOf(target, "low")).toBe("glm-5.3-flash@low");
  });
});
