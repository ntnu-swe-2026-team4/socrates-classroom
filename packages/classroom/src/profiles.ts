import { createRegistry, type Registry } from "@earendil-works/pi-durable";
import { type AgentProfile, openProfileHarness } from "@socrates/agent/agents/profiles";
import { createWebSearchExtension, type WebsearchPort } from "@socrates/agent/extensions/websearch/index";
import { websearchPortOf } from "@socrates/gateway/ai-run";
import { sharedEndpoint } from "@socrates/gateway/endpoint";
import type { ClassroomEnv } from "./env";
import {
  reportSubmitAxesExtension,
  reportSubmitEngagementExtension,
  reportSubmitExtension,
  reportSubmitIndicatorsExtension,
} from "./extensions/report-submit";
import CLASS_REPORT_RAW from "./prompts/class-report.md?raw";
import CLASS_REPORT_AXES_RAW from "./prompts/class-report-axes.md?raw";
import STUDENT_ENGAGEMENT_RAW from "./prompts/student-engagement.md?raw";
import STUDENT_INDICATORS_RAW from "./prompts/student-indicators.md?raw";
import STUDENT_REPORT_RAW from "./prompts/student-report.md?raw";
import TOPIC_GEN_RAW from "./prompts/topic-gen.md?raw";
import TOPIC_TRANSLATE_RAW from "./prompts/topic-translate.md?raw";

export type ClassroomExtensionName =
  | "websearch"
  | "report-submit"
  | "report-submit-axes"
  | "report-submit-indicators"
  | "report-submit-engagement";

export type ClassroomProfileName =
  | "topic-gen"
  | "topic-translate"
  | "student-report"
  | "student-indicators"
  | "student-engagement"
  | "class-report"
  | "class-report-axes";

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
  "student-report": {
    name: "student-report",
    instructions: STUDENT_REPORT_RAW.trim(),
    extensions: ["report-submit"],
    maxTurns: 4,
    trafficClass: "batch",
    thinkingLevel: "high",
  },
  "student-indicators": {
    name: "student-indicators",
    instructions: STUDENT_INDICATORS_RAW.trim(),
    extensions: ["report-submit-indicators"],
    maxTurns: 4,
    trafficClass: "batch",
    thinkingLevel: "high",
  },
  "student-engagement": {
    name: "student-engagement",
    instructions: STUDENT_ENGAGEMENT_RAW.trim(),
    extensions: ["report-submit-engagement"],
    maxTurns: 4,
    trafficClass: "batch",
    thinkingLevel: "high",
  },
  "class-report": {
    name: "class-report",
    instructions: CLASS_REPORT_RAW.trim(),
    extensions: ["report-submit"],
    maxTurns: 4,
    trafficClass: "batch",
    thinkingLevel: "low",
  },
  "class-report-axes": {
    name: "class-report-axes",
    instructions: CLASS_REPORT_AXES_RAW.trim(),
    extensions: ["report-submit-axes"],
    maxTurns: 4,
    trafficClass: "batch",
    thinkingLevel: "high",
  },
} as const satisfies Record<ClassroomProfileName, AgentProfile<ClassroomExtensionName>>;

export function classroomProfileRegistry(
  profile: AgentProfile<ClassroomExtensionName>,
  ports: { websearch?: WebsearchPort } = {},
): Registry {
  const registry = createRegistry();
  if (profile.extensions.includes("websearch")) registry.install(createWebSearchExtension(ports.websearch));
  if (profile.extensions.includes("report-submit")) registry.install(reportSubmitExtension);
  if (profile.extensions.includes("report-submit-axes")) registry.install(reportSubmitAxesExtension);
  if (profile.extensions.includes("report-submit-indicators")) registry.install(reportSubmitIndicatorsExtension);
  if (profile.extensions.includes("report-submit-engagement")) registry.install(reportSubmitEngagementExtension);
  return registry;
}

export async function openClassroomHarness(env: ClassroomEnv, profileName: ClassroomProfileName) {
  const profile = CLASSROOM_PROFILES[profileName];
  const endpoint = sharedEndpoint(env);
  return openProfileHarness(endpoint, classroomProfileRegistry(profile, { websearch: websearchPortOf(env.AI) }));
}
