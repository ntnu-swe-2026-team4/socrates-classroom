import {
  fauxAssistantMessage,
  fauxText,
  fauxToolCall,
  type AssistantMessage,
  type TranscriptContext,
} from "@earendil-works/pi-ai";
import {
  SUBMIT_CLASS_AXES_REPORT,
  SUBMIT_CLASS_REPORT,
  SUBMIT_SOLO_INDICATORS,
  SUBMIT_SOLO_REPORT,
  SUBMIT_STUDENT_ANALYSIS,
  SUBMIT_STUDENT_ENGAGEMENT,
  SUBMIT_STUDENT_INDICATORS,
} from "./report-submit";

const FAUX_CLASS_FAILURE_MARKER = "FORCE-CLASS-REPORT-FAILURE";
const FAUX_GENERATE_FAILURE_MARKER = "FORCE-REPORT-GENERATE-FAILURE";
const FAUX_UNSPOKEN_TURN_MARKER = "FORCE-UNSPOKEN-TURN";
const FAUX_INDICATOR_RETRY_MARKER = "FORCE-INDICATOR-RETRY";
const FAUX_INDICATOR_FAILURE_MARKER = "FORCE-INDICATOR-FAILURE";
const FAUX_ENGAGEMENT_RETRY_MARKER = "FORCE-ENGAGEMENT-RETRY";
const FAUX_ENGAGEMENT_FAILURE_MARKER = "FORCE-ENGAGEMENT-FAILURE";
const FAUX_STUDENT_EMPTY_ONCE_MARKER = "FORCE-STUDENT-ANSWER-EMPTY-ONCE";
const FAUX_STUDENT_EMPTY_ALWAYS_MARKER = "FORCE-STUDENT-ANSWER-EMPTY-ALWAYS";

export { FAUX_GENERATE_FAILURE_MARKER };

const fauxUnspokenCited = new Set<string>();
const fauxIndicatorRetried = new Set<string>();
const fauxEngagementRetried = new Set<string>();
const fauxStudentEmptyRetried = new Set<string>();

function textOf(content: string | readonly unknown[]): string {
  if (typeof content === "string") return content;
  const parts: string[] = [];
  for (const part of content) {
    if (typeof part !== "object" || part === null) continue;
    const text = Reflect.get(part, "text");
    if (Reflect.get(part, "type") === "text" && typeof text === "string") {
      parts.push(text);
    }
  }
  return parts.join("");
}

function spokenTurns(context: TranscriptContext): number[] {
  const said = JSON.stringify(context.messages.filter((message) => message.role === "user"));
  return [...new Set([...said.matchAll(/學生（(\d+)）/gu)].map((match) => Number(match[1])))];
}

