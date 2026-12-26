import { describe, expect, it } from "vitest";
import { z } from "zod";
import { instructionsFor } from "@socrates/agent/agents/profiles";
import {
  ClassReportSubmissionSchema,
  EngagementSchema,
  StudentAnalysisSchema,
  ThinkingIndicatorsSchema,
} from "@socrates/contract";
import { PlannedClassReportSubmissionSchema } from "../src/report-submit";
import { classReportInput, studentReportInput, topicGenInput } from "../src/prompts/inputs";
import { CLASSROOM_PROFILES } from "../src/profiles";
import CLASS_REPORT_AXES_RAW from "../src/prompts/class-report-axes.md?raw";
import CLASS_REPORT_RAW from "../src/prompts/class-report.md?raw";
import STUDENT_ENGAGEMENT_RAW from "../src/prompts/student-engagement.md?raw";
import STUDENT_INDICATORS_RAW from "../src/prompts/student-indicators.md?raw";
import STUDENT_REPORT_RAW from "../src/prompts/student-report.md?raw";

const LANGS = ["zh", "en", "es"] as const;
const activity = { title: "代理孕母", statement: "契約應該被遵守嗎？" };

describe("prompts (#161): what the report models receive is pinned", () => {
  for (const name of [
    "student-report",
    "student-indicators",
    "student-engagement",
    "class-report",
    "class-report-axes",
  ] as const) {
    for (const lang of LANGS) {
      it(`${name} instructions in ${lang}`, () => {
        expect(instructionsFor(CLASSROOM_PROFILES[name], lang)).toMatchSnapshot();
      });
    }
  }

  for (const lang of LANGS) {
    it(`keeps revisions and objections distinct from missing answers in ${lang} (#923)`, () => {
      const prompt = instructionsFor(CLASSROOM_PROFILES["student-report"], lang);
      expect(prompt).toContain("describe what changed and what stayed the same");
      expect(prompt).toContain("identify the premise they questioned");
      expect(prompt).toContain("A challenge is a response");
      expect(prompt).not.toContain("were stumped");
    });
  }

  it("report inputs", () => {
    expect(studentReportInput(activity, "學生1（1）：契約要守")).toMatchSnapshot();
    expect(
      classReportInput(
        activity,
        ["學生1", "學生2"],
        [
          { id: "學生1", transcript: "學生1（1）：契約要守" },
          { id: "學生2", transcript: "學生2（1）：人情優先" },
        ],
      ),
    ).toMatchSnapshot();
  });

  it("the existing report tools' JSON schemas are pinned", () => {
    expect(z.toJSONSchema(ClassReportSubmissionSchema)).toMatchSnapshot();
    expect(z.toJSONSchema(z.object({ report: StudentAnalysisSchema }))).toMatchSnapshot();
  });

  it("the indicators tool's JSON schema is pinned", () => {
    expect(z.toJSONSchema(ThinkingIndicatorsSchema)).toMatchSnapshot();
  });

  it("the engagement tool's JSON schema is pinned", () => {
    expect(z.toJSONSchema(EngagementSchema)).toMatchSnapshot();
  });

  it("the axes-plan report tool's JSON schema is pinned", () => {
    expect(z.toJSONSchema(PlannedClassReportSubmissionSchema)).toMatchSnapshot();
  });

  it("class report input with an axes plan: the count and the teacher's axes follow the topic", () => {
    const conversations = [{ id: "學生1", transcript: "學生1（1）：契約要守" }];
    expect(
      classReportInput(activity, ["學生1"], conversations, {
        count: 3,
        teacher: [{ name: "契約與承諾", left: "契約至上", right: "人情優先" }],
      }),
    ).toMatchSnapshot();
    expect(classReportInput(activity, ["學生1"], conversations, { count: 2, teacher: [] })).toMatchSnapshot();
    expect(
      classReportInput(activity, ["學生1"], conversations, {
        count: 1,
        teacher: [{ name: "價值取捨", left: "個人自由", right: "共同責任" }],
      }),
    ).toMatchSnapshot();
  });

  for (const name of ["topic-gen"] as const) {
    for (const lang of LANGS) {
      it(`${name} instructions in ${lang}`, () => {
        expect(instructionsFor(CLASSROOM_PROFILES[name], lang)).toMatchSnapshot();
      });
    }
  }

  for (const lang of LANGS) {
    it(`topic-gen inputs in ${lang}`, () => {
      expect(topicGenInput("科技與隱私", lang)).toMatchSnapshot();
    });
  }

  it("report prompt assets hold {{lang}} and no other placeholder", () => {
    for (const raw of [
      STUDENT_REPORT_RAW,
      STUDENT_INDICATORS_RAW,
      STUDENT_ENGAGEMENT_RAW,
      CLASS_REPORT_RAW,
      CLASS_REPORT_AXES_RAW,
    ]) {
      expect(raw).toContain("{{lang}}");
      expect(raw.match(/{{[^}]*}}/g)?.filter((placeholder) => placeholder !== "{{lang}}") ?? []).toEqual([]);
    }
  });
});
