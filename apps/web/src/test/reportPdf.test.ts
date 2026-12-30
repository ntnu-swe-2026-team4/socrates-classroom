import { expect, test } from "vitest";
import { createElement } from "react";
import { cleanup, render } from "@testing-library/react";
import type { TeacherReport } from "@socrates/contract";
import { StanceConstellation } from "@/components/StanceConstellation";
import { reportChartSvg as captureChart, reportPdfDefinition as buildPdf } from "@/lib/reportPdf";
import type { Locale } from "@/i18n";
import { readFile } from "node:fs/promises";
import type { TDocumentDefinitions } from "pdfmake/interfaces";

const palette = {
  ink: "#0b0b0b",
  muted: "#5e5d58",
  paper: "#ffffff",
  surface: "#f3f3f1",
  accent: "#ceae62",
  line: "#cfcfcb",
  flag: "#a3241f",
  care: "#5c6b2f",
  clusters: ["#c1302a", "#2f5d8a", "#a57a14", "#5c6b2f", "#7a4a8c"] as const,
};
const reportPdfDefinition = (selection: Parameters<typeof buildPdf>[0], locale: Locale) =>
  buildPdf(selection, locale, palette);
const reportChartSvg = (container: Element) => captureChart(container, palette);

async function pdfEngine() {
  const pdfMake = (await import("pdfmake/build/pdfmake")).default;
  const names = ["NotoSansTC-Regular.woff", "GenSenRounded2TW-Bold.woff"];
  const files: Record<string, string> = {};
  for (const name of names) files[name] = (await readFile(`src/assets/${name}`)).toString("base64");
  pdfMake.addVirtualFileSystem(files);
  pdfMake.addFonts({ NotoSansTC: { normal: names[0] }, GenSenRounded: { normal: names[1] } });
  return pdfMake;
}

async function readPdfPages(definition: TDocumentDefinitions) {
  const pdfMake = await pdfEngine();
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const bytes = await pdfMake.createPdf(definition).getBuffer();
  const task = getDocument({ data: new Uint8Array(bytes), disableFontFace: true, useSystemFonts: true });
  try {
    const pdf = await task.promise;
    const pages = [];
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      const items = (await page.getTextContent()).items.flatMap((item) => ("str" in item ? [item] : []));
      const viewport = page.getViewport({ scale: 1 });
      pages.push({
        items,
        text: items.map((item) => item.str).join(""),
        width: viewport.width,
        height: viewport.height,
      });
    }
    return pages;
  } finally {
    await task.destroy();
  }
}

const indicator = { level: 2 as const, turns: [1], evidence: "reason" };
const report: TeacherReport = {
  role: "teacher",
  topicTitle: "Question",
  classReport: {
    overview: ["Overview"],
    students: [],
    unstated: [],
    axes: [
      {
        name: "Choice",
        low: "No",
        high: "Yes",
        why: "Because",
        positions: [{ id: "Student 1", turns: [1], view: "Perhaps", end: "middle", at: 50 }],
      },
    ],
    emergentAxes: [
      {
        name: "Emerging axis",
        low: "Individual",
        high: "Community",
        why: "Surfaced in the dialogue",
        positions: [{ id: "Student 2", turns: [1], view: "Leans community", end: "high", at: 80 }],
      },
    ],
  },
  engagementVisibility: { classReport: false, student: false },
  students: [
    {
      participantId: "secret-id-1",
      participantName: "Alice Private",
      participantKind: "member",
      pseudonym: "Student 1",
      positions: [],
      analysis: null,
      indicators: { c1: indicator, c2: indicator, s1: indicator, s2: indicator, a1: indicator, a2: indicator },
      engagement: { visibility: "shown", value: { substance: indicator, uptake: indicator, focus: indicator } },
      violations: [],
    },
    {
      participantId: "secret-id-2",
      participantName: "Bob Private",
      participantKind: "guest",
      pseudonym: "Student 2",
      positions: [],
      analysis: null,
      indicators: null,
      engagement: { visibility: "hidden" },
      violations: [],
    },
  ],
};

