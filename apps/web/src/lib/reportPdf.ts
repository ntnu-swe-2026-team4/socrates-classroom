import type { Engagement, Report, StudentReport, TeacherReport } from "@socrates/contract";
import type { Content, TDocumentDefinitions } from "pdfmake/interfaces";
import reportFontUrl from "@/assets/NotoSansTC.ttf?url";
import { type Locale, type MessageKey, translate } from "@/i18n";
import { ENGAGEMENT_DIMENSIONS } from "@/lib/engagement";
import { indicatorsToGoals, reachOf, ringPoints, shapePoints, spoke } from "@/lib/thinking";

type Person = StudentReport | TeacherReport["students"][number];
const disclosedEngagement = (person: Person): Engagement | null =>
  person.engagement.visibility === "shown" ? person.engagement.value : null;
type ReportChart = { svg: string; notes: string[] };
type ExportSelection =
  | { kind: "group"; report: TeacherReport; chart: ReportChart | null }
  | { kind: "person"; report: Report; person: Person }
  | { kind: "all"; report: TeacherReport };

const dimensions = ENGAGEMENT_DIMENSIONS;
const goals = [
  ["thinking_c1_name", "thinking_c1_criterion"],
  ["thinking_c2_name", "thinking_c2_criterion"],
  ["thinking_s1_name", "thinking_s1_criterion"],
  ["thinking_s2_name", "thinking_s2_criterion"],
  ["thinking_a1_name", "thinking_a1_criterion"],
  ["thinking_a2_name", "thinking_a2_criterion"],
] as const;
const levelKeys: MessageKey[] = ["thinking_level_0", "thinking_level_1", "thinking_level_2", "thinking_level_3"];

