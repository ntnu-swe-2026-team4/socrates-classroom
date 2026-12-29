import { fauxAssistantMessage, fauxToolCall, type TranscriptContext } from "@earendil-works/pi-ai";
import { createEndpoint } from "@socrates/gateway/endpoint/adapter";
import type { LlmEndpointPorts } from "@socrates/gateway/endpoint/contract";
import { describe, expect, it, vi } from "vitest";
import { openClassReportOf, plannedClassReportOf, studentAnalysisOf } from "../src/report-pipeline";
import { SUBMIT_CLASS_AXES_REPORT, SUBMIT_CLASS_REPORT, SUBMIT_STUDENT_ANALYSIS } from "../src/report-submit";

function fauxPortsOf(): LlmEndpointPorts {
  return {
    mode: "mock",
    ai: null,
    ledger: null,
    keyedMembersOf: async () => [],
    keyOf: async () => null,
    recordKeyedUsage: async () => {},
    envSecretOf: () => undefined,
  };
}

const ACTIVITY = { title: "契約的界線", statement: "契約的界線在哪？" };
const TRANSCRIPT = "學生（1）：我覺得契約應該被遵守。";

function repairTextsOf(context: TranscriptContext): string[] {
  return context.messages
    .filter((message) => message.role === "user" || message.role === "toolResult")
    .map((message) =>
      typeof message.content === "string"
        ? message.content
        : message.content
            .flatMap((part) => (part.type === "text" && typeof part.text === "string" ? [part.text] : []))
            .join(""),
    )
    .filter((text) => text.trim() !== "");
}

function analysisResponse(claimTurns: number[]) {
  return fauxAssistantMessage(
    [
      fauxToolCall(SUBMIT_STUDENT_ANALYSIS, {
        report: {
          stated: true,
          claim: { text: "契約應該被遵守", turns: claimTurns },
          reasons: { text: "因為雙方事先同意", turns: [1] },
          tension: null,
        },
      }),
    ],
    { stopReason: "toolUse" },
  );
}

type ToolPayload = Parameters<typeof fauxToolCall>[1];

function axesResponse(payload: ToolPayload) {
  return fauxAssistantMessage([fauxToolCall(SUBMIT_CLASS_AXES_REPORT, payload)], { stopReason: "toolUse" });
}

function validAxesPayload(): ToolPayload {
  return {
    students: [{ id: "學生1", summary: [{ step: "提出直覺判斷", turns: [1] }] }],
    unstated: [],
    teacherAxes: [
      { positions: [{ id: "學生1", turns: [1], view: "先守約", side: "left", strength: 2 }], why: "多數守約" },
    ],
    emergentAxes: [
      {
        name: "誠實與效率",
        left: "誠實優先",
        right: "效率優先",
        positions: [{ id: "學生1", turns: [1], view: "先誠實", side: "left", strength: 2 }],
        why: "新浮現的取捨",
      },
    ],
    overview: ["多數先守約"],
  };
}

function invalidAxesPayload(): ToolPayload {
  const { overview: _dropped, ...rest } = validAxesPayload();
  return rest;
}

async function loggedStudentAnalysisOf(endpoint: ReturnType<typeof createEndpoint>) {
  const logs = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    return await studentAnalysisOf({ endpoint }, ACTIVITY, TRANSCRIPT, 1, null, "zh");
  } finally {
    logs.mockRestore();
  }
}