test("group PDF excludes real names and ids and follows class engagement visibility", () => {
  const hidden = JSON.stringify(
    reportPdfDefinition({ kind: "group", report, chart: { svg: "<svg/>", notes: [] } }, "en"),
  );
  expect(hidden).not.toContain("Alice Private");
  expect(hidden).not.toContain("secret-id");
  expect(hidden).not.toContain("Substance");
  const shown = JSON.stringify(
    reportPdfDefinition(
      {
        kind: "group",
        report: { ...report, engagementVisibility: { classReport: true, student: false } },
        chart: null,
      },
      "en",
    ),
  );
  expect(shown).toContain("Student 1");
  expect(shown).toContain("Substance");
  expect(shown).not.toContain("Alice Private");
});

test("combined student PDF contains one section per student, includes the thinking chart, marks guests, and excludes ids", () => {
  const document = JSON.stringify(reportPdfDefinition({ kind: "all", report }, "en"));
  expect(document).toContain("Alice Private");
  expect(document).toContain("Bob Private");
  expect(document).toContain("Bob Private [Guest]");
  expect(document).not.toContain("Alice Private [Guest]");
  expect(document).toContain("Student 1");
  expect(document).toContain("<svg");
  expect(document).not.toContain("secret-id");
});

test("a selected student PDF contains only the selected student and never a participant id", () => {
  const person = report.students[0];
  if (!person) throw new Error("Missing test student");
  const document = JSON.stringify(reportPdfDefinition({ kind: "person", report, person }, "en"));
  expect(document).toContain("Alice Private");
  expect(document).not.toContain("Bob Private");
  expect(document).not.toContain("Guest");
  expect(document).not.toContain("secret-id");

  const guest = report.students[1];
  if (!guest) throw new Error("Missing test guest");
  const guestDoc = JSON.stringify(reportPdfDefinition({ kind: "person", report, person: guest }, "en"));
  expect(guestDoc).toContain("Bob Private [Guest]");
  expect(guestDoc).not.toContain("Alice Private");
});

test("violations render localized labels with severe and care emphasis", () => {
  const person = report.students[0];
  if (!person) throw new Error("Missing test student");
  const document = JSON.stringify(
    reportPdfDefinition(
      {
        kind: "person",
        report,
        person: {
          ...person,
          analysis: { stated: false, doing: { text: "Weighing the options", turns: [1] } },
          violations: [
            { turn: 1, type: "harassment_hate", excerpt: "insult" },
            { turn: 2, type: "self_harm", excerpt: "care" },
            { turn: 3, type: "off_topic", excerpt: "homework" },
          ],
        },
      },
      "en",
    ),
  );
  expect(document).toContain("Harassment or hate");
  expect(document).toContain("Self-harm concern");
  expect(document).toContain("Off-topic / academic misuse");
  expect(document).toContain(palette.flag);
  expect(document).toContain(palette.care);
});

test("short multiline topics are normalized to one running-header line", async () => {
  const pages = await readPdfPages(
    reportPdfDefinition(
      { kind: "group", report: { ...report, topicTitle: "短題\n  換行\t 討論" }, chart: null },
      "zh-TW",
    ),
  );
  for (const page of pages) {
    const topic = page.items.filter((item) => item.transform[5] > page.height - 55 && /短題|換行|討論/.test(item.str));
    expect(topic.map((item) => item.str).join("")).toBe("短題 換行 討論");
    expect(new Set(topic.map((item) => item.transform[5])).size).toBe(1);
  }
}, 30_000);

test("combined PDF starts each student on a separate page and identifies the student in every running header", async () => {
  const [first, second] = report.students;
  if (!first || !second) throw new Error("Missing test students");
  const students = [
    {
      ...first,
      indicators: null,
      engagement: { visibility: "hidden" as const },
      analysis: {
        stated: true as const,
        claim: { text: "First student claim", turns: [1] },
        reasons: {
          text: `${"A long explanation for this student's decision.\n".repeat(80)}First student end`,
          turns: [2],
        },
        tension: null,
      },
    },
    second,
  ];
  const pages = await readPdfPages(reportPdfDefinition({ kind: "all", report: { ...report, students } }, "en"));
  const secondStart = pages.findIndex((page) => page.text.includes("Bob Private"));
  expect(secondStart).toBeGreaterThan(1);
  expect(pages[secondStart - 1]?.text).toContain("First student end");
  for (const [index, page] of pages.entries()) {
    const header = page.items
      .filter((item) => item.transform[5] > page.height - 55)
      .map((item) => item.str)
      .join("");
    expect(header).toContain(index < secondStart ? "Alice Private" : "Bob Private [Guest]");
    expect(page.text).not.toContain(index < secondStart ? "Bob Private" : "Alice Private");
  }
}, 30_000);