export function fauxReportScript(context: TranscriptContext): AssistantMessage {
  const users = context.messages.filter((message) => message.role === "user");
  const prompt = textOf(users[0]?.content ?? "");
  const offered = context.messages.flatMap((message) =>
    message.role === "system" ? (message.toolsAdded ?? []).map((tool) => tool.name) : [],
  );
  if (offered.includes(SUBMIT_SOLO_REPORT)) {
    return fauxAssistantMessage(
      [
        fauxToolCall(SUBMIT_SOLO_REPORT, {
          report: {
            sufficient: true,
            question: "契約一定要遵守嗎？",
            settledTurn: 1,
            framing: null,
            turns: spokenTurns(context).map((turn) => ({
              turn,
              change: turn === 1 ? { before: null, after: "你認為契約應該被遵守", prompt: null } : null,
            })),
            reasons: [{ text: "雙方事先同意", turns: [1] }],
            openQuestions: [],
            currentPosition: "你認為契約應該被遵守",
          },
        }),
      ],
      { stopReason: "toolUse" },
    );
  }
  if (offered.includes(SUBMIT_SOLO_INDICATORS)) {
    const none = { level: 0, turns: [], evidence: "" };
    return fauxAssistantMessage(
      [
        fauxToolCall(SUBMIT_SOLO_INDICATORS, {
          c1: none,
          c2: none,
          s1: none,
          s2: { level: 1, turns: [1], evidence: "你有給理由，但沒有指向特徵" },
          a1: none,
          a2: none,
        }),
      ],
      { stopReason: "toolUse" },
    );
  }
  if (offered.includes(SUBMIT_STUDENT_INDICATORS)) {
    const none = { level: 0, turns: [], evidence: "" };
    const retryOnce = prompt.includes(FAUX_INDICATOR_RETRY_MARKER) && !fauxIndicatorRetried.has(prompt);
    if (retryOnce) fauxIndicatorRetried.add(prompt);
    const invalid = retryOnce || prompt.includes(FAUX_INDICATOR_FAILURE_MARKER);
    return fauxAssistantMessage(
      [
        fauxToolCall(SUBMIT_STUDENT_INDICATORS, {
          c1: none,
          c2: none,
          s1: none,
          s2: { level: 1, turns: invalid ? [] : [1], evidence: "有給理由但沒有指向特徵" },
          a1: none,
          a2: none,
        }),
      ],
      { stopReason: "toolUse" },
    );
  }
  if (offered.includes(SUBMIT_STUDENT_ENGAGEMENT)) {
    const retryOnce = prompt.includes(FAUX_ENGAGEMENT_RETRY_MARKER) && !fauxEngagementRetried.has(prompt);
    if (retryOnce) fauxEngagementRetried.add(prompt);
    const invalid = retryOnce || prompt.includes(FAUX_ENGAGEMENT_FAILURE_MARKER);
    return fauxAssistantMessage(
      [
        fauxToolCall(SUBMIT_STUDENT_ENGAGEMENT, {
          substance: { level: 2, turns: [1], evidence: "有說出自己的理由，但很簡短" },
          uptake: { level: 0, turns: invalid ? [1] : [], evidence: "" },
          focus: { level: 3, turns: [1], evidence: "發言都扣著題目" },
        }),
      ],
      { stopReason: "toolUse" },
    );
  }
  if (prompt.includes("## Roster:")) {
    if (prompt.includes(FAUX_CLASS_FAILURE_MARKER)) {
      return fauxAssistantMessage([fauxToolCall(SUBMIT_CLASS_REPORT, { students: "schema-mismatch-on-purpose" })], {
        stopReason: "toolUse",
      });
    }
    const rosterLine = prompt.split("## Roster:")[1]?.split("\n")[1] ?? "";
    const roster = rosterLine
      .split(",")
      .map((name) => name.trim())
      .filter(Boolean);
    const first = roster[0] ?? "學生A";
    const second = roster[1] ?? first;
    const axesHeader = /^## Axes: teacher preset axes: (\d+|none); discover up to (\d+) emergent value axes$/m.exec(
      prompt.split("## Roster:")[0] ?? "",
    );
    if (axesHeader) {
      const everyone = roster.map((id) => ({ id, turns: [1], view: "v", side: "middle", strength: 1 }));
      const positions = everyone.length
        ? everyone
        : [{ id: first, turns: [1], view: "v", side: "middle", strength: 1 }];
      const teacher = axesHeader[1] === "none" ? 0 : Number(axesHeader[1]);
      return fauxAssistantMessage(
        [
          fauxToolCall(SUBMIT_CLASS_AXES_REPORT, {
            students: [{ id: first, summary: [{ step: "守約→會拉", turns: [1] }] }],
            unstated: [],
            teacherAxes: Array.from({ length: teacher }, () => ({
              positions,
              why: "x",
            })),
            emergentAxes: [
              {
                name: "浮現1",
                left: "甲",
                right: "乙",
                positions,
                why: "x",
              },
            ],
            overview: ["x"],
          }),
        ],
        { stopReason: "toolUse" },
      );
    }
    return fauxAssistantMessage(
      [
        fauxToolCall(SUBMIT_CLASS_REPORT, {
          students: [{ id: first, summary: [{ step: "提出直覺判斷並被追問理由", turns: [1] }] }],
          unstated: [],
          emergentAxes: [
            {
              name: "契約與承諾",
              left: "契約至上",
              right: "人情優先",
              positions: [
                { id: first, turns: [1], view: "先守約再談情", side: "middle", strength: 1 },
                { id: second, turns: [1], view: "契約就是契約", side: "left", strength: 4 },
              ],
              why: "多數先守約",
            },
          ],
          overview: ["契約與人情的取捨"],
        }),
      ],
      { stopReason: "toolUse" },
    );
  }
  if (prompt.includes(FAUX_STUDENT_EMPTY_ALWAYS_MARKER)) {
    return fauxAssistantMessage([fauxText("")]);
  }
  const emptyOnce = prompt.includes(FAUX_STUDENT_EMPTY_ONCE_MARKER) && !fauxStudentEmptyRetried.has(prompt);
  if (emptyOnce) {
    fauxStudentEmptyRetried.add(prompt);
    return fauxAssistantMessage([fauxText("")]);
  }
  const citesUnspoken = prompt.includes(FAUX_UNSPOKEN_TURN_MARKER) && !fauxUnspokenCited.has(prompt);
  if (citesUnspoken) fauxUnspokenCited.add(prompt);
  const claimTurns = citesUnspoken ? [99] : [1];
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
