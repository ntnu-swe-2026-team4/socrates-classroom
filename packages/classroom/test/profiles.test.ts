import { describe, expect, it } from "vitest";
import { CLASSROOM_PROFILES, classroomProfileRegistry } from "../src/profiles";
import {
  reportSubmitAxesExtension,
  reportSubmitEngagementExtension,
  reportSubmitExtension,
  reportSubmitIndicatorsExtension,
  SUBMIT_CLASS_AXES_REPORT,
  SUBMIT_CLASS_REPORT,
  SUBMIT_STUDENT_ANALYSIS,
  SUBMIT_STUDENT_ENGAGEMENT,
  SUBMIT_STUDENT_INDICATORS,
} from "../src/extensions/report-submit";

describe("classroom profiles (#113: role definitions, models resolved by gateway)", () => {
  it("profiles table: role fields correct (zero model hardcode)", () => {
    expect(CLASSROOM_PROFILES["topic-gen"].trafficClass).toBe("batch");
    expect(CLASSROOM_PROFILES["student-report"].extensions).toEqual(["report-submit"]);
    expect(CLASSROOM_PROFILES["class-report"].extensions).toEqual(["report-submit"]);
    expect(reportSubmitExtension.tools?.map((tool) => tool.name)).toEqual([
      SUBMIT_STUDENT_ANALYSIS,
      SUBMIT_CLASS_REPORT,
    ]);
    expect(reportSubmitAxesExtension.tools?.map((tool) => tool.name)).toEqual([SUBMIT_CLASS_AXES_REPORT]);
    expect(
      classroomProfileRegistry(CLASSROOM_PROFILES["class-report-axes"])
        .snapshot()
        .tools()
        .map(({ tool }) => tool.name)
        .filter((name) => name.startsWith("submit_")),
    ).toEqual([SUBMIT_CLASS_AXES_REPORT]);
    expect(CLASSROOM_PROFILES["student-indicators"].extensions).toEqual(["report-submit-indicators"]);
    expect(reportSubmitIndicatorsExtension.tools?.map((tool) => tool.name)).toEqual([SUBMIT_STUDENT_INDICATORS]);
    expect(
      classroomProfileRegistry(CLASSROOM_PROFILES["student-indicators"])
        .snapshot()
        .tools()
        .map(({ tool }) => tool.name)
        .filter((name) => name.startsWith("submit_")),
    ).toEqual([SUBMIT_STUDENT_INDICATORS]);
    expect(CLASSROOM_PROFILES["student-engagement"].extensions).toEqual(["report-submit-engagement"]);
    expect(reportSubmitEngagementExtension.tools?.map((tool) => tool.name)).toEqual([SUBMIT_STUDENT_ENGAGEMENT]);
    expect(
      classroomProfileRegistry(CLASSROOM_PROFILES["student-engagement"])
        .snapshot()
        .tools()
        .map(({ tool }) => tool.name)
        .filter((name) => name.startsWith("submit_")),
    ).toEqual([SUBMIT_STUDENT_ENGAGEMENT]);
    const json = JSON.stringify(CLASSROOM_PROFILES);
    expect(json).not.toMatch(/glm|claude|gpt|@cf\//i);
  });

  it("instructions: real prompt assets wired (no placeholders) + submit-tool appendix", () => {
    expect(CLASSROOM_PROFILES["student-report"].instructions).toContain("You are reading one student's conversation");
    expect(CLASSROOM_PROFILES["student-report"].instructions).toContain(SUBMIT_STUDENT_ANALYSIS);
    expect(CLASSROOM_PROFILES["student-report"].instructions).toContain("First judge whether they stated a position");
    expect(CLASSROOM_PROFILES["class-report"].instructions).toContain(
      "You are analyzing the whole class's conversations",
    );
    expect(CLASSROOM_PROFILES["class-report"].instructions).toContain(SUBMIT_CLASS_REPORT);
    expect(CLASSROOM_PROFILES["class-report-axes"].instructions).toContain(SUBMIT_CLASS_AXES_REPORT);
    expect(CLASSROOM_PROFILES["student-indicators"].instructions).toContain(SUBMIT_STUDENT_INDICATORS);
    expect(CLASSROOM_PROFILES["student-engagement"].instructions).toContain(SUBMIT_STUDENT_ENGAGEMENT);
    expect(CLASSROOM_PROFILES["topic-gen"].instructions).toContain("蘇格拉底式課堂的討論主題編輯");
    expect(CLASSROOM_PROFILES["topic-gen"].instructions).not.toMatch(/\{\{/);
    expect(CLASSROOM_PROFILES["student-report"].instructions).toContain("{{lang}}");
  });

  it("every classroom profile pins its thinkingLevel — the product decision lives in the table, not in DO code (#122)", () => {
    expect(CLASSROOM_PROFILES["topic-gen"].thinkingLevel).toBe("high");
    expect(CLASSROOM_PROFILES["student-report"].thinkingLevel).toBe("high");
    expect(CLASSROOM_PROFILES["class-report"].thinkingLevel).toBe("low");
  });
});