function thinkingSvg(person: Person, locale: Locale): string | null {
  if (!person.indicators) return null;
  const values = indicatorsToGoals(person.indicators);
  const rings = [0.22, 0.48, 0.74, 1].map((reach) => {
    return `<polygon points="${ringPoints(values.length, 98 * reach)}" fill="none" stroke="#888"/>`;
  });
  const axes = values.map((goal, index) => {
    const [x, y] = spoke(index, values.length, 98);
    const [lx, ly] = spoke(index, values.length, 118);
    const [px, py] = spoke(index, values.length, 98 * reachOf(goal.level));
    const key = goals[index]?.[0];
    const label = (key ? translate(locale, key) : goal.code).replaceAll("&", "&amp;").replaceAll("<", "&lt;");
    return `<line x1="0" y1="0" x2="${x}" y2="${y}" stroke="#888"/><text x="${lx}" y="${ly}" text-anchor="${lx > 8 ? "start" : lx < -8 ? "end" : "middle"}" font-size="12" font-family="NotoSansTC">${label}</text><circle cx="${px}" cy="${py}" r="3.2" fill="#222"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="300" viewBox="-210 -150 420 300">${rings.join("")}<polygon points="${shapePoints(values, 98)}" fill="#e3d3c8" fill-opacity="0.5" stroke="#222" stroke-width="2"/>${axes.join("")}</svg>`;
}

export function reportPdfDefinition(selection: ExportSelection, locale: Locale): TDocumentDefinitions {
  const t = (key: MessageKey, vars?: Record<string, string | number>) => translate(locale, key, vars);
  const heading = (text: string): Content => ({ text, style: "heading", headlineLevel: 1, margin: [0, 12, 0, 5] });
  const ref = (turns: readonly number[]) => t("report_turn_ref", { turns: turns.join("、") });
  const engagement = (value: Engagement | null): Content[] => {
    if (!value) return [];
    return [
      heading(t("report_engagement")),
      t("report_engagement_hint"),
      ...dimensions.map(([key, label]): Content => {
        const item = value[key];
        return {
          text: `${t(label)} — ${t("report_engagement_level", { level: item.level })}\n${item.level === 0 ? t("report_engagement_unseen") : item.evidence}${item.turns.length ? `\n${ref(item.turns)}` : ""}`,
          margin: [0, 5, 0, 5],
        };
      }),
    ];
  };
  const personContent = (person: Person, teacher: boolean): Content[] => {
    const isGuest = "participantKind" in person && person.participantKind === "guest";
    const guestTag = isGuest ? ` [${t("guest_badge")}]` : "";
    const content: Content[] = [
      heading(
        teacher && person.participantName !== person.pseudonym
          ? `${person.participantName}${guestTag} · ${person.pseudonym}`
          : `${person.participantName}${guestTag}`,
      ),
    ];
    if (person.positions.length) {
      content.push(
        heading(t("report_positions")),
        ...person.positions.map(
          (position) => `${position.axis} · ${t("report_position", { at: position.at })}\n${position.view}`,
        ),
      );
    }
    if (person.indicators) {
      content.push(heading(t("thinking_title")), t("thinking_hint"));
      const svg = thinkingSvg(person, locale);
      if (svg) content.push({ svg, width: 294, margin: [0, 8, 0, 8] });
      indicatorsToGoals(person.indicators).forEach((goal, index) => {
        const keys = goals[index];
        const level = levelKeys[goal.level];
        if (!keys || !level) return;
        const [name, criterion] = keys;
        content.push({
          text: `${t(name)} (${goal.code}) — ${t(level)}\n${t(criterion)}${goal.evidence ? `\n${goal.evidence}` : ""}${goal.turns?.length ? `\n${ref(goal.turns)}` : ""}`,
          margin: [0, 4, 0, 4],
        });
      });
    }
    const analysis = person.analysis;
    if (!analysis) content.push(t("report_no_data"));
    else {
      content.push(heading(t("report_summary")));
      const entries = analysis.stated
        ? ([
            ["report_claim", analysis.claim],
            ["report_reason", analysis.reasons],
            ...(analysis.tension ? [["report_tension", analysis.tension] as const] : []),
          ] as const)
        : [["report_doing", analysis.doing] as const];
      entries.forEach(([label, item]) => {
        content.push({ text: `${t(label)}\n${item.text}\n${ref(item.turns)}`, margin: [0, 4, 0, 4] });
      });
      if (person.violations.length)
        content.push(
          heading(t("report_violations")),
          ...person.violations.map((item) => `#${item.turn} · ${item.type} —「${item.excerpt}」`),
        );
    }
    content.push(...engagement(disclosedEngagement(person)));
    return content;
  };
  const content: Content[] = [{ text: t("report_title"), style: "title" }, selection.report.topicTitle];
  if (selection.kind === "group") {
    const group = selection.report.classReport;
    if (group) {
      content.push(heading(t("report_overview")), ...group.overview);
      if (selection.chart) {
        content.push(
          heading(t("stance_title")),
          { svg: selection.chart.svg, fit: [480, 360], margin: [0, 8, 0, 8] },
          ...selection.chart.notes,
        );
      }
      content.push(heading(t("report_axes")));
      group.axes.forEach((axis) => {
        content.push(
          { text: `${axis.name}：${axis.low} ↔ ${axis.high}`, bold: true },
          ...axis.positions.map((p) => `${p.id} · ${t("report_position", { at: p.at })} — ${p.view}`),
          axis.why,
        );
      });
      if (group.unstated.length) content.push(heading(t("report_unstated")), group.unstated.join("、"));
    } else content.push(t("report_partial"));
    if (selection.report.engagementVisibility.classReport) {
      const judged = selection.report.students.map((student) => ({ student, value: disclosedEngagement(student) }));
      if (judged.some((entry) => entry.value !== null)) {
        content.push(heading(t("report_engagement")), t("report_engagement_hint"));
        judged.forEach(({ student, value }) => {
          if (value) {
            const tag = student.participantKind === "guest" ? ` [${t("guest_badge")}]` : "";
            content.push(
              `${student.pseudonym}${tag} · ${dimensions.map(([key, label]) => `${t(label)} ${t("report_engagement_level", { level: value[key].level })}`).join(" · ")}`,
            );
          }
        });
      }
    }
  } else if (selection.kind === "person")
    content.push(...personContent(selection.person, "students" in selection.report));
  else
    selection.report.students.forEach((person, index) => {
      if (index) content.push({ text: "", pageBreak: "before" });
      content.push(...personContent(person, true));
    });
  return {
    content,
    info: { title: t("report_title") },
    language: locale,
    defaultStyle: { font: "NotoSansTC", fontSize: 10 },
    styles: { title: { fontSize: 20, bold: true }, heading: { fontSize: 14, bold: true } },
    pageMargins: [45, 45, 45, 45],
    pageBreakBefore: (node, page) =>
      node.headlineLevel === 1 && page.getFollowingNodesOnPage().length === 0 && page.getNodesOnNextPage().length > 0,
  };
}

export function reportChartSvg(container: Element): ReportChart | null {
  const chart = container.querySelector<SVGSVGElement>("svg[data-stance-stage]");
  if (!chart) return null;
  const copy = chart.cloneNode(true);
  if (!(copy instanceof SVGSVGElement)) return null;
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("width", "640");
  copy.setAttribute("height", "480");
  if (chart.dataset.stanceStage === "1" && typeof chart.getBBox === "function") {
    const values = (chart.getAttribute("viewBox") ?? "")
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    const [x, y, width, height] = values;
    if (
      values.length === 4 &&
      x !== undefined &&
      y !== undefined &&
      width !== undefined &&
      height !== undefined &&
      values.every(Number.isFinite) &&
      width > 0 &&
      height > 0
    ) {
      try {
        const bounds = chart.getBBox();
        if (
          [bounds.x, bounds.y, bounds.width, bounds.height].every(Number.isFinite) &&
          bounds.width > 0 &&
          bounds.height >= 0
        ) {
          const padding = 24;
          const left = Math.max(x, bounds.x - padding);
          const top = Math.max(y, bounds.y - padding);
          const right = Math.min(x + width, bounds.x + bounds.width + padding);
          const bottom = Math.min(y + height, bounds.y + bounds.height + padding);
          if (right > left && bottom > top) {
            copy.setAttribute("viewBox", `${left} ${top} ${right - left} ${bottom - top}`);
            copy.setAttribute("width", String(right - left));
            copy.setAttribute("height", String(bottom - top));
          }
        }
      } catch {
        copy.setAttribute("viewBox", chart.getAttribute("viewBox") ?? "-320 -240 640 480");
      }
    }
  }
  const originals = [chart, ...chart.querySelectorAll("*")];
  const copies = [copy, ...copy.querySelectorAll("*")];
  const normalizeColor = (color: string): string => {
    if (!color.startsWith("oklch(") && !color.startsWith("oklab(") && !color.startsWith("color(")) return color;
    const context = document.createElement("canvas").getContext("2d");
    if (!context) return color;
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
    return `rgba(${r},${g},${b},${(a ?? 255) / 255})`;
  };
  originals.forEach((element, index) => {
    const target = copies[index];
    if (!target) return;
    const style = getComputedStyle(element);
    const classes = element.getAttribute("class") ?? "";
    for (const property of ["fill", "stroke", "stroke-width", "font-size", "opacity"]) {
      let value = style.getPropertyValue(property);
      if (!value && property === "fill" && /\bfill-(?:none|transparent)\b/.test(classes)) value = "none";
      if (!value && property === "stroke" && /\bstroke-/.test(classes)) value = "#555";
      if (property === "fill" || property === "stroke") value = normalizeColor(value);
      if (value) target.setAttribute(property, value);
    }
    if (element.tagName.toLowerCase() === "text") target.setAttribute("font-family", "NotoSansTC");
    target.removeAttribute("class");
  });
  if (chart.parentElement) {
    const background = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    const [x, y, width, height] = (copy.getAttribute("viewBox") ?? "-320 -240 640 480").split(/\s+/);
    background.setAttribute("x", x ?? "-320");
    background.setAttribute("y", y ?? "-240");
    background.setAttribute("width", width ?? "640");
    background.setAttribute("height", height ?? "480");
    background.setAttribute("fill", normalizeColor(getComputedStyle(chart.parentElement).backgroundColor));
    copy.prepend(background);
  }
  const notes = [...(chart.closest("section")?.querySelectorAll("[data-stance-group]") ?? [])]
    .map((group) => [...group.querySelectorAll("p")].map((paragraph) => paragraph.textContent?.trim() ?? "").join("\n"))
    .filter(Boolean);
  return { svg: new XMLSerializer().serializeToString(copy), notes };
}

export async function downloadReportPdf(selection: ExportSelection, locale: Locale): Promise<void> {
  const pdfMake = (await import("pdfmake/build/pdfmake")).default;
  const font = new URL(reportFontUrl, window.location.origin).href;
  pdfMake.addFonts({ NotoSansTC: { normal: font, bold: font, italics: font, bolditalics: font } });
  await pdfMake.createPdf(reportPdfDefinition(selection, locale)).download(`socrates-${selection.kind}.pdf`);
}
