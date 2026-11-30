import { createRegistry, type Registry } from "@earendil-works/pi-durable";
import type { Env } from "../env";
import type { AgentProfile } from "../llm/agents/profiles";
import { openProfileHarness } from "../llm/agents/profiles";
import { createWebSearchExtension } from "../dialogue/extensions/websearch";
import {
  reportSubmitAxesExtension,
  reportSubmitEngagementExtension,
  reportSubmitExtension,
  reportSubmitIndicatorsExtension,
} from "./extensions/report-submit";
import STUDENT_REPORT_RAW from "./prompts/student-report.md?raw";
import CLASS_REPORT_RAW from "./prompts/class-report.md?raw";
import CLASS_REPORT_AXES_RAW from "./prompts/class-report-axes.md?raw";
import STUDENT_INDICATORS_RAW from "./prompts/student-indicators.md?raw";
import STUDENT_ENGAGEMENT_RAW from "./prompts/student-engagement.md?raw";
import TOPIC_GEN_RAW from "./prompts/topic-gen.md?raw";

export type ClassroomProfileName =
  | "topic-gen"
  | "student-report"
  | "student-indicators"
  | "student-engagement"
  | "class-report"
  | "class-report-axes";

function instructionsOf(asset: string): string {
  return asset.trim();
}

export const CLASSROOM_PROFILES: Record<ClassroomProfileName, AgentProfile> = {
  "topic-gen": {
    name: "topic-gen",
    instructions: instructionsOf(TOPIC_GEN_RAW),
    extensions: ["websearch"],
    maxTurns: 6,
    trafficClass: "batch",
    thinkingLevel: "high",
  },
  "student-report": {
    name: "student-report",
    instructions: instructionsOf(STUDENT_REPORT_RAW),
    extensions: ["report-submit"],
    maxTurns: 4,
    trafficClass: "batch",
    thinkingLevel: "high",
  },
  "student-indicators": {
    name: "student-indicators",
    instructions: instructionsOf(STUDENT_INDICATORS_RAW),
    extensions: ["report-submit-indicators"],
    maxTurns: 4,
    trafficClass: "batch",
    thinkingLevel: "high",
  },
  "student-engagement": {
    name: "student-engagement",
    instructions: instructionsOf(STUDENT_ENGAGEMENT_RAW),
    extensions: ["report-submit-engagement"],
    maxTurns: 4,
    trafficClass: "batch",
    thinkingLevel: "high",
  },
  "class-report": {
    name: "class-report",
    instructions: instructionsOf(CLASS_REPORT_RAW),
    extensions: ["report-submit"],
    maxTurns: 4,
    trafficClass: "batch",
    thinkingLevel: "low",
  },
  "class-report-axes": {
    name: "class-report-axes",
    instructions: instructionsOf(CLASS_REPORT_AXES_RAW),
    extensions: ["report-submit-axes"],
    maxTurns: 4,
    trafficClass: "batch",
    thinkingLevel: "high",
  },
};

export function classroomProfileRegistry(profile: AgentProfile, env: Env): Registry {
  const registry = createRegistry();
  if (profile.extensions.includes("websearch")) registry.install(createWebSearchExtension(env.AI));
  if (profile.extensions.includes("report-submit")) registry.install(reportSubmitExtension);
  if (profile.extensions.includes("report-submit-axes")) registry.install(reportSubmitAxesExtension);
  if (profile.extensions.includes("report-submit-indicators")) registry.install(reportSubmitIndicatorsExtension);
  if (profile.extensions.includes("report-submit-engagement")) registry.install(reportSubmitEngagementExtension);
  return registry;
}

export async function openClassroomHarness(
  env: Env,
  profileName: ClassroomProfileName,
  teacherOf?: () => Promise<string | null>,
) {
  const profile = CLASSROOM_PROFILES[profileName];
  return openProfileHarness(env, classroomProfileRegistry(profile, env), teacherOf);
}