test("chart export replaces dark cluster fills and strokes with the printable cluster palette", () => {
  const container = document.createElement("div");
  container.innerHTML = `<svg data-stance-stage="2" viewBox="-320 -240 640 480">
    <circle class="fill-stance-2" />
    <path class="stroke-stance-2 fill-none" />
  </svg>`;
  const style = document.createElement("style");
  style.textContent = ".fill-stance-2 { fill: rgb(127, 176, 220); } .stroke-stance-2 { stroke: rgb(127, 176, 220); }";
  document.head.append(style);
  try {
    const exported = reportChartSvg(container);
    if (!exported) throw new Error("Missing exported chart");
    const chart = document.createElement("div");
    chart.innerHTML = exported.svg;
    expect(chart.querySelector("circle")?.getAttribute("fill")).toBe("#2f5d8a");
    expect(chart.querySelector("path")?.getAttribute("stroke")).toBe("#2f5d8a");
    expect(chart.querySelector("path")?.getAttribute("fill")).toBe("none");
  } finally {
    style.remove();
  }
});

test("long Chinese reports keep readable leading, printable margins, complete text, and page numbers", async () => {
  const student = report.students[0];
  if (!student) throw new Error("Missing test student");
  const text = Array.from({ length: 90 }, (_, i) => `行距測試${i + 1}：這段中文應保留清楚的閱讀間距。`).join("\n");
  const person = {
    ...student,
    positions: [],
    indicators: null,
    engagement: { visibility: "hidden" as const },
    analysis: {
      stated: true as const,
      claim: { text: "我會先確認每個人的生命都有相同價值。", turns: [1] },
      reasons: { text: `${text}\n長文結束標記`, turns: [2, 3] },
      tension: null,
    },
  };
  const pages = await readPdfPages(
    reportPdfDefinition({ kind: "person", report: { ...report, topicTitle: "中文跨頁閱讀" }, person }, "zh-TW"),
  );
  expect(pages.length).toBeGreaterThan(1);
  expect(pages.map((page) => page.text).join("")).toContain("長文結束標記");
  for (const [index, page] of pages.entries()) {
    const lines = page.items.filter((item) => item.str.includes("行距測試"));
    for (let i = 1; i < lines.length; i++) {
      const previous = lines[i - 1];
      const current = lines[i];
      if (!previous || !current) throw new Error("Missing text line");
      const leading = Math.abs(previous.transform[5] - current.transform[5]);
      const fontSize = Math.hypot(current.transform[0], current.transform[1]);
      expect(leading).toBeGreaterThanOrEqual(fontSize * 1.5);
      expect(leading).toBeLessThanOrEqual(fontSize * 2);
    }
    for (const item of page.items.filter((item) => item.str.trim())) {
      expect(item.transform[4]).toBeGreaterThanOrEqual(32);
      expect(item.transform[4] + item.width).toBeLessThanOrEqual(page.width - 32);
      expect(item.transform[5]).toBeGreaterThanOrEqual(24);
      expect(item.transform[5] + item.height).toBeLessThanOrEqual(page.height - 24);
    }
    expect(page.text.replaceAll(" ", "")).toContain(`第${index + 1}頁／共${pages.length}頁`);
  }
}, 30_000);

test("multipage class engagement tables repeat column headings and retain every pseudonym without private identities", async () => {
  const student = report.students[0];
  if (!student) throw new Error("Missing test student");
  const expanded: TeacherReport = {
    ...report,
    engagementVisibility: { classReport: true, student: false },
    classReport: { overview: ["Overview"], students: [], unstated: [], axes: [], emergentAxes: [] },
    students: Array.from({ length: 60 }, (_, i) => ({ ...student, pseudonym: `Student ${i + 1}` })),
  };
  const pages = await readPdfPages(reportPdfDefinition({ kind: "group", report: expanded, chart: null }, "en"));
  const tablePages = pages.filter((page) => /Student\s*\d/.test(page.text));
  expect(tablePages.length).toBeGreaterThan(1);
  const text = pages.map((page) => page.text).join("");
  expect(text).toContain("Student 60");
  expect(text).not.toContain("Alice Private");
  expect(text).not.toContain("secret-id");
  for (const page of tablePages) {
    for (const heading of ["Substance", "Uptake", "Focus"])
      expect(page.items.filter((item) => item.str === heading)).toHaveLength(1);
  }
}, 30_000);

