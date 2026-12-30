import type { ClassReportAxis, Engagement, Report, StudentReport, TeacherReport } from "@socrates/contract";
import type { Content, ContentColumns, ContentText, CustomTableLayout, TDocumentDefinitions } from "pdfmake/interfaces";
import { type Locale, type MessageKey, translate } from "@/i18n";
import { ENGAGEMENT_DIMENSIONS } from "@/lib/engagement";
import { indicatorsToGoals, reachOf, ringPoints, shapePoints, spoke } from "@/lib/thinking";
import { VIOLATION_LABEL_KEYS, VIOLATION_SEVERITY } from "@/lib/violation";

type PdfFontPair = { body: string; heading: string };

function pdfFontsFor(locale: Locale): PdfFontPair {
  if (locale === "ko") return { body: "NotoSansKR", heading: "NotoSerifKR" };
  if (locale === "th") return { body: "NotoSansThai", heading: "NotoSerifThai" };
  return { body: "NotoSansTC", heading: "GenSenRounded" };
}

async function fontUrlsFor(locale: Locale): Promise<PdfFontPair> {
  if (locale === "ko") {
    const [body, heading] = await Promise.all([
      import("@/assets/NotoSansKR-Regular.woff?url"),
      import("@/assets/NotoSerifKR-SemiBold.woff?url"),
    ]);
    return { body: body.default, heading: heading.default };
  }
  if (locale === "th") {
    const [body, heading] = await Promise.all([
      import("@/assets/NotoSansThai-Regular.woff?url"),
      import("@/assets/NotoSerifThai-SemiBold.woff?url"),
    ]);
    return { body: body.default, heading: heading.default };
  }
  const [body, heading] = await Promise.all([
    import("@/assets/NotoSansTC-Regular.woff?url"),
    import("@/assets/GenSenRounded2TW-Bold.woff?url"),
  ]);
  return { body: body.default, heading: heading.default };
}

type Person = StudentReport | TeacherReport["students"][number];
const disclosedEngagement = (person: Person): Engagement | null =>
  person.engagement.visibility === "shown" ? person.engagement.value : null;
type ReportChart = { svg: string; notes: string[] };
type ExportSelection =
  | { kind: "group"; report: TeacherReport; chart: ReportChart | null }
  | { kind: "person"; report: Report; person: Person }
  | { kind: "all"; report: TeacherReport };

export interface ReportPdfPalette {
  ink: string;
  muted: string;
  paper: string;
  surface: string;
  accent: string;
  line: string;
  flag: string;
  care: string;
  clusters: readonly [string, string, string, string, string];
}

export function reportPdfPalette(): ReportPdfPalette {
  const style = getComputedStyle(document.documentElement);
  const token = (name: string): string => {
    const value = style.getPropertyValue(`--color-${name}`).trim();
    if (!value) throw new Error(`Missing report color: ${name}`);
    return value;
  };
  return {
    ink: token("comic-ink"),
    muted: token("comic-graphite"),
    paper: token("comic-paper"),
    surface: token("comic-ground"),
    accent: token("comic-ochre"),
    line: token("comic-dot"),
    flag: token("flag"),
    care: token("moss"),
    clusters: [
      token("stance-base-1"),
      token("stance-base-2"),
      token("stance-base-3"),
      token("stance-base-4"),
      token("stance-base-5"),
    ],
  };
}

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

