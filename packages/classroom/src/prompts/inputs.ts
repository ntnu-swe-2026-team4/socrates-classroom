import { EMERGENT_AXES_MAX, LANG_NAMES, type Lang } from "@socrates/contract";
import type { ReportAxesPlan } from "../report-submit";

function topicBlock(title: string, statement: string): string {
  return `## Topic: ${title}\n${statement}`;
}

function section(name: string, body: string): string {
  return `## ${name}\n${body}`;
}

export function topicGenInput(direction: string, lang: Lang): string {
  return `Direction: ${direction}\n\nWrite in ${LANG_NAMES[lang]}.`;
}

export function studentReportInput(activity: { title: string; statement: string }, transcript: string): string {
  return [topicBlock(activity.title, activity.statement), section("Conversation", transcript)].join("\n\n");
}

export function axesBlock(plan: ReportAxesPlan): string {
  const set = plan.teacher.length === 0 ? "none" : String(plan.teacher.length);
  const lines = plan.teacher.map(
    ({ name, left, right }, index) =>
      `${index + 1}. ${JSON.stringify(name)}: left end ${JSON.stringify(left)}, right end ${JSON.stringify(right)}`,
  );
  return section(
    `Axes: teacher preset axes: ${set}; discover up to ${EMERGENT_AXES_MAX} emergent value axes`,
    lines.join("\n"),
  ).trimEnd();
}

export function classReportInput(
  activity: { title: string; statement: string },
  roster: string[],
  conversations: Array<{ id: string; transcript: string }>,
  plan?: ReportAxesPlan,
): string {
  return [
    topicBlock(activity.title, activity.statement),
    ...(plan ? [axesBlock(plan)] : []),
    section(`Roster: ${roster.length} students in the class`, roster.join(", ")),
    section(
      "The whole class's conversations",
      conversations.map(({ id, transcript }) => `### ${id}\n${transcript}`).join("\n\n"),
    ),
  ].join("\n\n");
}