test("thinking indicator labels and criteria stay with the start of their evidence across page boundaries", async () => {
  const student = report.students[0];
  if (!student?.indicators) throw new Error("Missing test indicators");
  const split: number[] = [];
  for (let count = 0; count < 12; count++) {
    const person = {
      ...student,
      positions: Array.from({ length: count }, () => ({
        axis: "Decision",
        at: 50,
        end: "middle" as const,
        view: "Consider the consequences and the responsibility for each choice.",
      })),
      indicators: { ...student.indicators, c1: { ...indicator, evidence: "First indicator evidence" } },
    };
    const pages = await readPdfPages(reportPdfDefinition({ kind: "person", report, person }, "en"));
    const headingPage = pages.find((page) => page.text.includes("(C1)"));
    if (!headingPage?.text.includes("First indicator evidence")) split.push(count);
  }
  expect(split).toEqual([]);
}, 30_000);

test("class axis headings stay with the first participant position", async () => {
  const group = report.classReport;
  const axis = group?.axes[0];
  if (!group || !axis) throw new Error("Missing test axis");
  const split: number[] = [];
  for (let count = 1; count <= 12; count++) {
    const expanded = {
      ...report,
      classReport: { ...group, overview: Array.from({ length: count }, () => "Overview paragraph ".repeat(15)) },
    };
    const pages = await readPdfPages(reportPdfDefinition({ kind: "group", report: expanded, chart: null }, "en"));
    const headingPage = pages.find((page) => page.text.includes("Stance distribution"));
    if (!headingPage?.text.includes("Perhaps")) split.push(count);
  }
  expect(split).toEqual([]);
}, 30_000);

test("the exported single-axis chart excludes empty vertical space without clipping its plotted content", () => {
  const container = document.createElement("div");
  container.innerHTML =
    '<svg data-stance-stage="1" viewBox="-320 -240 640 480"><line x1="-200" y1="0" x2="200" y2="0" /></svg>';
  const chart = container.querySelector("svg");
  if (!chart) throw new Error("Missing chart");
  Object.defineProperty(chart, "getBBox", { value: () => ({ x: -200, y: -12, width: 400, height: 24 }) });
  const output = reportChartSvg(container);
  if (!output) throw new Error("Chart was not exported");
  const exportedContainer = document.createElement("div");
  exportedContainer.innerHTML = output.svg;
  const exported = exportedContainer.querySelector("svg");
  if (!exported) throw new Error("Exported SVG is invalid");
  const viewBox = (exported.getAttribute("viewBox") ?? "").split(/\s+/).map(Number);
  expect(viewBox[0]).toBeLessThanOrEqual(-200);
  expect((viewBox[0] ?? 0) + (viewBox[2] ?? 0)).toBeGreaterThanOrEqual(200);
  expect(viewBox[1]).toBeLessThanOrEqual(-12);
  expect((viewBox[1] ?? 0) + (viewBox[3] ?? 0)).toBeGreaterThanOrEqual(12);
  expect(viewBox[3]).toBeLessThan(150);
});

