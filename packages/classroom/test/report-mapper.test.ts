import { describe, expect, it } from "vitest";
import type { StoredStudentReports, StoredTeacherReport } from "@socrates/contract";
import { toApiTeacherReport } from "../src/report-mapper";

describe("toApiTeacherReport", () => {
  const stored: StoredTeacherReport = {
    topicTitle: "正義",
    classReport: null,
  };
  const reports: StoredStudentReports = {
    p_member: {
      participantName: "正式學生",
      pseudonym: "學生1",
      analysis: null,
      indicators: null,
      engagement: null,
      violations: [],
      positions: [],
    },
    p_guest: {
      participantName: "訪客同學",
      pseudonym: "學生2",
      analysis: null,
      indicators: null,
      engagement: null,
      violations: [],
      positions: [],
    },
  };

  it("carries participantKind for each student entry so teacher reports distinguish guests from members", () => {
    const apiReport = toApiTeacherReport(stored, reports, {
      topicTitle: "正義",
      engagementVisibility: { classReport: false, student: false },
      participantKinds: new Map([
        ["p_member", "member"],
        ["p_guest", "guest"],
      ]),
    });

    expect(apiReport.students).toEqual([
      expect.objectContaining({ participantId: "p_member", participantKind: "member" }),
      expect.objectContaining({ participantId: "p_guest", participantKind: "guest" }),
    ]);
  });
});
