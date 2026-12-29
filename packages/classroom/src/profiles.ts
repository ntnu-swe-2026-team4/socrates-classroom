import { createRegistry, type Registry } from "@earendil-works/pi-durable";
import type { ModelThinkingLevel, Tool } from "@earendil-works/pi-ai";
import { type AgentProfile, openProfileHarness } from "@socrates/agent/agents/profiles";
import { createWebSearchExtension, type WebsearchPort } from "@socrates/agent/extensions/websearch/index";
import { websearchPortOf } from "@socrates/gateway/ai-run";
import { sharedEndpoint } from "@socrates/gateway/endpoint";
import type { LlmTrafficClass } from "@socrates/gateway/endpoint/contract";
import type { ClassroomEnv } from "./env";
import {
  submitSoloIndicators,
  submitSoloReport,
  submitClassAxesReport,
  submitClassReport,
  submitStudentAnalysis,
  submitStudentEngagement,
  submitStudentIndicators,
} from "./report-submit";
import CLASS_REPORT_RAW from "./prompts/class-report.md?raw";
import CLASS_REPORT_AXES_RAW from "./prompts/class-report-axes.md?raw";
import STUDENT_ENGAGEMENT_RAW from "./prompts/student-engagement.md?raw";
import STUDENT_INDICATORS_RAW from "./prompts/student-indicators.md?raw";
import STUDENT_REPORT_RAW from "./prompts/student-report.md?raw";
import SOLO_INDICATORS_RAW from "./prompts/solo-indicators.md?raw";
import SOLO_REPORT_RAW from "./prompts/solo-report.md?raw";
import TOPIC_GEN_RAW from "./prompts/topic-gen.md?raw";
import TOPIC_TRANSLATE_RAW from "./prompts/topic-translate.md?raw";

export type TopicGenProfileName = "topic-gen";
export type TopicTranslateProfileName = "topic-translate";
export type HarnessProfileName = TopicGenProfileName | TopicTranslateProfileName;

export type ReportProfileName =
  | "student-report"
  | "student-indicators"
  | "student-engagement"
  | "class-report"
  | "class-report-axes"
  | "solo-report"
  | "solo-indicators";

export interface ReportProfile {
  readonly name: ReportProfileName;
  readonly instructions: string;
  readonly tool: Tool;
  readonly trafficClass: LlmTrafficClass;
  readonly thinkingLevel: ModelThinkingLevel;
}

function reportProfile(
  name: ReportProfileName,
  instructions: string,
  tool: Tool,
  thinkingLevel: ModelThinkingLevel,
): ReportProfile {
  return { name, instructions, tool, trafficClass: "batch", thinkingLevel };
}

export const CLASSROOM_PROFILES = {
  "topic-gen": {
    name: "topic-gen",
    instructions: TOPIC_GEN_RAW.trim(),
    extensions: ["websearch"],
    maxTurns: 6,
    trafficClass: "batch",
    thinkingLevel: "high",
  },
  "topic-translate": {
    name: "topic-translate",
    instructions: TOPIC_TRANSLATE_RAW.trim(),
    extensions: [],
    maxTurns: 1,
    trafficClass: "batch",
    thinkingLevel: "low",
  },
  "student-report": reportProfile("student-report", STUDENT_REPORT_RAW.trim(), submitStudentAnalysis, "high"),
  "student-indicators": reportProfile(
    "student-indicators",
    STUDENT_INDICATORS_RAW.trim(),
    submitStudentIndicators,
    "high",
  ),
  "student-engagement": reportProfile(
    "student-engagement",
    STUDENT_ENGAGEMENT_RAW.trim(),
    submitStudentEngagement,
    "high",
  ),
  "class-report": reportProfile("class-report", CLASS_REPORT_RAW.trim(), submitClassReport, "low"),
  "class-report-axes": reportProfile("class-report-axes", CLASS_REPORT_AXES_RAW.trim(), submitClassAxesReport, "high"),
  "solo-report": reportProfile("solo-report", SOLO_REPORT_RAW.trim(), submitSoloReport, "high"),
  "solo-indicators": reportProfile(
    "solo-indicators",
    `${STUDENT_INDICATORS_RAW.trim()}\n\n${SOLO_INDICATORS_RAW.trim()}`,
    submitSoloIndicators,
    "high",
  ),
} as const satisfies Record<HarnessProfileName | ReportProfileName, AgentProfile<"websearch"> | ReportProfile>;

export const REPORT_PROFILES: Record<ReportProfileName, ReportProfile> = {
  "student-report": CLASSROOM_PROFILES["student-report"],
  "student-indicators": CLASSROOM_PROFILES["student-indicators"],
  "student-engagement": CLASSROOM_PROFILES["student-engagement"],
  "class-report": CLASSROOM_PROFILES["class-report"],
  "class-report-axes": CLASSROOM_PROFILES["class-report-axes"],
  "solo-report": CLASSROOM_PROFILES["solo-report"],
  "solo-indicators": CLASSROOM_PROFILES["solo-indicators"],
};

export function classroomProfileRegistry(
  profile: AgentProfile<"websearch">,
  ports: { websearch?: WebsearchPort } = {},
): Registry {
  const registry = createRegistry();
  if (profile.extensions.includes("websearch")) registry.install(createWebSearchExtension(ports.websearch));
  return registry;
}

export async function openClassroomHarness(env: ClassroomEnv, profileName: HarnessProfileName) {
  const profile = CLASSROOM_PROFILES[profileName];
  const endpoint = sharedEndpoint(env);
  return openProfileHarness(endpoint, classroomProfileRegistry(profile, { websearch: websearchPortOf(env.AI) }));
}