test("the printed chart keeps both long labels inside its margins and the report retains their full descriptions", async () => {
  const group = report.classReport;
  const axis = group?.axes[0];
  if (!group || !axis) throw new Error("Missing test axis");
  const low = "優先保障每個人自由選擇的權利";
  const high = "優先考量整體社會的長期利益";
  const axes = [{ ...axis, low, high }];
  const { container } = render(createElement(StanceConstellation, { axes }));
  try {
    const svg = container.querySelector("svg[data-stance-stage]");
    if (!svg) throw new Error("Missing chart");
    Object.defineProperty(svg, "getBBox", { value: () => ({ x: -320, y: -24, width: 640, height: 48 }) });
    const chart = reportChartSvg(container);
    if (!chart) throw new Error("Chart was not exported");
    const expanded = { ...report, classReport: { ...group, axes, emergentAxes: [] } };
    const pages = await readPdfPages(reportPdfDefinition({ kind: "group", report: expanded, chart }, "zh-TW"));
    const text = pages.map((page) => page.text).join("");
    expect(text).toContain(`${low} ↔ ${high}`);
    const first = pages[0];
    if (!first) throw new Error("Missing chart page");
    const labels = first.items.filter((item) => item.str.startsWith("優先"));
    expect(labels.length).toBeGreaterThanOrEqual(3);
    for (const item of labels) {
      expect(item.transform[4]).toBeGreaterThanOrEqual(52);
      expect(item.transform[4] + item.width).toBeLessThanOrEqual(first.width - 52);
    }
  } finally {
    cleanup();
  }
}, 30_000);

test("chart export preserves the original view when geometry is unavailable or multiple axes are selected", () => {
  const container = document.createElement("div");
  container.innerHTML = '<svg data-stance-stage="1" viewBox="-320 -240 640 480"></svg>';
  const chart = container.querySelector("svg");
  if (!chart) throw new Error("Missing chart");
  Object.defineProperty(chart, "getBBox", {
    value: () => {
      throw new Error("Geometry unavailable");
    },
  });
  expect(reportChartSvg(container)?.svg).toContain('viewBox="-320 -240 640 480"');
  chart.dataset.stanceStage = "3";
  expect(reportChartSvg(container)?.svg).toContain('viewBox="-320 -240 640 480"');
});

test("PDF section headings remain on the same page as the following content", async () => {
  const pdfMake = await pdfEngine();
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const axis = report.classReport?.axes[0];
  if (!axis || !report.classReport) throw new Error("Missing fixture axis");
  const orphans: number[] = [];
  for (let count = 1; count <= 45; count++) {
    const expanded: TeacherReport = {
      ...report,
      engagementVisibility: { classReport: true, student: false },
      classReport: {
        ...report.classReport,
        overview: Array.from({ length: count }, (_, i) => `Overview line ${i + 1}`),
        axes: [axis, { ...axis, name: "Second axis" }, { ...axis, name: "Third axis" }],
      },
    };
    const definition = reportPdfDefinition(
      {
        kind: "group",
        report: expanded,
        chart: {
          svg: '<svg width="640" height="480" xmlns="http://www.w3.org/2000/svg"><line x1="0" y1="0" x2="640" y2="480" /></svg>',
          notes: [],
        },
      },
      "en",
    );
    const bytes = await pdfMake.createPdf(definition).getBuffer();
    const task = getDocument({ data: new Uint8Array(bytes), disableFontFace: true, useSystemFonts: true });
    const pdf = await task.promise;
    const pages: string[] = [];
    for (let page = 1; page <= pdf.numPages; page++) {
      const items = (await (await pdf.getPage(page)).getTextContent()).items;
      pages.push(items.flatMap((item) => ("str" in item ? [item.str] : [])).join(" "));
    }
    const headingPage = pages.find((page) => page.includes("Engagement"));
    if (!headingPage?.includes("Judged from this conversation only")) orphans.push(count);
    await task.destroy();
  }
  expect(orphans).toEqual([]);
}, 30_000);

test("group PDF separates preset and emergent value axes", () => {
  const document = JSON.stringify(reportPdfDefinition({ kind: "group", report, chart: null }, "en"));
  expect(document).toContain("Pre-configured value axes");
  expect(document).toContain("Emerging value axes");
  expect(document).toContain("Choice");
  expect(document).toContain("Emerging axis");
});

test("the generated student report is a PDF with embedded Chinese font and thinking chart", async () => {
  const pdfMake = await pdfEngine();
  const document = reportPdfDefinition({ kind: "all", report: { ...report, topicTitle: "繁體中文測試" } }, "zh-TW");
  const buffer = await pdfMake.createPdf(document).getBuffer();
  expect(Buffer.from(buffer).subarray(0, 5).toString()).toBe("%PDF-");
  const group = report.classReport;
  if (!group) throw new Error("Missing test class report");
  const { container } = render(createElement(StanceConstellation, { axes: group.axes }));
  try {
    const chart = reportChartSvg(container);
    expect(chart?.svg).toContain("data-stance-point");
    const groupPdf = await pdfMake.createPdf(reportPdfDefinition({ kind: "group", report, chart }, "en")).getBuffer();
    expect(Buffer.from(groupPdf).subarray(0, 5).toString()).toBe("%PDF-");
  } finally {
    cleanup();
  }
}, 30_000);

