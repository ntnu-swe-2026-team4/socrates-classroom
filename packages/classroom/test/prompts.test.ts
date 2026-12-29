import { describe, expect, it } from "vitest";
import { z } from "zod";
import { instructionsFor } from "@socrates/agent/agents/profiles";
import {
  ClassReportSubmissionSchema,
  EngagementSchema,
  LANGUAGES,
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
import TOPIC_TRANSLATE_RAW from "../src/prompts/topic-translate.md?raw";

const LANGS = LANGUAGES.map(({ lang }) => lang);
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

  it("class report tools expose emergent value axes without legacy addedAxes", () => {
    expect(Object.keys(z.toJSONSchema(ClassReportSubmissionSchema).properties ?? {})).toEqual([
      "students",
      "unstated",
      "emergentAxes",
      "overview",
    ]);
    expect(Object.keys(z.toJSONSchema(PlannedClassReportSubmissionSchema).properties ?? {})).toEqual([
      "students",
      "unstated",
      "teacherAxes",
      "emergentAxes",
      "overview",
    ]);
    expect(CLASS_REPORT_RAW).toContain("emergentAxes");
    expect(CLASS_REPORT_RAW).toContain("emergent value axes");
    expect(CLASS_REPORT_AXES_RAW).toContain("pre-configured value axes as its baseline");
    expect(CLASS_REPORT_AXES_RAW).toContain("Emergent value axes");
    expect(CLASS_REPORT_AXES_RAW).toContain("emergentAxes");
    expect(CLASS_REPORT_AXES_RAW).not.toContain("addedAxes");
  });

  it("class report input with an axes plan: teacher preset axes and emergent discovery hint follow the topic", () => {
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

  it("topic-translate prompt names every contract language and is pinned", () => {
    for (const { lang } of LANGUAGES) {
      expect(TOPIC_TRANSLATE_RAW).toContain(`\`${lang}\``);
    }
    expect(TOPIC_TRANSLATE_RAW).toMatchSnapshot();
  });

  it("the student report prompt tells the model to write every stated value the schema accepts (#924)", () => {
    for (const option of StudentAnalysisSchema.options) {
      expect(STUDENT_REPORT_RAW).toContain(`write stated: ${option.shape.stated.value}`);
    }
  });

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
