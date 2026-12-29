import { describe, expect, it } from "vitest";
import {
  ClassReportSubmissionSchema,
  EMERGENT_AXES_MAX,
  type ClassReportSubmission,
  type ReportAxisSubmission,
} from "@socrates/contract";
import { positionsOf, toClassReport, toPlannedClassReport } from "../src/report-pipeline";
import { PlannedClassReportSubmissionSchema, type PlannedClassReportSubmission } from "../src/report-submit";

type Side = "left" | "middle" | "right";

function position(id: string, side: Side = "left", strength = 2) {
  return { id, turns: [1], view: `${id} view`, side, strength };
}

function axis(
  name: string,
  positions: ReportAxisSubmission["positions"] = [position("學生1")],
  left = "L",
  right = "R",
): ReportAxisSubmission {
  return { name, left, right, positions, why: `${name} why` };
}

const base = { students: [], unstated: [], overview: ["o"] };

describe("emergent value axes in the class report pipeline (#981)", () => {
  it("open class reports store discovered axes as emergentAxes and keep the preset axes array empty", () => {
    const submission: ClassReportSubmission = { ...base, emergentAxes: [axis("生命權重")] };
    const report = toClassReport(submission);
    expect(report.axes).toEqual([]);
    expect(report.emergentAxes).toEqual([
      {
        name: "生命權重",
        low: "L",
        high: "R",
        positions: [{ id: "學生1", turns: [1], view: "學生1 view", end: "low", at: 30 }],
        why: "生命權重 why",
      },
    ]);
  });

  it("planned class reports keep the teacher's preset axes intact and add the discovered emergent axes separately", () => {
    const plan = { count: 1, teacher: [{ name: "契約", left: "守約", right: "人情" }] };
    const roster = ["學生1", "學生2"];
    const everyone = [position("學生1"), position("學生2", "right", 3)];
    const submission: PlannedClassReportSubmission = {
      ...base,
      teacherAxes: [{ positions: everyone, why: "老師基準" }],
      emergentAxes: [axis("生命權重", everyone, "個人", "群體")],
    };
    const report = toPlannedClassReport(plan, roster, submission);
    expect(report.axes).toEqual([
      {
        name: "契約",
        low: "守約",
        high: "人情",
        positions: [
          { id: "學生1", turns: [1], view: "學生1 view", end: "low", at: 30 },
          { id: "學生2", turns: [1], view: "學生2 view", end: "high", at: 80 },
        ],
        why: "老師基準",
      },
    ]);
    expect(report.emergentAxes).toEqual([
      {
        name: "生命權重",
        low: "個人",
        high: "群體",
        positions: [
          { id: "學生1", turns: [1], view: "學生1 view", end: "low", at: 30 },
          { id: "學生2", turns: [1], view: "學生2 view", end: "high", at: 80 },
        ],
        why: "生命權重 why",
      },
    ]);
    expect(positionsOf(report, "學生1").map((entry) => entry.axis)).toEqual(["契約", "生命權重"]);
  });

  it("rejects too many emergent axes at both the schema boundary and the conversion boundary", () => {
    const plan = { count: 1, teacher: [{ name: "契約", left: "守約", right: "人情" }] };
    const everyone = [position("學生1")];
    const emergentAxes = Array.from({ length: EMERGENT_AXES_MAX + 1 }, (_, index) => axis(`浮現${index}`, everyone));
    const submission: PlannedClassReportSubmission = {
      ...base,
      teacherAxes: [{ positions: everyone, why: "w" }],
      emergentAxes,
    };
    expect(
      PlannedClassReportSubmissionSchema.safeParse({
        ...submission,
        emergentAxes: Array.from({ length: 4 }, () => axis("x", everyone)),
      }).success,
    ).toBe(false);
    expect(() => toPlannedClassReport(plan, ["學生1"], submission)).toThrow("report_emergent_axes_over_limit");
    const openSubmission: ClassReportSubmission = { ...base, emergentAxes };
    expect(ClassReportSubmissionSchema.safeParse(openSubmission).success).toBe(false);
    expect(() => toClassReport(openSubmission)).toThrow("report_emergent_axes_over_limit");
    expect(
      ClassReportSubmissionSchema.safeParse({
        ...base,
        emergentAxes: Array.from({ length: EMERGENT_AXES_MAX }, (_, index) => axis(`浮現${index}`, everyone)),
      }).success,
    ).toBe(true);
  });

  it("rejects roster mismatches on emergent axes and duplicate axis names across baseline and emergent axes", () => {
    const plan = { count: 1, teacher: [{ name: "契約", left: "守約", right: "人情" }] };
    const roster = ["學生1", "學生2"];
    const both = [position("學生1"), position("學生2")];
    const submission = (emergentAxes: ReportAxisSubmission[]): PlannedClassReportSubmission => ({
      ...base,
      teacherAxes: [{ positions: both, why: "w" }],
      emergentAxes,
    });
    expect(() => toPlannedClassReport(plan, roster, submission([axis("生命", [position("學生1")])]))).toThrow(
      "report_axis_roster_mismatch",
    );
    expect(() => toPlannedClassReport(plan, roster, submission([axis("契約", both)]))).toThrow(
      "report_axis_names_not_unique",
    );
    expect(() =>
      toPlannedClassReport(plan, roster, {
        ...submission([]),
        emergentAxes: [axis("生命", both), axis("生命", both)],
      }),
    ).toThrow("report_axis_names_not_unique");
    expect(() => toPlannedClassReport(plan, roster, { ...submission([]), teacherAxes: [] })).toThrow(
      "report_teacher_axes_mismatch",
    );
  });

  it("rejects duplicate emergent axis names in an open class report", () => {
    expect(() => toClassReport({ ...base, emergentAxes: [axis("生命"), axis("生命")] })).toThrow(
      "report_axis_names_not_unique",
    );
  });
});