function thinkingSvg(person: Person, locale: Locale, colors: ReportPdfPalette): string | null {
  if (!person.indicators) return null;
  const values = indicatorsToGoals(person.indicators);
  const rings = [0.22, 0.48, 0.74, 1].map((reach) => {
    return `<polygon points="${ringPoints(values.length, 98 * reach)}" fill="none" stroke="${colors.line}"/>`;
  });
  const axes = values.map((goal, index) => {
    const [x, y] = spoke(index, values.length, 98);
    const [lx, ly] = spoke(index, values.length, 118);
    const [px, py] = spoke(index, values.length, 98 * reachOf(goal.level));
    const key = goals[index]?.[0];
    const words = (key ? translate(locale, key) : goal.code).split(" ");
    const lines: string[] = [];
    for (const word of words) {
      const last = lines.at(-1);
      if (last && last.length + word.length < 18) lines[lines.length - 1] = `${last} ${word}`;
      else lines.push(word);
    }
    const label = lines
      .map(
        (line, i) =>
          `<tspan x="${lx}" dy="${i ? 14 : 0}">${line.replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</tspan>`,
      )
      .join("");
    return `<line x1="0" y1="0" x2="${x}" y2="${y}" stroke="${colors.line}"/><text x="${lx}" y="${ly}" text-anchor="${lx > 8 ? "start" : lx < -8 ? "end" : "middle"}" font-size="11.5" font-family="${pdfFontsFor(locale).body}" fill="${colors.muted}">${label}</text><circle cx="${px}" cy="${py}" r="3.2" fill="${colors.ink}"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="300" viewBox="-210 -150 420 300">${rings.join("")}<polygon points="${shapePoints(values, 98)}" fill="${colors.accent}" fill-opacity="0.2" stroke="${colors.ink}" stroke-width="1.5"/>${axes.join("")}</svg>`;
}

export function reportPdfDefinition(
  selection: ExportSelection,
  locale: Locale,
  colors: ReportPdfPalette,
): TDocumentDefinitions {
  const fonts = pdfFontsFor(locale);
  const t = (key: MessageKey, vars?: Record<string, string | number>) => translate(locale, key, vars);
  const titleKeys = {
    group: "report_pdf_title_group",
    person: "report_pdf_title_person",
    all: "report_pdf_title_all",
  } as const;
  const title = t(titleKeys[selection.kind]);
  const heading = (text: string): ContentText => ({ text, style: "heading", headlineLevel: 1, margin: [0, 18, 0, 8] });
  const turnLabel = (turn: number) => t("report_turn_ref", { turns: turn });
  const continuations = new Map<string, string>();
  const identified = <T extends ContentColumns | ContentText>(node: T, id: string): T & { id: string } => ({
    ...node,
    id,
  });
  const detail = (heading: ContentColumns | ContentText, body: ContentText, explanation?: Content): Content[] => {
    const id = `detail-${continuations.size}`;
    continuations.set(id, `${id}-body`);
    return [identified(heading, id), ...(explanation ? [explanation] : []), identified(body, `${id}-body`)];
  };
  const label = (text: string): Content => ({ text, style: "label", headlineLevel: 2, margin: [0, 10, 0, 4] });
  const masthead = (): Content[] => [
    { text: title, style: "title", margin: [0, 2, 0, 7] },
    { text: selection.report.topicTitle, style: "topic", margin: [0, 0, 0, 15] },
    {
      canvas: [{ type: "line", x1: 0, y1: 0, x2: 58, y2: 0, lineWidth: 3, lineColor: colors.accent }],
      margin: [0, 0, 0, 8],
    },
  ];
  const nameOf = (person: Person, teacher: boolean): string => {
    const guest = "participantKind" in person && person.participantKind === "guest" ? ` [${t("guest_badge")}]` : "";
    return teacher && person.participantName !== person.pseudonym
      ? `${person.participantName}${guest} · ${person.pseudonym}`
      : `${person.participantName}${guest}`;
  };
  const shorten = (text: string): string => {
    const chars = Array.from(text.replace(/\s+/g, " "));
    return chars.length > 32 ? `${chars.slice(0, 32).join("")}…` : chars.join("");
  };
  const runningHeader = (identity?: string): Content => ({
    margin: [52, 26, 52, 0],
    stack: [
      {
        columns: [
          { text: t("brand_name"), font: fonts.heading, fontSize: 11, width: "auto" },
          { text: shorten(identity ?? selection.report.topicTitle), alignment: "right", style: "reference" },
        ],
        columnGap: 20,
      },
      {
        canvas: [{ type: "line", x1: 0, y1: 0, x2: 491.28, y2: 0, lineWidth: 0.5, lineColor: colors.line }],
        margin: [0, 7, 0, 0],
      },
    ],
  });
  const tableLayout: CustomTableLayout = {
    hLineWidth: (row, node) => (row === 0 || row === node.table.body.length ? 0 : row === 1 ? 0.9 : 0.35),
    vLineWidth: () => 0,
    hLineColor: (row) => (row === 1 ? colors.accent : colors.line),
    paddingLeft: () => 10,
    paddingRight: () => 10,
    paddingTop: () => 9,
    paddingBottom: () => 9,
    fillColor: (row) => (row === 0 || row % 2 === 0 ? colors.surface : colors.paper),
  };
  const keepTogether = (...stack: Content[]): Content => ({ stack, unbreakable: true });
  const engagement = (value: Engagement | null, reference: (turns: readonly number[]) => Content[]): Content[] => {
    if (!value) return [];
    return [
      heading(t("report_engagement")),
      { text: t("report_engagement_hint"), style: "hint", margin: [0, 0, 0, 4] },
      ...dimensions.map(([key, name]): Content => {
        const item = value[key];
        return keepTogether(
          ...detail(
            {
              columns: [
                { text: t(name), style: "label" },
                { text: t("report_engagement_level", { level: item.level }), style: "level", width: "auto" },
              ],
              headlineLevel: 2,
              margin: [0, 11, 0, 5],
            },
            { text: item.level === 0 ? t("report_engagement_unseen") : item.evidence, margin: [0, 0, 0, 2] },
          ),
          ...reference(item.turns),
        );
      }),
    ];
  };
  const personContent = (person: Person, teacher: boolean, index = 0): Content[] => {
    const excerpts = new Map(person.excerpts?.map((item) => [item.turn, item]));
    const cited = new Set<number>();
    const destination = (turn: number) => `person-${index}-turn-${turn}`;
    const reference = (turns: readonly number[]): Content[] => {
      if (!turns.length) return [];
      const links: ContentText[] = [];
      let linked = false;
      for (const turn of [...new Set(turns)].sort((a, b) => a - b)) {
        if (links.length) links.push({ text: "  ·  " });
        if (excerpts.has(turn)) {
          cited.add(turn);
          linked = true;
          links.push({ text: turnLabel(turn), linkToDestination: destination(turn), decoration: "underline" });
        } else {
          links.push({ text: turnLabel(turn) });
        }
      }
      if (linked) links.push({ text: `  (${t("report_turn_see_appendix")})` });
      return [{ text: links, style: "reference", margin: [0, 3, 0, 8] }];
    };
    const content: Content[] = [
      { text: nameOf(person, teacher), style: "person", headlineLevel: 1, margin: [0, 9, 0, 4] },
    ];
    if (person.positions.length) {
      content.push(heading(t("report_positions")));
      for (const position of person.positions) {
        content.push(
          ...detail(
            {
              columns: [
                { text: position.axis, fontSize: 11 },
                { text: t("report_position", { at: position.at }), style: "reference", width: "auto" },
              ],
              headlineLevel: 2,
              margin: [0, 7, 0, 4],
            },
            { text: position.view, margin: [0, 0, 0, 7] },
          ),
        );
      }
    }
    if (person.indicators) {
      content.push(heading(t("thinking_title")), { text: t("thinking_hint"), style: "hint", margin: [0, 0, 0, 8] });
      const svg = thinkingSvg(person, locale, colors);
      if (svg) content.push({ svg, width: 308, alignment: "center", margin: [0, 6, 0, 12] });
      indicatorsToGoals(person.indicators).forEach((goal, index) => {
        const keys = goals[index];
        const level = levelKeys[goal.level];
        if (!keys || !level) return;
        const [name, criterion] = keys;
        content.push(
          keepTogether(
            ...detail(
              {
                columns: [
                  { text: `${t(name)} (${goal.code})`, style: "label" },
                  { text: t(level), style: "level", width: "auto" },
                ],
                headlineLevel: 2,
                margin: [0, 11, 0, 4],
              },
              goal.evidence
                ? { text: goal.evidence, margin: [0, 0, 0, 2] }
                : { text: t(criterion), style: "hint", margin: [0, 0, 0, 5] },
              goal.evidence ? { text: t(criterion), style: "hint", margin: [0, 0, 0, 5] } : undefined,
            ),
            ...reference(goal.turns ?? []),
          ),
        );
      });
    }
    const analysis = person.analysis;
    if (!analysis) content.push({ text: t("report_no_data"), style: "hint", margin: [0, 14, 0, 8] });
    else {
      content.push(heading(t("report_summary")));
      const entries = analysis.stated
        ? ([
            ["report_claim", analysis.claim],
            ["report_reason", analysis.reasons],
            ...(analysis.tension ? [["report_tension", analysis.tension] as const] : []),
          ] as const)
        : [["report_doing", analysis.doing] as const];
      for (const [name, item] of entries)
        content.push(keepTogether(label(t(name)), { text: item.text, margin: [0, 0, 0, 2] }, ...reference(item.turns)));
      if (person.violations.length)
        content.push(
          heading(t("report_violations")),
          ...person.violations.map((item): Content => {
            const severity = VIOLATION_SEVERITY[item.type];
            return {
              text: [
                { text: `#${item.turn} · ` },
                { text: t(VIOLATION_LABEL_KEYS[item.type]), bold: severity !== "standard" },
                { text: ` —「${item.excerpt}」` },
              ],
              ...(severity === "severe" ? { color: colors.flag } : {}),
              ...(severity === "care" ? { color: colors.care } : {}),
              margin: [0, 0, 0, 8],
            };
          }),
        );
    }
    content.push(...engagement(disclosedEngagement(person), reference));
    if (cited.size) content.push(heading(t("report_turn_appendix")));
    const speech = (speaker: MessageKey, text: string): ContentText => ({
      text: [{ text: t(speaker), style: "level" }, "   ", text],
      margin: [0, 0, 0, 6],
    });
    for (const turn of [...cited].sort((a, b) => a - b)) {
      const excerpt = excerpts.get(turn);
      if (!excerpt) continue;
      content.push(
        keepTogether(
          { text: turnLabel(turn), id: destination(turn), style: "label", headlineLevel: 2, margin: [0, 10, 0, 5] },
          ...(excerpt.assistant ? [speech("dlg_socrates", excerpt.assistant)] : []),
          speech("report_turn_student", excerpt.student),
        ),
      );
    }
    return content;
  };
  const axisGroupContent = (axes: readonly ClassReportAxis[], prefix: string, titleKey: MessageKey): Content[] => {
    if (axes.length === 0) return [];
    const nodes: Content[] = [{ text: t(titleKey), style: "label", headlineLevel: 2, margin: [0, 10, 0, 4] }];
    axes.forEach((axis, index) => {
      const id = `${prefix}-axis-${index}`;
      const bodyId = `${id}-body`;
      continuations.set(id, bodyId);
      nodes.push(
        { text: axis.name, fontSize: 11.5, headlineLevel: 3, margin: [0, 9, 0, 3], id },
        { text: `${axis.low} ↔ ${axis.high}`, style: "reference", margin: [0, 0, 0, 6] },
        ...axis.positions.flatMap((position, positionIndex): Content[] => {
          const positionLabelId = `${id}-position-${positionIndex}`;
          const positionBodyId = positionIndex === 0 ? bodyId : `${positionLabelId}-body`;
          continuations.set(positionLabelId, positionBodyId);
          return [
            identified(
              {
                columns: [
                  { text: position.id, fontSize: 10 },
                  { text: t("report_position", { at: position.at }), style: "reference", width: "auto" },
                ],
                margin: [0, 8, 0, 4],
              },
              positionLabelId,
            ),
            { id: positionBodyId, text: position.view, margin: [12, 0, 0, 10] },
          ];
        }),
        {
          text: axis.why,
          style: "hint",
          margin: [0, 0, 0, 8],
          ...(axis.positions.length ? {} : { id: bodyId }),
        },
      );
    });
    return nodes;
  };
  const groupContent = (): Content[] => {
    if (selection.kind !== "group") return [];
    const content = masthead();
    const group = selection.report.classReport;
    if (group) {
      content.push(
        heading(t("report_overview")),
        ...group.overview.map((text): Content => ({ text, margin: [0, 0, 0, 9] })),
      );
      if (selection.chart)
        content.push(
          heading(t("stance_title")),
          {
            svg: selection.chart.svg.replaceAll('font-family="NotoSansTC"', `font-family="${fonts.body}"`),
            fit: [491.28, 300],
            alignment: "center",
            margin: [0, 8, 0, 12],
          },
          ...selection.chart.notes.map((text): Content => ({ text, style: "hint", margin: [0, 0, 0, 7] })),
        );
      const presetAxes = group.axes ?? [];
      const emergentAxes = group.emergentAxes ?? [];
      const axisGroups = [
        ...(presetAxes.length ? [{ axes: presetAxes, prefix: "preset", titleKey: "report_preset_axes" as const }] : []),
        ...(emergentAxes.length
          ? [{ axes: emergentAxes, prefix: "emergent", titleKey: "report_emergent_axes" as const }]
          : []),
      ];
      if (axisGroups.length > 0) {
        content.push({ ...heading(t("report_axes")), id: "axes-heading" });
        const firstGroup = axisGroups[0];
        if (firstGroup) continuations.set("axes-heading", `${firstGroup.prefix}-axis-0-body`);
        for (const axisGroup of axisGroups)
          content.push(...axisGroupContent(axisGroup.axes, axisGroup.prefix, axisGroup.titleKey));
      }
      if (group.unstated.length)
        content.push(heading(t("report_unstated")), { text: group.unstated.join("、"), margin: [0, 0, 0, 8] });
    } else content.push({ text: t("report_partial"), style: "hint", margin: [0, 18, 0, 8] });
    if (selection.report.engagementVisibility.classReport) {
      const judged = selection.report.students.flatMap((student) => {
        const value = disclosedEngagement(student);
        return value ? [{ student, value }] : [];
      });
      if (judged.length)
        content.push(
          heading(t("report_engagement")),
          { text: t("report_engagement_hint"), style: "hint", margin: [0, 0, 0, 10] },
          {
            table: {
              headerRows: 1,
              keepWithHeaderRows: 1,
              dontBreakRows: true,
              widths: ["*", 80, 80, 80],
              body: [
                [
                  { text: t("report_engagement_pseudonym"), style: "tableHeading" },
                  ...dimensions.map(([, name]) => ({
                    text: t(name),
                    style: "tableHeading",
                    alignment: "center" as const,
                  })),
                ],
                ...judged.map(({ student, value }) => [
                  {
                    text: `${student.pseudonym}${student.participantKind === "guest" ? ` [${t("guest_badge")}]` : ""}`,
                    fontSize: 9.5,
                  },
                  ...dimensions.map(([key]) => ({
                    text: t("report_engagement_level", { level: value[key].level }),
                    alignment: "center" as const,
                  })),
                ]),
              ],
            },
            layout: tableLayout,
          },
        );
    }
    return content;
  };
  let content: Content[];
  if (selection.kind === "group") content = [{ section: groupContent() }];
  else if (selection.kind === "person") {
    const teacher = selection.report.role === "teacher";
    content = [
      {
        section: [...masthead(), ...personContent(selection.person, teacher)],
        header: runningHeader(nameOf(selection.person, teacher)),
      },
    ];
  } else {
    content = selection.report.students.map((person, index) => ({
      section: [...masthead(), ...personContent(person, true, index)],
      header: runningHeader(nameOf(person, true)),
    }));
    if (!content.length) content = [{ section: [...masthead(), { text: t("report_no_data"), style: "hint" }] }];
  }
  return {
    content,
    info: { title },
    language: locale,
    pageSize: "A4",
    pageMargins: [52, 60, 52, 58],
    defaultStyle: { font: fonts.body, fontSize: 10.5, lineHeight: 1.18, color: colors.ink },
    styles: {
      title: { font: fonts.heading, fontSize: 26, lineHeight: 1.04 },
      topic: { fontSize: 11.5, lineHeight: 1.16, color: colors.muted },
      heading: { font: fonts.heading, fontSize: 14, lineHeight: 1.1 },
      person: { fontSize: 16.5, lineHeight: 1.12 },
      label: { font: fonts.heading, fontSize: 11.5, lineHeight: 1.12 },
      level: { font: fonts.heading, fontSize: 11, lineHeight: 1.12, color: colors.muted },
      hint: { fontSize: 9.25, lineHeight: 1.16, color: colors.muted },
      reference: { fontSize: 8.25, lineHeight: 1.1, color: colors.muted },
      tableHeading: { font: fonts.heading, fontSize: 9.5, lineHeight: 1.12 },
    },
    header: runningHeader(),
    footer: (page, pages): Content => ({
      margin: [52, 13, 52, 0],
      columns: [
        { text: title, style: "reference" },
        { text: t("report_pdf_page", { page, pages }), style: "reference", alignment: "right" },
      ],
    }),
    pageBreakBefore: (node, page) => {
      const next = node.id ? continuations.get(node.id) : undefined;
      const following = page.getFollowingNodesOnPage();
      if (next)
        return (
          !following.some((item) => item.id === next) && page.getNodesOnNextPage().some((item) => item.id === next)
        );
      return (
        (node.headlineLevel === 1 || node.headlineLevel === 2) &&
        following.length === 0 &&
        page.getNodesOnNextPage().length > 0
      );
    },
  };
}

const semanticToken = "(ink(?:-soft|-faint)?|paper|line(?:-strong)?|stance-[1-5])";
const semanticPatterns = {
  fill: new RegExp(`(?:^|\\s)fill-${semanticToken}(?:\\s|$)`),
  stroke: new RegExp(`(?:^|\\s)stroke-${semanticToken}(?:\\s|$)`),
};

export function reportChartSvg(container: Element, colors: ReportPdfPalette = reportPdfPalette()): ReportChart | null {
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
  const semantic: Record<string, string> = {
    ink: colors.ink,
    "ink-soft": colors.muted,
    "ink-faint": colors.muted,
    paper: colors.paper,
    line: colors.line,
    "line-strong": colors.line,
    ...Object.fromEntries(colors.clusters.map((color, index) => [`stance-${index + 1}`, color])),
  };
  originals.forEach((element, index) => {
    const target = copies[index];
    if (!target) return;
    const style = getComputedStyle(element);
    const classes = element.getAttribute("class") ?? "";
    for (const property of ["fill", "stroke", "stroke-width", "font-size", "opacity"]) {
      let value = style.getPropertyValue(property);
      if (property === "fill" || property === "stroke") {
        const token = classes.match(semanticPatterns[property])?.[1];
        if (token) value = semantic[token] ?? value;
        if (property === "fill" && /\bfill-(?:none|transparent)\b/.test(classes)) value = "none";
        value = normalizeColor(value);
      }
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
    background.setAttribute("fill", colors.paper);
    copy.prepend(background);
  }
  const notes = [...(chart.closest("section")?.querySelectorAll("[data-stance-group]") ?? [])]
    .map((group) => [...group.querySelectorAll("p")].map((paragraph) => paragraph.textContent?.trim() ?? "").join("\n"))
    .filter(Boolean);
  return { svg: new XMLSerializer().serializeToString(copy), notes };
}

export async function downloadReportPdf(selection: ExportSelection, locale: Locale): Promise<void> {
  const pdfMake = (await import("pdfmake/build/pdfmake")).default;
  const fonts = pdfFontsFor(locale);
  const urls = await fontUrlsFor(locale);
  const body = new URL(urls.body, window.location.origin).href;
  const heading = new URL(urls.heading, window.location.origin).href;
  pdfMake.addFonts({ [fonts.body]: { normal: body }, [fonts.heading]: { normal: heading } });
  await pdfMake
    .createPdf(reportPdfDefinition(selection, locale, reportPdfPalette()))
    .download(`socrates-${selection.kind}.pdf`);
}
