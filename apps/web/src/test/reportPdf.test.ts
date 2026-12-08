import { expect, test } from "vitest";
import { createElement } from "react";
import { cleanup, render } from "@testing-library/react";
import type { TeacherReport } from "@socrates/contract";
import { StanceConstellation } from "@/components/StanceConstellation";
import { reportChartSvg, reportPdfDefinition } from "@/lib/reportPdf";
import { readFile } from "node:fs/promises";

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
  expect(document).toContain("pageBreak");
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
  const pdfMake = (await import("pdfmake/build/pdfmake")).default;
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const font = await readFile("src/assets/NotoSansTC.ttf");
  pdfMake.addVirtualFileSystem({ "NotoSansTC.ttf": font.toString("base64") });
  pdfMake.addFonts({
    NotoSansTC: {
      normal: "NotoSansTC.ttf",
      bold: "NotoSansTC.ttf",
      italics: "NotoSansTC.ttf",
      bolditalics: "NotoSansTC.ttf",
    },
  });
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

test("the generated student report is a PDF with embedded Chinese font and thinking chart", async () => {
  const pdfMake = (await import("pdfmake/build/pdfmake")).default;
  const font = await readFile("src/assets/NotoSansTC.ttf");
  pdfMake.addVirtualFileSystem({ "NotoSansTC.ttf": font.toString("base64") });
  pdfMake.addFonts({
    NotoSansTC: {
      normal: "NotoSansTC.ttf",
      bold: "NotoSansTC.ttf",
      italics: "NotoSansTC.ttf",
      bolditalics: "NotoSansTC.ttf",
    },
  });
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