test("only cited exchanges appear once in order in each person's PDF appendix", async () => {
  const [first, second] = report.students;
  if (!first || !second) throw new Error("Missing students");
  const person = {
    ...first,
    analysis: { stated: false as const, doing: { text: "Exploring", turns: [3, 1] } },
    excerpts: [
      { turn: 1, assistant: null, student: "OpeningReply" },
      { turn: 2, assistant: null, student: "UncitedReply" },
      { turn: 3, assistant: "WhichRule?", student: "ThirdReply" },
    ],
  };
  const other = {
    ...second,
    analysis: { stated: false as const, doing: { text: "Thinking", turns: [1] } },
    excerpts: [{ turn: 1, assistant: null, student: "OtherReply" }],
  };
  const combined = { ...report, students: [person, other] };
  const pages = await readPdfPages(reportPdfDefinition({ kind: "all", report: combined }, "en"));
  const text = pages
    .map((page) => page.text)
    .join("")
    .replaceAll(/\s/g, "");
  expect(text).toMatch(/Turn1.*OpeningReply.*WhichRule\?.*ThirdReply.*BobPrivate.*OtherReply/);
  expect(text.match(/OpeningReply/g)).toHaveLength(1);
  expect(text).not.toContain("UncitedReply");
  expect(JSON.stringify(reportPdfDefinition({ kind: "group", report: combined, chart: null }, "en"))).not.toContain(
    "OpeningReply",
  );
  expect(JSON.stringify(reportPdfDefinition({ kind: "person", report: combined, person }, "en"))).not.toContain(
    "OtherReply",
  );
});

test("a citation cannot start a new page without its assessment", async () => {
  const first = report.students[0];
  if (!first?.indicators) throw new Error("Missing indicators");
  const person = {
    ...first,
    indicators: {
      ...first.indicators,
      s1: { level: 3 as const, evidence: "提出判準並舉例。", turns: [9, 10, 15] },
    },
    analysis: {
      stated: true as const,
      claim: { text: "我的主張。", turns: [31] },
      reasons: { text: "我的理由。", turns: [32] },
      tension: { text: "待釐清的問題。", turns: [33] },
    },
    engagement: {
      visibility: "shown" as const,
      value: {
        substance: { level: 3 as const, evidence: "實質發言的依據。", turns: [41] },
        uptake: indicator,
        focus: indicator,
      },
    },
  };
  const pages = await readPdfPages(reportPdfDefinition({ kind: "person", report, person }, "zh-TW"));
  for (const [turn, text] of [
    [9, "提出判準並舉例。"],
    [31, "我的主張。"],
    [32, "我的理由。"],
    [33, "待釐清的問題。"],
    [41, "實質發言的依據。"],
  ] as const) {
    const page = pages.find((p) => p.text.replaceAll(/\s/g, "").includes(`第${turn}輪`));
    expect(page?.text).toContain(text);
  }
});

test("short appendix questions and answers stay on the same page", async () => {
  const first = report.students[0];
  if (!first) throw new Error("Missing student");
  const excerpts = Array.from({ length: 28 }, (_, i) => ({
    turn: i + 1,
    assistant: `Question${i}?`,
    student: `I would want to know how the reasoning was checked.\nHere is why.\nAnswer${i}.`,
  }));
  const person = {
    ...first,
    indicators: null,
    analysis: { stated: false as const, doing: { text: "Reflecting", turns: excerpts.map((item) => item.turn) } },
    excerpts,
  };
  const pages = await readPdfPages(reportPdfDefinition({ kind: "person", report, person }, "en"));
  for (const { assistant, turn } of excerpts) {
    const page = pages.find((item) => item.text.includes(assistant));
    expect(page?.text).toContain(`Answer${turn - 1}.`);
  }
});
