import { describe, expect, it } from "vitest";
import type { StoredStudentReports, StoredTeacherReport } from "@socrates/contract";
import { toApiStudentReport, toApiTeacherReport } from "../src/report-mapper";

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
      transcripts: new Map(),
      participantGuidance: new Map([["p_guest", "evaluativist"]]),
      participantKinds: new Map([
        ["p_member", "member"],
        ["p_guest", "guest"],
      ]),
    });

    expect(apiReport.students[0]).not.toHaveProperty("dialogueGuidance");
    expect(apiReport.students).toEqual([
      expect.objectContaining({ participantId: "p_member", participantKind: "member" }),
      expect.objectContaining({ participantId: "p_guest", participantKind: "guest", dialogueGuidance: "evaluativist" }),
    ]);
  });
});

describe("report citations", () => {
  const unseen = { level: 0 as const, turns: [], evidence: "" };
  const reports: StoredStudentReports = {
    p: {
      participantName: "Ana",
      pseudonym: "S1",
      violations: [],
      positions: [],
      analysis: {
        stated: true,
        claim: { text: "claim", turns: [3, 1] },
        reasons: { text: "why", turns: [3] },
        tension: null,
      },
      indicators: {
        c1: { level: 2, evidence: "e", turns: [4] },
        c2: unseen,
        s1: unseen,
        s2: unseen,
        a1: unseen,
        a2: unseen,
      },
      engagement: { substance: { level: 1, evidence: "e", turns: [2] }, uptake: unseen, focus: unseen },
    },
  };
  const context = {
    topicTitle: "Topic",
    engagementVisibility: { classReport: false, student: false },
    transcripts: new Map([
      [
        "p",
        {
          violations: [],
          messages: [
            { role: "user" as const, turn: 1, text: "Opening" },
            { role: "assistant" as const, turn: 1, text: "Hidden prompt" },
            { role: "user" as const, turn: 2, text: "Hidden evidence" },
            { role: "assistant" as const, turn: 2, text: "Why?" },
            { role: "user" as const, turn: 3, text: "My\nreason" },
            { role: "user" as const, turn: 4, text: "More" },
            { role: "assistant" as const, turn: 4, text: "After" },
            { role: "user" as const, turn: 5, text: "Uncited" },
          ],
        },
      ],
    ]),
  };
  it("pairs only visible citations with the preceding prompt, once in turn order", () => {
    expect(toApiStudentReport("p", reports, context).excerpts).toEqual([
      { turn: 1, assistant: null, student: "Opening" },
      { turn: 3, assistant: "Why?", student: "My\nreason" },
      { turn: 4, assistant: null, student: "More" },
    ]);
    const teacher = toApiTeacherReport({ topicTitle: "Topic", classReport: null }, reports, {
      ...context,
      participantKinds: new Map(),
    });
    expect(teacher.students[0]?.excerpts?.map((e) => e.turn)).toEqual([1, 2, 3, 4]);
  });
  it("keeps reports readable without a stored transcript", () => {
    expect(toApiStudentReport("p", reports, { ...context, transcripts: new Map() }).excerpts).toEqual([]);
  });
});