describe("re-ask with field paths (#754: schema failures tell the model what to fix)", () => {
  it("a schema-invalid student analysis is repaired in-turn with the failing field paths", async () => {
    const endpoint = createEndpoint(fauxPortsOf());
    const turns: string[][] = [];
    endpoint.faux?.setResponses([
      (context) => {
        turns.push(repairTextsOf(context));
        return fauxAssistantMessage([fauxToolCall(SUBMIT_STUDENT_ANALYSIS, { report: { stated: true } })], {
          stopReason: "toolUse",
        });
      },
      (context) => {
        turns.push(repairTextsOf(context));
        return analysisResponse([1]);
      },
    ]);
    const analysis = await loggedStudentAnalysisOf(endpoint);
    expect(analysis?.stated).toBe(true);
    expect(turns).toHaveLength(2);
    const original = turns.at(0)?.at(0);
    if (!original) throw new Error("original input missing");
    expect(original).toContain(`## Topic: ${ACTIVITY.title}`);
    expect(original).toContain(TRANSCRIPT);
    const repair = turns.at(1)?.join("\n");
    if (!repair) throw new Error("repair turn missing");
    expect(repair).toContain("rejected by validation");
    expect(repair).toContain(`Call the ${SUBMIT_STUDENT_ANALYSIS} tool again`);
    expect(repair).toContain("- (payload):");
    expect(turns.at(1)?.at(0)).toBe(turns.at(0)?.at(0));
    expect(turns.at(1)).toHaveLength(3);
  });

  it("a business-rule parse failure (citing an unspoken turn) is repaired with the root cause", async () => {
    const endpoint = createEndpoint(fauxPortsOf());
    const turns: string[][] = [];
    endpoint.faux?.setResponses([
      (context) => {
        turns.push(repairTextsOf(context));
        return analysisResponse([99]);
      },
      (context) => {
        turns.push(repairTextsOf(context));
        return analysisResponse([1]);
      },
    ]);
    const analysis = await loggedStudentAnalysisOf(endpoint);
    expect(analysis?.stated).toBe(true);
    expect(turns).toHaveLength(2);
    const repair = turns.at(1)?.join("\n");
    if (!repair) throw new Error("repair turn missing");
    expect(repair).toContain("- (payload): report_turn_not_spoken");
  });

  it("a no_structured_answer attempt is retried without a repair turn", async () => {
    const endpoint = createEndpoint(fauxPortsOf());
    const turns: string[][] = [];
    endpoint.faux?.setResponses([
      (context) => {
        turns.push(repairTextsOf(context));
        return fauxAssistantMessage([], { stopReason: "stop" });
      },
      (context) => {
        turns.push(repairTextsOf(context));
        return analysisResponse([1]);
      },
    ]);
    const analysis = await loggedStudentAnalysisOf(endpoint);
    expect(analysis?.stated).toBe(true);
    expect(turns).toHaveLength(2);
    expect(turns.at(1)).toHaveLength(1);
    expect(turns.at(1)?.at(0)).toBe(turns.at(0)?.at(0));
  });

  it("a schema-invalid class axes report is repaired with the missing top-level field path", async () => {
    const endpoint = createEndpoint(fauxPortsOf());
    const turns: string[][] = [];
    endpoint.faux?.setResponses([
      (context) => {
        turns.push(repairTextsOf(context));
        return axesResponse(invalidAxesPayload());
      },
      (context) => {
        turns.push(repairTextsOf(context));
        return axesResponse(validAxesPayload());
      },
    ]);
    const logs = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const report = await plannedClassReportOf(
        { endpoint },
        { count: 1, teacher: [{ name: "契約的界線", left: "契約優先", right: "人情優先" }] },
        ["學生1"],
        "class input",
        null,
        "zh",
      );
      expect(report.axes[0]?.positions[0]?.id).toBe("學生1");
    } finally {
      logs.mockRestore();
    }
    expect(turns).toHaveLength(2);
    expect(turns.at(0)).toHaveLength(1);
    const repair = turns.at(1)?.join("\n");
    if (!repair) throw new Error("repair turn missing");
    expect(repair).toContain("- overview:");
    expect(turns.at(1)?.at(0)).toContain("class input");
  });

  it("an exhausted open class report still re-asks inside every attempt", async () => {
    const endpoint = createEndpoint(fauxPortsOf());
    const turns: string[][] = [];
    const invalid = () =>
      fauxAssistantMessage([fauxToolCall(SUBMIT_CLASS_REPORT, { students: "schema-mismatch-on-purpose" })], {
        stopReason: "toolUse",
      });
    endpoint.faux?.setResponses([
      (context) => {
        turns.push(repairTextsOf(context));
        return invalid();
      },
      (context) => {
        turns.push(repairTextsOf(context));
        return invalid();
      },
      (context) => {
        turns.push(repairTextsOf(context));
        return invalid();
      },
      (context) => {
        turns.push(repairTextsOf(context));
        return invalid();
      },
    ]);
    const logs = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await expect(openClassReportOf({ endpoint }, "class input", null, "zh")).rejects.toThrow(
        "report_class_validation_failed",
      );
    } finally {
      logs.mockRestore();
    }
    expect(turns).toHaveLength(4);
    expect(turns.at(0)).toHaveLength(1);
    for (const index of [1, 3]) {
      const repair = turns.at(index)?.join("\n");
      if (!repair) throw new Error(`repair turn missing at ${index}`);
      expect(repair).toContain("rejected by validation");
      expect(repair).toContain("- students:");
    }
    expect(turns.at(2)).toHaveLength(1);
  });
});
